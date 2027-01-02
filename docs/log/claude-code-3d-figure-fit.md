# claude-code-3d-figure-fit (#422)

- The Attention and Embeddings 3D figures fit a phone screen. Before, both ran off both sides at 375 and 320 px. On a canvas taller than it is wide the figure takes a quarter turn: the Attention sentence reads from top to bottom, and the Embeddings groups sit in the upper and lower half.
- No word sits on another word as the figure loads or after a word is picked, at any width. Before, words overlapped in three of the four Embeddings groups at every width, and a dot covered part of "pet".
- Each word is placed above, below or beside its dot, clear of other dots, lines and the edge, and again as the reader turns or zooms. Words are at least 13 px.
- The computer view keeps its camera in both figures. Dots, lines, colours and numbers are unchanged.
- Limit: from some angles the dots line up, so a reader can still turn a figure until words meet.
- New `app/components/SceneLayout.jsx` and `sceneLabels.js`, with `e2e/scene-layout.spec.ts`.
