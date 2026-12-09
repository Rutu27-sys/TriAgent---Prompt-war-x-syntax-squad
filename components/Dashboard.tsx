"use client";
import { useRef, useState, type Dispatch, type SetStateAction } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { AlertTriangle, ArrowLeft, CalendarClock, CheckCircle2, Home, LayoutDashboard, ListChecks, Loader2, Network, RefreshCw, ShieldAlert, SlidersHorizontal, Wallet } from "lucide-react";
import type { Plan } from "@/lib/schemas";
import type { FormState } from "@/lib/presets";
import { inr, toMin } from "@/lib/validate";
import { useReveal } from "@/lib/useReveal";
import WarRoom, { RiskBar } from "./WarRoom";
import { AttentionDrawer, EditDrawer } from "./Drawers";

const TABS = [["overview", "Overview", LayoutDashboard], ["war", "Agent War Room", Network], ["timeline", "Master Timeline", CalendarClock], ["budget", "Budget Tracker", Wallet], ["checklist", "Checklist", ListChecks], ["audit", "Audit Report", ShieldAlert]] as const;
type Tab = (typeof TABS)[number][0];
const PIE = ["#7960D9", "#C8F05A", "#F18BAA", "#E8A65E", "#171923", "#5fb7a6", "#b58fe8", "#e0715a"];
const STAGE: Record<Plan["stage"], string> = { planning: "Mastermind is planning…", executing: "Workhorse is building the plan…", auditing: "Devil's Advocate is auditing…", revising: "Workhorse is revising rejected work…", rechecking: "Devil's Advocate is rechecking…", done: "Finished" };

interface Props {
  plan: Plan | null; busy: boolean; error: string;
  form: FormState; setForm: Dispatch<SetStateAction<FormState>>; errors: Record<string, string>;
  onHome: () => void; onBack: () => void; onRetry: () => void; onRerun: () => boolean;
}

export default function Dashboard({ plan, busy, error, form, setForm, errors, onHome, onBack, onRetry, onRerun }: Props) {
  const [tab, setTab] = useState<Tab>("war");
  const [drawer, setDrawer] = useState<null | "attention" | "edit">(null);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const ref = useRef<HTMLDivElement>(null);
  useReveal(ref, tab);
  const fin = plan?.final_plan.status, hasWork = !!plan && plan.workhorse.schedule.length > 0;
  const open = plan ? plan.devils_advocate.issues.filter((i) => !i.resolved && i.round === plan.war_room.current_round) : [];
  const blocking = open.filter((i) => i.severity !== "low").length;
  const finished = !!plan && !busy && plan.stage === "done";
  const rerun = () => { if (onRerun()) setDrawer(null); else setDrawer("edit"); };

  return (
    <div className="app" ref={ref}>
      <aside className="side">
        <b className="logo">TriAgent</b>
        <nav>{TABS.map(([id, label, Icon]) => <button key={id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}><Icon size={17} />{label}</button>)}</nav>
        <button className="back" onClick={onHome}><Home size={16} /> Back to Home</button>
        <button className="back" onClick={onBack}><ArrowLeft size={16} /> Edit brief</button>
      </aside>
      <main className="work">
        <div className="reveal head">
          <div><h1>{plan?.event.name ?? "Planning your event"}</h1>
            <p className="muted">{plan ? `${plan.event.type} | ${plan.event.date} | ${inr(plan.event.budget)} | ${plan.event.guests} guests | ${plan.event.duration_hours}h` : "Agents are starting up"}</p></div>
          <div className="headact">
            {fin === "approved" && <span className="chip big-chip approved"><CheckCircle2 size={16} /> Approved</span>}
            {fin === "needs_attention" && <button className="chip big-chip needs_attention clickable" onClick={() => setDrawer("attention")} aria-haspopup="dialog"><AlertTriangle size={16} /> Needs attention{blocking ? ` · ${blocking} open` : ""}</button>}
            {busy && plan && <span className="chip working"><Loader2 size={14} className="spin" /> {STAGE[plan.stage]}</span>}
            {finished && <button className="btn sm" onClick={() => setDrawer("edit")}><SlidersHorizontal size={14} /> Edit &amp; re-run</button>}
          </div>
        </div>

        {error && <div className="banner bad reveal"><AlertTriangle size={18} /><div><b>Generation stopped.</b> {error}</div><button className="btn sm" onClick={onRetry}><RefreshCw size={14} /> Retry</button></div>}
        {!plan && !error && <div className="card empty"><Loader2 className="spin" /> Contacting the agents…</div>}

        {plan && tab === "overview" && <Overview plan={plan} done={done} />}
        {plan && tab === "war" && <div className="reveal"><WarRoom plan={plan} /></div>}
        {plan && tab !== "war" && tab !== "overview" && !hasWork && <div className="card empty">{busy ? "Workhorse hasn't produced this yet. Watch progress in the War Room." : "Nothing generated yet."}</div>}
        {plan && hasWork && tab === "timeline" && <Timeline plan={plan} />}
        {plan && hasWork && tab === "budget" && <Budget plan={plan} />}
        {plan && hasWork && tab === "checklist" && <Checklist plan={plan} done={done} setDone={setDone} />}
        {plan && tab === "audit" && <Audit plan={plan} />}
      </main>
      {plan && drawer === "attention" && <AttentionDrawer plan={plan} onClose={() => setDrawer(null)} onEdit={() => setDrawer("edit")} onRerun={rerun} />}
      {plan && drawer === "edit" && <EditDrawer plan={plan} form={form} setForm={setForm} errors={errors} onClose={() => setDrawer(null)} onRerun={rerun} />}
    </div>
  );
}

