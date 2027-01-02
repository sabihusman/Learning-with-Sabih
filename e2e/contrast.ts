// Runs in the page. Returns every piece of visible text whose contrast with what is behind it is
// below the Web Content Accessibility Guidelines minimum: 4.5:1, or 3:1 for large text.
// Text in a drawing is compared with the last filled shape painted under it.
export function lowContrast() {
  type Colour = number[]
  const parse = (css: string): Colour => {
    const n = (css.match(/[\d.]+/g) ?? []).map(Number)
    return n.length < 3 ? [0, 0, 0, 0] : [n[0], n[1], n[2], n[3] ?? 1]
  }
  const over = (top: Colour, under: Colour, opacity = 1) => {
    const a = top[3] * opacity
    return [0, 1, 2].map((i) => top[i] * a + under[i] * (1 - a)).concat(1)
  }
  const light = (c: Colour) => {
    const [r, g, b] = c.slice(0, 3).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const ratio = (a: Colour, b: Colour) => {
    const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x)
    return (hi + 0.05) / (lo + 0.05)
  }
  const opacityTo = (el: Element, stop: Element | null) => {
    let o = 1
    for (let e: Element | null = el; e && e !== stop; e = e.parentElement) o *= Number(getComputedStyle(e).opacity)
    return o
  }
  const behind = (el: Element) => {
    const layers: Colour[] = []
    for (let e: Element | null = el; e; e = e.parentElement) {
      const c = parse(getComputedStyle(e).backgroundColor)
      if (c[3] > 0) layers.push(c)
      if (c[3] === 1) break
    }
    return layers.reverse().reduce((under, c) => over(c, under), [255, 255, 255, 1])
  }
  const behindInSvg = (text: Element, svg: SVGSVGElement) => {
    const t = text.getBoundingClientRect()
    const [x, y] = [t.left + t.width / 2, t.top + t.height / 2]
    let under = behind(svg)
    for (const shape of svg.querySelectorAll('rect, circle, ellipse')) {
      if (!(shape.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_FOLLOWING) || shape.closest('defs, clipPath')) continue
      const s = shape.getBoundingClientRect()
      const style = getComputedStyle(shape)
      const [dx, dy] = [Math.abs(x - s.left - s.width / 2) / (s.width / 2), Math.abs(y - s.top - s.height / 2) / (s.height / 2)]
      const outside = shape.tagName === 'rect' ? dx > 1 || dy > 1 : dx * dx + dy * dy > 1
      if (style.fill === 'none' || outside) continue
      under = over(parse(style.fill), under, Number(style.fillOpacity) * opacityTo(shape, svg))
    }
    return under
  }

  const low: string[] = []
  let checked = 0
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) {
    const said = walk.currentNode.textContent!.trim()
    const el = walk.currentNode.parentElement
    if (!said || !el || el.closest('script, style, noscript, title, desc, :disabled')) continue
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
    const style = getComputedStyle(el)
    const svg = el.closest('svg')
    const under = svg ? behindInSvg(el, svg) : behind(el)
    const shown = over(parse(svg ? style.fill : style.color), under, opacityTo(el, null))
    const size = parseFloat(style.fontSize)
    const least = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700) ? 3 : 4.5
    const got = ratio(shown, under)
    checked += 1
    if (got < least) low.push(`"${said.slice(0, 40)}" is ${got.toFixed(2)}:1, ${shown.slice(0, 3).map(Math.round)} on ${under.slice(0, 3).map(Math.round)}`)
  }
  return { low: [...new Set(low)], checked }
}
