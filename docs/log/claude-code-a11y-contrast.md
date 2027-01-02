# claude-code-a11y-contrast (#415, PR 1 of 2)

- Text contrast: no text on any topic page is below 4.5:1 as the page loads. The shared grey is darker (`#73716c` to `#67655f`). Amber and olive stay as they are for lines, bars and dots, and use a darker shade for text (`textColor()` in `vizPalette.js`, `--amber-text` in `globals.css`).
- Text that was faded until a step reached it is easier to read: Dynamic Programming, Constructors and the Heap, Encapsulation, Caching, Replication (split), TCP and UDP, RAG, Finding Similar Rows, Graph Traversal, Embeddings, Indexes, Concurrency.
- Left faded on purpose: a crashed server, a request or event already handled, and a row COUNT(DISTINCT) skips (Consensus, Replication, Caching, CAP Theorem, GROUP BY).
- New test `e2e/contrast.spec.ts`, with the check in `e2e/contrast.ts`.
