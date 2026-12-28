# Clean architecture — general principles

This document describes code roles and dependency direction, not mandatory layers,
directories, or package counts. First understand the project's structure and requirements.
In a new project, introduce a boundary only when distinct responsibilities or a real
external dependency emerge; do not scaffold empty structures in advance. Record actual paths
and conventions in the project's `ai-rules/architecture.md`.

## Roles and boundaries

Logical roles: `Presentation → Core ← Infrastructure`. This is a dependency diagram,
not a requirement to create three directories. A project using `App/Domain/Data` already
covers these roles: App is Presentation and composition, Domain is Core, Data is Infrastructure.
Do not add parallel `Presentation` and `Infrastructure` directories as new layers.
A separate `Application` is needed only if the project decides to separate use cases from
domain rules; by default, use cases may remain in Core/Domain.

- Core defines rules, use cases, and contracts for required external capabilities.
- Infrastructure implements ports and isolates transport, storage, and SDKs.
- Presentation contains UI, navigation, forms, and display state.
- Composition Root wires concrete implementations to contracts; it is a role at the
  composition point, not a mandatory extra layer.

An inner layer does not import UI, concrete adapters, or application configuration.
Infrastructure does not depend on Presentation. Only declared composition points may
import concrete implementations to pass to consumers.
Also check type imports, re-exports, and transitive dependencies.

## Model ownership

| Model | Owner |
|---|---|
| Entity, Value Object, business invariant | Domain |
| Use case input, result, and required ports | Core: Domain or a separate Application |
| Raw API DTO, persistence model, their validation and mapping | Infrastructure |
| Form values, UI Model, table columns, labels | Presentation |
| Query key, loading/error/success states | Presentation / server state integration |

DTO describes a data shape, not a layer. A normalized use case result
may live in Core even if the project calls it a DTO. A raw API response with transport
details must not become a domain contract simply by being renamed.
Entities do not depend on operation-specific DTOs. Duplicate types are unnecessary
when their shapes genuinely match and their changes are semantically coupled.

## Ports and adapters

The inner consumer owns the contract; the outer layer owns the implementation.
A port expresses a required capability, not an entire third-party SDK API.
Public port types do not expose a UI framework, HTTP response/status, or browser SDK.
Validate untrusted inputs before converting them to a model.

An interface is justified by a real technology boundary, test substitution, or variability.
A single implementation does not negate a port's value at an external boundary; not every
internal function needs an interface. HTTP, GraphQL, and local storage do not dictate Domain shapes.

The adapter or its mapper converts external formats. Convert
snake_case/camelCase only when formats differ. A base converter class,
inheritance, and generic recursive conversion are not required.

## Rules, use cases, and UI

A pure rule takes data and returns a result without I/O; a function is enough.
A use case coordinates a complete action, dependencies, and business rules.
Choose a function, factory, or class with execute according to project conventions.
Do not automatically add empty passthroughs. Direct CRUD through an inner contract
is acceptable if the project allows it and business decisions do not move into UI.

Form state and input convenience belong to Presentation; enforce business invariants
in Core regardless of disabled buttons or form validation.
Shared validation rules do not depend on a specific form's types.

For search, filtering, sorting, and pagination, check the API contract and how the
existing client builds the request. When the API supports the requested operation on
the server dataset, pass its parameters through the existing client. Use local processing
when the intended scope is the data already loaded or owned by the UI. A single page of
server results cannot serve as the input for a dataset-wide filter or sort.

View renders state and emits actions. ViewModel (or the framework equivalent)
manages screen state and prepares the UI Model. Extract a pure Presenter/mapper
when mapping is complex, reusable, or needs separate testing.
It is not mandatory for every screen.

## Composition Root and lifecycle

Composition may import Core and Infrastructure, but does not execute use cases or contain
business conditions. Consumers receive narrow, typed dependencies, not an arbitrary
global container. Concrete implementations must conform to their contracts;
a dependency's public API does not expose methods outside its contract.

Per-dependency files, per-module factories, and framework DI are all valid. Do not impose
one composition method on every project. Make lifetimes explicit: application, request, session,
screen, or operation. Global stateful instances are especially risky in SSR and tests.
Separate subscriptions and startup effects from object construction, and provide cleanup.

If Core/Data must be portable across web, SSR, and mobile, move env, cookie,
DOM, and browser storage access into platform adapters and inject them from outside.
The project defines allowed runtime APIs and libraries: portability does not imply
a mandatory ban on all standard or third-party libraries.

## Modules and validation

A module has a domain responsibility; shared code is actually used by
multiple modules. Access another module's implementation through its declared public API.
This may be a barrel, package exports, or explicit entrypoints; index.ts is not mandatory.
The project defines physical names, entity placement, and available operations.

Automate import boundaries and environment checks with suitable project tools.
For isolated checks without DOM/Node, account for transitively included ambient types:
the lib setting alone does not prove full isolation.
Test contracts and important rules; review responsibility semantics.

Review order: boundaries → type leaks → business rule ownership → hidden dependencies →
state/cache → excessive abstractions. Do not require fixed numbers of files,
layers, classes, or interfaces.
