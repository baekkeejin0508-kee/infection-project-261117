// Unique shape & color inline SVG flower icons for each student flower alias

const FLOWER_PRESETS = {
  모란: { shape: 'peony', primary: '#d9468f', secondary: '#fbcfe8', center: '#fde047' },
  백합: { shape: 'lily', primary: '#f8fafc', secondary: '#cbd5e1', center: '#f59e0b', stroke: '#64748b' },
  동백: { shape: 'camellia', primary: '#dc2626', secondary: '#fca5a5', center: '#facc15' },
  코스모스: { shape: 'cosmos', primary: '#f472b6', secondary: '#fce7f3', center: '#f59e0b' },
  해바라기: { shape: 'sunflower', primary: '#facc15', secondary: '#fef08a', center: '#78350f' },
  목련: { shape: 'magnolia', primary: '#e0e7ff', secondary: '#c7d2fe', center: '#6366f1', stroke: '#6366f1' },
  진달래: { shape: 'azalea', primary: '#c026d3', secondary: '#f5d0fe', center: '#fef08a' },
  벚꽃: { shape: 'sakura', primary: '#fda4af', secondary: '#ffe4e6', center: '#fb7185' },
  민들레: { shape: 'dandelion', primary: '#eab308', secondary: '#fef9c3', center: '#ca8a04' },
  개나리: { shape: 'star4', primary: '#f59e0b', secondary: '#fef3c7', center: '#b45309' },
  수국: { shape: 'cluster', primary: '#3b82f6', secondary: '#bfdbfe', center: '#eff6ff' },
  라벤더: { shape: 'cluster', primary: '#8b5cf6', secondary: '#ddd6fe', center: '#f5f3ff' },
  튤립: { shape: 'tulip', primary: '#ef4444', secondary: '#fed7aa', center: '#16a34a' },
  장미: { shape: 'peony', primary: '#e11d48', secondary: '#fecdd3', center: '#9f1239' },
  매화: { shape: 'sakura', primary: '#ec4899', secondary: '#fbcfe8', center: '#facc15' },
  국화: { shape: 'sunflower', primary: '#fb923c', secondary: '#ffedd5', center: '#ea580c' },
  수선화: { shape: 'lily', primary: '#fef08a', secondary: '#fde047', center: '#ea580c', stroke: '#ca8a04' },
  제비꽃: { shape: 'star4', primary: '#7c3aed', secondary: '#ede9fe', center: '#facc15' },
  프리지아: { shape: 'tulip', primary: '#eab308', secondary: '#fef08a', center: '#15803d' },
  안개꽃: { shape: 'cluster', primary: '#0ea5e9', secondary: '#e0f2fe', center: '#ffffff' },
}

const FALLBACK_PALETTES = [
  { shape: 'peony', primary: '#d9468f', secondary: '#fbcfe8', center: '#fde047' },
  { shape: 'lily', primary: '#38bdf8', secondary: '#e0f2fe', center: '#f59e0b', stroke: '#0284c7' },
  { shape: 'camellia', primary: '#ef4444', secondary: '#fecaca', center: '#facc15' },
  { shape: 'cosmos', primary: '#a855f7', secondary: '#f3e8ff', center: '#facc15' },
  { shape: 'sunflower', primary: '#f59e0b', secondary: '#fef3c7', center: '#78350f' },
  { shape: 'tulip', primary: '#10b981', secondary: '#d1fae5', center: '#047857' },
  { shape: 'star4', primary: '#2563eb', secondary: '#dbeafe', center: '#fde047' },
  { shape: 'cluster', primary: '#ec4899', secondary: '#fce7f3', center: '#ffffff' },
]

function hashName(name) {
  let h = 0
  const s = String(name || '꽃')
  for (let i = 0; i < s.length; i++) {
    h = ((h << 5) - h + s.charCodeAt(i)) | 0
  }
  return Math.abs(h)
}