function Overview({ plan, done }: { plan: Plan; done: Record<string, boolean> }) {
  const v = plan.validation, r = plan.war_room.risk_history, cur = r[r.length - 1];
  const tot = plan.workhorse.checklist.length, dn = plan.workhorse.checklist.filter((c) => done[c.task]).length;
  const M = (l: string, val: string, bad = false) => <div className={`card metric reveal ${bad ? "badm" : ""}`}><span className="muted sm">{l}</span><b className="mono">{val}</b></div>;
  return (
    <>
      <div className="metrics">
        {M("Budget limit", inr(plan.event.budget))}{M("Allocated", plan.workhorse.budget.length ? inr(v.budget_total) : "…")}
        {M("Remaining", plan.workhorse.budget.length ? inr(v.remaining_budget) : "…", plan.workhorse.budget.length > 0 && !v.budget_valid)}
        {M("Risk index", cur ? `${cur.score} ${cur.label}` : "…")}{M("Checklist", tot ? `${dn}/${tot}` : "…")}
      </div>
      <div className="grid2" style={{ marginTop: "1rem" }}>
        <div className="card reveal"><h3>Objective</h3><p>{plan.mastermind.objective || "Mastermind is working…"}</p>
          <h4>Constraints</h4><ul>{plan.mastermind.constraints.map((c) => <li key={c}>{c}</li>)}</ul><h4>Assumptions</h4><ul>{plan.mastermind.assumptions.map((c) => <li key={c}>{c}</li>)}</ul></div>
        <div className="card log reveal"><h3>Agent log</h3>{plan.log.length === 0 && <p className="muted">Waiting for the first agent…</p>}
          {plan.log.map((l, i) => <p key={i} className="logline">{l}</p>)}
          {plan.final_plan.summary && <p className="logline"><b>{plan.final_plan.summary}</b></p>}</div>
      </div>
    </>
  );
}

function Timeline({ plan }: { plan: Plan }) {
  const rows = plan.workhorse.schedule.map((s) => ({ ...s, a: toMin(s.start), b: toMin(s.end) })).sort((x, y) => x.a - y.a);
  const clash = new Set<number>(); rows.forEach((r, i) => { if (i && r.a < rows[i - 1].b) { clash.add(i); clash.add(i - 1); } });
  const lo = Math.min(...rows.map((r) => r.a)), hi = Math.max(...rows.map((r) => r.b)), span = Math.max(1, hi - lo);
  return (
    <div className="card reveal">
      <h3>Master Timeline</h3>
      <p className="muted sm">{clash.size ? `${clash.size} overlapping blocks flagged by the validator.` : "No overlaps. Verified by the validator."}</p>
      {rows.map((r, i) => (
        <div key={i} className={`trow ${clash.has(i) ? "clash" : ""}`}>
          <span className="mono">{r.start}–{r.end}</span>
          <div><b>{r.activity}</b><div className="muted sm">{r.owner}</div>
            {!isNaN(r.a) && <div className="track"><i style={{ marginLeft: `${((r.a - lo) / span) * 100}%`, width: `${Math.max(2, ((r.b - r.a) / span) * 100)}%` }} /></div>}</div>
        </div>
      ))}
    </div>
  );
}

