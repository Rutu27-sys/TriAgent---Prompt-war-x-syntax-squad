"use client";
import { useRef, useState } from "react";
import { EventInput, type Plan } from "@/lib/schemas";
import { blankForm, presetForm, type FormState } from "@/lib/presets";
import Landing from "@/components/Landing";
import EventForm from "@/components/EventForm";
import Dashboard from "@/components/Dashboard";

export default function Page() {
  const [view, setView] = useState<"landing" | "form" | "dash">("landing");
  const [form, setForm] = useState<FormState>(blankForm());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ctrl = useRef<AbortController | null>(null);

  async function generate() {
    const r = EventInput.safeParse(form);
    if (!r.success) {
      const e: Record<string, string> = {};
      r.error.issues.forEach((i) => { e[String(i.path[0])] ??= i.message; });
      setErrors(e); return;
    }
    setErrors({}); setError(""); setPlan(null); setBusy(true); setView("dash");
    ctrl.current?.abort(); ctrl.current = new AbortController();
    try {
      const res = await fetch("/api/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(r.data), signal: ctrl.current.signal });
      if (!res.ok || !res.body) throw new Error((await res.json().catch(() => ({}))).error || `Request failed (${res.status})`);
      const rd = res.body.getReader(), dec = new TextDecoder(); let buf = "";
      for (;;) {
        const { done, value } = await rd.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n"); buf = lines.pop() ?? "";
        for (const l of lines) {
          if (!l.trim()) continue;
          const m = JSON.parse(l);
          if (m.type === "plan") setPlan(m.plan); else if (m.type === "error") throw new Error(m.message);
        }
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError((e as Error).message || "Something went wrong.");
    } finally { setBusy(false); }
  }

  if (view === "dash") return <Dashboard plan={plan} busy={busy} error={error} onBack={() => { ctrl.current?.abort(); setBusy(false); setView("form"); }} onRetry={generate} />;
  if (view === "form") return <EventForm form={form} setForm={setForm} errors={errors} onSubmit={generate} onBack={() => setView("landing")} />;
  return <Landing onStart={() => setView("form")} onPreset={(id) => { setForm(presetForm(id)); setErrors({}); setView("form"); }} />;
}
