// Base rates and conditional probability, as counts of people. A test is given to
// everyone in a population; some people have the condition. Sensitivity is the share
// of people with the condition who test positive; specificity is the share of people
// without it who test negative. Every number below follows from those three.

export const POPULATION = 10000
export const GRID = 100 // drawn as 100 rows of 100

export const PRESETS = [
  { id: 'rare', label: 'rare condition, 99% test', prevalence: 0.01, sensitivity: 0.99, specificity: 0.99 },
  { id: 'very-rare', label: 'very rare, same test', prevalence: 0.001, sensitivity: 0.99, specificity: 0.99 },
  { id: 'common', label: 'common condition, same test', prevalence: 0.2, sensitivity: 0.99, specificity: 0.99 },
  { id: 'weaker', label: 'rare, weaker test', prevalence: 0.01, sensitivity: 0.9, specificity: 0.9 },
]

// Exact probabilities from Bayes' rule.
export function exact(prevalence, sensitivity, specificity) {
  const truePos = sensitivity * prevalence
  const falsePos = (1 - specificity) * (1 - prevalence)
  const trueNeg = specificity * (1 - prevalence)
  const falseNeg = (1 - sensitivity) * prevalence
  return {
    positive: truePos + falsePos, // P(positive)
    ppv: truePos / (truePos + falsePos), // P(condition | positive)
    npv: trueNeg / (trueNeg + falseNeg), // P(no condition | negative)
    accuracy: truePos + trueNeg,
  }
}

// The same thing as whole people out of POPULATION, rounded to the nearest person.
export function counts(prevalence, sensitivity, specificity, n = POPULATION) {
  const sick = Math.round(n * prevalence)
  const tp = Math.round(sick * sensitivity)
  const well = n - sick
  const fp = Math.round(well * (1 - specificity))
  return { n, sick, well, tp, fn: sick - tp, fp, tn: well - fp }
}

// The grid is filled in this order, so each group is one run of cells.
export const GROUPS = [
  { id: 'tp', label: 'has it, tests positive' },
  { id: 'fn', label: 'has it, tests negative' },
  { id: 'fp', label: 'does not have it, tests positive' },
  { id: 'tn', label: 'does not have it, tests negative' },
]

// Rectangles for each group: one per row the group touches, so 10,000 people draw as
// a few hundred rectangles.
export function runs(c) {
  const out = []
  let start = 0
  for (const g of GROUPS) {
    const end = start + c[g.id]
    let i = start
    while (i < end) {
      const row = Math.floor(i / GRID)
      const rowEnd = Math.min(end, (row + 1) * GRID)
      out.push({ group: g.id, row, col: i % GRID, width: rowEnd - i })
      i = rowEnd
    }
    start = end
  }
  return out
}

// The chance that at least one of n independent events happens, each with chance p.
export const atLeastOne = (p, n) => 1 - (1 - p) ** n
