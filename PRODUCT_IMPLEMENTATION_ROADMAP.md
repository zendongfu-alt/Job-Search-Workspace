# ApplyFlow Implementation Roadmap

## Product Frame
ApplyFlow is a job-centered, semi-automated candidate operating system for senior finance and tech professionals.

The product is not an auto-submit bot.
The product is not a CV-only tool.

The core object is `Job`.
Everything else hangs off a job:

- source
- worth-applying decision
- CV version
- cover letter
- form prep
- outreach
- apply action
- tracking

## Roadmap Rules

- Keep the current trust and review gate intact.
- Keep the app centered on manual confirmation before submit.
- Do not collapse future workspaces into AI CV Studio.
- Do not implement auto-fill or auto-submit.
- At each milestone, check whether the changes still reinforce `Job` as the primary object.

## Completed

### Milestone 1: Job-Centered Orchestration
- Dashboard centered on the top role to review
- Job Inbox grouped around review, workflow-ready, and active-draft buckets
- Job Detail framed as an orchestration hub

### Milestone 2: Materials Split
- AI CV Studio narrowed to CV-only work
- Cover letter, form prep, and outreach attached as separate job workspaces

### Milestone 3: Materials Execution
- Evidence-backed materials drafts
- Save, regenerate, and ready states per job material workspace
- Store I/O stabilized for concurrent reads and writes

## Milestone 4: Apply And Track Execution

### Goal
Make the post-submit half of the workflow as operational as the pre-submit half.

### Exact Scope
- Strengthen `Apply via Job Link` into a real manual execution checkpoint
- Add per-application operating fields:
  - next action
  - follow-up date
  - last interaction
  - package readiness summary
- Make Job Detail show package readiness and post-apply handoff clearly
- Turn Applications into a true execution board with visible follow-up work
- Keep application tracking attached to the same job object and linked material package

### Non-goals
- No auto-submit
- No external email sending
- No calendar integration
- No recruiter CRM
- No bulk actions

### Skills
- `architecture-patterns`
- `frontend-system-builder`
- `senior-saas-product-designer`
- `qa`
- `review`

### Acceptance Criteria
- A user can manually apply from the job link and immediately see a post-apply operating record
- Applications shows next actions and follow-up timing, not just status badges
- Job Detail clearly shows whether the package is ready and what happens after apply
- Post-apply work stays attached to the job and current version history

## Milestone 5: Dashboard And Inbox Mission Control

### Goal
Make the top command surfaces feel like mission control rather than mixed dashboards.

### Exact Scope
- Dashboard hero becomes the single highest-priority opportunity and its next move
- Supporting blocks become clearly secondary to the main role
- Inbox becomes more decisively a decision console:
  - review first
  - progress worthy roles
  - show why not now for weaker roles
- Improve mobile command-surface clarity without changing IA

### Non-goals
- No new navigation
- No new workspaces
- No analytics expansion
- No redesign of CV Studio

### Skills
- `frontend-system-builder`
- `senior-saas-product-designer`
- `qa`

### Acceptance Criteria
- Dashboard first screen is clearly dominated by one priority role
- Inbox makes the next decision obvious for the selected job
- Mobile Dashboard and Inbox still feel job-centered and action-first

## Milestone 6: Parsing And Confidence Quality Upgrade

### Goal
Increase trust in imported Gmail roles and prevent thin imports from polluting downstream workflow surfaces.

### Exact Scope
- Improve Gmail parsing heuristics for:
  - title
  - company
  - location
  - role brief
  - required skills
  - summary quality
- Unify confidence semantics across:
  - imported email queue
  - inbox
  - job detail
  - materials workspaces
- Reduce generic fallback copy for weak roles
- Tighten promotion rules so weak imports stay in review more consistently

### Non-goals
- No ML training pipeline
- No bulk enrichment service
- No third-party data vendor integration
- No changes to Gmail connection model

### Skills
- `architecture-patterns`
- `frontend-system-builder`
- `qa`
- `review`

### Acceptance Criteria
- Thin Gmail imports no longer show overconfident role briefs or material summaries
- Confidence labels are consistent across all major surfaces
- Fewer weak imports are promoted into workflow-ready states

## Milestone 7: ChatGPT/App Tool Surface

### Goal
Expose ApplyFlow backend capabilities as a clean tool surface for a future ChatGPT/App integration, while keeping ApplyFlow as the source of truth.

### Exact Scope
- Add a structured tool registry endpoint
- Add tool-call endpoints for the core job workflow:
  - list imported roles
  - get role context
  - compare role to CV
  - generate CV suggestions
  - generate materials
  - save CV version
  - mark ready
  - record apply
  - list applications
  - update application status
- Keep tool responses narrow, typed, and backend-backed
- Add a small implementation note for future ChatGPT/App wiring

### Non-goals
- No connection to a personal ChatGPT session
- No chat widget UI
- No separate assistant memory layer
- No duplicate source of truth outside ApplyFlow

### Skills
- `openai-docs`
- `chatgpt-apps`
- `architecture-patterns`
- `frontend-system-builder`
- `qa`

### Acceptance Criteria
- The backend exposes a stable tool-oriented surface for the existing workflow
- Tool calls use the same persisted backend state as the web app
- No workflow-critical state exists only in the tool surface

## Execution Order

1. Milestone 4: Apply And Track Execution
2. Milestone 6: Parsing And Confidence Quality Upgrade
3. Milestone 5: Dashboard And Inbox Mission Control
4. Milestone 7: ChatGPT/App Tool Surface

## Boundary Checks

At the end of every milestone, verify:

- `Job` is still the primary object
- manual confirmation still exists before submit
- CV Studio is still CV-only
- materials workspaces are still separate
- no accidental drift into recruiter CRM or auto-apply tooling