function resolveFlowerStyle(alias) {
  const key = String(alias || '').trim()
  if (FLOWER_PRESETS[key]) return FLOWER_PRESETS[key]
  for (const [presetName, spec] of Object.entries(FLOWER_PRESETS)) {
    if (key.includes(presetName)) return spec
  }
  return FALLBACK_PALETTES[hashName(key) % FALLBACK_PALETTES.length]
}

export function getFlowerSvg(alias, size = 18) {
  const st = resolveFlowerStyle(alias)
  const stroke = st.stroke || st.primary
  let inner = ''

  if (st.shape === 'peony') {
    inner = `
      <circle cx="12" cy="6" r="4.2" fill="${st.primary}" />
      <circle cx="17.5" cy="9.5" r="4.2" fill="${st.primary}" />
      <circle cx="15.8" cy="16.2" r="4.2" fill="${st.primary}" />
      <circle cx="8.2" cy="16.2" r="4.2" fill="${st.primary}" />
      <circle cx="6.5" cy="9.5" r="4.2" fill="${st.primary}" />
      <circle cx="12" cy="12" r="4.8" fill="${st.secondary}" />
      <circle cx="12" cy="12" r="2.5" fill="${st.center}" />
    `
  } else if (st.shape === 'lily') {
    inner = `
      <path d="M12 2 L15 9 L22 10 L16 14 L18 21 L12 17 L6 21 L8 14 L2 10 L9 9 Z" fill="${st.primary}" stroke="${stroke}" stroke-width="1.3" stroke-linejoin="round" />
      <circle cx="12" cy="12.2" r="2.6" fill="${st.center}" />
      <circle cx="12" cy="8.5" r="0.9" fill="${st.center}" />
      <circle cx="15" cy="13.5" r="0.9" fill="${st.center}" />
      <circle cx="9" cy="13.5" r="0.9" fill="${st.center}" />
    `
  } else if (st.shape === 'camellia') {
    inner = `
      <ellipse cx="12" cy="5.5" rx="4.2" ry="4.5" fill="${st.primary}" />
      <ellipse cx="18.2" cy="10.2" rx="4.2" ry="4.5" transform="rotate(72 18.2 10.2)" fill="${st.primary}" />
      <ellipse cx="15.8" cy="17.4" rx="4.2" ry="4.5" transform="rotate(144 15.8 17.4)" fill="${st.primary}" />
      <ellipse cx="8.2" cy="17.4" rx="4.2" ry="4.5" transform="rotate(216 8.2 17.4)" fill="${st.primary}" />
      <ellipse cx="5.8" cy="10.2" rx="4.2" ry="4.5" transform="rotate(288 5.8 10.2)" fill="${st.primary}" />
      <circle cx="12" cy="12" r="3.4" fill="${st.center}" stroke="#ffffff" stroke-width="1" />
    `
  } else if (st.shape === 'cosmos') {
    inner = `
      <g fill="${st.primary}">
        <ellipse cx="12" cy="4.5" rx="2.1" ry="4.2" />
        <ellipse cx="12" cy="19.5" rx="2.1" ry="4.2" />
        <ellipse cx="4.5" cy="12" rx="4.2" ry="2.1" />
        <ellipse cx="19.5" cy="12" rx="4.2" ry="2.1" />
        <ellipse cx="6.7" cy="6.7" rx="2.1" ry="4.2" transform="rotate(-45 6.7 6.7)" />
        <ellipse cx="17.3" cy="17.3" rx="2.1" ry="4.2" transform="rotate(-45 17.3 17.3)" />
        <ellipse cx="17.3" cy="6.7" rx="2.1" ry="4.2" transform="rotate(45 17.3 6.7)" />
        <ellipse cx="6.7" cy="17.3" rx="2.1" ry="4.2" transform="rotate(45 6.7 17.3)" />
      </g>
      <circle cx="12" cy="12" r="3.3" fill="${st.center}" stroke="#ffffff" stroke-width="1" />
    `
  } else if (st.shape === 'sunflower') {
    inner = `
      <g fill="${st.primary}" stroke="#ca8a04" stroke-width="0.5">
        <polygon points="12,1.2 14,7.5 10,7.5" />
        <polygon points="12,22.8 14,16.5 10,16.5" />
        <polygon points="1.2,12 7.5,10 7.5,14" />
        <polygon points="22.8,12 16.5,10 16.5,14" />
        <polygon points="4.3,4.3 9.8,7.3 7.3,9.8" />
        <polygon points="19.7,19.7 14.2,16.7 16.7,14.2" />
        <polygon points="19.7,4.3 16.7,9.8 14.2,7.3" />
        <polygon points="4.3,19.7 7.3,14.2 9.8,16.7" />
      </g>
      <circle cx="12" cy="12" r="4.8" fill="${st.center}" />
      <circle cx="10.8" cy="11" r="0.8" fill="#fef08a" />
      <circle cx="13.4" cy="12.8" r="0.8" fill="#fef08a" />
    `
  } else if (st.shape === 'tulip') {
    inner = `
      <path d="M6 9 C6 15.5, 9 18, 12 18 C15 18, 18 15.5, 18 9 L15.5 12 L12 6 L8.5 12 Z" fill="${st.primary}" />
      <path d="M12 18 V22" stroke="${st.center}" stroke-width="2.2" stroke-linecap="round" />
      <path d="M12 21 C9 20, 7 18.5, 6 17" stroke="${st.center}" stroke-width="1.8" fill="none" stroke-linecap="round" />
    `
  } else if (st.shape === 'star4') {
    inner = `
      <path d="M12 2 C14.8 6.5, 17.5 9.2, 22 12 C17.5 14.8, 14.8 17.5, 12 22 C9.2 17.5, 6.5 14.8, 2 12 C6.5 9.2, 9.2 6.5, 12 2 Z" fill="${st.primary}" />
      <circle cx="12" cy="12" r="3" fill="${st.center}" />
    `
  } else if (st.shape === 'cluster') {
    inner = `
      <circle cx="12" cy="7.5" r="4" fill="${st.primary}" />
      <circle cx="7.5" cy="12.5" r="4" fill="${st.secondary}" stroke="${st.primary}" stroke-width="1" />
      <circle cx="16.5" cy="12.5" r="4" fill="${st.primary}" />
      <circle cx="12" cy="16.5" r="4" fill="${st.secondary}" stroke="${st.primary}" stroke-width="1" />
      <circle cx="12" cy="12" r="2.2" fill="${st.center}" />
    `
  } else {
    // sakura / magnolia / azalea / dandelion
    inner = `
      <g fill="${st.primary}" stroke="${stroke}" stroke-width="0.8">
        <path d="M12 11 C8.5 7, 9 2.5, 12 4.2 C15 2.5, 15.5 7, 12 11 Z" />
        <path d="M12 11 C8.5 7, 9 2.5, 12 4.2 C15 2.5, 15.5 7, 12 11 Z" transform="rotate(72 12 12)" />
        <path d="M12 11 C8.5 7, 9 2.5, 12 4.2 C15 2.5, 15.5 7, 12 11 Z" transform="rotate(144 12 12)" />
        <path d="M12 11 C8.5 7, 9 2.5, 12 4.2 C15 2.5, 15.5 7, 12 11 Z" transform="rotate(216 12 12)" />
        <path d="M12 11 C8.5 7, 9 2.5, 12 4.2 C15 2.5, 15.5 7, 12 11 Z" transform="rotate(288 12 12)" />
      </g>
      <circle cx="12" cy="12" r="2.8" fill="${st.center}" />
    `
  }

  return `<svg class="flower-badge-svg" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" style="flex:0 0 auto;vertical-align:-3px">${inner}</svg>`
}
