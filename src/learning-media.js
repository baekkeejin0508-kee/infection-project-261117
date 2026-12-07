import { learningVideos } from './data.js'
import { micrographs } from './micrographs.js'

export const pathogenForms = {
  envelope: '표면 구조와 내부 유전물질을 단순화한 바이러스 입자',
  capsid: '단백질 껍질과 내부 유전물질을 단순화한 바이러스 입자',
  wheel: '바퀴 모양의 특징을 단순화한 로타바이러스 입자',
  coccobacillus: '짧고 둥근 막대 형태를 단순화한 백일해균',
  rod: '막대 형태를 단순화한 결핵균',
  chain: '둥근 세균이 사슬처럼 배열된 모습을 단순화한 연쇄상구균',
}

export function drawPathogen(disease, root = document) {
  if (!pathogenForms[disease.visual]) throw new Error('지원하지 않는 병원체 개념도입니다.')
  const element = (tag, attributes = {}) => {
    const result = root.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const [name, value] of Object.entries(attributes)) result.setAttribute(name, value)
    return result
  }
  const svg = element('svg', { viewBox: '0 0 480 340', role: 'img', 'aria-label': `${disease.pathogen}: ${pathogenForms[disease.visual]}. 색과 움직임은 학습용 연출입니다.` })
  const definitions = element('defs')
  const gradient = element('radialGradient', { id: 'pathogen-surface', cx: '30%', cy: '25%', r: '85%' })
  gradient.append(element('stop', { offset: '0%', class: 'surface-light' }), element('stop', { offset: '100%', class: 'surface-dark' }))
  definitions.append(gradient)
  svg.append(definitions)
  const backdrop = element('g', { class: 'pathogen-backdrop', 'aria-hidden': 'true' })
  backdrop.append(element('circle', { cx: 240, cy: 170, r: 142 }), element('circle', { cx: 240, cy: 170, r: 119 }))
  for (let i = 0; i < 9; i++) backdrop.append(element('circle', { cx: 44 + i * 48, cy: 43 + (i % 3) * 115, r: 2.5, class: 'ambient-dot' }))
  svg.append(backdrop)
  const floating = element('g', { class: 'particle-float' })
  const body = element('g', { class: 'particle-body' })
  const genome = () => element('path', { d: 'M203 162c10-42 32 40 43 0s36-17 24 10-38-17-22 18', class: 'particle-genome' })

  if (disease.visual === 'envelope') {
    const spikes = element('g', { class: 'particle-spin' })
    for (let i = 0; i < 16; i++) {
      const spike = element('g', { transform: `rotate(${i * 22.5} 240 170)` })
      spike.append(element('path', { d: 'M240 86V63', class: 'spike-stem' }), element('ellipse', { cx: 240, cy: 60, rx: 10, ry: 6, class: 'spike-head' }))
      spikes.append(spike)
    }
    body.append(spikes, element('circle', { cx: 240, cy: 170, r: 84, class: 'particle-shell' }), element('circle', { cx: 240, cy: 170, r: 69, class: 'particle-inner' }))
    if (disease.id === 'varicella') body.append(element('polygon', { points: '240,120 283,145 283,195 240,220 197,195 197,145', class: 'capsid-lines' }))
    body.append(genome())
  } else if (disease.visual === 'capsid' || disease.visual === 'wheel') {
    if (disease.visual === 'wheel') {
      body.append(element('circle', { cx: 240, cy: 170, r: 89, class: 'particle-shell' }), element('circle', { cx: 240, cy: 170, r: 65, class: 'particle-inner' }))
      for (let i = 0; i < 12; i++) body.append(element('path', { d: 'M240 110V86', transform: `rotate(${i * 30} 240 170)`, class: 'capsid-lines' }))
      body.append(element('circle', { cx: 240, cy: 170, r: 40, class: 'capsid-lines' }))
    } else {
      body.append(element('polygon', { points: '240,74 323,122 323,218 240,266 157,218 157,122', class: 'particle-shell' }), element('path', { d: 'M240 74 281 146 323 122M281 146 323 218 240 266 199 194 157 218M199 194 157 122 240 74M199 194 281 146 240 266M157 122 281 146', class: 'capsid-lines' }))
    }
    body.append(genome())
  } else if (disease.visual === 'chain') {
    const chain = element('g', { transform: 'rotate(-19 240 170)' })
    for (let i = 0; i < 7; i++) {
      const cx = 96 + i * 48
      const cy = 170 + Math.sin(i * .9) * 18
      chain.append(element('circle', { cx, cy, r: 29, class: 'particle-shell' }), element('circle', { cx: cx - 7, cy: cy - 7, r: 11, class: 'bacteria-core' }))
    }
    body.append(chain)
  } else {
    const width = disease.visual === 'rod' ? 220 : 146
    const height = disease.visual === 'rod' ? 69 : 99
    const bacteria = element('g', { transform: 'rotate(-24 240 170)' })
    bacteria.append(element('rect', { x: 240 - width / 2, y: 170 - height / 2, width, height, rx: height / 2, class: 'particle-shell' }), element('rect', { x: 248 - width / 2, y: 178 - height / 2, width: width - 16, height: height - 16, rx: height / 2, class: 'particle-inner' }), genome())
    for (let i = 0; i < 9; i++) bacteria.append(element('circle', { cx: 245 - width / 3 + i * width / 13, cy: 151 + (i % 3) * 16, r: 3, class: 'ribosome' }))
    body.append(bacteria)
  }
  floating.append(body)
  svg.append(floating)
  return svg
}

