import assert from 'node:assert/strict'
import test from 'node:test'
import { createEbookNarration, TUBERCULOSIS_PAGE_CUES } from '../src/ebook-narration.js'
import { buildTuberculosisExemplarScenes } from '../src/storybook.js'

class TestAudio extends EventTarget {
  currentTime = 0
  plays = 0
  paused = true

  play() {
    this.plays++
    this.paused = false
    return Promise.resolve()
  }

  pause() {
    this.paused = true
  }

  tick(seconds) {
    this.currentTime = seconds
    this.dispatchEvent(new Event('timeupdate'))
  }
}

test('one media play call reads all five built-in pages and turns at the cues', () => {
  const audio = new TestAudio()
  const pages = []
  const statuses = []
  let completed = 0
  const narration = createEbookNarration({
    getAudio: () => audio,
    onPage: (page) => pages.push(page),
    onPlaying: (playing) => statuses.push(playing),
    onDone: () => completed++,
  })

  narration.play(buildTuberculosisExemplarScenes())
  assert.equal(audio.plays, 1)
  assert.deepEqual(pages, [1])
  for (const cue of TUBERCULOSIS_PAGE_CUES.slice(1)) audio.tick(cue)
  audio.dispatchEvent(new Event('ended'))

  assert.deepEqual(pages, [1, 2, 3, 4, 5])
  assert.deepEqual(statuses, [true, false])
  assert.equal(completed, 1)
})

test('current page starts at its cue and stops at the next cue', () => {
  const audio = new TestAudio()
  const pages = []
  const narration = createEbookNarration({ getAudio: () => audio, onPage: (page) => pages.push(page) })

  narration.play(buildTuberculosisExemplarScenes(), { page: 3 })
  assert.equal(audio.currentTime, TUBERCULOSIS_PAGE_CUES[2])
  audio.tick(TUBERCULOSIS_PAGE_CUES[3])
  assert.deepEqual(pages, [3])
  assert.equal(audio.paused, true)
})

test('the first tap starts playback even when the browser must wait for metadata to seek', () => {
  const audio = new TestAudio()
  audio.readyState = 0
  let position = 0
  Object.defineProperty(audio, 'currentTime', {
    get: () => position,
    set: (time) => {
      if (audio.readyState === 0) throw new Error('Metadata unavailable')
      position = time
    },
  })
  const narration = createEbookNarration({ getAudio: () => audio })

  narration.play(buildTuberculosisExemplarScenes(), { page: 4 })
  assert.equal(audio.plays, 1)
  audio.readyState = 1
  audio.dispatchEvent(new Event('loadedmetadata'))
  assert.equal(audio.currentTime, TUBERCULOSIS_PAGE_CUES[3])
  narration.stop()
})

test('edited dialogue is spoken as written and errors reset the controls', () => {
  const audio = new TestAudio()
  const spoken = []
  const errors = []
  const statuses = []
  const scenes = buildTuberculosisExemplarScenes()
  scenes[2].dialogue = '학생이 새로 작성한 대사입니다.'
  const narration = createEbookNarration({
    getAudio: () => audio,
    onError: (message) => errors.push(message),
    onPlaying: (playing) => statuses.push(playing),
    speech: {speak: (utterance) => spoken.push(utterance), cancel() {}, getVoices: () => []},
    Utterance: class { constructor(text) { this.text = text } },
  })

  narration.play(scenes, { page: 3 })
  assert.equal(audio.plays, 0)
  assert.equal(spoken[0].text, scenes[2].dialogue)
  assert.equal(spoken[0].lang, 'ko-KR')
  spoken[0].onerror()
  assert.deepEqual(statuses, [true, false])
  assert.equal(errors.length, 1)
})

test('a rejected media play reports the problem and another viewer can stop playback', async () => {
  const blockedAudio = new TestAudio()
  blockedAudio.play = () => Promise.reject(new Error('blocked'))
  const errors = []
  const first = createEbookNarration({ getAudio: () => blockedAudio, onError: (message) => errors.push(message) })
  first.play(buildTuberculosisExemplarScenes())
  await Promise.resolve()
  assert.equal(errors.length, 1)

  const audio = new TestAudio()
  const statuses = []
  const inline = createEbookNarration({ getAudio: () => audio, onPlaying: (playing) => statuses.push(playing) })
  const modal = createEbookNarration({ getAudio: () => audio })
  inline.play(buildTuberculosisExemplarScenes())
  modal.play(buildTuberculosisExemplarScenes(), { page: 4 })
  assert.deepEqual(statuses, [true, false])
  inline.stop()
  assert.equal(audio.paused, false)
  modal.stop()
  assert.equal(audio.paused, true)
})
