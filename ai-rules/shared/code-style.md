# TypeScript and UI style — general conventions

This profile applies to TypeScript. The React section applies only to React projects.
Do not change the language, formatter, or architecture to adopt these rules. Local
`ai-rules/code-style.md`, tool configuration, and agreed project style take precedence.

## Types and functions

- Use unknown for unvalidated external values; validate before casting.
- Use any only when technically necessary, with a local explanation.
- Describe object shapes with interface or type according to the project; I/T prefixes are optional.
- Do not use type assertions to hide a mismatch between implementation and contract.
- Use readonly for immutable contracts; it does not replace runtime protection.
- Distinguish null and undefined according to the contract. Introduce Maybe<T>, branded IDs,
  and other aliases by project convention, not automatically for every primitive.
- Do not convert IDs to numbers without an API requirement. An ID may differ from a displayed number.
- Choose arrow functions or function declarations consistently with project style and required semantics.
- Prefer async/await for sequential actions and Promise.all for independent ones.
  Do not rewrite correct promise compositions just for syntax.

## Naming and structure

Names express roles and actions. File casing, handler naming, type prefixes,
and enum representation are project conventions. Preserve framework and generator
conventions; do not manually edit generated files.

Propose a consistent style for a new project; in an existing one, do not perform
mass renaming or formatting as a side effect of the task.
Exports expose a minimal public API. Prefer named exports
unless the framework/config API requires default. Do not create a barrel for every directory.

## React (if used)

- View renders state and emits actions; ViewModel/hooks own the UI lifecycle.
- Business rules stay in Core; DOM operations stay in UI/platform code.
- Do not recreate stateful dependencies during render. Make ownership, scopes, and cleanup explicit.
- Do not duplicate Server State in a global UI store without a justified synchronization need.
- Use the project's form library, UI kit, and styling; these rules do not select them.
- A complex component's context exposes its presentation API, not a repository container.
- Do not extract hooks, Presenters, or memoization merely to add another layer.

## Errors

Handle errors where a meaningful response is possible; try/catch is not required in every
function. Do not swallow errors or show users technical SDK messages.
Infrastructure translates technical failures into a stable contract; UI chooses the text.
Core does not store HTTP statuses, colors, or localized UI labels.
Model expected negative outcomes as typed errors/results according to the project.
Retries account for failure type and operation idempotency.
