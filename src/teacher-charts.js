const SVG_NS = 'http://www.w3.org/2000/svg'

function svgEl(tag, attrs = {}, text) {
  const node = document.createElementNS(SVG_NS, tag)
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v))
  if (text !== undefined) node.textContent = String(text)
  return node
}

export function renderDonutChart({ done = 0, pending = 0, doneColor = '#2c5f9e', pendingColor = '#d6dfe9', centerLabel = '' }) {
  const total = Math.max(0, done) + Math.max(0, pending)
  const radius = 48
  const stroke = 20
  const circumference = 2 * Math.PI * radius
  const ratio = total > 0 ? Math.min(1, Math.max(0, done / total)) : 0
  const doneLen = circumference * ratio

  const svg = svgEl('svg', { viewBox: '0 0 150 150', width: 146, height: 146, role: 'img', 'aria-label': `완료 ${done}, 미완료 ${pending}` })
  // Base track
  svg.append(svgEl('circle', {
    cx: 75,
    cy: 75,
    r: radius,
    fill: 'none',
    stroke: pendingColor,
    'stroke-width': stroke,
  }))
  if (doneLen > 0) {
    svg.append(svgEl('circle', {
      cx: 75,
      cy: 75,
      r: radius,
      fill: 'none',
      stroke: doneColor,
      'stroke-width': stroke,
      'stroke-dasharray': `${doneLen} ${circumference}`,
      transform: 'rotate(-90 75 75)',
    }))
  }
  const pct = total > 0 ? Math.round(ratio * 100) : 0
  svg.append(svgEl('text', {
    x: 75,
    y: centerLabel ? 71 : 80,
    'text-anchor': 'middle',
    fill: '#1c314e',
    'font-size': 20,
    'font-weight': 800,
  }, `${pct}%`))
  if (centerLabel) {
    svg.append(svgEl('text', {
      x: 75,
      y: 90,
      'text-anchor': 'middle',
      fill: '#526780',
      'font-size': 11,
      'font-weight': 600,
    }, centerLabel))
  }
  return svg
}

export function renderHorizontalCompareBar({ done = 0, pending = 0, max = 20, doneColor = '#2c5f9e', pendingColor = '#d99985' }) {
  const safeMax = Math.max(4, max, done, pending)
  const width = 300
  const height = 112
  const left = 54
  const right = 26
  const plotW = width - left - right
  const svg = svgEl('svg', { viewBox: `0 0 ${width} ${height}`, width: '100%', style: 'max-width:300px;height:auto', role: 'img', 'aria-label': `제출 ${done}명, 미제출 ${pending}명` })

  // Grid ticks
  const steps = 4
  for (let i = 0; i <= steps; i++) {
    const val = Math.round((safeMax / steps) * i)
    const x = left + (plotW * i) / steps
    svg.append(svgEl('line', { x1: x, y1: 14, x2: x, y2: 76, stroke: '#e5ecf4', 'stroke-width': 1 }))
    svg.append(svgEl('text', { x, y: 92, 'text-anchor': 'middle', fill: '#526780', 'font-size': 10 }, val))
  }

  const rows = [
    { label: '제출', value: done, color: doneColor, y: 20 },
    { label: '미제출', value: pending, color: pendingColor, y: 48 },
  ]
  for (const row of rows) {
    const barW = Math.max(0, (row.value / safeMax) * plotW)
    svg.append(svgEl('text', { x: left - 8, y: row.y + 14, 'text-anchor': 'end', fill: '#1c314e', 'font-size': 11, 'font-weight': 700 }, row.label))
    svg.append(svgEl('rect', { x: left, y: row.y, width: Math.max(2, barW), height: 20, rx: 4, fill: row.color }))
    svg.append(svgEl('text', { x: left + Math.max(2, barW) + 6, y: row.y + 14, fill: '#1c314e', 'font-size': 11, 'font-weight': 700 }, row.value))
  }
  svg.append(svgEl('text', { x: left + plotW / 2, y: 108, 'text-anchor': 'middle', fill: '#526780', 'font-size': 10 }, '학생 수'))
  return svg
}

export function renderStageCompletionChart(stages, max = 20) {
  const safeMax = Math.max(5, max, ...stages.map((s) => s.count))
  const width = 760
  const rowH = 34
  const top = 12
  const bottom = 36
  const left = 112
  const right = 42
  const height = top + stages.length * rowH + bottom
  const plotW = width - left - right
  const svg = svgEl('svg', { viewBox: `0 0 ${width} ${height}`, width: '100%', style: 'height:auto;display:block', role: 'img', 'aria-label': '단계별 완료 학생 수' })

  const tickCount = Math.min(10, safeMax)
  for (let i = 0; i <= tickCount; i++) {
    const val = Math.round((safeMax / tickCount) * i)
    const x = left + (plotW * i) / tickCount
    svg.append(svgEl('line', { x1: x, y1: top, x2: x, y2: height - bottom, stroke: '#e6edf5', 'stroke-width': 1 }))
    svg.append(svgEl('text', { x, y: height - 18, 'text-anchor': 'middle', fill: '#526780', 'font-size': 11 }, val))
  }

  stages.forEach((stage, idx) => {
    const y = top + idx * rowH + 6
    const barW = (stage.count / safeMax) * plotW
    svg.append(svgEl('text', { x: left - 10, y: y + 15, 'text-anchor': 'end', fill: '#1c314e', 'font-size': 12, 'font-weight': 700 }, stage.label))
    svg.append(svgEl('rect', { x: left, y, width: Math.max(3, barW), height: 22, rx: 5, fill: stage.color }))
    svg.append(svgEl('text', { x: left + Math.max(3, barW) + 8, y: y + 15, fill: '#1c314e', 'font-size': 12, 'font-weight': 800 }, `${stage.count}명`))
  })

  svg.append(svgEl('text', { x: left + plotW / 2, y: height - 3, 'text-anchor': 'middle', fill: '#526780', 'font-size': 11 }, '완료 학생 수'))
  return svg
}
