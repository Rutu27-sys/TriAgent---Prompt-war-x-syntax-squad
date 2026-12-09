import { GoogleGenAI } from "@google/genai";
import { ADVOCATE, MASTERMIND, RERUN_RULES, WORKHORSE } from "@/lib/agents";
import { callAgent } from "@/lib/gemini";
import { AdvocateOut, EventInput, MastermindOut,RerunInput, WorkhorseOut, type Issue, type Mastermind, type Plan, type RiskPoint, type Stage, type Workhorse } from "@/lib/schemas";
import { classify, clampBudget, inr, mergeIssues, mk, riskScore, runChecks, stepFor, summarize } from "@/lib/validate";
import { buildWarRoom } from "@/lib/warroom";

export const maxDuration = 60;
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMPTY_MM: Mastermind = { objective: "", constraints: [], assumptions: [], steps: [] };
const EMPTY_WH: Workhorse = { schedule: [], budget: [], checklist: [] };
const point = (round: number, is: Issue[], prev: Issue[] | null): RiskPoint => {
  const r = riskScore(is);
  return { round, score: r.score, label: classify(r.score), issues: r.counted, resolved: prev ? prev.filter((p) => !is.some((i) => i.key === p.key)).length : 0 };
};

export async function POST(req: Request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return Response.json({ error: "Server is missing GEMINI_API_KEY. Add it in your environment variables." }, { status: 500 });
  const raw = await req.json().catch(() => null);
  const parsed = EventInput.safeParse(raw);
  if (!parsed.success) return Response.json({ error: parsed.error.issues.map((i) => i.message).join("; ") }, { status: 400 });

  const rr = RerunInput.safeParse(raw?.rerun), rerun = rr.success ? rr.data : null;
  const baseline = rerun ? { score: rerun.previous_score, label: classify(rerun.previous_score), open: rerun.open_issues.length } : undefined;
  const rerunCtx = rerun ? { previous_risk_score: rerun.previous_score, unresolved_risks: rerun.open_issues, previous_plan: rerun.previous_plan } : undefined;
  const sys = (t: string) => (rerun ? t + RERUN_RULES : t);

  const ev = parsed.data, genai = new GoogleGenAI({ apiKey: key }), deadline = Date.now() + 55000, enc = new TextEncoder();

  const stream = new ReadableStream({
    async start(c) {
      const send = (o: unknown) => c.enqueue(enc.encode(JSON.stringify(o) + "\n"));
      let mm: Mastermind | null = null, wh: Workhorse | null = null, r1: Issue[] | null = null, r2: Issue[] | null = null;
      const risk: RiskPoint[] = [], log: string[] = [];
      let revSummary = "", revised = false;

      const snap = (stage: Stage, final = false): Plan => {
        const m = mm ?? EMPTY_MM, w = wh ?? EMPTY_WH, latest = r2 ?? r1 ?? [];
        const shown = r2 ? [...r1!.map((i) => ({ ...i, resolved: !r2!.some((j) => j.key === i.key) })), ...r2] : r1 ?? [];
        const validation = summarize(ev, w, wh && mm ? runChecks(ev, w, m, 0) : [], latest);
        const ok = validation.budget_valid && validation.schedule_valid && validation.duration_valid && !latest.some((i) => i.severity === "critical" || i.severity === "high");
        const status = !final ? "pending" : ok ? "approved" : "needs_attention";
        const first = risk[0]?.score, last = risk[risk.length - 1]?.score;
        return {
          event: ev, mastermind: m, workhorse: w,
          devils_advocate: { status, issues: shown, revision_summary: revSummary },
          validation,
          war_room: { ...buildWarRoom(mm, r1, r2, stage), current_round: r2 ? 2 : 1, risk_history: [...risk] },
          final_plan: {
            status, revision_count: revised ? 1 : 0,
            summary: final ? `${w.schedule.length} schedule blocks, ${inr(validation.budget_total)} of ${inr(ev.budget)} allocated, ${w.checklist.length} checklist tasks. Risk index ${first} → ${last}.` : "",
          },
          stage, log: [...log],
        };
      };

      const audit = async (round: number) => {
        const det = runChecks(ev, wh!, mm!, round);
        const out = await callAgent(genai, "Devil's Advocate", ADVOCATE, {
          event: ev, plan: mm, draft: wh,
          validator_findings: det.map((d) => `[${d.severity}] ${d.category} @${d.step_id}: ${d.issue} (${d.evidence})`),
        }, AdvocateOut, deadline);
        const found = out.issues.map((x, i) => mk({ id: `a${round}-${i + 1}`, source: "advocate", round, step_id: stepFor(mm!, x.category, x.step_id), severity: x.severity, category: x.category, issue: x.issue, evidence: x.evidence, fix: x.fix }));
        return mergeIssues(det, found);
      };

      try {
        if (rerun) log.push(`Re-run: keeping your plan's core and resolving ${rerun.open_issues.length} flagged risk(s) (previous risk index ${rerun.previous_score}).`);
        send({ type: "plan", plan: snap("planning") });
        mm = await callAgent(genai, "Mastermind", sys(MASTERMIND), { event: ev, rerun: rerunCtx }, MastermindOut, deadline);
        log.push(`Mastermind split the brief into ${mm.steps.length} prioritised tasks.`);
        send({ type: "plan", plan: snap("executing") });

        wh = await callAgent(genai, "Workhorse", sys(WORKHORSE), { event: ev, plan: mm, rerun: rerunCtx }, WorkhorseOut, deadline);
        log.push(`Workhorse drafted ${wh.schedule.length} schedule blocks, ${wh.checklist.length} tasks and allocated ${inr(wh.budget.reduce((s, b) => s + b.amount, 0))}.`);
        send({ type: "plan", plan: snap("auditing") });

        r1 = await audit(1);
        risk.push(point(1, r1, null));
        const blocking = r1.filter((i) => i.severity !== "low");
        log.push(`Devil's Advocate raised ${r1.length} issue(s) — risk index ${risk[0].score} (${risk[0].label}).`);

        if (blocking.length) {
          send({ type: "plan", plan: snap("revising") });
          wh = await callAgent(genai, "Workhorse (revision)", sys(WORKHORSE), {
            event: ev, plan: mm, mode: "revision", previous: wh,
            issues: blocking.map((i) => ({ step_id: i.step_id, severity: i.severity, issue: i.issue, evidence: i.evidence, fix: i.fix })),
          }, WorkhorseOut, deadline);
          revised = true;
          log.push(`Workhorse revised the draft to address ${blocking.length} issue(s).`);
          send({ type: "plan", plan: snap("rechecking") });

          r2 = await audit(2);
          if (wh.budget.reduce((s, b) => s + b.amount, 0) > ev.budget) {
            wh = { ...wh, budget: clampBudget(wh.budget, ev.budget) };
            const note = mk({ id: "v2-clamp", source: "validator", round: 2, step_id: stepFor(mm, "overspend"), severity: "low", category: "overspend", issue: "Budget auto-scaled by validator", evidence: `Amounts reduced proportionally to fit ${inr(ev.budget)}`, fix: "Review category amounts" });
            r2 = mergeIssues([...runChecks(ev, wh, mm, 2), note], r2.filter((i) => i.source === "advocate"));
          }
          risk.push(point(2, r2, r1));
          const open = r2.filter((i) => i.severity !== "low").length;
          revSummary = `Round 1 found ${r1.length} issue(s) (risk ${risk[0].score}). After one revision, ${risk[1].resolved} were resolved and ${open} blocking issue(s) remain (risk ${risk[1].score}).`;
          log.push(`Devil's Advocate rechecked: ${open} blocking issue(s) open — risk index ${risk[1].score} (${risk[1].label}).`);
        } else {
          revSummary = "No blocking issues found in round 1, so no revision was needed.";
        }
        send({ type: "plan", plan: snap("done", true) });
      } catch (e) {
        send({ type: "error", message: (e as Error).message });
      }
      c.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
