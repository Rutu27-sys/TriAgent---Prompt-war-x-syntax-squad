# TriAgent — Three Minds. One Event-Ready Plan.

Built solo in 4 hours for **PromptWars x Syntax Squad** (Hack2skill).

**Live Demo:** triagent-l7k80n8uh-rutu12.vercel.app 
**GitHub Repo:** https://github.com/Rutu27-sys/TriAgent-Prompt-war-x-syntax-squad.git  

---

## 1. Problem & Solution
- **The Challenge:** Planning an event from scratch often results in scattered notes, overlapping schedule slots, underestimated INR budgets, and overlooked logistics until event day.
- **Our Solution:** **TriAgent** turns a simple event brief (budget, guests, date, duration, and venue) into a practical event plan—schedule, INR budget split, and checklist—using three AI agents that plan, draft, and audit the plan together. It checks for budget overruns, schedule clashes, and missing steps using clear code rules to show a 0–100 risk score, and lets you tweak numbers, replan, track versions, and copy your final plan in one place.
- **Why It Works:** Instead of relying on a single unverified AI response, Devil's Advocate and code-level checks catch budget overruns, schedule clashes, and duration mismatches, allowing one targeted revision loop and interactive user adjustments before final approval.

---

## 2. Key Features
- **Three-Agent Orchestration:**
  - **Mastermind (Strategic Planner):** Breaks down event requirements, constraints, and assumptions into prioritized tasks and responsibilities.
  - **Workhorse (Execution Specialist):** Builds a chronological run-of-show schedule, allocates the INR budget across categories, and generates preparation, event-day, and post-event checklists.
  - **Devil's Advocate (Independent Auditor):** Audits the schedule, budget, and checklist for overspending, clashes, and gaps, triggering a revision loop before final status (`approved` or `needs_attention`).
- **Agent War Room (`@xyflow/react`):** Interactive node graph showing agent collaboration, task statuses, revision history, and risk score progression.
- **Deterministic Event Risk Index (0–100):** Calculates risk in JavaScript from budget limits, schedule overlap checks, duration checks, and audit issue severities without double-counting.
- **One-Click Sample Presets:**
  - **College Workshop:** ₹15,000 | 100 guests
  - **College Hackathon:** ₹50,000 | 150 guests
  - **Birthday Celebration:** ₹10,000 | 40 guests
- **Interactive Dashboard Controls:**
  - **Editable Budget & Replan:** Adjust INR allocations per category, add/remove categories, monitor remaining budget and overspend warnings, and replan around a custom budget.
  - **Version History (`v1`, `v2`, ...):** Switch between plan snapshots and track risk score changes across iterations.
  - **Approval Lock & Checklist:** Approve a plan, undo approval to edit, and check off tasks across event phases.
  - **Build My Final Plan:** Consolidates the schedule, budget split, checklist, and audit summary into a clean view with one-click copy.

---

## 3. Tech Stack & Tools Used
- **Framework & Language:** Next.js (App Router), React, TypeScript, CSS
- **AI & Orchestration:** Google Gemini API (`@google/genai`), server-side Next.js API route (`/api/generate`), structured JSON output, and fallback model handling
- **Data Viz & Graph UI:** React Flow (`@xyflow/react`) for the War Room graph, Recharts for budget charts, Lucide React for icons, GSAP for motion/reveals
- **Hosting & Workflow:** Vercel deployment, Git & GitHub, VS Code

---

## 4. Prompt Engineering Log

### A. System Prompts & Agent Roles (Master prompt )
TriAgent 
 Role: Act as a Staff Full-Stack Engineer, AI Systems Architect and Creative UI/UX Designer. Build TriAgent, a responsive AI-powered event planning application.
**Product Vision**
**Pitch:** Three specialised AI agents collaborate to transform event requirements into a practical, budget-conscious and independently validated event blueprint.
**Tagline:** Three minds. One event-ready plan.

The application must solve three core problems: inefficient planning, budget overruns and overlooked scheduling or logistical conflicts. It must deliver an actionable event plan, not a generic chatbot response.

**1. Tech Stack & Constraints**
- Next.js (App Router), React, typescipt and CSS.
- Gemini API using `@google/genai` and `gemini-3.5-flash-lite`.
- GSAP for animations.
- React Flow (`@xyflow/react`) for the agent node graph.
- Recharts for budget visualisation.
- Lucide React for icons.
- Vercel-ready deployment.

