// Shared Real 3D Hardcover Flip-Book Preview Modal (for both Student & Teacher screens)

import { mountHardcoverFlipBook } from './flipbook-3d.js'

const DEFAULT_SCENE_IMAGES = [
  '/storybook-scenes/scene-1.jpg',
  '/storybook-scenes/scene-2.jpg',
  '/storybook-scenes/scene-3.jpg',
  '/storybook-scenes/scene-4.jpg',
  '/storybook-scenes/scene-5.jpg',
]

const SPEAKER_PROFILES = [
  { pitch: 0.90, rateMul: 0.97 },
  { pitch: 1.15, rateMul: 1.03 },
  { pitch: 1.00, rateMul: 1.00 },
  { pitch: 1.24, rateMul: 1.04 },
  { pitch: 0.84, rateMul: 0.95 },
]

function esc(v) {
  return String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function cleanSpeech(text) {
  return String(text || '')
    .replace(/(?:제\s*)?\d+\s*(?:장면|장|쪽)/g, '')
    .replace(/[~〜～]+/g, ' ')
    .replace(/[?!！？]+/g, '. ')
    .replace(/[·•ㆍ▪▫▶◀★☆👑🌸📖🎙️🔊⏹️]+/g, ' ')
    .replace(/[()[\]{}"'“”‘’]/g, ' ')
    .replace(/\n+/g, '. ')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

export function parseScenesFromRecord(record) {
  if (Array.isArray(record?.scenes) && record.scenes.length) {
    return record.scenes.map((sc, idx) => ({
      title: sc.title || `${idx + 1}쪽`,
      role: sc.role || `역할 ${idx + 1}`,
      actor: sc.actor || ['모란', '백합', '동백', '코스모스', '해바라기'][idx % 5],
      narration: sc.narration || '',
      dialogue: sc.dialogue || '',
      customImage: sc.customImage || '',
      defaultImage: sc.defaultImage || DEFAULT_SCENE_IMAGES[idx % DEFAULT_SCENE_IMAGES.length],
    }))
  }

  const raw = String(record?.content || '')
  const blocks = raw.split(/\n(?=\[\d+(?:장면|쪽)\])/).filter((b) => /^\[\d+(?:장면|쪽)\]/.test(b.trim()))
  if (blocks.length) {
    return blocks.map((blk, idx) => {
      const lines = blk.split('\n').map((l) => l.trim()).filter(Boolean)
      const head = lines[0] || ''
      const titleMatch = head.match(/^\[\d+(?:장면|쪽)\]\s*(.+?)(?:\s*\((.+)\))?$/)
      const title = titleMatch?.[1]?.trim() || `${idx + 1}쪽`
      const roleActor = titleMatch?.[2] || ''
      const actorMatch = roleActor.match(/꽃별명:\s*([^)]+)/)
      const actor = actorMatch?.[1]?.trim() || ['모란', '백합', '동백', '코스모스', '해바라기'][idx % 5]
      const role = roleActor.split('·')[0]?.trim() || `역할 ${idx + 1}`
      const narrationLine = lines.find((l) => l.startsWith('상황 해설:'))
      const dialogueStart = lines.findIndex((l) => l.startsWith('시나리오 대사:'))
      const dialogue = dialogueStart >= 0
        ? [lines[dialogueStart].replace(/^시나리오 대사:\s*/, ''), ...lines.slice(dialogueStart + 1).filter((l) => !l.startsWith('[음성 출간'))].join('\n').trim()
        : lines.slice(1).join('\n')
      return {
        title,
        role,
        actor,
        narration: narrationLine ? narrationLine.replace(/^상황 해설:\s*/, '').trim() : '',
        dialogue,
        defaultImage: DEFAULT_SCENE_IMAGES[idx % DEFAULT_SCENE_IMAGES.length],
      }
    })
  }

  return [{
    title: record?.disease ? `${record.disease} 전자책` : '전자책',
    role: '모둠 대표',
    actor: record?.leaderAlias || record?.studentAlias || '모란',
    narration: '',
    dialogue: raw || '작성된 시나리오 내용이 없습니다.',
    defaultImage: DEFAULT_SCENE_IMAGES[0],
  }]
}

let modalEl = null
let modalSpeechSession = 0
let activeBookCtrl = null

export function openEbookFlipModal({
  title,
  team,
  aliases = [],
  disease,
  dateText = '',
  isExemplar = false,
  scenes,
  externalUrl = '',
  recordedAudioUrl = '',
  notify,
}) {
  if (!scenes?.length) return
  if (!modalEl) {
    modalEl = document.createElement('dialog')
    modalEl.id = 'ebook-flip-modal'
    modalEl.className = 'ebook-flip-dialog'
    document.body.append(modalEl)
  }

  activeBookCtrl?.destroy?.()
  activeBookCtrl = null

  let speaking = false
  const n = scenes.length
  const maxStep = n + 1
  const bookTitle = title || `${team || '우리 모둠'}의 ${disease || '감염병'} 예방 전자책`

  modalEl.innerHTML = `
    <div class="efm-topbar">
      <div class="efm-title-wrap">
        <strong>📖 ${esc(bookTitle)}</strong>
        <span id="efm-step-pill" class="pill">겉표지</span>
      </div>
      <div class="efm-actions">
        <button id="efm-play" type="button" class="button btn-coral-action small">🔊 전체 전자책 음성 읽기</button>
        <button id="efm-stop" type="button" class="button secondary small" disabled>⏹️ 멈추기</button>
        ${externalUrl ? `<a class="button secondary small" href="${esc(externalUrl)}" target="_blank" rel="noopener noreferrer">외부 링크 ↗</a>` : ''}
        <button id="efm-close" type="button" class="digital-report-close" aria-label="닫기">×</button>
      </div>
    </div>

    ${recordedAudioUrl ? `<div class="efm-audio-bar"><strong>🎙️ 모둠 대표 직접 녹음 오디오</strong><audio src="${esc(recordedAudioUrl)}" controls></audio></div>` : ''}

    <div class="efm-stage-wrap">
      <button id="efm-prev-arrow" type="button" class="efm-side-nav prev" disabled aria-label="이전 쪽">‹</button>
      <div id="efm-book-host" class="efm-book-host"></div>
      <button id="efm-next-arrow" type="button" class="efm-side-nav next" aria-label="다음 쪽">›</button>
    </div>

    <div class="efm-footer">
      <div id="efm-dots" class="sb-page-dots"></div>
    </div>
  `

  const stepPill = modalEl.querySelector('#efm-step-pill')
  const playBtn = modalEl.querySelector('#efm-play')
  const stopBtn = modalEl.querySelector('#efm-stop')
  const prevArrow = modalEl.querySelector('#efm-prev-arrow')
  const nextArrow = modalEl.querySelector('#efm-next-arrow')
  const dotsHost = modalEl.querySelector('#efm-dots')

  function updateModalNav(step) {
    if (stepPill) {
      stepPill.textContent = step === 0 ? '겉표지' : step === maxStep ? '뒷표지' : `${step} / ${n}쪽`
    }
    if (prevArrow) prevArrow.disabled = step === 0
    if (nextArrow) nextArrow.disabled = false
    for (const d of dotsHost.querySelectorAll('button')) {
      d.setAttribute('aria-pressed', String(Number(d.dataset.step) === step))
    }
  }

  // Build footer step pills: 겉표지, 1쪽..N쪽, 뒷표지
  const stepLabels = ['겉표지', ...scenes.map((_, i) => `${i + 1}쪽`), '뒷표지']
  stepLabels.forEach((lbl, idx) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'sb-page-dot'
    b.dataset.step = String(idx)
    b.textContent = lbl
    b.setAttribute('aria-pressed', String(idx === 0))
    b.addEventListener('click', () => activeBookCtrl?.goToStep(idx))
    dotsHost.append(b)
  })

  activeBookCtrl = mountHardcoverFlipBook(modalEl.querySelector('#efm-book-host'), {
    title: bookTitle,
    team: team || '우리 모둠',
    aliases,
    disease: disease || '감염병',
    dateText,
    isExemplar,
    scenes,
    initialStep: 0,
    onStepChange: updateModalNav,
  })

  function stopModalSpeech() {
    modalSpeechSession++
    speaking = false
    activeBookCtrl?.setSpeaking(false)
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel() } catch {}
    }
    if (stopBtn) stopBtn.disabled = true
    if (playBtn) playBtn.disabled = false
  }

  function speakFromScene(sceneIdx) {
    if (!('speechSynthesis' in window)) {
      notify?.('이 브라우저에서는 음성 합성을 지원하지 않습니다.')
      return
    }
    stopModalSpeech()
    const mySess = ++modalSpeechSession
    speaking = true
    activeBookCtrl?.setSpeaking(true)
    if (playBtn) playBtn.disabled = true
    if (stopBtn) stopBtn.disabled = false
    const voices = window.speechSynthesis.getVoices().filter((v) => v.lang?.toLowerCase().startsWith('ko'))

    const step = (i) => {
      if (!speaking || mySess !== modalSpeechSession) return
      if (i >= n) {
        // Flip to Back Cover at the end -> auto returns to Front Cover!
        activeBookCtrl?.goToStep(maxStep)
        speaking = false
        activeBookCtrl?.setSpeaking(false)
        if (playBtn) playBtn.disabled = false
        if (stopBtn) stopBtn.disabled = true
        return
      }
      activeBookCtrl?.goToStep(i + 1)
      const txt = cleanSpeech(scenes[i].dialogue)
      if (!txt) {
        setTimeout(() => step(i + 1), 350)
        return
      }
      const prof = SPEAKER_PROFILES[i % SPEAKER_PROFILES.length]
      const u = new SpeechSynthesisUtterance(txt)
      u.lang = 'ko-KR'
      if (voices.length) u.voice = voices[i % voices.length]
      u.pitch = prof.pitch
      u.rate = prof.rateMul
      u.onend = () => { if (speaking && mySess === modalSpeechSession) setTimeout(() => step(i + 1), 500) }
      u.onerror = () => { if (mySess === modalSpeechSession) stopModalSpeech() }
      window.speechSynthesis.speak(u)
    }
    step(sceneIdx)
  }

  modalEl.querySelector('#efm-close')?.addEventListener('click', () => {
    stopModalSpeech()
    activeBookCtrl?.destroy?.()
    modalEl.close()
  })
  playBtn?.addEventListener('click', () => {
    const cur = activeBookCtrl?.getStep() || 0
    speakFromScene(cur > 0 && cur <= n ? cur - 1 : 0)
  })
  stopBtn?.addEventListener('click', stopModalSpeech)
  prevArrow?.addEventListener('click', () => activeBookCtrl?.prev())
  nextArrow?.addEventListener('click', () => activeBookCtrl?.next())

  modalEl.onclose = () => {
    stopModalSpeech()
    activeBookCtrl?.destroy?.()
  }
  if (!modalEl.open) modalEl.showModal()
}
