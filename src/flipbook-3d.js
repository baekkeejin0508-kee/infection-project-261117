// Real 3D Physical Hardcover Flip-Book Engine
// - Classic luxury thick hardcover front cover (Team name, Flower aliases, Date)
// - Physical 180-degree rotating leaves around center spine (preserve-3d + backface-visibility)
// - Each spread: Left = Scene Illustration, Right = Story Text
// - Last flip closes to Classic Luxury Back Cover -> smoothly returns to Front Cover!

import { getFlowerSvg } from './flower-icons.js'
import { bookSequence } from './book-sequence.js'
import { scrollThumb } from './ebook-scroll.js'
let bookInstance = 0

const DEFAULT_SCENE_IMAGES = [
  '/storybook-scenes/scene-1.jpg',
  '/storybook-scenes/scene-2.jpg',
  '/storybook-scenes/scene-3.jpg',
  '/storybook-scenes/scene-4.jpg',
  '/storybook-scenes/scene-5.jpg',
]

function esc(v) {
  return String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function formatKoreanDate(dateInput) {
  const d = dateInput ? new Date(dateInput) : new Date()
  if (Number.isNaN(d.getTime())) return new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })
  return d.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })
}

/**
 * Mounts a real 3D hardcover flip-book into `container`.
 * Step indices:
 *   0           = Closed Front Cover (Luxury Hardcover)
 *   1 .. N      = Open Spread for Scene 1 .. N (Left = Illustration, Right = Dialogue)
 *   N + 1       = Closed Back Cover (auto-returns to Front Cover after 2.6s or on click)
 */
