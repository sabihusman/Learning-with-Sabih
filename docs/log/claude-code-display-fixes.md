# claude-code-display-fixes (#397)

Seven display bugs from the 2026-12-25 audit of the live site:

- Query Planning: the plan line is light text on a dark box again.
- Attention: the heatmap's column words rise away from the cells, so none is hidden.
- Figure captions are 13 px and grey on every page. They had been showing at the size of the article text.
- Below 360 px the header drops the word "Text", so it fits and the page no longer scrolls sideways.
- RLHF: "avoids" and "prefers" sit inside the drawing.
- Percentiles: the handle starts below the marker numbers.
- Backpropagation: a tiny negative number shows as 0.000.

New spec `e2e/display-fixes.spec.ts`, with a test for each.
