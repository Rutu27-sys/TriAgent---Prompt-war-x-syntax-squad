"use client";
import { useRef } from "react";
import { ArrowRight, Brain, Hammer, ShieldAlert } from "lucide-react";
import { PRESETS } from "@/lib/presets";
import { useReveal } from "@/lib/useReveal";
import { inr } from "@/lib/validate";

const AGENTS = [
  { Icon: Brain, name: "Mastermind", role: "Strategic Planner", c: "var(--violet)", txt: "Reads your brief, breaks it into prioritised tasks and decides who does what." },
  { Icon: Hammer, name: "Workhorse", role: "Execution Specialist", c: "var(--amber)", txt: "Writes the schedule, splits the budget and builds the checklist." },
  { Icon: ShieldAlert, name: "Devil's Advocate", role: "Independent Auditor", c: "var(--pink)", txt: "Hunts overspend, clashes and gaps. Rejects weak work and sends it back." },
];
const FLOW = ["You enter the brief", "Mastermind plans the tasks", "Workhorse builds the plan", "Advocate attacks it", "One revision, then code verifies"];

export default function Landing({ onStart, onPreset }: { onStart: () => void; onPreset: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useReveal(ref, 0);
  return (
    <div ref={ref}>
      <header className="wrap nav reveal"><b className="logo">TriAgent</b><span className="sticker" style={{ background: "var(--lime)" }}>Three minds. One event-ready plan.</span></header>
      <section className="wrap hero">
        <h1 className="reveal">Big events. Smaller chaos.</h1>
        <p className="lead reveal">Tell us the budget, guests and date. Three AI agents plan it, build it and try to break it before you ever see it.</p>
        <div className="reveal"><button className="btn" onClick={onStart}>Build My Event Plan <ArrowRight size={18} /></button></div>
      </section>
      <section className="wrap reveal">
        <h2 className="h2">Start from a sample</h2>
        <div className="grid3">
          {PRESETS.map((p) => (
            <button key={p.id} className="preset" style={{ background: p.color }} onClick={() => onPreset(p.id)}>
              <span className="serif big">{p.title}</span>
              <span className="mono">{inr(p.budget)} | {p.guests} guests</span>
            </button>
          ))}
        </div>
      </section>
      <section className="wrap reveal">
        <h2 className="h2">Meet the trio</h2>
        <div className="grid3">
          {AGENTS.map(({ Icon, name, role, c, txt }) => (
            <div key={name} className="agent-card dark"><div className="blob" style={{ background: c }}><Icon size={30} color="#171923" /></div><h3>{name}</h3><span className="mono muted2">{role}</span><p>{txt}</p></div>
          ))}
        </div>
      </section>
      <section className="wrap reveal" style={{ paddingBottom: "4rem" }}>
        <h2 className="h2">How a plan gets made</h2>
        <ol className="flow">{FLOW.map((f) => <li key={f}>{f}</li>)}</ol>
      </section>
    </div>
  );
}
