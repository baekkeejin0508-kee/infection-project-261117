import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { diseases, resources } from '../src/data.js'
import { micrographs } from '../src/micrographs.js'
import { initInteractions } from '../src/interactions.js'

test('every disease has a real local micrograph with source and rights information', () => {
  const provenance = JSON.parse(readFileSync(new URL('../public/micrographs/sources.json', import.meta.url)))
  assert.equal(provenance.length, diseases.length)
  for (const disease of diseases) {
    const photo = micrographs[disease.id]
    for (const key of ['title', 'method', 'credit', 'note', 'source', 'license', 'licenseUrl']) assert.ok(photo[key], `${disease.id}: ${key}`)
    assert.match(photo.image, /^\/micrographs\/[\w-]+\.(jpg|png)$/)
    const bytes = readFileSync(new URL(`../public${photo.image}`, import.meta.url))
    assert.ok(bytes.length > 1000)
    assert.equal(bytes.subarray(0, 2).toString('hex'), photo.image.endsWith('.jpg') ? 'ffd8' : '8950')
    assert.ok(provenance.some((item) => item.id === disease.id))
    assert.equal(new URL(photo.source).protocol, 'https:')
  }
  assert.ok(resources.every((item) => !/static\.ebs\.co\.kr|pdf_3_43/.test(item.url)))
  assert.ok(resources.some((item) => new URL(item.url).hostname === 'health.kdca.go.kr' && item.type === '학생용 카드뉴스'))
})

test('button feedback animates navigation, respects reduced motion and skips disabled controls', () => {
  let onClick
  let presses = 0
  let transitions = 0
  const motion = { matches: false }
  const root = {
    addEventListener: (type, callback) => { assert.equal(type, 'click'); onClick = callback },
    querySelector: () => ({ animate: () => { transitions++ } }),
  }
  const button = { disabled: false, animate: () => { presses++ }, matches: () => true }
  initInteractions(root, motion)
  const event = { target: { closest: () => button } }
  onClick(event)
  assert.equal(presses, 1)
  assert.equal(transitions, 1)
  motion.matches = true
  onClick(event)
  motion.matches = false
  button.disabled = true
  onClick(event)
  onClick({ target: { closest: () => null } })
  assert.equal(presses, 1)
  assert.equal(transitions, 1)
})
