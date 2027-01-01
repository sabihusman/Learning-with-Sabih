# claude-code-assessment-lengths-1 (#406)

- In five topics the right answer was the longest option in every question: Backpropagation, Exceptions, SQL Injection, Loss Functions, and Classes and Objects. Their right answers are shorter, their wrong answers are more specific, and the reasoning is in the explanation. Prompts, question ids and which option is right did not change.
- `e2e/assessment-logic.spec.ts` now checks option lengths in every topic. 49 topics still to fix are listed there; the list only gets shorter.
