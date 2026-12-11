import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nextReviewCount, choiceOrder, MAX_REVIEWS } from '../src/quiz-review.js'
import { QUIZ_STAGES } from '../src/quiz-quest.js'
import { createHandler } from '../server/handler.js'

test('최초 풀이 뒤 복습은 세 번까지이며 저장된 횟수는 초기화하지 않는다', () => {
  assert.equal(MAX_REVIEWS, 3)
  let count = 0
  for (let i = 1; i <= 3; i++) { count = nextReviewCount(count); assert.equal(count, i) }
  assert.throws(() => nextReviewCount(JSON.parse(JSON.stringify(count))), /3회/)
  assert.throws(() => nextReviewCount(-1), /횟수/)
})
test('복습 API는 인증된 본인에게만 작동하고 브라우저의 임의 UID를 쓰지 않는다', async () => {
  let owner
  const handler = createHandler({ verify: async () => ({ uid: 'student-a', tutorRole: 'student' }),
    startQuizReview: async user => { owner = user.uid; return { reviewCount: 1 } } })
  const request = { path: '/api/quiz-review', httpMethod: 'POST', headers: {}, body: '{"uid":"other"}' }
  assert.equal((await handler(request)).statusCode, 401)
  assert.equal((await handler({ ...request, headers: { authorization: 'Bearer test' } })).statusCode, 200)
  assert.equal(owner, 'student-a')
})
test('보기 순서는 같은 회차에 유지되고 복습 회차에는 바뀌며 정답을 잃지 않는다', () => {
  for (let q = 0; q < 36; q++) {
    const first = choiceOrder(q, 0)
    assert.deepEqual([...first].sort(), [0, 1, 2, 3])
    assert.deepEqual(first, choiceOrder(q, 0))
    assert.notDeepEqual(first, choiceOrder(q, 1))
  }
})
test('36문항의 선택지는 비슷한 길이이며 정답이 일관되게 가장 길지 않다', () => {
  const questions = QUIZ_STAGES.flatMap(stage => stage.questions)
  assert.equal(questions.length, 36)
  let longestCorrect = 0
  for (const item of questions) {
    assert.equal(new Set(item.choices).size, 4)
    const sizes = item.choices.map(text => [...text.replace(/\s/g, '')].length)
    assert.ok(Math.max(...sizes) / Math.min(...sizes) <= 1.8, item.q)
    if (sizes[item.answer] === Math.max(...sizes)) longestCorrect++
  }
  assert.ok(longestCorrect <= 18, `가장 긴 정답 ${longestCorrect}/36`)
})
