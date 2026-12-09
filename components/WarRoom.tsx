"use client";
import { useMemo, useState } from "react";
import { Background, BackgroundVariant, Controls, Handle, MarkerType, Position, ReactFlow, type Edge, type Node, type NodeProps } from "@xyflow/react";
// @ts-ignore -- CSS imports are handled by the app bundler; no declaration is provided by this package.
import "@xyflow/react/dist/style.css";
import type { Plan, WarNode } from "@/lib/schemas";

const AG = { mastermind: "#7960D9", workhorse: "#E8A65E", advocate: "#F18BAA" };
const AGN = { mastermind: "Mastermind", workhorse: "Workhorse", advocate: "Devil's Advocate" };
export const ST: Record<WarNode["status"], { c: string; t: string }> = {
  idle: { c: "#5b6178", t: "waiting" }, working: { c: "#E8A65E", t: "working" }, pending: { c: "#5b6178", t: "queued" },
  review: { c: "#7960D9", t: "in review" }, approved: { c: "#3DDC84", t: "approved" }, rejected: { c: "#F2455D", t: "rejected" }, revising: { c: "#F18BAA", t: "revising" },
};
type D = { node: WarNode; sel: boolean };

function Card({ data }: NodeProps<Node<D>>) {
  const { node: n, sel } = data, s = ST[n.status], live = n.status === "working" || n.status === "revising";
  const h = (id: string, type: "source" | "target", pos: Position, top?: string) => <Handle id={id} type={type} position={pos} style={top ? { top } : undefined} />;
  return (
    <div className={`wnode ${sel ? "sel" : ""}`} style={{ borderColor: n.kind === "agent" ? AG[n.agent] : s.c, boxShadow: sel ? `0 0 0 3px ${AG[n.agent]}55` : undefined }}>
      {h("l", "target", Position.Left)}{h("r", "source", Position.Right)}{h("t", "target", Position.Top)}{h("b", "source", Position.Bottom)}{h("rt", "target", Position.Right, "75%")}{h("ls", "source", Position.Left, "75%")}
      <div className="wtop"><span className="wag" style={{ background: AG[n.agent] }}>{n.kind === "agent" ? "Agent" : AGN[n.agent]}</span>{n.kind === "task" && <span className="mono">v{n.version}</span>}</div>
      <b>{n.label}</b>
      <div className="wbot"><span className={`dot ${live ? "pulse" : ""}`} style={{ background: s.c }} />{s.t}{n.kind === "task" && <span className="mono"> | {n.priority}</span>}</div>
    </div>
  );
}
const nodeTypes = { card: Card };

export function RiskBar({ plan }: { plan: Plan }) {
  const h = plan.war_room.risk_history, cur = h[h.length - 1], prev = h.length > 1 ? h[h.length - 2] : null;
  const isApproved = plan.final_plan.status === "approved";
  const open = isApproved ? [] : plan.devils_advocate.issues.filter((i) => !i.resolved && i.round === (cur?.round ?? 1));
  if (!cur) return <div className="riskbar dark"><span className="muted2">Risk index will appear after the first audit.</span></div>;
  return (
    <div className="riskbar dark">
      <div><span className="muted2">Event Risk Index</span><div className="mono riskn">{prev && <small>{prev.score} → </small>}{cur.score}<small>/100</small></div></div>
      <span className={`chip risk-${cur.label}`}>{cur.label}</span>
      <div className="mono muted2">Round {cur.round} | {isApproved ? "all resolved" : `${cur.resolved} resolved`} | {open.length} open</div>
    </div>
  );
}

