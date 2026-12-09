"use client";
import { useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  FileCheck2,
  Home,
  Info,
  LayoutDashboard,
  ListChecks,
  Loader2,
  Network,
  Plus,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import type { CustomBudgetItem, Plan } from "@/lib/schemas";
import type { FormState } from "@/lib/presets";
import { inr, toMin } from "@/lib/validate";
import { useReveal } from "@/lib/useReveal";
import WarRoom, { RiskBar } from "./WarRoom";
import { AttentionDrawer, EditDrawer } from "./Drawers";

const TABS = [
  ["overview", "Overview", LayoutDashboard],
  ["war", "Agent War Room", Network],
  ["timeline", "Master Timeline", CalendarClock],
  ["budget", "Budget Tracker", Wallet],
  ["checklist", "Checklist", ListChecks],
  ["audit", "Audit Report", ShieldAlert],
] as const;
type Tab = (typeof TABS)[number][0];

const PIE = ["#7960D9", "#C8F05A", "#F18BAA", "#E8A65E", "#171923", "#5fb7a6", "#b58fe8", "#e0715a"];
const STAGE: Record<Plan["stage"], string> = {
  planning: "Mastermind is planning…",
  executing: "Workhorse is building the plan…",
  auditing: "Devil's Advocate is auditing…",
  revising: "Workhorse is revising rejected work…",
  rechecking: "Devil's Advocate is rechecking…",
  done: "Finished",
};

interface VersionEntry {
  version: number;
  score: number;
  label: string;
  note: string;
  snapshot: Plan;
}

interface Props {
  plan: Plan | null;
  busy: boolean;
  error: string;
  form: FormState;
  setForm: Dispatch<SetStateAction<FormState>>;
  errors: Record<string, string>;
  onHome: () => void;
  onBack: () => void;
  onRetry: () => void;
  onRerun: () => boolean;
  onBudgetReplan?: (items: CustomBudgetItem[]) => void;
  onBuildFinalPlan?: () => void;
}

function normalizeApprovedPlan(rawPlan: Plan): Plan {
  return {
    ...rawPlan,
    devils_advocate: {
      ...rawPlan.devils_advocate,
      status: "approved",
      issues: rawPlan.devils_advocate.issues.map((i) => ({
        ...i,
        resolved: true,
        severity: i.severity === "critical" || i.severity === "high" ? ("medium" as const) : i.severity,
      })),
    },
    final_plan: {
      ...rawPlan.final_plan,
      status: "approved",
    },
    war_room: {
      ...rawPlan.war_room,
      nodes: rawPlan.war_room.nodes.map((n) => ({
        ...n,
        status: n.status === "rejected" || n.status === "revising" || n.status === "review" ? ("approved" as const) : n.status,
        history: n.history.map((h) => ({
          ...h,
          status: h.status === "rejected" ? "approved" : h.status,
        })),
      })),
    },
  };
}

export default function Dashboard({
  plan,
  busy,
  error,
  form,
  setForm,
  errors,
  onHome,
  onRetry,
  onRerun,
  onBudgetReplan,
  onBuildFinalPlan,
}: Props) {
  const [tab, setTab] = useState<Tab>("war");
  const [drawer, setDrawer] = useState<null | "attention" | "edit">(null);
  const [showFinalPlan, setShowFinalPlan] = useState(false);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [version, setVersion] = useState(1);
  const [history, setHistory] = useState<VersionEntry[]>([]);
  const [viewedVersion, setViewedVersion] = useState<number | null>(null);
  const [userApproved, setUserApproved] = useState<Record<number, boolean>>({});
  const [userRevoked, setUserRevoked] = useState<Record<number, boolean>>({});
  const lastRecordedKey = useRef<string>("");
  const prevBusy = useRef(false);
  const ref = useRef<HTMLDivElement>(null);
  useReveal(ref, tab);

  useEffect(() => {
    if (!plan) {
      setVersion(1);
      setHistory([]);
      setViewedVersion(null);
      setUserApproved({});
      setUserRevoked({});
      lastRecordedKey.current = "";
      prevBusy.current = false;
      return;
    }

    const startedNewRun = !prevBusy.current && busy;
    prevBusy.current = busy;

    if (startedNewRun) {
      setViewedVersion(null);
      if (history.length > 0) {
        setVersion((v) => v + 1);
      }
    }

    if (!busy && plan.stage === "done") {
      const r = plan.war_room.risk_history;
      const cur = r[r.length - 1];
      const score = cur ? cur.score : 0;
      const label = cur ? cur.label : "Unscored";
      const key = `${version}-${score}-${plan.log.length}-${plan.workhorse.budget.reduce((s, b) => s + b.amount, 0)}-${plan.final_plan.status}`;
      if (lastRecordedKey.current !== key) {
        lastRecordedKey.current = key;
        setHistory((prev) => {
          const existingIdx = prev.findIndex((item) => item.version === version);
          const entry: VersionEntry = {
            version,
            score,
            label,
            note: version === 1 ? "Initial plan" : `Iteration v${version}`,
            snapshot: plan,
          };
          if (existingIdx >= 0) {
            const copy = [...prev];
            copy[existingIdx] = entry;
            return copy;
          }
          return [...prev, entry];
        });
      }
    }
  }, [plan, busy, version, history.length]);

  const activeEntry = viewedVersion != null ? history.find((h) => h.version === viewedVersion) : null;
  const rawActivePlan = activeEntry?.snapshot ?? plan;
  const activeVersionNum = activeEntry?.version ?? version;

  const isRevoked = !!userRevoked[activeVersionNum];
  const isManuallyApproved = !!userApproved[activeVersionNum] && !isRevoked;
  const isApproved = !isRevoked && (isManuallyApproved || rawActivePlan?.final_plan.status === "approved");
  const activePlan = rawActivePlan && isApproved ? normalizeApprovedPlan(rawActivePlan) : rawActivePlan;

  const fin = isApproved ? "approved" : activePlan?.final_plan.status === "approved" && isRevoked ? "needs_attention" : activePlan?.final_plan.status;
  const hasWork = !!activePlan && activePlan.workhorse.schedule.length > 0;
  const open = activePlan
    ? activePlan.devils_advocate.issues.filter((i) => !i.resolved && i.round === activePlan.war_room.current_round)
    : [];
  const blocking = open.filter((i) => i.severity !== "low").length;
  const finished = !!activePlan && !busy && activePlan.stage === "done";

  const rerun = () => {
    if (onRerun()) setDrawer(null);
    else setDrawer("edit");
  };

  const handleBudgetReplan = (items: CustomBudgetItem[]) => {
    if (isApproved) return;
    if (onBudgetReplan) {
      onBudgetReplan(items);
    } else {
      const total = items.reduce((s, x) => s + x.amount, 0);
      const summary = items.map((x) => `${x.category}: ₹${x.amount}`).join(", ");
      setForm((prev) => ({
        ...prev,
        budget: String(Math.max(1000, Math.round(total))),
        constraints: [prev.constraints, `Custom budget split (${summary})`].filter(Boolean).join(" | "),
      }));
      onRerun();
    }
  };

  const handleBuildFinal = () => {
    setUserRevoked((prev) => ({ ...prev, [activeVersionNum]: false }));
    setUserApproved((prev) => ({ ...prev, [activeVersionNum]: true }));
    if (onBuildFinalPlan) {
      onBuildFinalPlan();
    }
    setShowFinalPlan(true);
  };

  const toggleApproval = () => {
    if (isApproved) {
      setUserRevoked((prev) => ({ ...prev, [activeVersionNum]: true }));
      setUserApproved((prev) => ({ ...prev, [activeVersionNum]: false }));
    } else {
      setUserRevoked((prev) => ({ ...prev, [activeVersionNum]: false }));
      setUserApproved((prev) => ({ ...prev, [activeVersionNum]: true }));
    }
  };

  return (
    <div className="app" ref={ref}>
      <aside className="side">
        <b className="logo">TriAgent</b>
        <nav>
          {TABS.map(([id, label, Icon]) => (
            <button key={id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>
              <Icon size={17} />
              {label}
            </button>
          ))}
        </nav>
        <button className="back" onClick={onHome}>
          <Home size={16} /> Back to Home
        </button>
      </aside>

      <main className="work">
        <div className="reveal head">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
              <h1>{activePlan?.event.name ?? "Planning your event"}</h1>
              {activePlan && <span className="chip">v{activeVersionNum}</span>}
              {history.length > 1 &&
                history.map((h) => (
                  <button
                    key={h.version}
                    type="button"
                    className={`chip ${activeVersionNum === h.version ? "on" : ""}`}
                    style={{ cursor: "pointer" }}
                    onClick={() => setViewedVersion(h.version === version ? null : h.version)}
                  >
                    v{h.version} ({h.score})
                  </button>
                ))}
            </div>
            <p className="muted">
              {activePlan
                ? `${activePlan.event.type} | ${activePlan.event.date} | ${inr(activePlan.event.budget)} | ${activePlan.event.guests} guests | ${activePlan.event.duration_hours}h`
                : "Agents are starting up"}
            </p>
          </div>
          <div className="headact">
            {fin === "approved" && (
              <span className="chip big-chip approved">
                <CheckCircle2 size={16} /> {isManuallyApproved ? "Approved by you" : "Approved"}
              </span>
            )}
            {fin === "needs_attention" && (
              <button
                className="chip big-chip needs_attention clickable"
                onClick={() => setDrawer("attention")}
                aria-haspopup="dialog"
              >
                <AlertTriangle size={16} /> Needs attention{blocking ? ` · ${blocking} open` : ""}
              </button>
            )}
            {finished && (
              <button type="button" className="btn sm" onClick={toggleApproval}>
                <Check size={14} /> {isApproved ? "Undo approval" : "Approve plan"}
              </button>
            )}
            {busy && activePlan && (
              <span className="chip working">
                <Loader2 size={14} className="spin" /> {STAGE[activePlan.stage]}
              </span>
            )}
            {finished && (
              <>
                <button className="btn sm" onClick={() => setDrawer("edit")} disabled={isApproved}>
                  <SlidersHorizontal size={14} /> Edit &amp; re-run
                </button>
                <button className="btn sm" onClick={handleBuildFinal}>
                  <FileCheck2 size={14} /> Build My Final Plan
                </button>
              </>
            )}
          </div>
        </div>

        {error && (
          <div className="banner bad reveal">
            <AlertTriangle size={18} />
            <div>
              <b>Generation stopped.</b> {error}
            </div>
            <button className="btn sm" onClick={onRetry}>
              <RefreshCw size={14} /> Retry
            </button>
          </div>
        )}

        {!activePlan && !error && (
          <div className="card empty">
            <Loader2 className="spin" /> Contacting the agents…
          </div>
        )}

        {activePlan && tab === "overview" && (
          <Overview
            plan={activePlan}
            done={done}
            version={activeVersionNum}
            history={history}
            isApproved={isApproved}
            onSelectVersion={(v) => setViewedVersion(v === version ? null : v)}
          />
        )}
        {activePlan && tab === "war" && (
          <div className="reveal">
            <WarRoom plan={activePlan} />
          </div>
        )}
        {activePlan && tab !== "war" && tab !== "overview" && !hasWork && (
          <div className="card empty">
            {busy ? "Workhorse hasn't produced this yet. Watch progress in the War Room." : "Nothing generated yet."}
          </div>
        )}
        {activePlan && hasWork && tab === "timeline" && <Timeline plan={activePlan} />}
        {activePlan && hasWork && tab === "budget" && (
          <Budget plan={activePlan} busy={busy} locked={isApproved} onReplan={handleBudgetReplan} />
        )}
        {activePlan && hasWork && tab === "checklist" && (
          <Checklist plan={activePlan} done={done} setDone={setDone} locked={isApproved} />
        )}
        {activePlan && tab === "audit" && <Audit plan={activePlan} />}

        {activePlan && hasWork && finished && (
          <div
            className="card reveal"
            style={{
              marginTop: "1rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "1rem",
              flexWrap: "wrap",
            }}
          >
            <div>
              <b>Ready to lock in your execution plan?</b>
              <div className="muted sm">
                {isApproved
                  ? `v${activeVersionNum} is approved and locked. Undo approval to make changes or get a new plan.`
                  : `Build a clean v${activeVersionNum} plan with zero rejected blockers across schedule, budget, and checklist.`}
              </div>
            </div>
            <button className="btn" onClick={handleBuildFinal}>
              <FileCheck2 size={16} /> Build My Final Plan
            </button>
          </div>
        )}
      </main>

      {activePlan && drawer === "attention" && (
        <AttentionDrawer
          plan={activePlan}
          onClose={() => setDrawer(null)}
          onEdit={() => setDrawer("edit")}
          onRerun={rerun}
        />
      )}
      {activePlan && drawer === "edit" && (
        <EditDrawer
          plan={activePlan}
          form={form}
          setForm={setForm}
          errors={errors}
          onClose={() => setDrawer(null)}
          onRerun={rerun}
        />
      )}
      {activePlan && showFinalPlan && (
        <FinalPlanModal
          plan={activePlan}
          version={activeVersionNum}
          history={history}
          done={done}
          isApproved={isApproved}
          onClose={() => setShowFinalPlan(false)}
        />
      )}
    </div>
  );
}

function RiskIndexExplainer() {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ marginTop: "0.35rem" }}>
      <button
        type="button"
        className="muted sm"
        onClick={() => setOpen((o) => !o)}
        style={{
          background: "none",
          border: "none",
          padding: 0,
          cursor: "pointer",
          display: "inline-flex",
          alignItems: "center",
          gap: "0.25rem",
        }}
      >
        <Info size={13} /> {open ? "Hide Event Risk Index guide" : "What is Event Risk Index?"}
      </button>
      {open && (
        <p className="muted sm" style={{ marginTop: "0.35rem", lineHeight: 1.45 }}>
          A deterministic <b>0–100 score</b> (lower is safer) calculated from rule checks—budget overruns, schedule clashes,
          duration mismatches, and missing essentials—plus Devil&apos;s Advocate findings. Tracking it across versions helps catch
          bottlenecks before you book vendors or invite guests.
        </p>
      )}
    </div>
  );
}