export function mountHardcoverFlipBook(container, {
  title = '우리 모둠의 감염병 예방 전자책',
  team = '우리 모둠',
  aliases = ['모란', '백합', '동백', '코스모스', '해바라기'],
  disease = '결핵',
  dateText = '',
  isExemplar = false,
  scenes = [],
  initialStep = 0,
  onStepChange,
}) {
  if (!container || !scenes.length) return null

  const n = scenes.length
  const readerPrefix = `hq-book-${++bookInstance}`
  const totalLeaves = n + 1 // leaf 0: front cover / scene1-img, leaf k: scene(k)-text / scene(k+1)-img, leaf n: scene(n)-text / back-cover
  const maxStep = n + 1
  const formattedDate = dateText || formatKoreanDate()
  const uniqueAliases = [...new Set((aliases.length ? aliases : scenes.map((s) => s.actor)).filter(Boolean))]
  const aliasHtml = uniqueAliases.map((a) => `<span class="hc-alias-chip">${getFlowerSvg(a, 14)} ${esc(a)}</span>`).join('')

  let currentStep = Math.max(0, Math.min(maxStep, initialStep))
  let returnTimer = null
  let turningLeaf = null
  let turnTimer = null
  let touchStart = null
  let ignoreClickUntil = 0

  function leafFrontHtml(leafIdx) {
    if (leafIdx === 0) {
      // LUXURY CLASSIC HARDCOVER FRONT COVER
      return `
        <div class="hc-cover hc-front-cover">
          <div class="hc-spine-band" aria-hidden="true">
            <span class="hc-rib"></span><span class="hc-rib"></span><span class="hc-rib"></span><span class="hc-rib"></span>
          </div>
          <div class="hc-gold-frame">
            <div class="hc-corner tl"></div><div class="hc-corner tr"></div>
            <div class="hc-corner bl"></div><div class="hc-corner br"></div>
            <div class="hc-crest">✦ HEALTH QUEST · COLLECTOR’S EDITION ✦</div>
            <div class="hc-emblem-seal" aria-hidden="true">📖</div>
            <h3 class="hc-cover-title">${esc(title)}</h3>
            ${isExemplar ? '<span class="hc-disease-tag">(샘플)</span>' : `<span class="hc-disease-tag">${esc(disease)} 탐구 전자책</span>`}
            <div class="hc-gold-divider"></div>
            <div class="hc-cover-meta">
              <div class="hc-meta-row"><span class="hc-meta-k">모둠명</span><strong>${esc(team)}</strong></div>
              <div class="hc-meta-row hc-meta-aliases"><span class="hc-meta-k">모둠원</span><div class="hc-alias-list">${aliasHtml}</div></div>
              <div class="hc-meta-row"><span class="hc-meta-k">제작일</span><strong>${esc(formattedDate)}</strong></div>
            </div>
            <div class="hc-open-cue">표지를 클릭하거나 ‘다음 쪽 ▶’을 눌러 펼치기</div>
          </div>
        </div>
      `
    }
    // Right page of open spread for Scene (leafIdx - 1)
    const sc = scenes[leafIdx - 1]
    return `
      <div class="hc-paper hc-right-paper">
        <div class="hc-paper-inner hc-reader" id="${readerPrefix}-page-${leafIdx}" tabindex="0" role="region" aria-label="${leafIdx}쪽 본문 · 아래로 스크롤">
          <div class="ebook-meta-row">
            <span class="ebook-chapter-pill">${leafIdx}/${n}</span>
            <span class="ebook-actor-pill">${getFlowerSvg(sc.actor, 16)} ${esc(sc.actor)} · ${esc(sc.role)}</span>
          </div>
          <h4 class="ebook-scene-title">${esc(sc.title)}</h4>
          ${sc.narration ? `<p class="ebook-narration">${esc(sc.narration)}</p>` : ''}
          <div class="ebook-dialogue-box">
            <p class="ebook-dialogue-text">${esc(sc.dialogue)}</p>
          </div>
          <div class="hc-page-foot"><span>${esc(team)}</span><span>${leafIdx}쪽</span></div>
        </div>
        <div class="hc-scroll-rail" role="scrollbar" tabindex="0" aria-label="${leafIdx}쪽 본문 스크롤바" aria-controls="${readerPrefix}-page-${leafIdx}" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span class="hc-scroll-thumb"></span></div>
      </div>
    `
  }

  function portraitSequenceHtml(sceneIndex) {
    return `<div class="portrait-book-sequence" aria-label="이전·현재·다음 장면">${bookSequence(sceneIndex,n).map(page => {
      const isCover = typeof page === 'string'
      const label = isCover ? (page === 'front' ? '양장본 앞표지' : '양장본 뒤표지') : `${page === sceneIndex ? '현재 ' : ''}${page+1}쪽`
      let art
      if (isCover) art = `<button type="button" class="portrait-cover-copy" data-cover-page="${page}" aria-label="양장본 ${page === 'front' ? '앞' : '뒤'}표지 크게 보기">${page === 'front' ? leafFrontHtml(0) : leafBackHtml(n)}</button>`
      else {
        const scene = scenes[page]
        const src = scene.customImage || scene.defaultImage || DEFAULT_SCENE_IMAGES[page % DEFAULT_SCENE_IMAGES.length]
        art = `<img src="${esc(src)}" alt="${page+1}쪽 ${esc(scene.title)} 삽화">`
      }
      return `<figure class="portrait-book-shot${page === sceneIndex ? ' is-current' : ''}" data-book-page="${page}">${art}<figcaption>${label}</figcaption></figure>`
    }).join('')}</div>`
  }

  function leafBackHtml(leafIdx) {
    if (leafIdx === n) {
      // LUXURY CLASSIC HARDCOVER BACK COVER
      return `
        <div class="hc-cover hc-back-cover">
          <div class="hc-gold-frame hc-back-frame">
            <div class="hc-corner tl"></div><div class="hc-corner tr"></div>
            <div class="hc-corner bl"></div><div class="hc-corner br"></div>
            <div class="hc-crest">✦ THE END ✦</div>
            <div class="hc-back-seal">🏛️</div>
            <h4 class="hc-back-title">HEALTH QUEST<br>감염병 탐구 교실</h4>
            <div class="hc-gold-divider"></div>
            <p class="hc-back-credit">${esc(team)} · ${esc(formattedDate)}</p>
            <div class="hc-alias-list hc-back-aliases">${aliasHtml}</div>
            <p class="hc-return-hint">잠시 후 책 겉표지로 돌아갑니다 · 클릭하면 바로 돌아가기 ↻</p>
          </div>
          <div class="hc-spine-band right-spine" aria-hidden="true">
            <span class="hc-rib"></span><span class="hc-rib"></span><span class="hc-rib"></span><span class="hc-rib"></span>
          </div>
        </div>
      `
    }
    // Left page of open spread for Scene leafIdx (Illustration)
    const sc = scenes[leafIdx]
    const imgSrc = sc.customImage || sc.defaultImage || DEFAULT_SCENE_IMAGES[leafIdx % DEFAULT_SCENE_IMAGES.length]
    return `
      <div class="hc-paper hc-left-paper">
        <div class="hc-paper-inner hc-art-page">
          <div class="hc-art-top-ribbon">📖 ${esc(title)}</div>
          <div class="hc-art-img-box">
            <img class="hc-art-img" src="${esc(imgSrc)}" alt="${esc(sc.title)} 삽화">
          </div>
          ${portraitSequenceHtml(leafIdx)}
          <div class="hc-page-foot"><span>${esc(sc.title)}</span><span>${leafIdx + 1} / ${n}</span></div>
        </div>
      </div>
    `
  }

  const leavesHtml = Array.from({ length: totalLeaves }, (_, i) => `
    <div class="hc-leaf" data-leaf="${i}">
      <div class="hc-face hc-front">${leafFrontHtml(i)}</div>
      <div class="hc-face hc-back">${leafBackHtml(i)}</div>
    </div>
  `).join('')

  container.innerHTML = `
    <div class="hc-scene">
      <div class="hc-book state-front">
        <div class="hc-book-shadow" aria-hidden="true"></div>
        <div class="hc-thickness-edge" aria-hidden="true"></div>
        ${leavesHtml}
      </div>
    </div>
  `

  const bookEl = container.querySelector('.hc-book')
  const leafEls = [...container.querySelectorAll('.hc-leaf')]
  const readers = [...container.querySelectorAll('.hc-reader')]
  function refreshScrollbars() {
    for (const reader of readers) {
      const rail = reader.nextElementSibling
      const thumb = rail.firstElementChild
      const metrics = scrollThumb(reader.clientHeight, reader.scrollHeight, reader.scrollTop, rail.clientHeight)
      thumb.style.height = `${metrics.height}px`
      thumb.style.top = `${metrics.top}px`
      rail.setAttribute('aria-valuenow', String(Math.round(100 * reader.scrollTop / Math.max(1, reader.scrollHeight - reader.clientHeight))))
    }
  }
  for (const reader of readers) {
    reader.addEventListener('scroll', refreshScrollbars, {passive:true})
    const rail = reader.nextElementSibling
    rail.addEventListener('keydown', event => {
      const max = reader.scrollHeight - reader.clientHeight
      const targets = { Home: 0, End: max, PageDown: reader.scrollTop + reader.clientHeight, PageUp: reader.scrollTop - reader.clientHeight, ArrowDown: reader.scrollTop + 40, ArrowUp: reader.scrollTop - 40 }
      if (!(event.key in targets)) return
      event.preventDefault()
      reader.scrollTop = Math.max(0, Math.min(max, targets[event.key]))
      refreshScrollbars()
    })
    const seek = event => {
      const rect = rail.getBoundingClientRect()
      const thumbHeight = rail.firstElementChild.getBoundingClientRect().height
      const progress = Math.max(0,Math.min(1,(event.clientY-rect.top-thumbHeight/2)/Math.max(1,rect.height-thumbHeight)))
      reader.scrollTop = progress * (reader.scrollHeight-reader.clientHeight)
    }
    rail.addEventListener('pointerdown', event => { event.preventDefault(); rail.setPointerCapture(event.pointerId); seek(event) })
    rail.addEventListener('pointermove', event => { if(rail.hasPointerCapture(event.pointerId)) seek(event) })
    rail.addEventListener('pointerup', event => { if(rail.hasPointerCapture(event.pointerId)) rail.releasePointerCapture(event.pointerId) })
  }
  const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(refreshScrollbars) : null
  resizeObserver?.observe(bookEl)
  window.addEventListener('resize', refreshScrollbars)
  container.querySelectorAll('[data-cover-page]').forEach(button => {
    button.addEventListener('click', () => applyStep(button.dataset.coverPage === 'front' ? 0 : maxStep))
  })

  function clearReturnTimer() {
    if (returnTimer) {
      clearTimeout(returnTimer)
      returnTimer = null
    }
  }

  function clearTurningLeaf() {
    clearTimeout(turnTimer)
    turningLeaf?.classList.remove('is-turning')
    turningLeaf = null
  }

  function applyStep(step, { silent = false } = {}) {
    clearReturnTimer()
    const previousStep = currentStep
    currentStep = Math.max(0, Math.min(maxStep, step))
    if (previousStep !== currentStep) {
      clearTurningLeaf()
      if (!silent && Math.abs(previousStep - currentStep) === 1 &&
          !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        turningLeaf = leafEls[Math.min(previousStep, currentStep)]
        turningLeaf.classList.add('is-turning')
        turnTimer = setTimeout(clearTurningLeaf, 950)
      }
    }

    // Book horizontal centering: closed front shifts left so single cover sits centered;
    // open spread centers the spine; closed back shifts right so back cover sits centered!
    bookEl.classList.toggle('state-front', currentStep === 0)
    bookEl.classList.toggle('state-open', currentStep > 0 && currentStep < maxStep)
    bookEl.classList.toggle('state-back', currentStep === maxStep)

    leafEls.forEach((leaf, idx) => {
      const flipped = idx < currentStep
      leaf.classList.toggle('is-flipped', flipped)
      leaf.dataset.phoneFace = currentStep === 0 && idx === 0 ? 'front'
        : currentStep === maxStep && idx === n ? 'back'
        : currentStep > 0 && currentStep < maxStep && idx === currentStep-1 ? 'back'
        : currentStep > 0 && currentStep < maxStep && idx === currentStep ? 'front' : ''
      leaf.dataset.phoneSide = idx === currentStep-1 ? 'left' : 'right'
      // Proper 3D stacking order while flipping & resting
      leaf.style.zIndex = flipped ? String(10 + idx) : String(10 + totalLeaves - idx)
    })
    requestAnimationFrame(refreshScrollbars)

    // When reaching the Back Cover, show it beautifully then smoothly flip back to Front Cover!
    if (currentStep === maxStep) {
      returnTimer = setTimeout(() => {
        if (currentStep === maxStep) {
          bookEl.classList.add('is-returning-front')
          applyStep(0)
          setTimeout(() => bookEl.classList.remove('is-returning-front'), 950)
        }
      }, 2800)
    }

    if (!silent) onStepChange?.(currentStep, maxStep)
  }

  const interactive = 'button, a, audio, input, select, .hc-reader, .hc-scroll-rail'
  bookEl.addEventListener('touchstart', (ev) => {
    touchStart = ev.touches.length === 1 && !ev.target.closest(interactive) ? ev.touches[0] : null
  }, { passive: true })
  bookEl.addEventListener('touchcancel', () => { touchStart = null })
  bookEl.addEventListener('touchend', (ev) => {
    const touch = ev.changedTouches[0]
    if (touchStart?.identifier !== touch?.identifier || !touch) return
    const dx = touch.clientX - touchStart.clientX
    const dy = touch.clientY - touchStart.clientY
    touchStart = null
    if (Math.abs(dx) < 36 || Math.abs(dx) <= Math.abs(dy) * 1.4) return
    ignoreClickUntil = performance.now() + 350
    applyStep(currentStep + (dx < 0 ? 1 : -1))
  }, { passive: true })

  // Click right side for the next page or the left side for the previous page.
  bookEl.addEventListener('click', (ev) => {
    if (performance.now() < ignoreClickUntil || ev.target.closest(interactive)) return
    if (currentStep === 0) {
      applyStep(1)
      return
    }
    if (currentStep === maxStep) {
      applyStep(0)
      return
    }
    const rect = bookEl.getBoundingClientRect()
    const clickX = ev.clientX - rect.left
    if (clickX >= rect.width / 2) applyStep(currentStep + 1)
    else applyStep(currentStep - 1)
  })

  applyStep(currentStep, { silent: true })

  return {
    getStep: () => currentStep,
    getMaxStep: () => maxStep,
    goToStep: (s, opts) => applyStep(s, opts),
    next: () => applyStep(currentStep < maxStep ? currentStep + 1 : 0),
    prev: () => applyStep(currentStep > 0 ? currentStep - 1 : 0),
    setSpeaking: (flag) => bookEl.classList.toggle('is-speaking', Boolean(flag)),
    destroy: () => {
      resizeObserver?.disconnect()
      window.removeEventListener('resize', refreshScrollbars)
      clearReturnTimer()
      clearTurningLeaf()
    },
  }
}
