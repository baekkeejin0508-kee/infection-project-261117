import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MODEL, answerFromMaterials } from '../server/openai.js'

const env = { OPENAI_API_KEY: 'test-only', OPENAI_VECTOR_STORE_ID: 'vs_test' }
const context = { disease: '인플루엔자', context: '모둠의 생각' }
const history = [{ role: 'user', content: '예방의 근거는 무엇인가요?' }]
const completed = (content) => ({ status: 'completed', output: [
  { type: 'file_search_call', status: 'completed' },
  { type: 'message', role: 'assistant', content },
] })

test('서버에서만 Responses API 키와 Vector Store를 전달하고 근거 파일을 추출한다', async () => {
  const fetcher = async (url, options) => {
    assert.equal(url, 'https://api.openai.com/v1/responses')
    assert.equal(options.headers.Authorization, 'Bearer test-only')
    const body = JSON.parse(options.body)
    assert.equal(body.model, MODEL)
    assert.equal(body.store, false)
    assert.deepEqual(body.input.slice(1), history)
    assert.equal(body.input[0].role, 'developer')
    assert.deepEqual(body.tools, [{ type: 'file_search', vector_store_ids: ['vs_test'], max_num_results: 4 }])
    assert.deepEqual(body.tool_choice, { type: 'file_search' })
    assert.match(body.instructions, /완성된 제출 답안을 대신 써주지/)
    return Response.json(completed([
      { type: 'output_text', text: '첫 문단', annotations: [{ type: 'file_citation', filename: '수업자료.pdf' }] },
      { type: 'output_text', text: '둘째 문단', annotations: [{ type: 'file_citation', filename: '수업자료.pdf' }] },
    ]))
  }
  const result = await answerFromMaterials(history, context, env, fetcher)
  assert.equal(result.answer, '첫 문단\n둘째 문단')
  assert.deepEqual(result.sources, ['수업자료.pdf'])
  assert.equal(result.ragUsed, true)
  assert.equal(result.teacherReviewNeeded, false)
})

test('설정이 없으면 요청하지 않으며 근거 없는 응답은 교사 확인으로 표시한다', async () => {
  let called = false
  const fetcher = async () => { called = true; return Response.json(completed([{ type: 'output_text', text: '근거 부족' }])) }
  await assert.rejects(answerFromMaterials(history, context, {}, fetcher), /설정되지/)
  assert.equal(called, false)
  const result = await answerFromMaterials(history, context, env, fetcher)
  assert.equal(result.teacherReviewNeeded, true)
  assert.deepEqual(result.sources, [])
})

test('OpenAI 오류 본문이나 비밀값을 사용자에게 노출하지 않는다', async () => {
  for (const [status, message] of [[401, /키를 확인/], [403, /권한/], [404, /찾을 수 없/], [429, /요청이 많/], [500, /응답하지 못/]]) {
    await assert.rejects(answerFromMaterials(history, context, env, async () => Response.json({ error: { message: 'PRIVATE SECRET' } }, { status })), (error) => {
      assert.match(error.message, message)
      assert.doesNotMatch(error.message, /PRIVATE SECRET/)
      return true
    })
  }
})

test('네트워크, JSON, 미완료, 빈 응답 실패를 안내한다', async () => {
  await assert.rejects(answerFromMaterials(history, context, env, async () => { throw new TypeError('fetch error') }), /응답을 받지 못/)
  for (const response of [new Response('not json'), Response.json(null), Response.json({ status: 'incomplete' }), Response.json(completed([]))]) {
    await assert.rejects(answerFromMaterials(history, context, env, async () => response))
  }
})