export function initLearningMedia(root = document) {
  const $ = (selector) => root.querySelector(selector)
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let moving = !reducedMotion.matches
  let mode = 'photo'
  let selectedDisease
  let currentVideo = learningVideos[0]
  const selectVideo = (video) => {
    currentVideo = video
    $('#video-title').textContent = video.title
    if ($('#video-meta')) $('#video-meta').textContent = ''
    if ($('#video-prompt')) {
      const showPrompt = video.id === 'pertussis'
      $('#video-prompt').textContent = showPrompt ? video.prompt : ''
      $('#video-prompt').hidden = !showPrompt
    }
    if ($('#video-source')) $('#video-source').href = video.source
    if ($('#video-external')) $('#video-external').href = `https://www.youtube.com/watch?v=${video.youtubeId}`
    $('#video-select').value = video.id
    if ($('#video-caption')) $('#video-caption').textContent = ''
    $('#video-container').replaceChildren($('#video-placeholder-template').content.cloneNode(true))
  }
  for (const video of learningVideos) {
    const option = root.createElement('option')
    option.value = video.id
    option.textContent = video.title
    $('#video-select').append(option)
  }
  $('#video-select').addEventListener('change', () => selectVideo(learningVideos.find((video) => video.id === $('#video-select').value)))
  $('#video-container').addEventListener('click', (event) => {
    if (!event.target.closest('[data-play-video]')) return
    const frame = root.createElement('iframe')
    frame.src = `https://www.youtube-nocookie.com/embed/${currentVideo.youtubeId}?autoplay=1&rel=0`
    frame.title = `${currentVideo.org}: ${currentVideo.title}`
    frame.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture'
    frame.referrerPolicy = 'strict-origin-when-cross-origin'
    frame.allowFullscreen = true
    $('#video-container').replaceChildren(frame)
    if ($('#video-caption')) $('#video-caption').textContent = ''
  })
  const updateMotion = () => {
    $('#pathogen-stage').dataset.motion = moving && mode === 'concept' ? 'playing' : 'paused'
    $('#animation-toggle').setAttribute('aria-pressed', String(moving && mode === 'concept'))
    $('#animation-toggle').textContent = moving ? '움직임 멈추기 Ⅱ' : '움직임 켜기 ▶'
  }
  const selectMode = (nextMode) => {
    mode = nextMode
    $('#micrograph-panel').hidden = mode !== 'photo'
    $('#concept-panel').hidden = mode !== 'concept'
    $('#animation-toggle').hidden = mode !== 'concept'
    $('#show-micrograph').setAttribute('aria-pressed', String(mode === 'photo'))
    $('#show-concept').setAttribute('aria-pressed', String(mode === 'concept'))
    if (selectedDisease && $('#pathogen-description')) {
      $('#pathogen-description').textContent = mode === 'photo' ? '' : pathogenForms[selectedDisease.visual]
    }
    updateMotion()
  }
  $('#show-micrograph').addEventListener('click', () => selectMode('photo'))
  $('#show-concept').addEventListener('click', () => selectMode('concept'))
  $('#micrograph-image').addEventListener('error', () => {
    $('#micrograph-image').hidden = true
    $('#micrograph-error').hidden = false
  })
  $('#animation-toggle').addEventListener('click', () => { moving = !moving; updateMotion() })
  reducedMotion.addEventListener('change', (event) => { if (event.matches) { moving = false; updateMotion() } })
  selectMode('photo')
  return {
    stopVideo() { selectVideo(currentVideo) },
    update(disease) {
      selectedDisease = disease
      const photo = micrographs[disease.id]
      $('#micrograph-image').hidden = false
      $('#micrograph-error').hidden = true
      $('#micrograph-image').alt = `${photo.title}. ${photo.method}`
      $('#micrograph-image').src = photo.image
      if ($('#micrograph-method')) $('#micrograph-method').textContent = photo.method
      if ($('#micrograph-note')) $('#micrograph-note').textContent = ''
      if ($('#micrograph-credit')) $('#micrograph-credit').textContent = ''
      $('#micrograph-source').href = photo.source
      $('#micrograph-full').href = photo.image
      $('#micrograph-license').href = photo.licenseUrl
      $('#micrograph-license').textContent = photo.license
      $('#pathogen-lab').dataset.kind = disease.visual
      $('#pathogen-lab').dataset.organism = disease.id
      $('#pathogen-stage').replaceChildren(drawPathogen(disease, root))
      $('#pathogen-name').textContent = disease.pathogen
      $('#pathogen-type').textContent = `${disease.type} · 제${disease.grade}급 법정감염병`
      if ($('#pathogen-description')) $('#pathogen-description').textContent = ''
      if ($('#pathogen-clue')) $('#pathogen-clue').textContent = ''
      selectVideo(learningVideos.find((video) => video.id === disease.videos[0]))
    },
  }
}
