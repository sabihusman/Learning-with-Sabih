# claude-code-3d-label-contrast (#415)

- Words in the Attention and Embeddings 3D figures are drawn solid, so every one is at least 4.5:1 on the figure's background, as the page loads and after a click.
- Measured on the drawn pixels, before and after: faded words in Attention as the page loads, 2.2:1 to 5.3:1; faded words in Embeddings after a click, 1.7:1 to 5.2:1. Red words are 4.8:1, as before.
- A weaker word is now grey and a stronger one red. The dots and lines still shrink, thin and fade as before.
- The word colours moved to `app/components/sceneColors.js`. New test `e2e/scene-contrast.spec.ts` checks them, because the page contrast test cannot read words inside a 3D figure.
