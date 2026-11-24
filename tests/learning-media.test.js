import assert from 'node:assert/strict'
import { test } from 'node:test'
import { diseases, learningVideos } from '../src/data.js'
import { drawPathogen, pathogenForms } from '../src/learning-media.js'

test('확장한 질환 목록의 ID와 학습·출처·영상 연결이 누락되지 않는다', () => {
  assert.equal(diseases.length, 12)
  assert.equal(new Set(diseases.map((item) => item.id)).size, 12)
  for (const item of diseases) {
    for (const key of ['name', 'group', 'pathogen', 'summary', 'clue', 'transmission', 'prevention', 'question']) assert.ok(item[key], `${item.id}: ${key}`)
    assert.ok(item.symptoms.length)
    assert.ok([2, 4].includes(item.grade))
    assert.ok(new URL(item.source).hostname.endsWith('kdca.go.kr'))
    assert.ok(pathogenForms[item.visual])
    for (const videoId of item.videos) assert.ok(learningVideos.some((video) => video.id === videoId))
  }
  assert.equal(learningVideos.length, 6)
  for (const video of learningVideos) {
    assert.match(video.youtubeId, /^[\w-]{11}$/)
    assert.ok(video.year && video.org && video.scope && video.prompt)
    assert.equal(new URL(video.source).protocol, 'https:')
  }
})

class SvgElement {
  constructor(tag) { this.tag = tag; this.attributes = {}; this.children = [] }
  setAttribute(name, value) { this.attributes[name] = String(value) }
  append(...children) { this.children.push(...children) }
}
const root = { createElementNS: (namespace, tag) => {
  assert.equal(namespace, 'http://www.w3.org/2000/svg')
  return new SvgElement(tag)
} }
const flatten = (element) => [element, ...element.children.flatMap(flatten)]

test('12종 병원체를 접근성 설명이 있는 SVG로 만들며 실제 형태 표현을 구분한다', () => {
  for (const disease of diseases) {
    const drawing = drawPathogen(disease, root)
    assert.equal(drawing.tag, 'svg')
    assert.equal(drawing.attributes.role, 'img')
    assert.ok(drawing.attributes['aria-label'].includes(disease.pathogen))
    assert.match(drawing.attributes['aria-label'], /학습용 연출/)
    assert.ok(flatten(drawing).some((element) => element.attributes.class === 'particle-shell'))
  }
  const tb = flatten(drawPathogen(diseases.find((item) => item.id === 'tuberculosis'), root))
  const scarlet = flatten(drawPathogen(diseases.find((item) => item.id === 'scarlet'), root))
  assert.ok(tb.some((item) => item.tag === 'rect'))
  assert.equal(scarlet.filter((item) => item.tag === 'circle' && item.attributes.class === 'particle-shell').length, 7)
  assert.throws(() => drawPathogen({ visual: 'unknown' }, root), /지원하지 않는/)
})
