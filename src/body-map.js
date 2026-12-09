// Realistic anatomical human illustration SVG + dynamic red symptom scanning-and-snapping animation

export const REALISTIC_BODY_SVG = `
<svg id="realistic-body-svg" viewBox="0 0 240 380" role="img" aria-label="증상 관찰 위치를 실감 나게 표시하는 인체 개념도">
  <defs>
    <linearGradient id="bodySkinGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f5e6dc"/>
      <stop offset="50%" stop-color="#f0d9cb"/>
      <stop offset="100%" stop-color="#ebd0c0"/>
    </linearGradient>
    <linearGradient id="lungGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fbcfe8" stop-opacity="0.78"/>
      <stop offset="100%" stop-color="#f9a8d4" stop-opacity="0.62"/>
    </linearGradient>
    <radialGradient id="redDotGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ff5252" stop-opacity="0.95"/>
      <stop offset="55%" stop-color="#e53935" stop-opacity="0.8"/>
      <stop offset="100%" stop-color="#e53935" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <!-- Soft Medical Grid Backdrop -->
  <rect x="8" y="6" width="224" height="368" rx="18" fill="#f8fbff" stroke="#d8e6f6" stroke-width="1.2"/>
  <line x1="120" y1="16" x2="120" y2="364" stroke="#e5effa" stroke-dasharray="4 4"/>
  <line x1="24" y1="130" x2="216" y2="130" stroke="#e5effa" stroke-dasharray="4 4"/>
  <line x1="24" y1="215" x2="216" y2="215" stroke="#e5effa" stroke-dasharray="4 4"/>

  <!-- Realistic Human Silhouette (Head, Neck, Shoulders, Arms, Hands, Torso, Legs, Feet) -->
  <g id="body-silhouette" fill="url(#bodySkinGrad)" stroke="#7c6358" stroke-width="1.8" stroke-linejoin="round">
    <!-- Neck -->
    <path d="M108 66 L108 86 L132 86 L132 66 Z"/>
    <!-- Torso, Arms, Hands, Legs, Feet -->
    <path d="
      M108 84
      C92 85, 76 92, 68 106
      L46 178
      C43 187, 40 198, 37 206
      C34 214, 42 221, 49 216
      C54 212, 57 203, 60 194
      L77 136
      L82 194
      C80 214, 83 242, 86 278
      L90 340
      C87 348, 84 356, 91 360
      C100 363, 108 358, 109 348
      L114 242
      L120 238
      L126 242
      L131 348
      C132 358, 140 363, 149 360
      C156 356, 153 348, 150 340
      L154 278
      C157 242, 160 214, 158 194
      L163 136
      L180 194
      C183 203, 186 212, 191 216
      C198 221, 206 214, 203 206
      C200 198, 197 187, 194 178
      L172 106
      C164 92, 148 85, 132 84
      Z"/>
    <!-- Head & Ears -->
    <ellipse cx="93" cy="44" rx="3.5" ry="6"/>
    <ellipse cx="147" cy="44" rx="3.5" ry="6"/>
    <ellipse cx="120" cy="42" rx="25" ry="28"/>
  </g>

  <!-- Facial & Anatomical Landmarks (Subtle Clinical Reference) -->
  <g fill="none" stroke="#8d7265" stroke-width="1.2" stroke-linecap="round">
    <!-- Eyes -->
    <ellipse cx="111" cy="39" rx="3.2" ry="1.9" fill="#ffffff"/>
    <circle cx="111" cy="39" r="1.2" fill="#4a5568"/>
    <ellipse cx="129" cy="39" rx="3.2" ry="1.9" fill="#ffffff"/>
    <circle cx="129" cy="39" r="1.2" fill="#4a5568"/>
    <!-- Nose & Mouth -->
    <path d="M120 42 L119 48 L121.5 49"/>
    <path d="M114 55 Q120 58.5 126 55" stroke="#c06c64" stroke-width="1.5"/>
  </g>

  <!-- Internal Organ Guides (Trachea, Lungs, Liver, Stomach/GI, Muscle lines) -->
  <g id="organ-guides">
    <!-- Trachea / Pharynx -->
    <path d="M120 62 L120 106 M120 106 L107 118 M120 106 L133 118" stroke="#93c5fd" stroke-width="3.2" stroke-linecap="round" fill="none"/>
    <!-- Left & Right Lungs -->
    <path d="M115 104 C98 104, 89 122, 91 146 C92 154, 108 154, 115 147 Z" fill="url(#lungGrad)" stroke="#ec4899" stroke-opacity="0.45" stroke-width="1.2"/>
    <path d="M125 104 C142 104, 151 122, 149 146 C148 154, 132 154, 125 147 Z" fill="url(#lungGrad)" stroke="#ec4899" stroke-opacity="0.45" stroke-width="1.2"/>
    <!-- Liver (Right Upper Quadrant -> viewer left) -->
    <path d="M93 158 C93 153, 112 152, 118 158 C113 166, 98 169, 93 164 Z" fill="#fca5a5" fill-opacity="0.52" stroke="#dc2626" stroke-opacity="0.35" stroke-width="1"/>
    <!-- Stomach & Intestines -->
    <ellipse cx="124" cy="184" rx="19" ry="16" fill="#fde68a" fill-opacity="0.5" stroke="#d97706" stroke-opacity="0.38" stroke-width="1.1"/>
    <path d="M111 182 Q124 176 135 183 Q113 190 134 195" stroke="#d97706" stroke-opacity="0.42" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    <!-- Muscle Contour Lines -->
    <path d="M68 122 Q63 142 66 156 M172 122 Q177 142 174 156 M97 255 Q94 282 98 302 M143 255 Q146 282 142 302" stroke="#c89f8d" stroke-width="1.3" fill="none" stroke-linecap="round"/>
  </g>

  <!-- Animated Red Symptom Markers Layer -->
  <g id="symptom-points"></g>
</svg>
`

