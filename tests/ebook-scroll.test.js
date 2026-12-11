import assert from 'node:assert/strict'
import { test } from 'node:test'
import { scrollThumb } from '../src/ebook-scroll.js'
test('긴 본문의 스크롤바는 처음과 마지막 위치까지 정확하게 이동한다', () => {
  const first=scrollThumb(400,1600,0,380)
  const last=scrollThumb(400,1600,1200,380)
  assert.equal(first.top,0)
  assert.equal(first.height,95)
  assert.equal(last.top+last.height,380)
  assert.deepEqual(scrollThumb(400,200,0,380),{top:0,height:380})
})