Use modular components, reusable logic, strict TypeScript types and server-side API routes. Store API credentials exclusively in environment variables (`GEMINI_API_KEY`). Never expose secrets on the client.

** 2. Three-Agent Architecture**
Implement three specialised agents with distinct system instructions:

**MASTERMIND | Strategic Planner**
- Analyse event requirements and constraints.
- Decompose the event into prioritised tasks.
- Identify dependencies and assign responsibilities.
- Generate a structured execution plan.

**WORKHORSE | Execution Specialist**
- Generate a chronological event schedule.
- Allocate the available budget across categories.
- Create preparation, event-day and post-event checklists.
- Respect guest count, duration, resources and budget constraints.

**DEVIL'S ADVOCATE | Independent Auditor**
- Audit the generated schedule, budget and checklist.
- Detect overspending, timing conflicts, missing tasks and impractical assumptions.
- Return specific rejection reasons and correction instructions.
- Approve only plans that pass validation.

Orchestration: Mastermind → Workhorse → Devil's Advocate. Allow a maximum of ONE automated revision round before marking unresolved issues as `needs_attention`.

**3. Signature Feature: Agent War Room**

Build an interactive visual orchestration workspace that exposes the actual collaboration between the three agents.

- Mastermind dynamically spawns individual task nodes.
- Workhorse executes and populates those nodes.
- Devil's Advocate audits completed tasks.
- Approved nodes receive green indicators.
- Rejected nodes receive red indicators.
- Rejected nodes visibly loop back to Workhorse through feedback connections.
- Workhorse revises the affected task, and Devil's Advocate rechecks it.
- Each node displays its task, assigned agent, priority, status and revision version.

Use a dark navy graph canvas, subtle grid background, animated connections and distinctive agent identities. Support node selection, zoom, pan, dependencies and revision history.

**Event Risk Index:** Display a live score from 0–100, calculated using deterministic JavaScript validation rather than arbitrary AI-generated numbers. Suggested penalties: Critical 35, High 20, Medium 10 and Low 4. Include budget overruns, scheduling conflicts, missing essential tasks and duration violations without double-counting issues.

Recalculate after each review round. Display previous score, current score, risk classification and resolved/unresolved issues. Never artificially lower the score or approve an invalid plan.

**4. Functional Application & Pages**

**Landing Page**
- Bold editorial hero with the heading "Big events. Smaller chaos."
- Clear CTA: "Build My Event Plan".
- Three clickable sample presets:
  - College Workshop: ₹15,000 | 100 guests.
  - College Hackathon: ₹50,000 | 150 guests.
  - Birthday Celebration: ₹10,000 | 40 guests.
- Explain the workflow and introduce the three agents.

**Event Creation Form**
Collect event name, type, date, budget, guest count and duration. Optionally accept venue, resources, volunteers and additional constraints. Include validation and inline error messages.

**Planning Dashboard**
Include:
- Event overview and key metrics.
- Agent War Room.
- Master Timeline.
- Budget Tracker with remaining balance and category breakdown.
- Interactive Event Checklist.
- Devil's Advocate Audit Report.

Use a persistent sidebar and responsive content grid. All displayed information must originate from the generated plan or user interactions.

**5. Structured AI Output**

Enforce a consistent JSON contract:

```json
{
  "event": {},
  "mastermind": {
    "objective": "",
    "constraints": [],
    "assumptions": [],
    "steps": []
  },
  "workhorse": {
    "schedule": [],
    "budget": [],
    "checklist": []
  },
  "devils_advocate": {
    "status": "approved",
    "issues": [],
    "revision_summary": ""
  },
  "validation": {
    "budget_total": 0,
    "remaining_budget": 0,
    "budget_valid": true,
    "schedule_valid": true,
    "duration_valid": true,
    "critical_issues": 0
  },
  "war_room": {
    "nodes": [],
    "edges": [],
    "current_round": 1,
    "risk_history": []
  },
  "final_plan": {
    "status": "approved",
    "summary": "",
    "revision_count": 0
  }
}
```

Define explicit TypeScript interfaces and runtime schemas for every field. Use Gemini structured JSON output where supported. Validate AI responses before passing them between agents.

Perform numerical and scheduling checks independently in JavaScript. The budget must never exceed the user's limit, schedule entries must not conflict, and unresolved critical issues must prevent final approval.

**6. Design System & Creative Direction**

Use the supplied visual references as inspiration for an original design language, never as templates to reproduce.

**Concept: The Creative Event Studio.**

