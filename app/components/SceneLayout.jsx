'use client'

// Runs inside a 3D figure's <Canvas>: sits the camera where everything fits, and keeps the words
// off each other as the reader turns the figure. The sums are in sceneLabels.js. Loaded only by
// the 3D scenes, so it stays out of every other page's bundle.

import { useLayoutEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { fitCamera, labelName, labelPx, placeLabels, projectPoint } from './sceneLabels'

// items: { id, label, pos, radius, first }; lines: { from, to, width }, scene points and
// pixels. Each word's <Text> is named labelName(id) and sits in a <Billboard> at its dot, so its x and y run along the
// screen. camera: the figure's usual camera position.
export default function SceneLayout({ items, lines, camera, maxDistance, fontSize, radius }) {
  const view = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const last = useRef({ key: '', placed: {}, told: true })

  // Only when the canvas changes size: never while the reader is turning the figure.
  const fit = useRef(null)
  useLayoutEffect(() => {
    fit.current = () => fitCamera({ items, camera, max: maxDistance, size, fov: view.fov, fontSize, radius })
  })
  useLayoutEffect(() => {
    view.position.set(...fit.current())
    view.lookAt(0, 0, 0)
  }, [view, size.width, size.height])

  useFrame(({ gl, scene }) => {
    const eye = view.position.toArray()
    const texts = items.map(({ id }) => scene.getObjectByName(labelName(id)))
    const widths = items.map(({ label }, i) => {
      const b = texts[i]?.textRenderInfo?.blockBounds
      return b ? (b[2] - b[0]) / fontSize : label.length * 0.56
    })
    const key = JSON.stringify([eye.map((v) => v.toFixed(3)), size.width, size.height, widths, items, lines])
    const state = last.current
    if (key === state.key) {
      // The view has come to rest: say where the words are, in canvas pixels, for the tests.
      if (!state.told) gl.domElement.dataset.labels = JSON.stringify(state.placed)
      state.told = true
      return
    }
    const at = (point) => projectPoint(point, eye, size, view.fov)
    const spots = items.map((item, i) => {
      const p = at(item.pos)
      const h = labelPx(fontSize, p.scale)
      return { id: item.id, x: p.x, y: p.y, r: item.radius * p.scale, w: widths[i] * h, h, first: item.first, scale: p.scale }
    })
    const placed = placeLabels({
      items: spots,
      lines: lines.map(({ from, to, width }) => {
        const [a, b] = [at(from), at(to)]
        return { ends: [a.x, a.y, b.x, b.y], width }
      }),
      size,
      before: state.placed,
    })
    spots.forEach(({ id, x, y, h, scale }, i) => {
      const text = texts[i]
      if (!text) return
      const box = placed[id]
      text.position.set((box.x + box.w / 2 - x) / scale, (y - box.y - box.h / 2) / scale, 0)
      text.scale.setScalar(h / (fontSize * scale))
    })
    last.current = { key, placed, told: false }
  })

  return null
}