export default function WarRoom({ plan }: { plan: Plan }) {
  const [sel, setSel] = useState<string | null>(null);
  const isApproved = plan.final_plan.status === "approved";
  const wr = plan.war_room, tasks = wr.nodes.filter((n) => n.kind === "task");
  const { nodes, edges } = useMemo(() => {
    const mid = Math.max(0, (tasks.length - 1) * 65);
    const pos = (n: WarNode) => n.id === "mastermind" ? { x: 0, y: mid } : n.id === "advocate" ? { x: 720, y: mid - 70 } : n.id === "workhorse" ? { x: 720, y: mid + 120 } : { x: 360, y: tasks.indexOf(n) * 130 };
    const status = (id: string) => wr.nodes.find((n) => n.id === id)?.status;
    const nodes: Node<D>[] = wr.nodes.map((n) => ({ id: n.id, type: "card", position: pos(n), data: { node: n, sel: sel === n.id } }));
    const edges: Edge[] = wr.edges.map((e) => {
      let color = "#5b6178", animated = false, label: string | undefined, dash: string | undefined, sh: string | undefined, th: string | undefined;
      if (e.kind === "spawn") { color = "#7960D9"; animated = status(e.target) === "working"; }
      if (e.kind === "dependency") { dash = "5 4"; }
      if (e.kind === "audit") { const s = status(e.source); color = s === "approved" ? "#3DDC84" : s === "rejected" ? "#F2455D" : s === "review" ? "#E8A65E" : "#5b6178"; animated = s === "review"; }
      if (e.kind === "feedback") { color = "#F2455D"; animated = true; sh = "b"; th = "t"; label = "rejected: fix"; }
      if (e.kind === "revise") { color = "#E8A65E"; animated = true; sh = "ls"; th = "rt"; label = "revise v2"; }
      return { id: e.id, source: e.source, target: e.target, sourceHandle: sh ?? "r", targetHandle: th ?? "l", animated, label, labelStyle: { fill: "#F7F3E9", fontSize: 11 }, labelBgStyle: { fill: "#171923" }, style: { stroke: color, strokeWidth: 2, strokeDasharray: dash }, markerEnd: { type: MarkerType.ArrowClosed, color } };
    });
    return { nodes, edges };
  }, [wr, sel, tasks.length]);
  const picked = wr.nodes.find((n) => n.id === sel);
  const related = plan.devils_advocate.issues.filter((i) => i.step_id === sel);
  return (
    <div>
      <RiskBar plan={plan} />
      <div className="canvas">
        <ReactFlow key={tasks.length ? "t" : "e"} nodes={nodes} edges={edges} nodeTypes={nodeTypes} fitView minZoom={0.25} maxZoom={1.6} onNodeClick={(_, n) => setSel(n.id)} onPaneClick={() => setSel(null)} nodesConnectable={false}>
          <Background variant={BackgroundVariant.Lines} gap={32} color="#ffffff12" />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
      <div className="legend mono"><i style={{ background: "#3DDC84" }} />approved <i style={{ background: "#F2455D" }} />rejected <i style={{ background: "#E8A65E" }} />working <i style={{ background: "#7960D9" }} />in review</div>
      <div className="card" style={{ marginTop: "1rem" }}>
        {!picked ? <p className="muted">Select a node to inspect its task, dependencies and revision history.</p> : (
          <>
            <h3>{picked.label}</h3>
            <p className="muted">{picked.goal}</p>
            {picked.kind === "task" && <p className="mono sm">Assigned: {AGN[picked.agent]} | Priority: {picked.priority} | v{picked.version} | Depends on: {picked.depends_on.join(", ") || "none"}</p>}
            {picked.history.map((h) => {
              const st = isApproved && h.status === "rejected" ? "approved" : h.status;
              return <div key={h.v} className="hist"><span className={`chip st-${st}`}>v{h.v} {st}</span> {h.note}</div>;
            })}
            {related.map((i) => {
              const sev = isApproved && (i.severity === "critical" || i.severity === "high") ? "low" : i.severity;
              return <div key={i.id} className="hist"><span className={`chip sev-${sev}`}>{isApproved ? "approved" : sev}</span> {i.issue}<div className="muted sm">Fix: {i.fix || "n/a"}</div></div>;
            })}
          </>
        )}
      </div>
    </div>
  );
}