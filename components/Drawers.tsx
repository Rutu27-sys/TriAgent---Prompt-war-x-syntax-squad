"use client";
import { useEffect, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { RefreshCw, X } from "lucide-react";
import type { Plan } from "@/lib/schemas";
import type { FormState } from "@/lib/presets";

const ORDER = ["critical", "high", "medium", "low"] as const;

function Shell({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="scrim" onClick={onClose}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="dhead"><h2 className="serif" style={{ fontSize: "1.8rem" }}>{title}</h2><button className="iconbtn" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        {children}
      </aside>
    </div>
  );
}

export function AttentionDrawer({ plan, onClose, onEdit, onRerun }: { plan: Plan; onClose: () => void; onEdit: () => void; onRerun: () => void }) {
  const v = plan.validation, h = plan.war_room.risk_history, cur = h[h.length - 1];
  const open = plan.devils_advocate.issues.filter((i) => !i.resolved && i.round === plan.war_room.current_round);
  const sort = (a: typeof open[number], b: typeof open[number]) => ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity);
  const block = open.filter((i) => i.severity !== "low").sort(sort), notes = open.filter((i) => i.severity === "low");
  const checks: [boolean, string][] = [[v.budget_valid, "Budget stays within your limit"], [v.schedule_valid, "No overlapping or invalid schedule blocks"], [v.duration_valid, "Schedule fits the event duration"], [v.critical_issues === 0, "No critical issues open"]];
  const stepName = (id: string) => plan.mastermind.steps.find((s) => s.id === id)?.title ?? id;
  return (
    <Shell title="Why this needs attention" onClose={onClose}>
      <p>A plan is approved only when every check below passes and no <b>critical</b> or <b>high</b> risk is open.{cur && <> Current Event Risk Index: <b className="mono">{cur.score}/100 ({cur.label})</b>.</>}</p>
      <ul className="checks">{checks.map(([ok, t]) => <li key={t}><span className={ok ? "pass" : "fail"}>{ok ? "Pass" : "Fail"}</span>{t}</li>)}</ul>
      <h3>Open risks ({block.length})</h3>
      {block.length === 0 && <p className="muted">No blocking risks remain.</p>}
      {block.map((i) => (
        <div key={i.id} className="risk-card">
          <div><span className={`chip sev-${i.severity}`}>{i.severity}</span> <span className="chip">{i.source === "validator" ? "code check" : "advocate"}</span> <span className="muted sm">Area: {stepName(i.step_id)}</span></div>
          <b>{i.issue}</b>
          <div className="sm"><b>Why it was flagged:</b> {i.evidence || "No evidence recorded."}</div>
          <div className="rec"><b>How to resolve:</b> {i.fix || "Re-run so the agents can rework this part."}</div>
        </div>
      ))}
      {notes.length > 0 && <><h4>Minor notes (don't block approval)</h4><ul>{notes.map((i) => <li key={i.id}>{i.issue}</li>)}</ul></>}
      <div className="dfoot">
        <button className="btn" onClick={onRerun}><RefreshCw size={16} /> Re-run to resolve</button>
        <button className="btn ghost" onClick={onEdit}>Edit inputs first</button>
      </div>
    </Shell>
  );
}

export function EditDrawer({ plan, form, setForm, errors, onClose, onRerun }: { plan: Plan; form: FormState; setForm: Dispatch<SetStateAction<FormState>>; errors: Record<string, string>; onClose: () => void; onRerun: () => void }) {
  const h = plan.war_room.risk_history, cur = h[h.length - 1];
  const f = (k: keyof FormState, label: string, o: { type?: string; area?: boolean; wide?: boolean } = {}) => (
    <label className="field" style={o.wide ? { gridColumn: "span 2" } : undefined}>
      <span>{label}</span>
      {o.area
        ? <textarea rows={3} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} aria-invalid={!!errors[k]} />
        : <input type={o.type ?? "text"} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} aria-invalid={!!errors[k]} />}
      {errors[k] && <em className="err" role="alert">{errors[k]}</em>}
    </label>
  );
  return (
    <Shell title="Edit & re-run" onClose={onClose}>
      <p className="muted">Change anything below. The agents keep your plan's core structure and rework only what is needed to reduce risk.{cur && <> Current risk: <b className="mono">{cur.score}</b>.</>}</p>
      <div className="formgrid">
        {f("name", "Event name", { wide: true })}
        {f("date", "Date", { type: "date" })}
        {f("budget", "Budget (₹)", { type: "number" })}
        {f("guests", "Guests", { type: "number" })}
        {f("duration_hours", "Duration (hours)", { type: "number" })}
        {f("volunteers", "Volunteers", { type: "number" })}
        {f("venue", "Venue")}
        {f("resources", "Resources", { wide: true })}
        {f("constraints", "Additional constraints", { area: true, wide: true })}
      </div>
      <div className="dfoot">
        <button className="btn" onClick={onRerun}><RefreshCw size={16} /> Re-run agents</button>
        <button className="btn ghost" onClick={onClose}>Cancel</button>
      </div>
    </Shell>
  );
}