export function computeSymptomTargets(disease) {
  const s = disease?.symptoms || []
  const targets = []
  if (s.includes('발열')) targets.push({ x: 120, y: 24, label: '발열(두부)' })
  if (s.includes('결막염') || s.includes('황달')) {
    targets.push({ x: 111, y: 39, label: '눈·결막/황달' }, { x: 129, y: 39, label: '눈·결막/황달' })
  }
  if (s.includes('콧물')) targets.push({ x: 120, y: 48, label: '비강·콧물' })
  if (s.some((v) => ['귀밑샘 부종', '씹을 때 통증'].includes(v))) {
    targets.push({ x: 96, y: 54, label: '귀밑샘' }, { x: 144, y: 54, label: '귀밑샘' })
  }
  if (s.some((v) => ['인후통', '입안 통증', '딸기혀'].includes(v))) {
    targets.push({ x: 120, y: 69, label: '구강·인후' })
  }
  if (s.some((v) => ['기침', '가래'].includes(v))) {
    targets.push({ x: 104, y: 128, label: '호흡기·폐' }, { x: 136, y: 128, label: '호흡기·폐' })
  }
  if (s.includes('황달')) {
    targets.push({ x: 104, y: 160, label: '간·황달' })
  }
  if (s.some((v) => ['구토', '설사', '복통', '기침 후 구토', '식욕부진', '탈수'].includes(v))) {
    targets.push({ x: 123, y: 185, label: '복부·소화기' })
  }
  if (s.some((v) => ['발진', '물집', '가려움'].includes(v))) {
    targets.push({ x: 102, y: 150, label: '피부 병변' }, { x: 138, y: 168, label: '피부 병변' }, { x: 110, y: 206, label: '피부 병변' })
  }
  if (s.some((v) => ['근육통', '피로', '야간 발한', '체중 감소'].includes(v))) {
    targets.push({ x: 64, y: 142, label: '상지 근육' }, { x: 143, y: 278, label: '하지 근육' })
  }
  if (s.includes('손발 발진')) {
    targets.push(
      { x: 43, y: 210, label: '손 발진' },
      { x: 197, y: 210, label: '손 발진' },
      { x: 98, y: 353, label: '발 발진' },
      { x: 142, y: 353, label: '발 발진' },
    )
  }
  if (!targets.length) targets.push({ x: 120, y: 128, label: '전신 관찰' })
  return targets
}

const SCAN_WAYPOINTS = [
  [120, 32], [72, 130], [168, 130], [105, 190], [138, 190],
  [96, 280], [144, 280], [46, 206], [194, 206], [120, 122],
]

