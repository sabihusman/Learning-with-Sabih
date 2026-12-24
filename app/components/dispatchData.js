// Two decisions about "which method runs", made at two different times.
//   Overloading: several methods share a name and differ in parameter types. The
//     compiler picks one from the DECLARED type of the argument, before the program runs.
//   Overriding: a subclass replaces a parent's instance method. The version that runs is
//     picked from the object's ACTUAL class, while the program runs.
// The class tree and the overloads are fixed; every answer is worked out from them.

export const CLASSES = {
  Robot: { parent: null, overridesActivate: true, label: 'Generic activation' },
  GuardBot: { parent: 'Robot', overridesActivate: true, label: 'Arming sensors and patrol route' },
  CleaningBot: { parent: 'Robot', overridesActivate: true, label: 'Starting vacuum and mop' },
  NightGuardBot: { parent: 'GuardBot', overridesActivate: false, label: null },
}
export const CLASS_NAMES = Object.keys(CLASSES)

// The overloads of inspect(...): one for any Robot, one more specific for a GuardBot.
export const OVERLOADS = ['Robot', 'GuardBot']

export function ancestry(name) {
  const chain = []
  for (let c = name; c; c = CLASSES[c].parent) chain.push(c)
  return chain
}

// A variable of type `declared` may hold an object of class `actual` only if actual is
// declared or a subclass of it.
export const isAllowed = (declared, actual) => ancestry(actual).includes(declared)
export const allowedActuals = (declared) => CLASS_NAMES.filter((actual) => isAllowed(declared, actual))

// Compile time: the most specific overload whose parameter type the DECLARED type fits.
// The actual class of the object plays no part.
export function chooseOverload(declared) {
  const fits = ancestry(declared).find((cls) => OVERLOADS.includes(cls))
  return `inspect(${fits} r)`
}

// Run time: start at the ACTUAL class and climb to the first class that defines
// activate(). The declared type plays no part.
export function chooseOverride(actual) {
  const cls = ancestry(actual).find((c) => CLASSES[c].overridesActivate)
  return { cls, method: `${cls}.activate()`, output: CLASSES[cls].label }
}

export function resolve(declared, actual) {
  return { declared, actual, overload: chooseOverload(declared), override: chooseOverride(actual) }
}