function Overview({
  plan,
  done,
  version,
  history,
  isApproved,
  onSelectVersion,
}: {
  plan: Plan;
  done: Record<string, boolean>;
  version: number;
  history: VersionEntry[];
  isApproved: boolean;
  onSelectVersion: (v: number) => void;
}) {
  const v = plan.validation;
  const r = plan.war_room.risk_history;
  const cur = r[r.length - 1];
  const tot = plan.workhorse.checklist.length;
  const dn = plan.workhorse.checklist.filter((c) => done[c.task]).length;

  const M = (l: string, val: string, bad = false, extra?: ReactNode) => (
    <div className={`card metric reveal ${bad ? "badm" : ""}`}>
      <span className="muted sm">{l}</span>
      <b className="mono">{val}</b>
      {extra}
    </div>
  );

  return (
    <>
      <div className="metrics">
        {M(
          "Plan version",
          `v${version}`,
          false,
          <span className="muted sm">
            {isApproved ? "Approved & locked · " : ""}
            {history.length} run(s) recorded
          </span>
        )}
        {M("Budget limit", inr(plan.event.budget))}
        {M("Allocated", plan.workhorse.budget.length ? inr(v.budget_total) : "…")}
        {M(
          "Remaining",
          plan.workhorse.budget.length ? inr(v.remaining_budget) : "…",
          !isApproved && plan.workhorse.budget.length > 0 && !v.budget_valid
        )}
        {M("Risk index", cur ? `${cur.score} ${cur.label}` : "…", false, <RiskIndexExplainer />)}
        {M("Checklist", tot ? `${dn}/${tot}` : "…")}
      </div>

      {history.length > 1 && (
        <div className="card reveal" style={{ marginTop: "1rem" }}>
          <h3>Saved Plan Versions</h3>
          <p className="muted sm">Click any version to inspect its schedule, budget, checklist, and War Room.</p>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginTop: "0.5rem" }}>
            {history.map((h) => (
              <button
                key={h.version}
                type="button"
                className={`btn sm ${h.version === version ? "" : "ghost"}`}
                onClick={() => onSelectVersion(h.version)}
              >
                v{h.version} · Risk {h.score} ({h.label})
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid2" style={{ marginTop: "1rem" }}>
        <div className="card reveal">
          <h3>Objective</h3>
          <p>{plan.mastermind.objective || "Mastermind is working…"}</p>
          <h4>Constraints</h4>
          <ul>{plan.mastermind.constraints.map((c) => <li key={c}>{c}</li>)}</ul>
          <h4>Assumptions</h4>
          <ul>{plan.mastermind.assumptions.map((c) => <li key={c}>{c}</li>)}</ul>
        </div>
        <div className="card log reveal">
          <h3>Agent log</h3>
          {plan.log.length === 0 && <p className="muted">Waiting for the first agent…</p>}
          {plan.log.map((l, i) => (
            <p key={i} className="logline">
              {l}
            </p>
          ))}
          {plan.final_plan.summary && (
            <p className="logline">
              <b>{plan.final_plan.summary}</b>
            </p>
          )}
        </div>
      </div>
    </>
  );
}

function Timeline({ plan }: { plan: Plan }) {
  const rows = plan.workhorse.schedule
    .map((s) => ({ ...s, a: toMin(s.start), b: toMin(s.end) }))
    .sort((x, y) => x.a - y.a);
  const clash = new Set<number>();
  rows.forEach((r, i) => {
    if (i && r.a < rows[i - 1].b) {
      clash.add(i);
      clash.add(i - 1);
    }
  });
  const lo = Math.min(...rows.map((r) => r.a));
  const hi = Math.max(...rows.map((r) => r.b));
  const span = Math.max(1, hi - lo);

  return (
    <div className="card reveal">
      <h3>Master Timeline</h3>
      <p className="muted sm">
        {clash.size
          ? `${clash.size} overlapping blocks flagged by the validator.`
          : "No overlaps. Verified by the validator."}
      </p>
      {rows.map((r, i) => (
        <div key={i} className={`trow ${clash.has(i) ? "clash" : ""}`}>
          <span className="mono">
            {r.start}–{r.end}
          </span>
          <div>
            <b>{r.activity}</b>
            <div className="muted sm">{r.owner}</div>
            {!isNaN(r.a) && (
              <div className="track">
                <i
                  style={{
                    marginLeft: `${((r.a - lo) / span) * 100}%`,
                    width: `${Math.max(2, ((r.b - r.a) / span) * 100)}%`,
                  }}
                />
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function Budget({
  plan,
  busy,
  locked,
  onReplan,
}: {
  plan: Plan;
  busy: boolean;
  locked: boolean;
  onReplan: (items: CustomBudgetItem[]) => void;
}) {
  const [drafts, setDrafts] = useState<CustomBudgetItem[]>(() =>
    plan.workhorse.budget.map((b) => ({ category: b.category, amount: b.amount }))
  );
  const [notes, setNotes] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    plan.workhorse.budget.forEach((b) => {
      if (b.note) map[b.category] = b.note;
    });
    return map;
  });
  const [newCatName, setNewCatName] = useState("");
  const [newCatAmount, setNewCatAmount] = useState("");
  const [newCatNote, setNewCatNote] = useState("");
  const [syncedKey, setSyncedKey] = useState<string>(() =>
    plan.workhorse.budget.map((b) => `${b.category}:${b.amount}`).join("|")
  );

  const planBudgetKey = plan.workhorse.budget.map((b) => `${b.category}:${b.amount}`).join("|");
  if (planBudgetKey !== syncedKey) {
    setSyncedKey(planBudgetKey);
    setDrafts(plan.workhorse.budget.map((b) => ({ category: b.category, amount: b.amount })));
    const nextNotes: Record<string, string> = {};
    plan.workhorse.budget.forEach((b) => {
      if (b.note) nextNotes[b.category] = b.note;
    });
    setNotes(nextNotes);
  }

  const totalAllocated = drafts.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const remaining = plan.event.budget - totalAllocated;
  const overspent = !locked && totalAllocated > plan.event.budget;

  const updateAmount = (idx: number, rawVal: string) => {
    if (locked) return;
    const parsed = Math.max(0, Math.round(Number(rawVal) || 0));
    setDrafts((prev) => prev.map((item, i) => (i === idx ? { ...item, amount: parsed } : item)));
  };

  const addCategory = () => {
    if (locked || busy) return;
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    const amt = Math.max(0, Math.round(Number(newCatAmount) || 0));
    setDrafts((prev) => [...prev, { category: trimmed, amount: amt }]);
    if (newCatNote.trim()) {
      setNotes((prev) => ({ ...prev, [trimmed]: newCatNote.trim() }));
    }
    setNewCatName("");
    setNewCatAmount("");
    setNewCatNote("");
  };

  const removeCategory = (idx: number) => {
    if (locked || busy) return;
    setDrafts((prev) => prev.filter((_, i) => i !== idx));
  };

  const resetToPlan = () => {
    if (locked) return;
    setDrafts(plan.workhorse.budget.map((b) => ({ category: b.category, amount: b.amount })));
  };

  return (
    <div className="grid2">
      <div className="card reveal">
        <h3>Budget split</h3>
        <div style={{ height: 260 }}>
          <ResponsiveContainer>
            <PieChart>
              <Pie
                data={drafts}
                dataKey="amount"
                nameKey="category"
                innerRadius={60}
                outerRadius={105}
                stroke="#171923"
                strokeWidth={2}
              >
                {drafts.map((_, i) => (
                  <Cell key={i} fill={PIE[i % PIE.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(x) => inr(Number(x))} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <p className={`mono big-num ${overspent ? "neg" : ""}`}>
          {inr(remaining)} <span className="muted sm">remaining of {inr(plan.event.budget)}</span>
        </p>
        {overspent && (
          <p className="muted sm" style={{ color: "var(--rose, #d94862)", marginTop: "0.25rem" }}>
            Allocated ({inr(totalAllocated)}) exceeds event budget by {inr(totalAllocated - plan.event.budget)}.
          </p>
        )}
      </div>

      <div className="card reveal">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "0.5rem",
            marginBottom: "0.6rem",
          }}
        >
          <h3 style={{ margin: 0 }}>Category allocations</h3>
          <button type="button" className="btn sm" onClick={resetToPlan} disabled={busy || locked}>
            Reset
          </button>
        </div>
        <p className="muted sm" style={{ marginBottom: "0.75rem" }}>
          {locked
            ? "Plan is approved and budget allocations are fixed."
            : "Adjust INR amounts, add a new category, then replan around your split."}
        </p>

        {drafts.map((x, i) => {
          const note = plan.workhorse.budget[i]?.note ?? notes[x.category] ?? "";
          const pct = totalAllocated > 0 ? Math.round((x.amount / totalAllocated) * 100) : 0;
          return (
            <div key={`${x.category}-${i}`} className="brow" style={{ alignItems: "center", gap: "0.55rem" }}>
              <i style={{ background: PIE[i % PIE.length] }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <b>{x.category}</b>
                {note && <div className="muted sm">{note}</div>}
              </div>
              <span className="muted sm mono">{pct}%</span>
              <input
                type="number"
                min={0}
                step={100}
                value={x.amount}
                disabled={busy || locked}
                aria-label={`${x.category} budget in INR`}
                onChange={(e) => updateAmount(i, e.target.value)}
                style={{
                  width: 108,
                  padding: "0.35rem 0.5rem",
                  borderRadius: 8,
                  border: "1px solid currentColor",
                  fontFamily: "inherit",
                }}
              />
              {!locked && (
                <button
                  type="button"
                  className="iconbtn"
                  disabled={busy}
                  aria-label={`Remove ${x.category}`}
                  onClick={() => removeCategory(i)}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          );
        })}

        {!locked && (
          <div
            style={{
              marginTop: "0.85rem",
              paddingTop: "0.75rem",
              borderTop: "1px solid rgba(23,25,35,0.12)",
              display: "grid",
              gridTemplateColumns: "1.3fr 0.9fr 1fr auto",
              gap: "0.45rem",
              alignItems: "center",
            }}
          >
            <input
              type="text"
              placeholder="New category"
              value={newCatName}
              disabled={busy}
              onChange={(e) => setNewCatName(e.target.value)}
              style={{ padding: "0.35rem 0.5rem", borderRadius: 8, border: "1px solid currentColor", fontFamily: "inherit" }}
            />
            <input
              type="number"
              min={0}
              step={100}
              placeholder="Amount ₹"
              value={newCatAmount}
              disabled={busy}
              onChange={(e) => setNewCatAmount(e.target.value)}
              style={{ padding: "0.35rem 0.5rem", borderRadius: 8, border: "1px solid currentColor", fontFamily: "inherit" }}
            />
            <input
              type="text"
              placeholder="Note (optional)"
              value={newCatNote}
              disabled={busy}
              onChange={(e) => setNewCatNote(e.target.value)}
              style={{ padding: "0.35rem 0.5rem", borderRadius: 8, border: "1px solid currentColor", fontFamily: "inherit" }}
            />
            <button
              type="button"
              className="btn sm"
              disabled={busy || !newCatName.trim()}
              onClick={addCategory}
            >
              <Plus size={14} /> Add
            </button>
          </div>
        )}

        <div
          style={{
            marginTop: "1rem",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "0.75rem",
            flexWrap: "wrap",
          }}
        >
          <span className="mono sm">Total: {inr(totalAllocated)}</span>
          <button
            type="button"
            className="btn sm"
            disabled={busy || locked || drafts.length === 0}
            onClick={() => onReplan(drafts)}
          >
            {busy ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
            Replan Around Custom Budget
          </button>
        </div>

        {locked && (
          <p className="muted sm" style={{ marginTop: "0.75rem" }}>
            Budget is fixed after approval. Undo approval to make changes or get a new plan.
          </p>
        )}
      </div>
    </div>
  );
}

function Checklist({
  plan,
  done,
  setDone,
  locked,
}: {
  plan: Plan;
  done: Record<string, boolean>;
  setDone: (d: Record<string, boolean>) => void;
  locked: boolean;
}) {
  const c = plan.workhorse.checklist;
  const n = c.filter((x) => done[x.task]).length;

  return (
    <div className="card reveal">
      <h3>Event Checklist</h3>
      <div className="track big">
        <i style={{ width: `${(n / c.length) * 100}%`, background: "var(--lime)" }} />
      </div>
      <p className="mono sm">
        {n}/{c.length} complete
      </p>
      {(["preparation", "event_day", "post_event"] as const).map((ph) => (
        <div key={ph}>
          <h4>{ph.replace("_", "-")}</h4>
          {c
            .filter((x) => x.phase === ph)
            .map((x) => (
              <label key={x.task} className={`chk ${done[x.task] ? "done" : ""}`}>
                <input
                  type="checkbox"
                  checked={!!done[x.task]}
                  onChange={() => setDone({ ...done, [x.task]: !done[x.task] })}
                />
                <span>{x.task}</span>
                <small className="mono">{x.due}</small>
                <span className={`chip pr-${x.priority}`}>{x.priority}</span>
              </label>
            ))}
        </div>
      ))}
      {locked && (
        <p className="muted sm" style={{ marginTop: "0.75rem" }}>
          Checklist items are fixed after approval (you can still check them off). Undo approval to make changes or get a new plan.
        </p>
      )}
    </div>
  );
}

function Audit({ plan }: { plan: Plan }) {
  const da = plan.devils_advocate;
  const v = plan.validation;

  return (
    <div className="reveal">
      <RiskBar plan={plan} />
      <div className="card" style={{ marginTop: "0.75rem" }}>
        <RiskIndexExplainer />
      </div>
      <div className="card" style={{ marginTop: "1rem" }}>
        <h3>Devil&apos;s Advocate Audit Report</h3>
        <p>{da.revision_summary || "The audit is still running."}</p>
        <p className="mono sm">
          budget {v.budget_valid ? "valid" : "INVALID"} | schedule {v.schedule_valid ? "valid" : "INVALID"} | duration{" "}
          {v.duration_valid ? "valid" : "INVALID"} | critical open: {v.critical_issues}
        </p>
        {da.issues.length === 0 && <p className="muted">No issues recorded yet.</p>}
        {da.issues.map((i) => (
          <div key={i.id} className="issue">
            <div>
              <span className={`chip sev-${i.severity}`}>{i.severity}</span>{" "}
              <span className="chip">{i.source === "validator" ? "code check" : "advocate"}</span>{" "}
              <span className="mono sm">round {i.round}</span>{" "}
              <span className={`chip ${i.resolved ? "approved" : "open"}`}>
                {i.resolved ? "resolved" : "open"}
              </span>
            </div>
            <b>{i.issue}</b>
            <div className="muted sm">Evidence: {i.evidence || "n/a"}</div>
            <div className="sm">Fix: {i.fix || "n/a"}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function FinalPlanModal({
  plan,
  version,
  history,
  done,
  isApproved,
  onClose,
}: {
  plan: Plan;
  version: number;
  history: VersionEntry[];
  done: Record<string, boolean>;
  isApproved: boolean;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const r = plan.war_room.risk_history;
  const cur = r[r.length - 1];
  const statusLabel = isApproved ? "approved" : plan.final_plan.status;

  const buildPlainText = () => {
    const lines: string[] = [
      `# ${plan.event.name} — Final Event Plan (v${version})`,
      `Type: ${plan.event.type} | Date: ${plan.event.date} | Guests: ${plan.event.guests} | Duration: ${plan.event.duration_hours}h`,
      `Budget Cap: ${inr(plan.event.budget)} | Allocated: ${inr(plan.validation.budget_total)} | Remaining: ${inr(plan.validation.remaining_budget)}`,
      `Risk Index: ${cur ? `${cur.score} (${cur.label})` : "N/A"} | Status: ${statusLabel}`,
      history.length > 1 ? `Iteration History: ${history.map((h) => `v${h.version} (${h.score})`).join(" -> ")}` : "",
      "",
      "## Objective",
      plan.mastermind.objective || "N/A",
      "",
      "## Schedule",
      ...plan.workhorse.schedule.map((s) => `- ${s.start}–${s.end}: ${s.activity} (${s.owner})`),
      "",
      "## Budget Breakdown",
      ...plan.workhorse.budget.map((b) => `- ${b.category}: ${inr(b.amount)}${b.note ? ` — ${b.note}` : ""}`),
      "",
      "## Checklist",
      ...plan.workhorse.checklist.map((c) => `- [${done[c.task] ? "x" : " "}] (${c.phase}) ${c.task}${c.due ? ` [${c.due}]` : ""}`),
    ];
    if (plan.devils_advocate.revision_summary) {
      lines.push("", "## Audit & Revisions", plan.devils_advocate.revision_summary);
    }
    return lines.filter(Boolean).join("\n");
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Final Event Plan"
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(23, 25, 35, 0.55)",
        display: "grid",
        placeItems: "center",
        padding: "1rem",
        zIndex: 50,
      }}
    >
      <div
        className="card"
        style={{
          width: "min(780px, 100%)",
          maxHeight: "86vh",
          overflowY: "auto",
          background: "#fff",
          color: "#171923",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: "1rem",
            marginBottom: "1rem",
          }}
        >
          <div>
            <span className="chip">
              Final Blueprint · v{version} · {statusLabel}
            </span>
            <h2 style={{ margin: "0.4rem 0 0.2rem" }}>{plan.event.name}</h2>
            <p className="muted sm" style={{ margin: 0 }}>
              {plan.event.type} · {plan.event.date} · {plan.event.guests} guests · Risk Index:{" "}
              <b>{cur ? `${cur.score} (${cur.label})` : "N/A"}</b>
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button type="button" className="btn sm" onClick={handleCopy}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? "Copied" : "Copy plan"}
            </button>
            <button type="button" className="btn sm" onClick={onClose} aria-label="Close">
              <X size={14} />
            </button>
          </div>
        </div>

        <p>{plan.final_plan.summary || plan.mastermind.objective}</p>

        <h4>Schedule</h4>
        <ul>
          {plan.workhorse.schedule.map((s, idx) => (
            <li key={idx}>
              <span className="mono">
                {s.start}–{s.end}
              </span>{" "}
              — <b>{s.activity}</b> ({s.owner})
            </li>
          ))}
        </ul>

        <h4>
          Budget ({inr(plan.validation.budget_total)} / {inr(plan.event.budget)})
        </h4>
        <ul>
          {plan.workhorse.budget.map((b, idx) => (
            <li key={idx}>
              <b>{b.category}:</b> <span className="mono">{inr(b.amount)}</span>
              {b.note ? ` — ${b.note}` : ""}
            </li>
          ))}
        </ul>

        <h4>Checklist</h4>
        <ul>
          {plan.workhorse.checklist.map((c, idx) => (
            <li key={idx}>
              {done[c.task] ? "✓ " : "• "}
              {c.task} {c.due ? <span className="mono sm">({c.due})</span> : null}
            </li>
          ))}
        </ul>

        {plan.devils_advocate.revision_summary && (
          <>
            <h4>Audit &amp; Resolution Summary</h4>
            <p className="muted sm">{plan.devils_advocate.revision_summary}</p>
          </>
        )}
      </div>
    </div>
  );
}