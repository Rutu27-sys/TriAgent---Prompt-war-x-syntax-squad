"use client";
import { useRef, type Dispatch, type SetStateAction } from "react";
import { ArrowLeft, Sparkles } from "lucide-react";
import { EVENT_TYPES, type FormState } from "@/lib/presets";
import { useReveal } from "@/lib/useReveal";

interface Props { form: FormState; setForm: Dispatch<SetStateAction<FormState>>; errors: Record<string, string>; onSubmit: () => void; onBack: () => void }

export default function EventForm({ form, setForm, errors, onSubmit, onBack }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useReveal(ref, 0);
  const field = (k: keyof FormState, label: string, o: { type?: string; ph?: string; area?: boolean; req?: boolean } = {}) => (
    <label className="field">
      <span>{label}{o.req && " *"}</span>
      {o.area
        ? <textarea rows={2} value={form[k]} placeholder={o.ph} onChange={(e) => setForm({ ...form, [k]: e.target.value })} aria-invalid={!!errors[k]} />
        : <input type={o.type ?? "text"} value={form[k]} placeholder={o.ph} onChange={(e) => setForm({ ...form, [k]: e.target.value })} aria-invalid={!!errors[k]} />}
      {errors[k] && <em className="err" role="alert">{errors[k]}</em>}
    </label>
  );
  return (
    <div ref={ref} className="wrap formpage">
      <button className="btn ghost sm reveal" onClick={onBack}><ArrowLeft size={16} /> Back</button>
      <h1 className="reveal">Brief the agents</h1>
      <form className="card formgrid reveal" onSubmit={(e) => { e.preventDefault(); onSubmit(); }} noValidate>
        {field("name", "Event name", { req: true, ph: "e.g. Intro to AI Workshop" })}
        <label className="field"><span>Event type *</span>
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>{EVENT_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
          {errors.type && <em className="err">{errors.type}</em>}
        </label>
        {field("date", "Date", { type: "date", req: true })}
        {field("budget", "Budget (₹)", { type: "number", req: true, ph: "15000" })}
        {field("guests", "Guests", { type: "number", req: true, ph: "100" })}
        {field("duration_hours", "Duration (hours)", { type: "number", req: true, ph: "6" })}
        {field("venue", "Venue (optional)", { ph: "Seminar hall" })}
        {field("volunteers", "Volunteers (optional)", { type: "number", ph: "8" })}
        <div className="span2">{field("resources", "Available resources (optional)", { ph: "Projector, sound system, Wi-Fi" })}</div>
        <div className="span2">{field("constraints", "Additional constraints (optional)", { area: true, ph: "Vegetarian food only; finish before 6 PM" })}</div>
        <div className="span2"><button className="btn" type="submit"><Sparkles size={18} /> Run the three agents</button></div>
      </form>
    </div>
  );
}
