"use client";
import { useEffect, useRef } from "react";
import { ArrowRight, Brain, CalendarCheck2, CheckCircle2, Hammer, ShieldAlert, Sparkles } from "lucide-react";
import { PRESETS } from "@/lib/presets";
import { useReveal } from "@/lib/useReveal";
import { inr } from "@/lib/validate";

const AGENTS = [
  {
    Icon: Brain,
    name: "Mastermind",
    role: "Strategic Planner",
    c: "var(--violet)",
    txt: "Reads your brief, breaks it into prioritised tasks and decides who does what.",
    detail: "Sets hard constraints (INR cap, headcount, duration, venue) and explicit assumptions before execution starts.",
  },
  {
    Icon: Hammer,
    name: "Workhorse",
    role: "Execution Specialist",
    c: "var(--amber)",
    txt: "Writes the schedule, splits the budget and builds the checklist.",
    detail: "Scales food, crew ratios, setup/teardown buffers, and phased to-dos to your exact event brief.",
  },
  {
    Icon: ShieldAlert,
    name: "Devil's Advocate",
    role: "Independent Auditor",
    c: "var(--pink)",
    txt: "Hunts overspend, clashes and gaps. Rejects weak work and sends it back.",
    detail: "Pairs deterministic rule checks with adversarial audits, then revises in a second pass.",
  },
];

const FLOW = [
  "You enter the brief",
  "Mastermind plans the tasks",
  "Workhorse builds the plan",
  "Advocate attacks it",
  "One revision, then code verifies",
];

const WHAT_YOU_CAN_DO = [
  {
    title: "Watch the live War Room",
    desc: "Inspect every agent and task node, see why issues were flagged, and track the 0–100 Event Risk Index across rounds.",
  },
  {
    title: "Edit budget & add categories",
    desc: "Adjust INR amounts, add custom categories or notes, see live chart shares, and replan around your numbers.",
  },
  {
    title: "Compare versions & approve",
    desc: "Switch between saved plan snapshots, approve yourself or undo approval to edit, check off tasks, and copy your final plan.",
  },
];

const EVENT_BENEFITS = [
  "Catches overlapping slots, rushed setup windows, and schedule mismatches early",
  "Keeps INR spending transparent with category totals and contingency tracking",
  "Gives every task an owner, phase, and due window so nothing slips on event day",
];

