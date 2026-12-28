# Clean architecture — implementation and review

First read ../architecture.md relative to this file. Use the project's
ai-rules/architecture.md for actual placement and tooling; local
ai-rules/skills/clean-architecture.md refines decisions if it exists.

## Identify the owner

Role first, file second. A pure domain rule belongs to Core/Domain; a use case with I/O
and its contracts belong to Core (Domain or a separate Application); external formats
and adapters belong to Infrastructure/Data; forms, rendering, navigation, and query state
belong to Presentation/App. These paired names refer to the same roles, not additional layers.

Do not infer a layer from a DTO or UseCase suffix. Determine whether it is a raw API response,
a normalized use case result, or form values. Place it accordingly.

Physical structure is project-specific: top-level layers, layers within features,
or separate packages are all valid. Moving entities to a shared directory, mandatory index.ts,
BaseConverter inheritance, and case/ui naming are project decisions, not requirements of the method.

## Minimal implementation

1. Identify the use case and rules that must work independently of UI.
2. Reuse or add the required inner contracts. Do not create an interface for every function;
   a real external boundary may need a port even with a single implementation.
3. Isolate the external API and validate its format at the adapter's input boundary.
4. Wire dependencies with explicit lifetimes and narrow public types.
5. Connect UI state and actions using the project's chosen libraries.
6. Test significant business branches, the adapter contract, and observable UI behavior.

Skip steps whose responsibilities are absent from the task. A UI-only form does not need
a dummy Repository. Simple CRUD does not need an empty use case if the project allows
direct calls to an inner contract. A rule without I/O remains a function; an action
coordinating dependencies warrants a use case. Function complexity alone does not
make it a use case. Mapping form → command must not bring UI types into Core.

## Server state (if a query cache is used)

Use the chosen library's API and semantics; do not add another library for this section.
A query key/identifier includes everything that changes the response: ID, filters, page,
sorting, and tenant/auth scope when needed. Avoid accidental reuse of another session's data;
clear or isolate the cache when sessions change.

For prefix-based keys, factories with a common entity root and separate list/detail/options
branches are useful. ALL_*, LISTS_*, and a single query-key file are possible conventions,
not mandatory names. For normalized caches, use the library's policies.

A complete, fresh mutation response can update the detail cache. Invalidate lists if the server
may have changed order, membership, aggregates, or pagination. Do not treat a partial response
as a complete entity. Do not invalidate a just-updated detail entry via a broad prefix
without reason. Wait for cache updates before ending the pending state when UX requires it
and the library supports it. Plan rollback of optimistic updates separately.

Pagination, filters, and debounce belong to the presentation lifecycle; transport receives
prepared parameters. The project chooses whether to store them in the URL, ViewModel, or store.

## Cross-platform portability checks

If portability is required, check direct and transitive dependencies:
UI, DOM, runtime env, cookies, browser storage, SDKs, and external framework types.
Pass platform capabilities through ports/adapter parameters.
Separate type checks must match the target environment, not an arbitrary lib set.
Do not move DOM side effects into Core disguised as a universal function.

## Review

Check boundaries, external types, rule ownership, hidden dependencies, lifetimes,
cache, and test adequacy. Then check local naming and placement conventions.

A finding includes a fact, file/line, impact, and minimal fix. Examples in this document
do not justify demanding a wholesale project restructuring. Follow ../workflow.md
for finding order and severity. A separate report with repetitive checklists is unnecessary
when a few concrete points fully explain the result.
