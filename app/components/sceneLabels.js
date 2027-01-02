// Where things go in the 3D figures: how far back the camera sits so everything fits, and where
// each word sits around its dot. Plain numbers only, no three.js, so a test can check it. The
// camera always looks at the centre of the scene, because panning is off in both figures.

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a) => {
  const l = Math.hypot(...a)
  return a.map((v) => v / l)
}

// Words are never drawn smaller than this on screen, in pixels.
export const MIN_LABEL_PX = 13
// What a word's <Text> is called in the scene, so SceneLayout can find it.
export const labelName = (id) => `label-${id}`

// Space kept between a word and its dot, and between a word and the edge, in pixels.
const GAP = 4
const EDGE = 3

// Both scenes are wide and flat. On a canvas that is taller than it is wide (a phone), turn them a
// quarter turn so the long side runs down the screen; what was on the left is then at the top.
export const isTall = (size) => size.width < size.height
export const turnPoint = ([x, y, z], tall) => (tall ? [y, -x, z] : [x, y, z])

// A point in the scene to canvas pixels, and how many pixels one unit is at that depth.
export function projectPoint(point, eye, size, fov) {
  const back = unit(eye)
  const right = unit(cross([0, 1, 0], back))
  const up = cross(back, right)
  const d = sub(point, eye)
  const depth = -dot(back, d)
  const scale = size.height / (2 * Math.tan((fov * Math.PI) / 360) * depth)
  return { x: size.width / 2 + dot(right, d) * scale, y: size.height / 2 - dot(up, d) * scale, scale, depth }
}

// On-screen size of a word: as drawn in the scene, but never below MIN_LABEL_PX.
export const labelPx = (fontSize, scale) => Math.max(fontSize * scale, MIN_LABEL_PX)

// Camera position: the figure's own one, moved straight back until every dot has room for its word.
export function fitCamera({ items, camera, max, size, fov, fontSize, radius }) {
  const from = Math.hypot(...camera)
  const way = unit(camera)
  const at = (distance) => way.map((v) => v * distance)
  const fits = (eye) =>
    items.every(({ pos, label }) => {
      const p = projectPoint(pos, eye, size, fov)
      const px = labelPx(fontSize, p.scale)
      const halfWord = label.length * px * 0.3 + EDGE
      const halfDot = radius * p.scale + GAP + px + EDGE
      return p.x > halfWord && p.x < size.width - halfWord && p.y > halfDot && p.y < size.height - halfDot
    })
  for (let distance = from; distance < max; distance += 0.25) if (fits(at(distance))) return at(distance)
  return at(max)
}

// Places a word can sit, as steps from its dot: x and y in {-1, 0, 1}, far = one line further out.
// Half a step in x slides a word above or below its dot sideways, with the dot still under it.
const SPOTS = {
  above: [0, -1, 0],
  below: [0, 1, 0],
  right: [1, 0, 0],
  left: [-1, 0, 0],
  aboveRight: [1, -1, 0],
  aboveLeft: [-1, -1, 0],
  belowRight: [1, 1, 0],
  belowLeft: [-1, 1, 0],
  slideAboveRight: [0.5, -1, 0],
  slideAboveLeft: [-0.5, -1, 0],
  slideBelowRight: [0.5, 1, 0],
  slideBelowLeft: [-0.5, 1, 0],
  farAbove: [0, -1, 1],
  farBelow: [0, 1, 1],
}

const SIDE = 0.75 // a diagonal word starts at this share of the dot's radius

function spotBox(item, name) {
  const [sx, sy, far] = SPOTS[name]
  const { x, y, r, w, h } = item
  const diagonal = Math.abs(sx) === 1 && sy !== 0
  const out = diagonal ? r * SIDE : r + GAP
  const cx = Math.abs(sx) === 1 ? x + sx * (out + w / 2) : x + sx * w * 0.7
  const cy = y + sy * (out + h / 2 + far * h)
  return { x: cx - w / 2, y: cy - h / 2, w, h }
}

const overlap = (a, b) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))

// Length of the part of a line that lies inside a box.
function lineInside(box, [x1, y1, x2, y2]) {
  let from = 0
  let to = 1
  for (const [start, step, low, high] of [
    [x1, x2 - x1, box.x, box.x + box.w],
    [y1, y2 - y1, box.y, box.y + box.h],
  ]) {
    if (Math.abs(step) < 1e-9) {
      if (start < low || start > high) return 0
      continue
    }
    const a = (low - start) / step
    const b = (high - start) / step
    from = Math.max(from, Math.min(a, b))
    to = Math.min(to, Math.max(a, b))
  }
  return to > from ? (to - from) * Math.hypot(x2 - x1, y2 - y1) : 0
}

const outside = (box, size) => {
  const wide = Math.max(0, EDGE - box.x) + Math.max(0, box.x + box.w + EDGE - size.width)
  const high = Math.max(0, EDGE - box.y) + Math.max(0, box.y + box.h + EDGE - size.height)
  return wide * box.h + high * box.w
}

// From a dot's edge to the nearest point of a box.
export const dotToBox = ({ x, y, r }, box) =>
  Math.hypot(Math.max(box.x - x, 0, x - box.x - box.w), Math.max(box.y - y, 0, y - box.y - box.h)) - r

// items: { id, x, y, r, w, h, first } in pixels: the dot, the size of its word, and the spots to
// try first. lines: { ends: [x1, y1, x2, y2], width } in pixels. before: last result, so a word stays where it is
// while the reader turns the figure, unless another spot is clearly better.
// Returns { id: { spot, x, y, w, h } }, the box of each word.
export function placeLabels({ items, lines = [], size, before = {} }) {
  const names = Object.keys(SPOTS)
  const options = items.map((item) => {
    const order = [...item.first, ...names.filter((n) => !item.first.includes(n))]
    return order.map((spot, rank) => {
      const box = spotBox(item, spot)
      let cost = rank * 2 + outside(box, size) * 50 - (before[item.id]?.spot === spot ? 12 : 0)
      for (const other of items) {
        if (other === item) continue
        cost += Math.max(0, -dotToBox(other, box)) * 20
        // a word next to another word's dot reads as that dot's name
        cost += Math.max(0, dotToBox(item, box) + 2 - dotToBox(other, box)) * 15
      }
      for (const { ends, width } of lines) {
        const clear = width / 2 + 1
        cost += lineInside({ x: box.x - clear, y: box.y - clear, w: box.w + 2 * clear, h: box.h + 2 * clear }, ends) * 3
      }
      return { spot, box, cost }
    })
  })
  const padded = (b) => ({ x: b.x - 2, y: b.y - 1, w: b.w + 4, h: b.h + 2 })
  const chosen = options.map((o) => o.find((c) => c.spot === before[items[options.indexOf(o)].id]?.spot) ?? o[0])
  // Each word in turn takes its best spot given where the others are, until nothing moves.
  for (let pass = 0; pass < 8; pass += 1) {
    let moved = false
    options.forEach((choices, i) => {
      const total = (c) => chosen.reduce((sum, other, j) => (j === i ? sum : sum + overlap(padded(c.box), padded(other.box)) * 20), c.cost)
      const best = choices.reduce((a, b) => (total(b) < total(a) ? b : a))
      if (best !== chosen[i] && total(best) < total(chosen[i])) {
        chosen[i] = best
        moved = true
      }
    })
    if (!moved) break
  }
  return Object.fromEntries(items.map((item, i) => [item.id, { spot: chosen[i].spot, ...chosen[i].box }]))
}
