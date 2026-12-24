# Source audit, December 2026 (issue #346)

All 91 live topics were checked claim by claim against their cited sources, on 2026-12-22 and 2026-12-23. The verdicts and counts below describe the pages **as they were before the fixes**.

## Result

- **No topic failed.** 6 passed and 85 passed with fixes.
- 1193 rows were checked: 452 supported by a cited source, 403 computed, 220 true but with the citation missing, 60 unsupported and 58 wrong. Another 68 rows could not be checked, because their source could not be opened.
- Rechecks then found more, mostly overstatements ("only", "every", "always"). See "What the rechecks found".
- The whole-topic rechecks found no quiz with a wrong marked answer. The first pass did find options that were worded too strongly, such as bs-3 and ci-4; those were reworded.

## How to read it

- A row is one claim, or a small group of linked claims.
- **Supported**: a cited source says it. **Computed**: recomputed from the figure's data, or shown by arithmetic or a short proof. **Citation missing**: true, but no cited source said so. **Unsupported**: nobody could back it. **Unchecked**: the source could not be opened; not counted as checked.
- Batch 1 was done before the "citation missing" label existed, so its count there is 0 and some of its "unsupported" rows are of that kind.
- **Pass with fixes** means a wrong or unsupported claim, a missing citation or a wording fix. **Fail** would mean a wrong core claim.
- The full claim-by-claim tables, each with its source and section, are in the issue comments linked from each batch. They are not copied here.

## Verdict per topic

### Batch 1: AI and ML, 10 topics

