// Data for the RAG topic. The knowledge base, similarity scores, and answers are all
// hand-authored and illustrative. They are NOT produced by a real embedding model or a
// real language model; the point is the pipeline (retrieve -> augment -> generate) and
// the contrast between answering from memory and answering from retrieved context.
//
// The knowledge base is about a fictional company so that, by construction, none of it
// could be in a model's training data: every answer below depends on retrieval.

export const COMPANY = 'Nimbus Robotics'
export const TOP_K = 2

export const KB = [
  { id: 'c1', text: 'Nimbus Robotics was founded in 2021 and is based in Lisbon, Portugal.' },
  { id: 'c2', text: 'The Nimbus R2 has a 5200 mAh battery and runs for 180 minutes on a full charge.' },
  { id: 'c3', text: 'Nimbus offers a 2-year warranty, and returns are accepted within 30 days of delivery.' },
  { id: 'c4', text: 'Voice control for the R2 was added in firmware 3.4, used through the Nimbus app.' },
  { id: 'c5', text: 'The R2 maps your home with lidar and can store up to 5 separate floor plans.' },
  { id: 'c6', text: 'Nimbus support is open 9am to 6pm WET, Monday to Friday.' },
]

export const KB_BY_ID = Object.fromEntries(KB.map((c) => [c.id, c]))

// Each query carries hand-authored similarity scores per chunk (closeness = relevance,
// the embeddings idea), the answer a bare model might give from memory (with its failure
// mode), and the answer grounded in the retrieved chunks.
export const QUERIES = [
  {
    id: 'voice',
    headline: true, // the payoff: bare model is confidently wrong, RAG is right
    text: 'Which firmware added voice control to the R2?',
    scores: { c4: 0.93, c5: 0.28, c2: 0.2, c6: 0.14, c1: 0.1, c3: 0.08 },
    bare: { text: 'Voice control has been built into the R2 since it launched.', mode: 'confident, but made up' },
    rag: 'Voice control was added in firmware 3.4, used through the Nimbus app.',
  },
  {
    id: 'battery',
    text: 'How long does the R2 run on one charge?',
    scores: { c2: 0.91, c5: 0.34, c4: 0.22, c1: 0.12, c3: 0.1, c6: 0.08 },
    bare: { text: 'Most robot vacuums run about 90 to 120 minutes per charge.', mode: 'generic guess' },
    rag: 'It runs for 180 minutes on a full charge (the R2 has a 5200 mAh battery).',
  },
  {
    id: 'returns',
    text: 'What is the return policy?',
    scores: { c3: 0.89, c6: 0.3, c1: 0.18, c2: 0.12, c5: 0.1, c4: 0.08 },
    bare: { text: 'Return windows are usually around 14 to 30 days, but it depends on the seller.', mode: 'vague' },
    rag: 'Returns are accepted within 30 days of delivery, and there is a 2-year warranty.',
  },
  {
    id: 'founded',
    text: 'When was Nimbus Robotics founded?',
    scores: { c1: 0.9, c6: 0.22, c3: 0.16, c2: 0.12, c5: 0.1, c4: 0.08 },
    bare: { text: 'I could not find reliable information about when Nimbus Robotics was founded.', mode: 'declines' },
    rag: 'In 2021. Nimbus Robotics is based in Lisbon, Portugal.',
  },
  {
    // The knowledge base does not contain the answer. The closest chunk is about
    // voice control, so it scores well and is retrieved, but it does not say
    // anything about Alexa: close is not the same as relevant.
    id: 'alexa',
    answerable: false,
    text: 'Does the R2 work with Alexa?',
    scores: { c4: 0.62, c5: 0.24, c2: 0.2, c6: 0.15, c1: 0.11, c3: 0.07 },
    bare: { text: 'Yes, the R2 works with Alexa and other major voice assistants.', mode: 'confident, but made up' },
    rag: 'The context does not say. It mentions voice control through the Nimbus app, added in firmware 3.4, but nothing about Alexa.',
  },
]

// chunks sorted by similarity for a query (highest first)
export function ranked(query) {
  return KB.map((c) => ({ ...c, score: query.scores[c.id] ?? 0 })).sort((a, b) => b.score - a.score)
}

// the k retrieved chunk ids for a query (k defaults to TOP_K)
export function retrievedIds(query, k = TOP_K) {
  return ranked(query).slice(0, k).map((c) => c.id)
}

// ── the assembled prompt (item 44) ────────────────────────────────────────────────
// What the Augment step actually produces: one block of text, made of fixed
// instructions, the retrieved chunks, and the question. This is everything the model
// receives; it has no other access to the knowledge base.
export const K_CHOICES = [1, 2, 3, 4]
export const INSTRUCTIONS =
  'Answer the question using only the context below. If the context does not contain the answer, say so.'

// A simple, honest token count: each run of letters or digits is one token and each
// punctuation mark is one token. Real tokenizers split differently (see the
// Tokenization topic), usually giving somewhat more tokens than this.
export function countTokens(text) {
  const m = text.match(/[A-Za-z0-9]+|[^\sA-Za-z0-9]/g)
  return m ? m.length : 0
}

export function assemblePrompt(query, k = TOP_K) {
  const chunks = retrievedIds(query, k).map((id, i) => ({ id, n: i + 1, text: KB_BY_ID[id].text, line: `[${i + 1}] ${KB_BY_ID[id].text}` }))
  const contextText = ['Context:', ...chunks.map((c) => c.line)].join('\n')
  const questionText = `Question: ${query.text}`
  const text = [INSTRUCTIONS, '', contextText, '', questionText].join('\n')
  const tokens = {
    instructions: countTokens(INSTRUCTIONS),
    context: countTokens(contextText),
    question: countTokens(questionText),
  }
  return { instructions: INSTRUCTIONS, chunks, contextText, questionText, text, tokens: { ...tokens, total: tokens.instructions + tokens.context + tokens.question } }
}
