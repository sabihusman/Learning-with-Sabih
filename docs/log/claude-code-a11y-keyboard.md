# claude-code-a11y-keyboard (#415, PR 2 of 2)

- Topic pages have a `<main>`, so a screen reader can jump past the header. The home and chapter pages already had one.
- Code boxes and drawings that scroll sideways can be reached and scrolled with the keyboard in every browser. New `app/components/ScrollAreas.jsx`, mounted once in the topic layout, makes an area a tab stop only while it scrolls and holds nothing else to land on.
- The SQL script in the Atomicity figure is no longer hidden from screen readers.
- New test `e2e/keyboard-scroll.spec.ts`: all 95 topic pages at 375 px, and the marker on every page.
- The quicksort test in `e2e/sorting-logic.spec.ts` may take 90 seconds, like its neighbour (Sabih, 2027-01-01: "yes, raise the Sorting test limit to 90 seconds"). What it checks is the same.
