// Topics with a live assessment. Each entry loads that topic's questions only when
// its button is pressed (webpack splits every JSON file into its own chunk), so a
// page never downloads another topic's questions. A topic that is not listed here
// shows no button and keeps its static Summary and check block (decision D4).
// scripts/validate-content.mjs fails the build if this list and the files in
// content/assessments/ disagree.
export const ASSESSMENTS = {
  'gradient-descent': () => import('../../../content/assessments/gradient-descent.json'),
  'hash-tables': () => import('../../../content/assessments/hash-tables.json'),
  joins: () => import('../../../content/assessments/joins.json'),
  'cap-theorem': () => import('../../../content/assessments/cap-theorem.json'),
  encapsulation: () => import('../../../content/assessments/encapsulation.json'),
  'binary-search': () => import('../../../content/assessments/binary-search.json'),
  'binary-search-trees': () => import('../../../content/assessments/binary-search-trees.json'),
  recursion: () => import('../../../content/assessments/recursion.json'),
  'big-o': () => import('../../../content/assessments/big-o.json'),
  sorting: () => import('../../../content/assessments/sorting.json'),
  'graph-traversal': () => import('../../../content/assessments/graph-traversal.json'),
  'heaps-and-priority-queues': () => import('../../../content/assessments/heaps-and-priority-queues.json'),
  'linked-list-vs-array': () => import('../../../content/assessments/linked-list-vs-array.json'),
  dijkstra: () => import('../../../content/assessments/dijkstra.json'),
  'dynamic-programming': () => import('../../../content/assessments/dynamic-programming.json'),
  'entropy-and-compression': () => import('../../../content/assessments/entropy-and-compression.json'),
  'relational-model': () => import('../../../content/assessments/relational-model.json'),
  'select-where-case': () => import('../../../content/assessments/select-where-case.json'),
  'group-by': () => import('../../../content/assessments/group-by.json'),
  'window-functions': () => import('../../../content/assessments/window-functions.json'),
  'funnel-analysis': () => import('../../../content/assessments/funnel-analysis.json'),
  'sql-vs-nosql-modeling': () => import('../../../content/assessments/sql-vs-nosql-modeling.json'),
  atomicity: () => import('../../../content/assessments/atomicity.json'),
  concurrency: () => import('../../../content/assessments/concurrency.json'),
  'finding-similar-rows': () => import('../../../content/assessments/finding-similar-rows.json'),
  'network-stack-and-routing': () => import('../../../content/assessments/network-stack-and-routing.json'),
  'caching-layers': () => import('../../../content/assessments/caching-layers.json'),
  'percentiles-and-tail-latency': () => import('../../../content/assessments/percentiles-and-tail-latency.json'),
  'load-balancing': () => import('../../../content/assessments/load-balancing.json'),
  sharding: () => import('../../../content/assessments/sharding.json'),
  'consistent-hashing': () => import('../../../content/assessments/consistent-hashing.json'),
  'race-conditions': () => import('../../../content/assessments/race-conditions.json'),
  deadlock: () => import('../../../content/assessments/deadlock.json'),
  'encryption-and-public-keys': () => import('../../../content/assessments/encryption-and-public-keys.json'),
  'activation-functions': () => import('../../../content/assessments/activation-functions.json'),
  overfitting: () => import('../../../content/assessments/overfitting.json'),
  'confusion-matrix': () => import('../../../content/assessments/confusion-matrix.json'),
  tokenization: () => import('../../../content/assessments/tokenization.json'),
  'why-models-struggle-with-math': () => import('../../../content/assessments/why-models-struggle-with-math.json'),
  tensors: () => import('../../../content/assessments/tensors.json'),
  broadcasting: () => import('../../../content/assessments/broadcasting.json'),
  attention: () => import('../../../content/assessments/attention.json'),
  rlhf: () => import('../../../content/assessments/rlhf.json'),
  quantization: () => import('../../../content/assessments/quantization.json'),
}

export const hasAssessment = (slug) => Object.prototype.hasOwnProperty.call(ASSESSMENTS, slug)
