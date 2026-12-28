# Git — general rules

Project specifics (base branch, which package.json carries the version, lockfile) are defined
in the "Git" section of `ai-rules/project.md`. If that section is missing, use the defaults below
and state the assumption.

## New task → new branch

A new task is a requested change unrelated to the task of the current branch.
Follow-ups, review fixes, and corrections of the same task stay on the current branch.
If it is unclear whether a request is a new task, ask before branching.

Before the first edit of a new task:

1. `git fetch` and `git status`. Do not touch someone else's uncommitted changes: if the working
   tree is dirty with unrelated work, ask the user (commit, stash, or use a separate worktree).
2. Create the branch from the base in `project.md` (default `origin/dev`). If the project
   stacks feature branches, follow `project.md`.
3. Name: `feature/<kebab-case>`, `fix/<kebab-case>`, or `refactor/<kebab-case>`, in English,
   short, describing the outcome. If `project.md` names other prefixes (e.g. `feat/`), use those.
4. Report the branch name and its base to the user.

Never edit files or commit while on `dev`, `develop`, `main`, or `master`.

## Version bump

Every new task bumps the patch version right after its branch is created (`0.0.12` → `0.0.13`):

- the `version` field of the package.json named in `project.md` (default: the root package.json);
- the lockfile copy of that version: `package-lock.json` holds it in 2 places
  (top-level `version` and `packages[""].version`); `pnpm-lock.yaml` holds none.
- Take the next number not used by any unmerged branch (check `git branch -a` and their
  package.json), so parallel branches do not reuse a version.
- Preserve each file's line endings and indentation.
- Follow-ups on the same task do not bump again.

## Commits

- Commit only when the user asks. Push is done by the user.
- Right before committing, re-check `git branch --show-current`: another session may have
  switched branches in the same working tree.
- Message in the team language (see `project.md`), conventional prefix:
  `feat:`, `fix:`, `refactor:`, `test:`, `chore:`.
- No `Co-Authored-By` trailers and no mention of AI assistants, models, `ai-rules`,
  `CLAUDE.md`, or `AGENTS.md` in messages or committed content.
- Never stage `ai-rules/`, `.claude/`, `.agents/`, `CLAUDE.md`, `AGENTS.md` unless the
  project already tracks them.
- If the index stores LF and the working tree CRLF, stage and commit with
  `git -c core.autocrlf=true` so files are not shown as fully rewritten.
- Do not bypass hooks (`--no-verify`) without the user's explicit request.
