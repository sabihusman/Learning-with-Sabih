'use client'

import { useEffect } from 'react'

// Code boxes and wide drawings scroll sideways on a phone. A keyboard can only scroll them if it
// can land on them, and not every browser allows that by itself. This gives each area that really
// scrolls, and has nothing else to land on, a place in the tab order, and takes it away again when
// the area fits. Mounted once in the topic layout, so a new figure needs nothing.

const HAS_A_STOP = 'a[href], button:enabled, input:enabled, select:enabled, textarea:enabled, [tabindex="0"]'
const SCROLLS = /auto|scroll/

function scrolls(el) {
  const wide = el.scrollWidth > el.clientWidth + 1
  const tall = el.scrollHeight > el.clientHeight + 1
  if (!wide && !tall) return false
  const style = getComputedStyle(el)
  return (wide && SCROLLS.test(style.overflowX)) || (tall && SCROLLS.test(style.overflowY))
}

function update(main) {
  for (const el of main.querySelectorAll('div, pre, ol, ul, table')) {
    const ours = el.dataset.scrollArea
    const wanted = scrolls(el) && !el.querySelector(HAS_A_STOP)
    if (wanted && !ours && !el.hasAttribute('tabindex')) {
      el.tabIndex = 0
      // a list or a table keeps its own role; a plain box needs one to carry a name
      const plain = /^(DIV|PRE)$/.test(el.tagName) && !el.hasAttribute('role')
      el.dataset.scrollArea = plain ? 'named' : 'plain'
      if (plain) {
        el.setAttribute('role', 'group')
        if (!el.hasAttribute('aria-label')) {
          el.setAttribute('aria-label', 'Scrollable area')
          el.dataset.scrollArea = 'labelled'
        }
      }
    } else if (!wanted && ours) {
      el.removeAttribute('tabindex')
      if (ours !== 'plain') el.removeAttribute('role')
      if (ours === 'labelled') el.removeAttribute('aria-label')
      delete el.dataset.scrollArea
    }
  }
}

export default function ScrollAreas() {
  useEffect(() => {
    const main = document.querySelector('main')
    if (!main) return undefined
    let timer
    const soon = () => {
      clearTimeout(timer)
      timer = setTimeout(() => update(main), 150)
    }
    const sizes = new ResizeObserver(soon)
    sizes.observe(main)
    const changes = new MutationObserver(soon)
    changes.observe(main, { childList: true, characterData: true, subtree: true })
    soon()
    return () => {
      clearTimeout(timer)
      sizes.disconnect()
      changes.disconnect()
    }
  }, [])
  return null
}
