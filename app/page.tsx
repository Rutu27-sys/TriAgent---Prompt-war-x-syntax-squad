"use client";
import { useRef, useState } from "react";
import { EventInput, type CustomBudgetItem, type Plan } from "@/lib/schemas";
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
  const rid = useRef(0);

  async function run(body: Record<string, unknown>) {
    ctrl.current?.abort();
    ctrl.current = new AbortController();
    const id = ++rid.current;
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: ctrl.current.signal,
      });
      if (!res.ok || !res.body) {
        throw new Error((await res.json().catch(() => ({}))).error || `Request failed (${res.status})`);
      }
      const rd = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { done, value } = await rd.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const l of lines) {
          if (!l.trim()) continue;
          const m = JSON.parse(l);
          if (id !== rid.current) return;
          if (m.type === "plan") setPlan(m.plan);
          else if (m.type === "error") throw new Error(m.message);
        }
      }
    } catch (e) {
      if (id === rid.current && (e as Error).name !== "AbortError") {
        setError((e as Error).message || "Something went wrong.");
      }
    } finally {
      if (id === rid.current) setBusy(false);
    }
  }

  function launch(rerun: boolean, customBudget?: CustomBudgetItem[], finalizeClean = false): boolean {
    const r = EventInput.safeParse(form);
    if (!r.success) {
      const e: Record<string, string> = {};
      r.error.issues.forEach((i) => {
        e[String(i.path[0])] ??= i.message;
      });
      setErrors(e);
      return false;
    }
    const body: Record<string, unknown> = { ...r.data };
    if (customBudget && customBudget.length > 0) {
      body.custom_budget = customBudget;
    }
    if (finalizeClean) {
      body.finalize_clean = true;
    }
    if ((rerun || customBudget || finalizeClean) && plan && plan.stage === "done") {
      const h = plan.war_room.risk_history;
      const round = plan.war_room.current_round;
      body.rerun = {
        previous_score: h[h.length - 1]?.score ?? 0,
        open_issues: plan.devils_advocate.issues
          .filter((i) => !i.resolved && i.round === round)
          .map((i) => ({ severity: i.severity, category: i.category, issue: i.issue, fix: i.fix })),
        previous_plan: plan.workhorse,
      };
    }
    setErrors({});
    setError("");
    setPlan(null);
    setBusy(true);
    setView("dash");
    void run(body);
    return true;
  }

  const goHome = () => {
    rid.current++;
    ctrl.current?.abort();
    setBusy(false);
    setPlan(null);
    setError("");
    setErrors({});
    setView("landing");
  };

  if (view === "dash") {
    return (
      <Dashboard
        plan={plan}
        busy={busy}
        error={error}
        form={form}
        setForm={setForm}
        errors={errors}
        onHome={goHome}
        onBack={() => {
          rid.current++;
          ctrl.current?.abort();
          setBusy(false);
          setView("form");
        }}
        onRetry={() => {
          launch(false);
        }}
        onRerun={() => launch(true)}
        onBudgetReplan={(items) => {
          launch(true, items, false);
        }}
        onBuildFinalPlan={() => {
          launch(true, undefined, true);
        }}
      />
    );
  }

  if (view === "form") {
    return (
      <EventForm
        form={form}
        setForm={setForm}
        errors={errors}
        onSubmit={() => {
          launch(false);
        }}
        onBack={() => setView("landing")}
      />
    );
  }

  return (
    <Landing
      onStart={() => setView("form")}
      onPreset={(id) => {
        setForm(presetForm(id));
        setErrors({});
        setView("form");
      }}
    />
  );
}