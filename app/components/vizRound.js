// Node (the build and the dev server) and the browser can disagree in the last
// digit of Math.exp, Math.log, Math.sin, Math.cos, Math.tanh and their relatives,
// and which of them disagree changes between browser versions. Written unrounded
// into an SVG or style attribute, that one digit is a hydration mismatch. Round
// every such value where it is rendered. The data modules and the numbers shown
// as text keep their full precision.
export const r2 = (x) => Math.round(x * 100) / 100

// For data-* attributes that specs read back as numbers. Twelve decimals is far
// coarser than a last-digit difference and far finer than any assertion on them.
export const r12 = (x) => Math.round(x * 1e12) / 1e12
