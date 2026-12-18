# Learn with Sabih: areas

One table: each area of the repo, the paths it covers, the Playwright specs
(test ids) that guard it, and the hot files a change there touches. The gate
script reads this table to pick specs: `npm run gate` (see
[CODEMAP.md](CODEMAP.md), step 7). The PR check (`e2e / test`) makes the same
choice through `node scripts/gate.mjs --ci` (Tier B, #292) and prints the spec
files it ran; the nightly run still runs every spec. State and rules live in
[INDEX.md](INDEX.md).

How the gate uses it:

- Chapter rows (path globs with `<slug>`) are worked out by the script from
  `app/topicList.js`: a topic counts as touched when its page folder, its
  assessment or sources JSON, or any `app/` file its page imports changes.
  Their test ids are listed here for reading only; refresh them with
  `npm run gate -- --areas` when a topic or spec is added.
- Every other row is read as written: a changed file that matches a path glob
  adds that row's specs. "All specs" means the full suite.
- The shared specs (`smoke`, `sources`, `heading-anchors`, `nav`,
  `topic-order`, `search`) run on every gate, as do changed spec files and
  any spec that imports a changed file.
- The full suite runs instead when a hot file below changes, when a matching
  row says "All specs", or when a changed tracked file outside docs matches no
  row, no topic and no spec. Hot files for this rule (`HOT_FILES` in
  `scripts/gate.mjs`): `app/topicList.js`, both registries, the six shared
  specs, `e2e/util.ts`, `package.json`, `package-lock.json`,
  `playwright.config.ts`, `.github/workflows/**` and `scripts/gate.mjs`.
- A chapter's test ids include shell specs, such as `site-header` or
  `interactions`, when they open one of that chapter's pages.

Hot files: many changes touch them, so two open PRs that both touch one
conflict. An issue that touches one says so.

- `app/topicList.js`: every new topic adds a row and renumbers the rows after it.
- `app/components/assessment/registry.js` and `app/components/sources/registry.js`: every new topic registers here.
- `e2e/smoke.spec.ts`, `e2e/sources.spec.ts`, `e2e/heading-anchors.spec.ts`: topic lists and counts.
- `e2e/nav.spec.ts`: names the first and last topics' neighbours.
- `e2e/topic-order.spec.ts`, `e2e/search.spec.ts`: site order and every heading anchor.
- `package.json` and `package-lock.json`: scripts and dependencies.

| Area | Path globs | Test ids (specs) | Hot files |
| --- | --- | --- | --- |
| AI and ML | `app/topics/<slug>/**`, `content/assessments/<slug>.json`, `content/sources/<slug>.json` and the `app/` files each page imports, for every AI and ML slug in `app/topicList.js` | `attention-logic`, `backprop-logic`, `beam-search-logic`, `chapter-routes`, `decision-boundary-logic`, `drawer`, `embedding-math-logic`, `encoder-decoder-logic`, `fontsize`, `gradient-descent-status`, `gradient-step-logic`, `interactions`, `leakage-logic`, `length-bias-logic`, `loss-functions-logic`, `matmul-logic`, `overfitting-ucurve`, `paced-interval-semantics`, `positional-encoding-logic`, `probability-logic`, `qkv-logic`, `quantization-logic`, `rag-logic`, `regression-logic`, `site-header`, `temperature-logic`, `transformer-block-logic`, `transformer-logic`, `trees-logic`, `vectors-logic` | `app/topicList.js`, both registries, `smoke`, `sources`, `heading-anchors`, `nav` (first topic), `topic-order`, `search` specs |
| Algorithms and Data Structures | same pattern, for every Algorithms and Data Structures slug | `big-o-logic`, `bst-logic`, `dijkstra-logic`, `dp-logic`, `entropy-compression-logic`, `equality-logic`, `exceptions-logic`, `graph-traversal-code-panel`, `graph-traversal-logic`, `hash-table-logic`, `heaps-logic`, `interactions`, `linked-list-logic`, `paced-interval-semantics`, `run-code-logic`, `sorting-logic`, `topological-sort-logic`, `union-find-logic` | `app/topicList.js`, both registries, `smoke`, `sources`, `heading-anchors`, `topic-order`, `search` specs |
| Databases and SQL | same pattern, for every Databases and SQL slug | `anomaly-logic`, `concurrency-logic`, `funnel-logic`, `index-logic`, `interactions`, `mvcc-logic`, `query-plan-logic`, `similar-rows-logic`, `site-header`, `sql-injection-logic`, `sql-nosql-logic`, `vector-search-logic`, `window-functions-logic` | `app/topicList.js`, both registries, `smoke`, `sources`, `heading-anchors`, `topic-order`, `search` specs |
| Systems and Networking | same pattern, for every Systems and Networking slug | `abr-logic`, `brand`, `caching-layers-logic`, `caching-logic`, `cap-quorum-logic`, `consistent-hashing-logic`, `deadlock-logic`, `dns-propagation-logic`, `encryption-logic`, `http-logic`, `interactions`, `message-queues-logic`, `network-stack-logic`, `probability-logic`, `race-conditions-logic`, `replication-logic`, `run-code-logic`, `sharding-logic`, `site-header`, `split-brain-logic`, `streaming-logic`, `tcp-udp-logic` | `app/topicList.js`, both registries, `smoke`, `sources`, `heading-anchors`, `topic-order`, `search` specs |
| Object-Oriented Programming | same pattern, for every Object-Oriented Programming slug | `abstract-interface-logic`, `assessment-ui`, `encapsulation-logic`, `equality-logic`, `exceptions-logic`, `generics-logic`, `oop-classes`, `oop-dispatch`, `oop-inheritance`, `run-code-logic` | `app/topicList.js`, both registries, `smoke`, `sources`, `heading-anchors`, `nav` (last topic), `topic-order`, `search` specs |
| Shared shell | `app/layout.jsx`, `app/page.jsx`, `app/page.module.css`, `app/globals.css`, `app/topics/layout.jsx`, `app/topics/TopicNav.jsx`, `app/topics/TopicNav.module.css`, `app/chapters/**`, `app/site.js`, `app/sectionColors.js`, `app/sitemap.js`, `app/robots.js`, `app/components/SiteHeader.jsx`, `app/components/ContentsDrawer.jsx`, `app/components/contentsSections.js`, `app/components/FontSizeControl.jsx`, `app/components/search/**`, `app/search-index.json`, `mdx-components.jsx`, `next.config.mjs` | `homepage`, `site-header`, `drawer`, `fontsize`, `brand`, `chapter-routes`, `section-colors-logic`, `sitemap-logic`, `interactions` | `app/topicList.js` |
| Content | `content/**`, `scripts/validate-content.mjs` | `assessment-logic` (plus npm run validate:content; a topic's own JSON also runs that topic's specs) | none |
| Assessment | `app/components/assessment/**` | `assessment-logic`, `assessment-ui` | `app/components/assessment/registry.js` |
| Sources | `app/components/sources/**` | `sources` | `app/components/sources/registry.js` |
| Tests and tooling | `e2e/util.ts`, `e2e/serve-out.mjs`, `playwright.config.ts`, `package.json`, `package-lock.json`, `eslint.config.mjs`, `jsconfig.json`, `.github/workflows/**`, `scripts/gate.mjs` | All specs | `package.json`, `package-lock.json` |
| Docs | `docs/**`, `*.md` | none beyond the shared specs | `docs/INDEX.md` (the merger updates it) |