export default function Landing({ onStart, onPreset }: { onStart: () => void; onPreset: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useReveal(ref, 0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const cards = Array.from(el.querySelectorAll<HTMLElement>(".card-pop"));
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    cards.forEach((card, idx) => {
      card.style.transitionDelay = `${Math.min(idx * 60, 240)}ms`;
      obs.observe(card);
    });
    return () => obs.disconnect();
  }, []);

  return (
    <div ref={ref} className="landing-page">
      <header className="wrap nav reveal">
        <b className="logo">TriAgent</b>
        <span className="sticker anim-float" style={{ background: "var(--lime)" }}>
          Three minds. One event-ready plan.
        </span>
      </header>

      <section className="wrap hero" style={{ position: "relative" }}>
        <div className="bento-hero-shell reveal">
          <div>
            <div className="hero-stickers" aria-hidden="true">
              <span className="sticker mini-sticker s-pink">Zero clashes</span>
              <span className="sticker mini-sticker s-amber">INR budget check</span>
            </div>
            <h1>Big events. Smaller chaos.</h1>
            <p className="lead">
              Tell us the budget, guests and date. Three AI agents plan it, build it and try to break it before you ever
              see it.
            </p>
            <div style={{ display: "flex", gap: "1.25rem", flexWrap: "wrap", alignItems: "center" }}>
              <button className="btn" onClick={onStart}>
                Build My Event Plan <ArrowRight size={18} />
              </button>
              <a href="#how-it-works" className="btn ghost" style={{ textDecoration: "none" }}>
                How it works
              </a>
            </div>
          </div>

          <div className="bento-side-stack">
            <div className="bento-tile dark-bento">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="bento-plus" style={{ color: "var(--lime)" }}>+</span>
                <span className="mono sm muted2">01 / 02 / 03</span>
              </div>

              <div className="bento-stage-strip" aria-hidden="true">
                <div className="bento-pill-icon p-violet">
                  <Brain size={18} color="#171923" />
                  <span className="mono sm">01 Plan</span>
                </div>
                <div className="bento-pill-icon p-amber">
                  <Hammer size={18} color="#171923" />
                  <span className="mono sm">02 Draft</span>
                </div>
                <div className="bento-pill-icon p-pink">
                  <ShieldAlert size={18} color="#171923" />
                  <span className="mono sm">03 Audit</span>
                </div>
              </div>

              <div>
                <b className="serif" style={{ fontSize: "1.35rem", display: "block" }}>
                  Plan · Draft · Audit
                </b>
                <p className="sm muted2" style={{ margin: "0.35rem 0 0" }}>
                  Mastermind scopes tasks, Workhorse builds timeline &amp; INR split, Devil&apos;s Advocate stress-tests.
                </p>
              </div>
            </div>

            <div className="bento-tile lime-bento" style={{ background: "var(--lime)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="bento-plus">+</span>
                <span className="mono sm" style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                  <Sparkles size={14} /> LIVE WAR ROOM
                </span>
              </div>
              <div style={{ marginTop: "0.6rem" }}>
                <b style={{ fontSize: "1.05rem", display: "block" }}>
                  Deterministic checks + custom budget replan
                </b>
                <span className="sm muted">Lock approved plans or undo anytime to tweak.</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="wrap reveal">
        <h2 className="h2">Start from a sample</h2>
        <div className="grid3">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              className="preset card-pop"
              style={{ background: p.color }}
              onClick={() => onPreset(p.id)}
            >
              <span className="serif big">{p.title}</span>
              <span className="mono">
                {inr(p.budget)} | {p.guests} guests
              </span>
            </button>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="wrap reveal">
        <h2 className="h2">Meet the trio</h2>
        <div className="grid3">
          {AGENTS.map(({ Icon, name, role, c, txt, detail }) => (
            <div key={name} className="agent-card dark card-pop">
              <div className="blob" style={{ background: c }}>
                <Icon size={30} color="#171923" />
              </div>
              <h3>{name}</h3>
              <span className="mono muted2">{role}</span>
              <p>{txt}</p>
              <p className="sm" style={{ marginTop: "0.4rem" }}>
                {detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="wrap reveal">
        <h2 className="h2">How a plan gets made</h2>
        <ol className="flow">
          {FLOW.map((f) => (
            <li key={f} className="card-pop">
              {f}
            </li>
          ))}
        </ol>
      </section>

      <section className="wrap reveal">
        <h2 className="h2">What you can do inside TriAgent</h2>
        <div className="grid3">
          {WHAT_YOU_CAN_DO.map((item) => (
            <div key={item.title} className="card card-pop feature-card">
              <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", marginBottom: "0.4rem" }}>
                <Sparkles size={17} />
                <b style={{ fontSize: "1.05rem" }}>{item.title}</b>
              </div>
              <p className="muted sm" style={{ margin: 0 }}>
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="wrap reveal" style={{ paddingBottom: "4rem" }}>
        <div className="card card-pop how-banner" style={{ marginTop: "2.2rem" }}>
          <div className="grid2" style={{ alignItems: "center", gap: "1.4rem" }}>
            <div>
              <span className="chip" style={{ background: "var(--lime)" }}>
                <CalendarCheck2 size={14} /> How it helps plan events
              </span>
              <h2 className="h2" style={{ marginTop: "0.5rem", marginBottom: "0.5rem", fontSize: "1.75rem" }}>
                Catch blind spots before you book or host
              </h2>
              <p className="muted" style={{ margin: 0 }}>
                Whether you are organizing a college fest, workshop, meetup, or community gathering, TriAgent turns a
                rough brief into a verified timeline, budget split, and action checklist.
              </p>
            </div>
            <ul className="outcome-list">
              {EVENT_BENEFITS.map((b) => (
                <li key={b}>
                  <CheckCircle2 size={18} />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}