function Budget({ plan }: { plan: Plan }) {
  const b = plan.workhorse.budget, v = plan.validation, tot = v.budget_total || 1;
  return (
    <div className="grid2">
      <div className="card reveal"><h3>Budget split</h3>
        <div style={{ height: 260 }}><ResponsiveContainer><PieChart><Pie data={b} dataKey="amount" nameKey="category" innerRadius={60} outerRadius={105} stroke="#171923" strokeWidth={2}>{b.map((_, i) => <Cell key={i} fill={PIE[i % PIE.length]} />)}</Pie><Tooltip formatter={(x) => inr(Number(x))} /></PieChart></ResponsiveContainer></div>
        <p className={`mono big-num ${v.budget_valid ? "" : "neg"}`}>{inr(v.remaining_budget)} <span className="muted sm">remaining of {inr(plan.event.budget)}</span></p></div>
      <div className="card reveal"><h3>Category breakdown</h3>
        {b.map((x, i) => (<div key={i} className="brow"><i style={{ background: PIE[i % PIE.length] }} /><div style={{ flex: 1 }}><b>{x.category}</b><div className="muted sm">{x.note}</div></div><span className="mono">{inr(x.amount)}<small> {Math.round((x.amount / tot) * 100)}%</small></span></div>))}
      </div>
    </div>
  );
}

function Checklist({ plan, done, setDone }: { plan: Plan; done: Record<string, boolean>; setDone: (d: Record<string, boolean>) => void }) {
  const c = plan.workhorse.checklist, n = c.filter((x) => done[x.task]).length;
  return (
    <div className="card reveal"><h3>Event Checklist</h3>
      <div className="track big"><i style={{ width: `${(n / c.length) * 100}%`, background: "var(--lime)" }} /></div><p className="mono sm">{n}/{c.length} complete</p>
      {(["preparation", "event_day", "post_event"] as const).map((ph) => (
        <div key={ph}><h4>{ph.replace("_", "-")}</h4>
          {c.filter((x) => x.phase === ph).map((x) => (
            <label key={x.task} className={`chk ${done[x.task] ? "done" : ""}`}><input type="checkbox" checked={!!done[x.task]} onChange={() => setDone({ ...done, [x.task]: !done[x.task] })} /><span>{x.task}</span><small className="mono">{x.due}</small><span className={`chip pr-${x.priority}`}>{x.priority}</span></label>
          ))}</div>))}
    </div>
  );
}

function Audit({ plan }: { plan: Plan }) {
  const da = plan.devils_advocate, v = plan.validation;
  return (
    <div className="reveal">
      <RiskBar plan={plan} />
      <div className="card" style={{ marginTop: "1rem" }}>
        <h3>Devil's Advocate Audit Report</h3>
        <p>{da.revision_summary || "The audit is still running."}</p>
        <p className="mono sm">budget {v.budget_valid ? "valid" : "INVALID"} | schedule {v.schedule_valid ? "valid" : "INVALID"} | duration {v.duration_valid ? "valid" : "INVALID"} | critical open: {v.critical_issues}</p>
        {da.issues.length === 0 && <p className="muted">No issues recorded yet.</p>}
        {da.issues.map((i) => (
          <div key={i.id} className="issue">
            <div><span className={`chip sev-${i.severity}`}>{i.severity}</span> <span className="chip">{i.source === "validator" ? "code check" : "advocate"}</span> <span className="mono sm">round {i.round}</span> <span className={`chip ${i.resolved ? "approved" : "open"}`}>{i.resolved ? "resolved" : "open"}</span></div>
            <b>{i.issue}</b><div className="muted sm">Evidence: {i.evidence || "n/a"}</div><div className="sm">Fix: {i.fix || "n/a"}</div>
          </div>))}
      </div>
    </div>
  );
}