Checked by Claude Code. Full rows: [claim table](https://github.com/sabihusman/Learning-with-Sabih/issues/346#issuecomment-7940678524).

| Topic | Verdict | Checked | Supported | Computed | Citation missing | Unsupported | Wrong | Unchecked |
|---|---|---|---|---|---|---|---|---|
| gradient-descent | pass with fixes | 13 | 6 | 5 | 0 | 1 | 1 | 0 |
| linear-regression | pass with fixes | 15 | 8 | 6 | 0 | 0 | 1 | 4 |
| neural-networks | pass with fixes | 13 | 7 | 3 | 0 | 2 | 1 | 1 |
| loss-functions | pass with fixes | 12 | 5 | 6 | 0 | 1 | 0 | 2 |
| backpropagation | pass with fixes | 16 | 10 | 4 | 0 | 1 | 1 | 1 |
| activation-functions | pass with fixes | 7 | 2 | 3 | 0 | 1 | 1 | 0 |
| overfitting | pass with fixes | 7 | 3 | 2 | 0 | 1 | 1 | 3 |
| train-validation-test | pass | 7 | 4 | 3 | 0 | 0 | 0 | 5 |
| decision-boundary | pass with fixes | 6 | 0 | 4 | 0 | 0 | 2 | 4 |
| trees-and-ensembles | pass with fixes | 11 | 5 | 5 | 0 | 0 | 1 | 6 |
| **Total** | | 107 | 50 | 41 | 0 | 7 | 9 | 26 |

### Batch 2: AI and ML, 10 topics

Checked by Claude Code. Full rows: [claim table](https://github.com/sabihusman/Learning-with-Sabih/issues/346#issuecomment-7941048285).

| Topic | Verdict | Checked | Supported | Computed | Citation missing | Unsupported | Wrong | Unchecked |
|---|---|---|---|---|---|---|---|---|
| clustering | pass with fixes | 13 | 6 | 6 | 1 | 0 | 0 | 4 |
| probability | pass with fixes | 9 | 3 | 5 | 0 | 0 | 1 | 2 |
| confusion-matrix | pass | 8 | 4 | 4 | 0 | 0 | 0 | 1 |
| tokenization | pass with fixes | 11 | 5 | 2 | 3 | 1 | 0 | 0 |
| why-models-struggle-with-math | pass with fixes | 13 | 3 | 2 | 5 | 0 | 3 | 0 |
| tensors | pass with fixes | 7 | 4 | 1 | 2 | 0 | 0 | 0 |
| broadcasting | pass with fixes | 8 | 4 | 2 | 2 | 0 | 0 | 0 |
| vectors-and-dot-products | pass | 7 | 4 | 3 | 0 | 0 | 0 | 2 |
| matrix-multiplication | pass | 10 | 6 | 4 | 0 | 0 | 0 | 0 |
| embeddings | pass with fixes | 17 | 6 | 3 | 5 | 0 | 3 | 0 |
| **Total** | | 103 | 45 | 32 | 18 | 1 | 7 | 9 |

### Batch 3: AI and ML, 9 topics

Checked by Claude Code. Full rows: [claim table](https://github.com/sabihusman/Learning-with-Sabih/issues/346#issuecomment-7941334153).

| Topic | Verdict | Checked | Supported | Computed | Citation missing | Unsupported | Wrong | Unchecked |
|---|---|---|---|---|---|---|---|---|
| attention | pass with fixes | 11 | 5 | 4 | 1 | 0 | 1 | 0 |
| positional-encoding | pass with fixes | 11 | 5 | 3 | 2 | 1 | 0 | 0 |
| transformers | pass with fixes | 12 | 6 | 1 | 5 | 0 | 0 | 0 |
| encoders-and-decoders | pass with fixes | 10 | 5 | 1 | 3 | 1 | 0 | 0 |
| rlhf | pass with fixes | 10 | 6 | 1 | 3 | 0 | 0 | 0 |
| temperature | pass with fixes | 11 | 3 | 3 | 3 | 1 | 1 | 0 |
| beam-search | pass with fixes | 10 | 2 | 3 | 3 | 0 | 2 | 1 |
| rag | pass with fixes | 10 | 5 | 2 | 3 | 0 | 0 | 1 |
| quantization | pass with fixes | 11 | 6 | 3 | 2 | 0 | 0 | 0 |
| **Total** | | 96 | 43 | 21 | 25 | 3 | 4 | 2 |

### Batch 4: Algorithms, 16 topics

Checked by Muse. Full rows: [claim table](https://github.com/sabihusman/Learning-with-Sabih/issues/346#issuecomment-7942701896).

| Topic | Verdict | Checked | Supported | Computed | Citation missing | Unsupported | Wrong | Unchecked |
|---|---|---|---|---|---|---|---|---|
| minimum-spanning-trees | pass with fixes | 16 | 8 | 7 | 1 | 0 | 0 | 0 |
| a-star-search | pass with fixes | 16 | 9 | 5 | 2 | 0 | 0 | 0 |
| big-o | pass with fixes | 19 | 5 | 6 | 7 | 1 | 0 | 0 |
| binary-search | pass with fixes | 12 | 4 | 5 | 3 | 0 | 0 | 0 |
| recursion | pass with fixes | 15 | 2 | 9 | 4 | 0 | 0 | 0 |
| sorting | pass with fixes | 25 | 7 | 12 | 6 | 0 | 0 | 0 |
| linked-list-vs-array | pass with fixes | 22 | 10 | 4 | 5 | 2 | 1 | 0 |
| hash-tables | pass with fixes | 21 | 7 | 10 | 2 | 2 | 0 | 0 |
| binary-search-trees | pass with fixes | 16 | 9 | 2 | 2 | 2 | 1 | 0 |
| graph-traversal | pass with fixes | 17 | 9 | 4 | 3 | 0 | 1 | 0 |
| topological-sort | pass with fixes | 15 | 8 | 5 | 1 | 1 | 0 | 1 |
| union-find | pass with fixes | 18 | 9 | 5 | 0 | 0 | 4 | 0 |
| heaps-and-priority-queues | pass with fixes | 16 | 7 | 5 | 4 | 0 | 0 | 0 |
| dijkstra | pass with fixes | 17 | 6 | 6 | 5 | 0 | 0 | 0 |
| dynamic-programming | pass with fixes | 16 | 4 | 8 | 3 | 1 | 0 | 1 |
| entropy-and-compression | pass with fixes | 15 | 9 | 5 | 0 | 0 | 1 | 0 |
| **Total** | | 276 | 113 | 98 | 48 | 9 | 8 | 2 |

### Batch 5: Databases, 15 topics

Checked by Muse. Full rows: [claim table](https://github.com/sabihusman/Learning-with-Sabih/issues/346#issuecomment-7960275397), [part 2](https://github.com/sabihusman/Learning-with-Sabih/issues/346#issuecomment-7960287712), [part 3](https://github.com/sabihusman/Learning-with-Sabih/issues/346#issuecomment-7960295220).

| Topic | Verdict | Checked | Supported | Computed | Citation missing | Unsupported | Wrong | Unchecked |
|---|---|---|---|---|---|---|---|---|
| relational-model | pass with fixes | 19 | 2 | 8 | 6 | 3 | 0 | 0 |
| select-where-case | pass with fixes | 18 | 0 | 9 | 8 | 1 | 0 | 0 |
| sql-injection | pass with fixes | 22 | 10 | 6 | 1 | 4 | 1 | 0 |
| joins | pass with fixes | 15 | 1 | 10 | 2 | 1 | 1 | 0 |
| group-by | pass with fixes | 16 | 0 | 7 | 8 | 1 | 0 | 0 |
| window-functions | pass with fixes | 17 | 0 | 10 | 7 | 0 | 0 | 0 |
| normalization | pass with fixes | 20 | 5 | 7 | 5 | 3 | 0 | 0 |
| indexes | pass with fixes | 24 | 3 | 9 | 6 | 6 | 0 | 0 |
| query-planning | pass with fixes | 20 | 8 | 5 | 5 | 2 | 0 | 0 |
| funnel-analysis | pass with fixes | 16 | 0 | 14 | 1 | 1 | 0 | 0 |
| sql-vs-nosql-modeling | pass with fixes | 20 | 3 | 11 | 4 | 2 | 0 | 0 |
| atomicity | pass with fixes | 18 | 10 | 5 | 2 | 0 | 1 | 0 |
| concurrency | pass with fixes | 23 | 3 | 12 | 4 | 3 | 1 | 0 |
| isolation-levels | pass with fixes | 24 | 13 | 4 | 3 | 1 | 3 | 0 |
| finding-similar-rows | pass with fixes | 25 | 3 | 12 | 6 | 4 | 0 | 0 |
| **Total** | | 297 | 61 | 129 | 68 | 32 | 7 | 0 |

### Batch 6: Systems, 11 topics

Checked by Claude Code. Full rows: [claim table](https://github.com/sabihusman/Learning-with-Sabih/issues/346#issuecomment-7941417500).

| Topic | Verdict | Checked | Supported | Computed | Citation missing | Unsupported | Wrong | Unchecked |
|---|---|---|---|---|---|---|---|---|
| network-stack-and-routing | pass with fixes | 11 | 3 | 2 | 5 | 0 | 1 | 0 |
| replication | pass with fixes | 9 | 3 | 5 | 0 | 1 | 0 | 5 |
| caching | pass with fixes | 11 | 0 | 7 | 4 | 0 | 0 | 1 |
| caching-layers | pass with fixes | 10 | 5 | 3 | 1 | 1 | 0 | 0 |
| percentiles-and-tail-latency | pass | 7 | 2 | 5 | 0 | 0 | 0 | 1 |
| load-balancing | pass with fixes | 8 | 3 | 3 | 2 | 0 | 0 | 0 |
| message-queues | pass | 9 | 5 | 4 | 0 | 0 | 0 | 4 |
| cap-theorem | pass with fixes | 11 | 7 | 3 | 0 | 0 | 1 | 0 |
| sharding | pass with fixes | 7 | 3 | 3 | 1 | 0 | 0 | 3 |
| consistent-hashing | pass with fixes | 10 | 6 | 2 | 1 | 1 | 0 | 0 |
| how-computers-run-code | pass with fixes | 10 | 7 | 2 | 0 | 0 | 1 | 3 |
| **Total** | | 103 | 44 | 39 | 14 | 3 | 3 | 17 |

### Batch 7: Systems, 10 topics

Checked by Claude Code. Full rows: [claim table](https://github.com/sabihusman/Learning-with-Sabih/issues/346#issuecomment-7941704465).

| Topic | Verdict | Checked | Supported | Computed | Citation missing | Unsupported | Wrong | Unchecked |
|---|---|---|---|---|---|---|---|---|
| race-conditions | pass with fixes | 9 | 1 | 4 | 4 | 0 | 0 | 0 |
| deadlock | pass with fixes | 6 | 0 | 4 | 2 | 0 | 0 | 2 |
| tcp-and-udp | pass with fixes | 15 | 5 | 3 | 6 | 0 | 1 | 0 |
| dns | pass with fixes | 15 | 6 | 2 | 4 | 1 | 2 | 0 |
| http-and-apis | pass with fixes | 10 | 6 | 2 | 1 | 0 | 1 | 1 |
| circuit-breaker | pass with fixes | 11 | 7 | 3 | 1 | 0 | 0 | 0 |
| idempotency | pass with fixes | 10 | 6 | 2 | 0 | 1 | 1 | 2 |
| rate-limiting | pass with fixes | 12 | 7 | 3 | 1 | 1 | 0 | 0 |
| encryption-and-public-keys | pass with fixes | 14 | 6 | 4 | 4 | 0 | 0 | 0 |
| streaming-and-buffering | pass with fixes | 12 | 6 | 3 | 2 | 1 | 0 | 0 |
| **Total** | | 114 | 50 | 30 | 25 | 4 | 5 | 5 |

### Batch 8: OOP, 10 topics

Checked by Claude Code. Full rows: [claim table](https://github.com/sabihusman/Learning-with-Sabih/issues/346#issuecomment-7965234586).

| Topic | Verdict | Checked | Supported | Computed | Citation missing | Unsupported | Wrong | Unchecked |
|---|---|---|---|---|---|---|---|---|
| classes-and-objects | pass with fixes | 8 | 4 | 1 | 2 | 0 | 1 | 0 |
| constructors-and-the-heap | pass with fixes | 7 | 5 | 0 | 0 | 0 | 2 | 1 |
| encapsulation | pass with fixes | 7 | 0 | 3 | 4 | 0 | 0 | 2 |
| inheritance | pass with fixes | 13 | 3 | 1 | 7 | 0 | 2 | 0 |
| polymorphism | pass with fixes | 9 | 3 | 1 | 4 | 0 | 1 | 1 |
| equals-and-hashcode | pass with fixes | 11 | 7 | 2 | 1 | 0 | 1 | 0 |
| abstract-classes-and-interfaces | pass with fixes | 12 | 8 | 0 | 2 | 0 | 2 | 1 |
| generics | pass with fixes | 13 | 9 | 1 | 0 | 1 | 2 | 0 |
| exceptions | pass with fixes | 8 | 5 | 1 | 0 | 0 | 2 | 1 |
| composition-vs-inheritance | pass with fixes | 9 | 2 | 3 | 2 | 0 | 2 | 1 |
| **Total** | | 97 | 46 | 13 | 22 | 1 | 15 | 7 |

## Wrong claims found, with the correct value

Ordered by how much a reader could be misled. The pull request that fixed each one is in brackets. This is a condensed list; the linked rows have the exact lines and evidence.

### Would teach something false

| Topic | What it said | Correct |
|---|---|---|
| graph-traversal | Depth-first finishing order puts each task after what it depends on | Reverse finishing order, and only with no directed cycle (#376) |
| abstract-classes-and-interfaces | Figure said `void doJob()` implementing an interface compiles | It needs `public` (#358) |
| atomicity | A half-finished transfer can never be committed | It can, if the program commits after a failed statement; the program must roll back (#378) |
| funnel-analysis | Figure said its two totals match | Only sometimes; it now compares them (#378) |
| query-planning | EXPLAIN ANALYZE shows total rows for a repeated step | PostgreSQL shows the average per run and a loops count (#378) |
| isolation-levels | The SQL standard names four problems | Three; the serialization anomaly is an addition (#372) |
| why-models-struggle-with-math | Each extra digit is another token; the last digits come out worst | Some tokenizers put up to three digits in a token; measured models get the first and last digits mostly right (#351) |
| beam-search | A longer sequence always scores lower | Adding a token can never raise a sequence's own total (#351) |
| activation-functions | 56% is the best a straight line can do | 66.4% is; 56% is where training lands (#351) |
| exceptions | Unchecked exceptions are the subclasses of `RuntimeException` | `RuntimeException`, `Error` and their subclasses (#358) |
| classes-and-objects | By default, code anywhere can change a field | Only code in the same package (#358) |
| equals-and-hashcode | Sharing a bucket by luck catches the duplicate | HashSet compares full hash codes first (#358) |
| inheritance | `super(...)` must come first; a subclass must declare a constructor | Not since Java 25; Java adds a constructor if none is declared (#358) |
| composition-vs-inheritance | Composition is one class whatever is added | One Robot class plus one class per module (#358) |

### Wrong number, name or scope

| Topic | What it said | Correct |
|---|---|---|
| neural-networks, backpropagation | All gradients cost about one more forward pass | About twice a forward pass (#351) |
| gradient-descent | Local minimum at +0.296 | +0.295 (#351) |
| linear-regression | Galton found it in 1886 | 1886 is the paper; he had said it earlier (#351) |
| overfitting, trees-and-ensembles | Training error always improves | Usually; the figures show exceptions (#351) |
| decision-boundary | One point stays misclassified; weights start at 0 | Usually two; w1 starts at 0.001 (#351) |
| probability | The base rate matters more than anything else | Specificity matters as much (#351) |
| embeddings | Older than computers; closeness in meaning; every word of the sentence | 1950s linguistics; closeness in use; other words, and only earlier ones in left-to-right models (#351) |
| temperature | Makes the scores larger | Moves them further from zero (#351) |
| attention | Most of its weight | Its largest weight, 0.41 (#351) |
| cap-theorem | CAP's C is stricter than ACID's | They mean different things (#352) |
| how-computers-run-code | Switching registers costs microseconds | From under one to a few microseconds (#352) |
| network-stack-and-routing | No device reads it | The switch never reads it; the receiving host does (#352) |
| dns | Three referrals; nothing is sent to anyone | Two; nothing is sent to the resolvers (#352) |
| http-and-apis | A 4xx means the request must change | Usually; not for 408 or 429 (#352) |
| tcp-and-udp | Message edges are lost only in TCP | Also within a QUIC stream (#352) |
| idempotency | Stripe replays errors and keeps keys 24 hours | In version 1 of its API (#352) |
| linked-list-vs-array | Every append copies the whole array; the processor cannot fetch ahead | Every append after the first; it cannot when nodes are scattered (#356, #376) |
| binary-search-trees | Average depth is about 2 ln n | Grows like 2 ln n (#356) |
| union-find | Nothing else is stored; one union per edge; every operation is nearly constant | Rank is stored too; only when roots differ; on average over many operations (#356, #376) |
| entropy-and-compression | The gap is always under one bit; a code table must always be sent | With two or more symbols; adaptive compressors send none (#356, #376) |
| binary-search | log2(n) is the halvings until none are left | Until one is left (#376) |
| dijkstra | Every step pops or pushes | Some steps push nothing (#376) |
| recursion | The number of calls sets the time | When each call does a fixed amount of work (#376) |
| big-o | The exponential line leaves the chart | It climbs to about 70% of the axis (#372) |
| hash-tables | A real table rehashes in one insert | Many do; Redis spreads the work (#372) |
| indexes | A multi-column index needs its first column | It mainly helps those queries; PostgreSQL can skip through (#372) |
| sql-injection | A bound `%` matches every name; the figure reads input as a database would | Not a NULL name; it is a small evaluator with fewer operators (#355, #378) |
| joins | The join choice always changes the row count | Not when every row matches (#355) |
| atomicity | MySQL undoes only the failed statement; rollback undoes everything | A deadlock rolls back the whole transaction; sequence counters stay changed (#355, #378) |
| concurrency | A plain SELECT takes no lock; every fix closes the gap | No row lock; a version check detects the change instead (#355, #378) |
| isolation-levels | Levels are defined by three problems; a statement sees only committed rows | Serializable is defined by its effect; it also sees its own changes (#355) |
| group-by | Over all-NULL rows, both counts return 0 | `COUNT(*)` still counts the rows (#378) |
| finding-similar-rows | Only rankings on one query carry meaning | Distances compare across queries with the same operator and vectors (#378) |
| select-where-case | `CASE` is computed last; a catch-all `ELSE` hides values | Sorting comes later; only an `ELSE` with a valid label hides them (#378) |
| normalization | Every fact is stored once | The plan price is; third normal form still allows some repeats (#378) |
| sql-vs-nosql-modeling | The scores ignore indexes | One of the two assumes an index (#378) |
| generics | Four cases; every list is the same class at run time | Five; lists made from the same class are (#358) |
| constructors-and-the-heap | `new` does three things; "fields uninitialized" | The whole line does; the field is null (#358) |
| polymorphism | `activate()` is overridden in Robot | Declared in Robot, overridden below it (#358) |
| exceptions | The figure's trace is Java's own | A JavaScript copy with the same order (#358) |
| abstract-classes-and-interfaces, composition-vs-inheritance | The clash arises "only" between two defaults; any interface change reaches every module | Between two interfaces with no parent version; only a required method does (#358) |

### From the OOP recheck (#380)

| Topic | What it said | Correct |
|---|---|---|
| classes-and-objects | A `public` field can be changed from anywhere; the figure's limits looked like Java's | By code that can reach the class; the figure now says the limits are its own |
| constructors-and-the-heap | An object lives only as long as it can be reached; field initialiser order | At least that long; the parent constructor, then this class's field initialisers, then the rest |
| encapsulation | Any code anywhere can write a public field; `withdraw()` is the only check needed | Code that can reach it; every method that changes the balance needs a check |
| polymorphism | A HashSet calls both `equals` and `hashCode` on each object; there are three kinds | `equals` only when hash codes match; the page covers three |
| equals-and-hashcode | Every class can override them | Usually; enums cannot |
| abstract-classes-and-interfaces | A bound accepts any type that implements `Comparable`; two defaults always clash | One comparable to itself; only between unrelated interfaces |
| exceptions | The rest of the method does not run; every escape prints a stack trace | `catch` and `finally` blocks run; printing the trace is the normal behaviour, not a rule |
| composition-vs-inheritance | Java's combinations always multiply; composition avoids both problems | With parent classes alone; it swaps them for forwarding code and a shared interface |

## What the rechecks found

Muse rechecked every wrong finding from batches 1 to 3, 6, 7 and 8: 41 of 43 confirmed, 2 partly, none overturned. Claude Code checked the wrong findings from batches 4 and 5 against the pages while fixing them. Then whole topics were rechecked:

- 1 topic in 5 from every batch. The Algorithms, Databases and OOP samples still had wrong statements in 6 of 9 topics; AI and ML and Systems had them in 1 of 10.
- So, with Sabih's yes, the other 32 Algorithms, Databases and OOP topics were rechecked too. The other AI and ML and Systems topics were not.

| Recheck | Topics | Wrong or overstated | Unsupported | Smaller | Fixed in | Rows |
|---|---|---|---|---|---|---|
| Algorithms and Databases, sample | 7 | 8 points in all | | | #372 | [comment](https://github.com/sabihusman/Learning-with-Sabih/issues/346#issuecomment-7977995325) |
| OOP, sample (inheritance, generics) | 2 | 3 | | | #374 | [comment](https://github.com/sabihusman/Learning-with-Sabih/issues/346#issuecomment-7979750382) |
| Algorithms and Databases, the rest | 24 | 32 | 2 | 43 | #376, #378 | [1](https://github.com/sabihusman/Learning-with-Sabih/issues/346#issuecomment-7980549164), [2](https://github.com/sabihusman/Learning-with-Sabih/issues/346#issuecomment-7980551571), [3](https://github.com/sabihusman/Learning-with-Sabih/issues/346#issuecomment-7980553640) |
| OOP, the rest | 8 | 31 | 11 | | #380 | [comment](https://github.com/sabihusman/Learning-with-Sabih/issues/346#issuecomment-7980729675) |

#380 lists the findings that were left as they are, with a reason for each. It merged before its review by Muse; Muse reviewed it after merge on 2026-12-24: pass.

## Fixes

- Wrong and unsupported claims: #351 (AI and ML), #352 (Systems), #355 (Databases), #356 (Algorithms), #358 (OOP).
- Missing citations: #360 (up to 8 sources per topic, links to official documentation), then #362 (OOP), #364 (Systems), #366 (AI and ML), #368 (Databases), #370 (Algorithms).
- Rechecks: #372, #374, #376, #378, #380.

## Still open

- **Claims with no listed source:** AVL trees being the first self-balancing trees; most JavaScript engines not reusing tail-call frames; the Bellman and Kahn history; random restarts and momentum helping gradient descent; made-up addresses for virtual machines on the network-stack page; what the letters in SQL stand for.
- **Sources nobody could open** (paywalls and books): the unchecked rows above. They are not confirmed either way.
- **Figures:** the text and data of the changed figures were checked in code, not by eye in a browser.
- Official documentation links can move, so they need a check from time to time.
