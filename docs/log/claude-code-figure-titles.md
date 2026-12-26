# claude-code-figure-titles (#403)

- Figure titles show at their designed 18 px on every topic page, close under their small heading. The article's heading style had been overriding them, as it did for notes and code boxes in #400.
- TLS in Action: the sentence about the public numbers is 13 px.
- Positional Encoding: the labels of each wave have their own line above it, so no curve, dot or marker line crosses them.

`e2e/figure-text.spec.ts` now covers titles on every topic page and has a test for each of the three.
