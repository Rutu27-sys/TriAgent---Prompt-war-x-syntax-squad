import type { Issue, Mastermind, Stage, WarEdge, WarNode } from "./schemas";

const ORDER: Stage[] = ["planning", "executing", "auditing", "revising", "rechecking", "done"];
const hard = (is: Issue[] | null, id: string) => (is ?? []).filter((i) => i.step_id === id && i.severity !== "low");

/** Derives the War Room graph purely from real orchestration state. */
export function buildWarRoom(mm: Mastermind | null, r1: Issue[] | null, r2: Issue[] | null, stage: Stage) {
  const idx = ORDER.indexOf(stage);
  const agent = (id: WarNode["agent"], label: string, goal: string, busy: Stage[], first: number): WarNode => ({
    id, kind: "agent", agent: id, label, goal, priority: "high", version: 1, depends_on: [], history: [],
    status: busy.includes(stage) ? "working" : idx > first ? "approved" : "idle",
  });
  const nodes: WarNode[] = [
    agent("mastermind", "Mastermind", "Plans and assigns tasks", ["planning"], 0),
    agent("workhorse", "Workhorse", "Builds and revises the plan", ["executing", "revising"], 1),
    agent("advocate", "Devil's Advocate", "Audits and rejects weak work", ["auditing", "rechecking"], 2),
  ];
  const edges: WarEdge[] = [];
  for (const s of mm?.steps ?? []) {
    const h1 = hard(r1, s.id), h2 = hard(r2, s.id), rej = h1.length > 0;
    let status: WarNode["status"] = "pending", version = 1;
    if (stage === "executing") status = "working";
    else if (stage === "auditing") status = "review";
    else if (r1 && !rej) status = "approved";
    else if (r1 && rej) {
      version = 2;
      status = stage === "revising" ? "revising" : stage === "rechecking" ? "review" : h2.length ? "rejected" : "approved";
    }
    const history: WarNode["history"] = [];
    if (r1) history.push({ v: 1, status: rej ? "rejected" : "approved", note: rej ? `${h1[0].issue} — ${h1[0].evidence}` : "Passed audit" });
    if (rej && r2) history.push({ v: 2, status: h2.length ? "rejected" : "approved", note: h2.length ? h2[0].issue : "Revision passed recheck" });
    nodes.push({ id: s.id, kind: "task", agent: "workhorse", label: s.title, goal: s.goal, priority: s.priority, status, version, depends_on: s.depends_on, history });

    edges.push({ id: `sp-${s.id}`, source: "mastermind", target: s.id, kind: "spawn" });
    s.depends_on.filter((d) => mm!.steps.some((x) => x.id === d)).forEach((d) => edges.push({ id: `dp-${d}-${s.id}`, source: d, target: s.id, kind: "dependency" }));
    if (idx >= 2) edges.push({ id: `au-${s.id}`, source: s.id, target: "advocate", kind: "audit" });
    if (rej && idx >= 3) {
      edges.push({ id: `fb-${s.id}`, source: "advocate", target: "workhorse", kind: "feedback" });
      edges.push({ id: `rv-${s.id}`, source: "workhorse", target: s.id, kind: "revise" });
    }
  }
  return { nodes, edges };
}