Combine:
- Creative illustrated agent cards and rounded dark surfaces.
- Editorial dashboard architecture with a dark sidebar and warm cream workspace.
- Bold graphic typography, collage-inspired details and sticker-like accents.

Colour palette:
- Ink Navy: `#171923`
- Warm Paper: `#F7F3E9`
- Electric Lime: `#C8F05A`
- Bubblegum Pink: `#F18BAA`
- Violet: `#7960D9`
- Amber: `#E8A65E`

Use expressive serif headings, clean sans-serif interface typography and monospace numerical labels. Maintain strong hierarchy, readable data visualisations, subtle shadows and intentional whitespace.

Avoid generic AI dashboard aesthetics, excessive gradients, unnecessary glassmorphism and decorative clutter.

**7. Interactions & User Experience**

- Use GSAP for subtle entrance animations, agent transitions and workflow reveals.
- Make sample presets populate the form instantly.
- Show genuine agent execution states, not simulated progress.
- Implement interactive checklist completion.
- Provide node inspection and audit details.
- Include clear empty, loading, error, success and needs-attention states.
- Respect reduced-motion preferences.
- Ensure desktop, tablet and mobile responsiveness.

**8. Engineering Constraints & Deliverables**

Implement:
- `app/api/generate/route.ts` for secure agent orchestration.
- Separate agent instructions and validation logic.
- Reusable UI components.
- Centralised TypeScript types and schemas.
- Deterministic risk scoring.
- Reliable error handling, malformed-response handling and API timeouts.

Keep V1 focused. Exclude authentication, database persistence, payment systems, vendor integrations and unlimited agent loops.

**Final Acceptance Criteria:**
1. Users can generate plans from custom inputs or sample presets.
2. All three agents execute their actual responsibilities.
3. Task dependencies and agent collaboration are visible.
4. Rejected tasks trigger a genuine revision loop.
5. Risk scores reflect independently validated findings.
6. Budget and schedule constraints are enforced.
7. The final blueprint contains a usable schedule, budget and checklist.
8. The application is responsive, functional and deployable on Vercel.

**Development Priority:** Functional AI orchestration → deterministic validation → Agent War Room → dashboard experience → visual polish.

Build a cohesive, working product rather than a collection of attractive mockups. Every visual status, metric, connection and approval must represent real application state.


### B. Refining features 
The API is working well now, so let's refine the dashboard UX and make the risk-resolution loop interactive:

1. Back to Home Navigation: Add a clean "Back to Home" button in the dashboard header/sidebar so users can return to the landing screen or switch presets easily.
2. Agent Log Contrast Fix: Update the Agent Log text and container styling to use a high-contrast dark ink color (matching our #171923 palette) so every agent step and message is clearly legible.
3. Interactive "Needs Attention" Drawer/Modal: Make the "Needs Attention" badge clickable so it opens a clear breakdown of the detected risks, why they were flagged, and actionable recommendations on how to resolve them.
4. Edit & Re-Run Risk Reduction Loop: Allow users to edit their event inputs, budget, duration, or additional constraints directly from the dashboard and trigger a re-run. When re-run, the three agents should preserve the user's core preferences while resolving the flagged risk factors into a safer, optimized plan—and update the Event Risk Index to show the before-and-after risk reduction.

### c. Refining features 
Let's add four connected capabilities to finish the core interactive experience cleanly:

1. Final Consolidated Blueprint ("Build My Final Plan"): Add a prominent "Build My Final Plan" button at the end of the planning flow that compiles the validated schedule, budget split, checklist, and resolved Devil's Advocate fixes into a cohesive, execution-ready Master Event Plan with a one-click Copy / Export view.
2. Event Risk Index Explainer: Add a concise explanation next to the Event Risk Index clarifying what the deterministic 0–100 score measures (budget, schedule, and logistics risk) and how lowering it reduces real-world execution problems.
3. Plan Version History (`v1`, `v2`, `v3`...): Track and display the current plan version (`v1` initially, incrementing to `v2`, `v3`, etc. on every re-run) along with risk score changes across rounds so iterations are easy to follow.
4. Editable Budget Distribution & Agent Replanning: Make category allocations in the Budget Tracker directly editable in INR with live remaining-balance updates and clear overspend warnings. Include a "Replan Around Custom Budget" button that passes the edited budget amounts back to Mastermind, Workhorse, and Devil's Advocate so the schedule, checklist, plan version badge, and Event Risk Index update together around the new budget split.
---

## 5. Run Locally

```bash
git clone [https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git](https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git)
cd YOUR_REPO_NAME
npm install
