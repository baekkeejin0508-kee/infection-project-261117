import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bookSequence } from '../src/book-sequence.js'
test('첫 장면은 앞표지, 마지막 장면은 뒤표지와 연결한다', () => {
  assert.deepEqual(bookSequence(0,5), ['front',0,1])
  assert.deepEqual(bookSequence(4,5), [3,4,'back'])
})
test('중간 장면의 위·가운데·아래는 앞쪽·현재쪽·뒤쪽 순서다', () => {
  for(let i=1;i<4;i++) assert.deepEqual(bookSequence(i,5),[i-1,i,i+1])
  assert.throws(()=>bookSequence(5,5),/장면/)
})
