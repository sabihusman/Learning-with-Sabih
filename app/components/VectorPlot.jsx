import { INK, FADE, RULE, MONO } from './vizPalette'

// A small 2D vector plot shared by the embeddings figures: labeled points, optional
// arrows, origin at the bottom left. Pure presentation; every coordinate is rounded
// so the server and the browser write identical markup.
const VB_W = 520
const VB_H = 330
const PAD = { left: 30, right: 16, top: 14, bottom: 26 }
const r1 = (x) => Math.round(x * 10) / 10

export default function VectorPlot({ xMax, yMax, points, arrows = [], ariaLabel, markerId }) {
  const px = (x) => r1(PAD.left + (x / xMax) * (VB_W - PAD.left - PAD.right))
  const py = (y) => r1(VB_H - PAD.bottom - (y / yMax) * (VB_H - PAD.top - PAD.bottom))
  return (
    <svg viewBox={`0 0 ${VB_W} ${VB_H}`} role="img" aria-label={ariaLabel} style={{ width: '100%', maxWidth: 560, minWidth: 360, height: 'auto', display: 'block', margin: '0 auto' }}>
      <defs>
        <marker id={markerId} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={FADE} />
        </marker>
      </defs>
      <line x1={px(0)} y1={py(0)} x2={px(xMax)} y2={py(0)} stroke={RULE} />
      <line x1={px(0)} y1={py(0)} x2={px(0)} y2={py(yMax)} stroke={RULE} />
      <text x={px(0) - 6} y={py(0) + 14} fontSize={9} fill={FADE} fontFamily={MONO} textAnchor="end">0</text>

      {arrows.map((a) => (
        <g key={a.key} data-arrow={a.key}>
          <line x1={px(a.from[0])} y1={py(a.from[1])} x2={px(a.to[0])} y2={py(a.to[1])} stroke={a.color} strokeWidth={a.width ?? 1.6} strokeDasharray={a.dashed ? '4 3' : undefined} markerEnd={`url(#${markerId})`} opacity={a.opacity ?? 1} />
          {a.label && (
            <text x={r1((px(a.from[0]) + px(a.to[0])) / 2 + 6)} y={r1((py(a.from[1]) + py(a.to[1])) / 2 - 4)} fontSize={9} fill={a.color} fontFamily={MONO}>
              {a.label}
            </text>
          )}
        </g>
      ))}

      {points.map((p) => (
        <g key={p.id} data-point={p.id} data-role={p.role ?? 'plain'} opacity={p.dim ? 0.65 : 1}>
          <circle cx={px(p.x)} cy={py(p.y)} r={p.big ? 6.5 : 4.5} fill={p.hollow ? '#ffffff' : p.color} stroke={p.color} strokeWidth={p.hollow ? 2 : 1} />
          <text x={px(p.x) + (p.labelLeft ? -9 : 9)} y={py(p.y) + (p.labelBelow ? 14 : 4)} fontSize={11} fill={INK} fontFamily={MONO} fontWeight={p.big ? 700 : 400} textAnchor={p.labelLeft ? 'end' : 'start'}>
            {p.label}
          </text>
        </g>
      ))}
    </svg>
  )
}
