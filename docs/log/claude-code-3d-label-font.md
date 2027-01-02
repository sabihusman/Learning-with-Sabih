# claude-code-3d-label-font (#418)

- The word labels in the Embeddings and Attention 3D figures use a font served with the site. Before, it came from an outside server, and the figure stayed on "Loading 3D scene…" when that server was slow or blocked.
- The font is Noto Sans, Latin letters only (28 KB, SIL Open Font License, `app/fonts/`). It was already on disk inside the `next` package; nothing was downloaded and no dependency was added.
- New test `e2e/scene-font.spec.ts`: both figures appear with every outside server blocked, and neither page asks one for anything.
