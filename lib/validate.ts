import type { EventInput, Issue, IssueCat, Mastermind, Severity, Validation, Workhorse } from "./schemas";

export const PENALTY: Record<Severity, number> = { critical: 35, high: 20, medium: 10, low: 4 };
export const toMin = (t: string) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim()); return m ? +m[1] * 60 + +m[2] : NaN; };
export const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const SECTION: Record<IssueCat, string> = { overspend: "budget", timing_clash: "schedule", duration: "schedule", missing_item: "checklist", unrealistic: "schedule", safety: "checklist" };

export const stepFor = (mm: Mastermind, cat: IssueCat, hint?: string) =>
  mm.steps.find((s) => s.id === hint)?.id ?? mm.steps.find((s) => s.output_section === SECTION[cat])?.id ?? mm.steps[0].id;

export const mk = (p: { id: string; source: Issue["source"]; round: number; step_id: string; severity: Severity; category: IssueCat; issue: string; evidence?: string; fix?: string; tag?: string }): Issue => ({
  evidence: "", fix: "", resolved: false, ...p, key: `${p.category}:${p.tag ?? p.step_id}`,
});

const ESSENTIALS: [string, RegExp, Severity][] = [
  ["venue", /venue|hall|room|booking/, "medium"], ["food", /food|cater|snack|lunch|meal|refresh/, "medium"],
  ["safety", /safety|first.?aid|emergency|fire/, "high"], ["volunteer", /volunteer|staff|coordinator|crew/, "medium"],
  ["cleanup", /clean|teardown|dismantle|waste/, "low"],
];

/** Deterministic checks. No AI involved. */
export function runChecks(ev: EventInput, wh: Workhorse, mm: Mastermind, round: number): Issue[] {
  const out: Issue[] = []; let n = 0;
  const add = (category: IssueCat, severity: Severity, issue: string, evidence: string, fix: string, tag?: string) =>
    out.push(mk({ id: `v${round}-${++n}`, source: "validator", round, step_id: stepFor(mm, category), severity, category, issue, evidence, fix, tag }));

  const total = wh.budget.reduce((s, b) => s + b.amount, 0);
  if (total > ev.budget) add("overspend", "critical", "Budget exceeds the limit", `Allocated ${inr(total)} vs limit ${inr(ev.budget)}`, `Cut at least ${inr(total - ev.budget)} so the total is ≤ ${inr(ev.budget)}`);
  else if (!wh.budget.some((b) => /contingen|buffer|reserve/i.test(b.category))) add("overspend", "medium", "No contingency line", "No budget category named Contingency", "Add a Contingency line of at least 8% of the budget");

  const rows = wh.schedule.map((s) => ({ ...s, a: toMin(s.start), b: toMin(s.end) }));
  const bad = rows.filter((r) => isNaN(r.a) || isNaN(r.b) || r.b <= r.a);
  bad.forEach((r) => add("timing_clash", "high", `Invalid time range for "${r.activity}"`, `${r.start}–${r.end}`, "Use 24h HH:MM with end after start", `bad-${r.activity}`));
  const ok = rows.filter((r) => !bad.includes(r)).sort((x, y) => x.a - y.a);
  for (let i = 1; i < ok.length; i++) {
    const p = ok[i - 1], c = ok[i];
    if (c.a < p.b) add("timing_clash", "high", `"${p.activity}" overlaps "${c.activity}"`, `${p.start}–${p.end} vs ${c.start}–${c.end}`, `Start "${c.activity}" at or after ${p.end}`, `${p.activity}|${c.activity}`);
  }
  if (ok.length) {
    const span = Math.max(...ok.map((r) => r.b)) - Math.min(...ok.map((r) => r.a));
    const cap = ev.duration_hours * 60 + 120;
    if (span > cap) add("duration", "high", "Schedule exceeds the event duration", `Spans ${(span / 60).toFixed(1)}h; allowed ${(cap / 60).toFixed(1)}h (${ev.duration_hours}h + 2h setup/teardown)`, "Trim or merge activities to fit");
    else if (span < ev.duration_hours * 30) add("duration", "medium", "Schedule covers too little of the event", `Spans ${(span / 60).toFixed(1)}h of a ${ev.duration_hours}h event`, "Extend the run-of-show to cover the full duration");
  }

  const text = wh.checklist.map((c) => c.task).join(" | ").toLowerCase();
  for (const [name, re, sev] of ESSENTIALS) if (!re.test(text)) add("missing_item", sev, `Checklist has no ${name} task`, `0 of ${wh.checklist.length} tasks mention ${name}`, `Add a ${name} task with owner and due date`, name);
  for (const ph of ["preparation", "event_day", "post_event"] as const)
    if (!wh.checklist.some((c) => c.phase === ph)) add("missing_item", "low", `No ${ph.replace("_", "-")} tasks`, `Checklist has 0 ${ph} items`, `Add ${ph.replace("_", "-")} tasks`, `phase-${ph}`);
  return out;
}

export function mergeIssues(det: Issue[], ai: Issue[]): Issue[] {
  const m = new Map<string, Issue>();
  [...det, ...ai].forEach((i) => { if (!m.has(i.key)) m.set(i.key, i); });
  return [...m.values()];
}

/** Event Risk Index: 0 (safe) – 100 (severe). One penalty per unique finding. */
export function riskScore(issues: Issue[]) {
  const m = new Map<string, Issue>();
  for (const i of issues) { const p = m.get(i.key); if (!p || PENALTY[i.severity] > PENALTY[p.severity]) m.set(i.key, i); }
  return { score: Math.min(100, [...m.values()].reduce((s, i) => s + PENALTY[i.severity], 0)), counted: m.size };
}
export const classify = (s: number) => (s < 20 ? "Low" : s < 45 ? "Moderate" : s < 70 ? "High" : "Critical");

export function summarize(ev: EventInput, wh: Workhorse, det: Issue[], latest: Issue[]): Validation {
  const total = wh.budget.reduce((s, b) => s + b.amount, 0);
  return {
    budget_total: total, remaining_budget: ev.budget - total, budget_valid: total > 0 && total <= ev.budget,
    schedule_valid: wh.schedule.length > 0 && !det.some((i) => i.category === "timing_clash"),
    duration_valid: wh.schedule.length > 0 && !det.some((i) => i.category === "duration" && i.severity === "high"),
    critical_issues: latest.filter((i) => !i.resolved && i.severity === "critical").length,
  };
}

/** Last-resort guard: never let allocated budget exceed the limit. */
export function clampBudget(b: Workhorse["budget"], limit: number) {
  const t = b.reduce((s, x) => s + x.amount, 0);
  return t <= limit ? b : b.map((x) => ({ ...x, amount: Math.floor((x.amount * limit) / t) }));
}
