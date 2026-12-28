# AGENTS.md

Project rules live in `ai-rules/`. If a task reveals a verified solution
that will reduce future searches or prevent an error, briefly record it
in the appropriate local `ai-rules/` file after the main change. Do not add guesses,
one-off details, or duplicates. Read rules by task type:

| Task | Read before changing |
|---|---|
| Any change | `ai-rules/shared/workflow.md`, `ai-rules/shared/git.md` (new task → new branch + version bump; commit rules), `ai-rules/project.md` |
| Code | Also `ai-rules/code-style.md`; relevant sections of `shared/code-style.md` if local rules are insufficient |
| Implementation or review involving reuse, control flow, or behavior-preserving refactoring | Also `ai-rules/shared/skills/clean-code.md` |
| Module boundaries, business logic, DI, external adapters | Also `ai-rules/architecture.md` and relevant sections of `shared/architecture.md`; local `ai-rules/skills/clean-architecture.md` if present, and the shared skill when a decision is unclear |

Precedence: user request → completed local rules → general rules → examples.
Runtime instructions retain their priority. Unfilled templates and missing optional
files do not block work. Verify the stack and commands against configuration.
`ai-rules/shared/` is synced from front-ai; put project-specific refinements in local
`ai-rules/*.md` or `ai-rules/skills/`.
