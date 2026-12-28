# Workflow — general rules

Commands, team language, constraints, and the release process are defined in ai-rules/project.md.
An unfilled template is neither configuration nor authorization to act.

## Before starting

Read the rules for the task type; trace the affected flow from its normal entry point
to the relevant data source or operation. Inspect the nearest working scenario and search
the affected modules and their shared APIs for existing components, hooks, services,
clients, and utilities that cover the requested behavior.
Before adding another implementation, check whether an existing one can be reused or
extended while preserving its callers' behavior. If a separate implementation is needed,
report the contract or behavior difference that justifies it.
Verify the actual stack and commands against the manifest, lockfile, and CI. A missing local
document does not block a routine task: use the available context and state significant
assumptions explicitly. Ask only about missing decisions that affect the outcome.

Precedence within this set: user request → completed project rules →
general rules → illustrative examples. Runtime instructions retain their priority.
Identify and resolve conflicts between local rules and actual configuration within the task;
do not silently change the stack or process.

## Work and communication

- For multi-part changes, break the work into small steps before editing. Tie each step
  to a requested outcome, define how to verify it, and order steps by dependency.
  Update the plan as you learn more, and carry the steps through implementation and verification.
- Respond in the user's language unless the user or project specifies another.
- Complete the agreed task; briefly report significant decisions and constraints.
- Reuse existing components and patterns; frequent legacy code is not automatically a standard.
- Preserve others' unfinished changes and do not refactor unrelated areas.
- Add dependencies only when the task genuinely needs them and project policy allows them.
- Do not create domain layers for purely visual changes or a simple demo screen.
- Do not create four layers, a separate Application, or new directories solely to match
  an architecture diagram; first check the actual roles and task needs.
- Keep secrets and personal data payloads out of reports and logs.
- Publishing, messaging other people, and deployment require appropriate task authorization;
  an example command in the rules does not grant it.

## Validation

Before reporting completion, check the integrated result against every original requirement.
Verify each affected scenario through its normal entry point where possible. Finish any
missed work or report the specific blocker and which requirement remains unverified.

Check changed behavior and regression risks. Before moving important business logic,
capture significant scenarios if they are not already covered. Cosmetic changes do not need
tests that merely repeat the implementation. Run the relevant project checks,
report their results and anything you could not verify. Do not claim an unpassed check
succeeded or run a nonexistent npm command from an example.

Final report: outcome, significant changes, checks, and remaining limitations.
Do not recap every rule read or repeat unchanged code.

## Review

Lead with concrete findings: file/line, fact, impact, and minimal fix.
Priority reflects risk, not personal preference. Follow the project's severity scale;
if none exists, distinguish blocking defects, significant issues, and optional improvements.
If there are no findings, say so and state the review scope. Do not invent findings to fill a format.
