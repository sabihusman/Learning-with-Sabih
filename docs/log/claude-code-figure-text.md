# claude-code-figure-text (#400)

Notes, labels, formulas and code boxes inside figures show in their own style again.

- Cause: `.prose p` and `.prose pre` in the article layout outranked a figure's own classes. They now use `:where(.prose)`, so any class wins over them. Text in the article itself is unchanged.
- Notes, formulas and code that were designed smaller than 13 px show at 13 px, like the captions since #398. Short labels keep their designed 11 px.
- The workarounds from #398 (`figure p.caption`, `figure pre.explain`) and the doubled `.sql.sql` are gone, since nothing outranks those classes now.
- Positional Encoding: the two formulas each have their own line.

New spec `e2e/figure-text.spec.ts` goes through every topic page.

One Sorting test (`e2e/sorting-logic.spec.ts`, the duplicates input) may now take 90 seconds instead of 30. It ran out of time on main as well when the computer was busy. Its steps and checks are the same. Sabih in chat, 2026-12-25: "yes, raise the Sorting test limit to 90 seconds".
