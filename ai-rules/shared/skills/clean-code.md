# Clean code — implementation and review

Use the project conventions in `ai-rules/code-style.md` and the relevant
sections of [shared code style](../code-style.md). Follow the
[workflow](../workflow.md) for tracing existing behavior and validating the task.

1. **Check the existing contract.** Read the closest implementation and its
   callers. Reuse an operation when it represents the same rule and has compatible
   inputs, outputs, side effects, and error behavior. Similar code can implement
   independent rules. Extract shared logic when callers should change together.
2. **Make the requested change easy to follow.** Use names that express what a
   value means or an action does. Keep related state updates visible together.
   Name a compound condition when its domain meaning would otherwise be unclear.
   Extract a function when its name describes a complete operation or when it
   removes meaningful duplication. Avoid wrappers that only forward arguments
   unless they serve an existing contract or boundary.
3. **Verify observable behavior.** Trace the changed flow through its normal
   entry point. Check relevant success and failure paths, including callers of
   shared code. Surface failures where they can be handled and preserve existing
   fallbacks unless the task changes them.

For example, when a filter change resets pagination, use an existing list action
if it updates both values as one operation. Check the first request after a filter
change from a later page. Extract a shared action only if its callers need the
same transition.

In review, point to the exact code, explain the impact on behavior or maintenance,
and suggest the smallest effective fix. Function length and number of branches
can guide inspection. Judge the actual control flow and contract in context.
