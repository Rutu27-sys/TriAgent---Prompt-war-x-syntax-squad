import { z } from "zod";

export const Severity = z.enum(["critical", "high", "medium", "low"]);
export type Severity = z.infer<typeof Severity>;
const Priority = z.enum(["high", "medium", "low"]).catch("medium");
export type Priority = z.infer<typeof Priority>;
const today = () => new Date().toISOString().slice(0, 10);
const num = { invalid_type_error: "Enter a number" };

export const EventInput = z.object({
  name: z.string().trim().min(2, "Give the event a name").max(80),
  type: z.string().trim().min(2, "Choose an event type").max(40),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a valid date").refine((d) => d >= today(), "Date can't be in the past"),
  budget: z.coerce.number(num).int("Whole rupees only").min(1000, "Minimum budget is ₹1,000").max(10_000_000, "Budget too large"),
  guests: z.coerce.number(num).int("Whole numbers only").min(2, "At least 2 guests").max(5000, "Max 5,000 guests"),
  duration_hours: z.coerce.number(num).min(0.5, "At least 0.5 hours").max(48, "Max 48 hours"),
  venue: z.string().trim().max(120).default(""),
  resources: z.string().trim().max(300).default(""),
  volunteers: z.coerce.number(num).int().min(0).max(500).default(0),
  constraints: z.string().trim().max(400).default(""),
});
export type EventInput = z.infer<typeof EventInput>;

/** Context sent from the dashboard when the user edits inputs and re-runs the agents. */
export const RerunInput = z.object({
  previous_score: z.number().min(0).max(100),
  open_issues: z.array(z.object({ severity: Severity, category: z.string(), issue: z.string(), fix: z.string().default("") })).max(20),
  previous_plan: z.object({ schedule: z.array(z.unknown()), budget: z.array(z.unknown()), checklist: z.array(z.unknown()) }).optional(),
});
export type RerunInput = z.infer<typeof RerunInput>;

/** User-edited category allocations sent when replanning around a custom budget split. */
export const CustomBudgetItem = z.object({
  category: z.string().trim().min(1).max(80),
  amount: z.coerce.number().min(0).max(10_000_000),
});
export type CustomBudgetItem = z.infer<typeof CustomBudgetItem>;
export const CustomBudget = z.array(CustomBudgetItem).min(1).max(25);
export type CustomBudget = z.infer<typeof CustomBudget>;

// ---- Agent output schemas (runtime-validated between agents) ----
export const Step = z.object({
  id: z.string(), title: z.string(), goal: z.string(), priority: Priority,
  depends_on: z.array(z.string()).catch([]),
  output_section: z.enum(["schedule", "budget", "checklist"]).catch("checklist"),
  owner: z.string().catch("Workhorse"),
});
export const MastermindOut = z.object({
  objective: z.string(), constraints: z.array(z.string()), assumptions: z.array(z.string()),
  steps: z.array(Step).min(4).max(9),
});
export type Mastermind = z.infer<typeof MastermindOut>;

export const WorkhorseOut = z.object({
  schedule: z.array(z.object({ step_id: z.string().catch(""), start: z.string(), end: z.string(), activity: z.string(), owner: z.string().catch("Team") })).min(3),
  budget: z.array(z.object({ step_id: z.string().catch(""), category: z.string(), amount: z.coerce.number().min(0), note: z.string().catch("") })).min(3),
  checklist: z.array(z.object({
    step_id: z.string().catch(""), task: z.string(),
    phase: z.enum(["preparation", "event_day", "post_event"]).catch("preparation"),
    due: z.string().catch(""), priority: Priority,
  })).min(6),
});
export type Workhorse = z.infer<typeof WorkhorseOut>;

export const IssueCat = z.enum(["overspend", "timing_clash", "duration", "missing_item", "unrealistic", "safety"]).catch("unrealistic");
export type IssueCat = z.infer<typeof IssueCat>;
export const AdvocateOut = z.object({
  issues: z.array(z.object({
    step_id: z.string().catch(""), severity: Severity.catch("medium"), category: IssueCat,
    issue: z.string(), evidence: z.string().catch(""), fix: z.string().catch(""),
  })).max(8),
});

// ---- Application state contract ----
export interface Issue {
  id: string; key: string; source: "validator" | "advocate"; round: number; step_id: string;
  severity: Severity; category: IssueCat; issue: string; evidence: string; fix: string; resolved: boolean;
}
export interface Validation {
  budget_total: number; remaining_budget: number; budget_valid: boolean;
  schedule_valid: boolean; duration_valid: boolean; critical_issues: number;
}
export type AgentId = "mastermind" | "workhorse" | "advocate";
export interface WarNode {
  id: string; kind: "agent" | "task"; agent: AgentId; label: string; goal: string; priority: Priority;
  status: "idle" | "working" | "pending" | "review" | "approved" | "rejected" | "revising";
  version: number; depends_on: string[]; history: { v: number; status: string; note: string }[];
}
export interface WarEdge { id: string; source: string; target: string; kind: "spawn" | "dependency" | "audit" | "feedback" | "revise" }
export interface RiskPoint { round: number; score: number; label: string; issues: number; resolved: number }
export type Stage = "planning" | "executing" | "auditing" | "revising" | "rechecking" | "done";
export type FinalStatus = "pending" | "approved" | "needs_attention";
export interface Plan {
  event: EventInput;
  baseline?: { score: number; label: string; open: number };
  mastermind: Mastermind;
  workhorse: Workhorse;
  devils_advocate: { status: FinalStatus; issues: Issue[]; revision_summary: string };
  validation: Validation;
  war_room: { nodes: WarNode[]; edges: WarEdge[]; current_round: number; risk_history: RiskPoint[] };
  final_plan: { status: FinalStatus; summary: string; revision_count: number };
  stage: Stage;
  log: string[];
}