let activeAnimId = 0

export function renderAnimatedSymptomDots(pointsGroup, disease) {
  if (!pointsGroup) return
  cancelAnimationFrame(activeAnimId)
  pointsGroup.replaceChildren()

  const targets = computeSymptomTargets(disease)
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  const ns = 'http://www.w3.org/2000/svg'
  const nodes = targets.map((target, idx) => {
    const g = document.createElementNS(ns, 'g')
    g.setAttribute('class', 'symptom-dot-group')

    const halo = document.createElementNS(ns, 'circle')
    halo.setAttribute('r', '14')
    halo.setAttribute('fill', 'url(#redDotGlow)')
    halo.setAttribute('class', 'symptom-dot-halo')

    const ring = document.createElementNS(ns, 'circle')
    ring.setAttribute('r', '7')
    ring.setAttribute('fill', 'none')
    ring.setAttribute('stroke', '#dc2626')
    ring.setAttribute('stroke-width', '2')
    ring.setAttribute('opacity', '0')
    ring.setAttribute('class', 'symptom-snap-ring')

    const core = document.createElementNS(ns, 'circle')
    core.setAttribute('r', '6.2')
    core.setAttribute('fill', '#e53935')
    core.setAttribute('stroke', '#ffffff')
    core.setAttribute('stroke-width', '2')
    core.setAttribute('class', 'symptom-dot-core')

    g.append(halo, ring, core)
    pointsGroup.append(g)

    // Build 4 lively exploratory waypoints before snapping to target
    const w1 = SCAN_WAYPOINTS[(idx * 3 + 1) % SCAN_WAYPOINTS.length]
    const w2 = SCAN_WAYPOINTS[(idx * 3 + 4) % SCAN_WAYPOINTS.length]
    const w3 = SCAN_WAYPOINTS[(idx * 3 + 7) % SCAN_WAYPOINTS.length]
    const w4 = SCAN_WAYPOINTS[(idx * 2 + 2) % SCAN_WAYPOINTS.length]
    return { g, ring, core, target, path: [w1, w2, w3, w4, [target.x, target.y]] }
  })

  const setPos = (node, x, y) => {
    node.g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`)
  }

  if (reduced) {
    for (const node of nodes) {
      setPos(node, node.target.x, node.target.y)
      node.g.classList.add('is-landed')
    }
    return
  }

  const roamDuration = 680
  const snapDuration = 190
  const totalDuration = roamDuration + snapDuration
  const startTime = performance.now()

  function tick(now) {
    const elapsed = now - startTime
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i]
      const stagger = i * 32
      const localT = Math.max(0, elapsed - stagger)

      if (localT < roamDuration) {
        // Lively darting across body waypoints
        const segCount = node.path.length - 2
        const progress = (localT / roamDuration) * segCount
        const segIdx = Math.min(segCount - 1, Math.floor(progress))
        const frac = progress - segIdx
        const [sx, sy] = node.path[segIdx]
        const [ex, ey] = node.path[segIdx + 1]
        const ease = frac < 0.5 ? 2 * frac * frac : 1 - Math.pow(-2 * frac + 2, 2) / 2
        setPos(node, sx + (ex - sx) * ease, sy + (ey - sy) * ease)
      } else if (localT < totalDuration) {
        // Magnetic SNAP ("탁!") onto target coordinate
        const snapFrac = (localT - roamDuration) / snapDuration
        // Slight overshoot spring for crisp snap feel
        const c1 = 1.70158
        const c3 = c1 + 1
        const easeBack = 1 + c3 * Math.pow(snapFrac - 1, 3) + c1 * Math.pow(snapFrac - 1, 2)
        const [sx, sy] = node.path[node.path.length - 2]
        const x = sx + (node.target.x - sx) * easeBack
        const y = sy + (node.target.y - sy) * easeBack
        setPos(node, x, y)
      } else {
        setPos(node, node.target.x, node.target.y)
        if (!node.g.classList.contains('is-landed')) {
          node.g.classList.add('is-landed')
        }
      }
    }

    if (elapsed < totalDuration + nodes.length * 32 + 40) {
      activeAnimId = requestAnimationFrame(tick)
    }
  }

  activeAnimId = requestAnimationFrame(tick)
}
