const RECORDING_URL = '/storybook-scenes/tuberculosis-ko.m4a'
export const TUBERCULOSIS_PAGE_CUES = [0, 12.882, 30.220, 72.589, 132.876]
// Fingerprints of the spoken text used to generate the recording, in page order.
const RECORDED_DIALOGUE = [373325190, 966834394, 867781101, 3776846316, 804533904]
const VOICE_PROFILES = [
  { pitch: 0.90, rate: 0.97 },
  { pitch: 1.15, rate: 1.03 },
  { pitch: 1.00, rate: 1.00 },
  { pitch: 1.24, rate: 1.04 },
  { pitch: 0.84, rate: 0.95 },
]
const AUDIO_ERROR = '녹음된 음성을 재생할 수 없습니다. 연결과 기기 음량을 확인한 뒤 다시 눌러 주세요.'
const SPEECH_ERROR = '한국어 음성을 재생할 수 없습니다. 기기에 한국어 음성을 설치하거나 다른 브라우저에서 시도해 주세요.'

let audio
let stopActivePlayback

function getRecording() {
  if (!audio && typeof Audio === 'function') {
    audio = new Audio(RECORDING_URL)
    audio.preload = 'metadata'
  }
  return audio
}

export function sanitizeSpokenDialogue(text = '') {
  return String(text || '')
    .replace(/(?:제\s*)?\d+\s*(?:장면|장|쪽)/g, '')
    .replace(/[~〜～]+/g, ' ')
    .replace(/[?!！？]+/g, '. ')
    .replace(/[·•ㆍ▪▫▶◀★☆👑🌸📖🎙️🔊⏹️]+/g, ' ')
    .replace(/[()[\]{}"'“”‘’]/g, ' ')
    .replace(/\n+/g, '. ')
    .replace(/\s{2,}/g, ' ')
    .replace(/\.\s*\./g, '.')
    .trim()
}

function fingerprint(text) {
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  return hash >>> 0
}

export function createEbookNarration({
  onPage, onPlaying, onDone, onError,
  getAudio = getRecording,
  speech = globalThis.speechSynthesis,
  Utterance = globalThis.SpeechSynthesisUtterance,
} = {}) {
  let stopPlayback

  function play(scenes, { page = null, rate = 1 } = {}) {
    stopActivePlayback?.()
    const first = page === null ? 0 : page - 1
    const last = page === null ? scenes.length - 1 : first
    const texts = scenes.map(({ dialogue }) => sanitizeSpokenDialogue(dialogue))
    const selected = texts.slice(first, last + 1)
    if (first < 0 || !selected.some(Boolean)) {
      onError?.('낭독할 대사가 없습니다.')
      return
    }

    let cleanUp
    function finish({ completed = false, error } = {}) {
      if (stopPlayback !== finish) return
      stopPlayback = null
      stopActivePlayback = null
      cleanUp?.()
      onPlaying?.(false)
      if (error) onError?.(error)
      else if (completed && page === null) onDone?.()
    }

    stopPlayback = finish
    stopActivePlayback = finish
    onPlaying?.(true)
    onPage?.(first + 1)

    // One media play call inside the tap runs the entire recorded sequence.
    if ((page !== null || texts.length === RECORDED_DIALOGUE.length) &&
        selected.every((text, index) => fingerprint(text) === RECORDED_DIALOGUE[first + index])) {
      const media = getAudio()
      if (!media) return finish({ error: AUDIO_ERROR })
      const start = TUBERCULOSIS_PAGE_CUES[first]
      const end = TUBERCULOSIS_PAGE_CUES[last + 1] ?? Infinity
      let scene = first

      function updatePage() {
        if (media.currentTime >= end) return complete()
        let current = scene
        while (current < last && media.currentTime >= TUBERCULOSIS_PAGE_CUES[current + 1]) current++
        if (current === scene) return
        scene = current
        onPage?.(scene + 1)
      }

      const complete = () => finish({ completed: true })
      const fail = () => finish({ error: AUDIO_ERROR })
      const seek = () => { media.currentTime = start }
      // Older mobile browsers may only allow a nonzero seek once metadata is available.
      media.addEventListener('loadedmetadata', seek, { once: true })
      media.addEventListener('timeupdate', updatePage)
      media.addEventListener('ended', complete)
      media.addEventListener('error', fail)
      cleanUp = () => {
        media.removeEventListener('loadedmetadata', seek)
        media.removeEventListener('timeupdate', updatePage)
        media.removeEventListener('ended', complete)
        media.removeEventListener('error', fail)
        media.pause()
      }
      try {
        media.playbackRate = rate
        if (media.readyState === 0) {
          try { seek() } catch { /* The metadata listener retries the seek. */ }
        } else {
          seek()
        }
        media.play()?.catch(fail)
      } catch {
        fail()
      }
      return
    }

    if (!speech || !Utterance) return finish({ error: SPEECH_ERROR })
    const voices = speech.getVoices()
    const korean = voices.filter((voice) => voice.lang?.toLowerCase().startsWith('ko'))
    if (voices.length && !korean.length) return finish({ error: SPEECH_ERROR })

    const utterances = []
    let timeout
    let spokenPage = first
    const fail = () => finish({ error: SPEECH_ERROR })
    for (const [index, text] of selected.entries()) {
      if (!text) continue
      const scene = first + index
      const profile = VOICE_PROFILES[scene % VOICE_PROFILES.length]
      // Short utterances avoid mobile speech engines stopping mid-paragraph.
      for (const part of text.match(/.{1,110}(?:\s|$)|.{1,110}/gu) ?? []) {
        const utterance = new Utterance(part.trim())
        utterance.lang = 'ko-KR'
        if (korean.length) utterance.voice = korean[scene % korean.length]
        utterance.rate = Math.max(0.75, Math.min(1.35, rate * profile.rate))
        utterance.pitch = profile.pitch
        utterance.onstart = () => {
          if (stopPlayback !== finish) return
          clearTimeout(timeout)
          timeout = setTimeout(fail, 30000)
          if (spokenPage === scene) return
          spokenPage = scene
          onPage?.(scene + 1)
        }
        utterance.onerror = fail
        utterances.push(utterance)
      }
    }
    utterances[utterances.length - 1].onend = () => finish({ completed: true })
    cleanUp = () => {
      clearTimeout(timeout)
      speech.cancel()
    }
    timeout = setTimeout(fail, 9000)
    try {
      for (const utterance of utterances) speech.speak(utterance)
    } catch {
      fail()
    }
  }

  return { play, stop: () => stopPlayback?.() }
}
