import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHandler } from '../server/handler.js'
import { answerFromMaterials, verifyOpenAIConnection } from '../server/openai.js'
import { assignTeamsToRoster, buildDefaultRoster } from '../server/roster.js'
import { createGradeCodesWorkbook } from '../server/xlsx.js'

test('Vector Store 없이 OpenAI API Key만으로도 내장 수업자료 기반 답변이 동작한다', async () => {
  const fetcher = async (url, options) => {
    assert.equal(url, 'https://api.openai.com/v1/responses')
    assert.equal(options.headers.Authorization, 'Bearer sk-teacher-key')
    const body = JSON.parse(options.body)
    assert.equal(body.tools, undefined)
    assert.equal(body.tool_choice, undefined)
    assert.match(body.input[0].content, /인플루엔자/)
    assert.match(body.input[0].content, /내장 수업자료/)
    return Response.json({
      status: 'completed',
      output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: '**좋은 관찰이에요!** 발열과 근육통이 언제 시작했는지 함께 비교해 볼까요?' }] }],
    })
  }

  const result = await answerFromMaterials(
    [{ role: 'user', content: '인플루엔자와 백일해의 기침은 어떻게 구분하나요?' }],
    { disease: '인플루엔자', context: '' },
    { OPENAI_API_KEY: 'sk-teacher-key' },
    fetcher,
  )
  assert.match(result.answer, /좋은 관찰/)
  assert.doesNotMatch(result.answer, /\*\*/)
  assert.deepEqual(result.sources, ['내장 수업자료 (질병관리청 12종 기준)'])
  assert.equal(result.ragUsed, false)
  assert.equal(result.teacherReviewNeeded, false)
})

test('교사의 OpenAI API Key 검증은 Vector Store 없이도 ready=true를 반환한다', async () => {
  const fetcher = async (url, options) => {
    assert.equal(url, 'https://api.openai.com/v1/responses')
    const body = JSON.parse(options.body)
    assert.equal(body.tools, undefined)
    return Response.json({
      status: 'completed',
      output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: '확인' }] }],
    })
  }
  const result = await verifyOpenAIConnection({ key: 'sk-valid-key', vectorStore: '' }, fetcher)
  assert.deepEqual(result, { verified: true, ready: true, ragEnabled: false })

  await assert.rejects(
    verifyOpenAIConnection({ key: 'sk-bad', vectorStore: '' }, async () => Response.json({ error: { message: 'secret' } }, { status: 401 })),
    /키를 확인/,
  )
})

test('교사만 OpenAI 키를 설정할 수 있고 학생은 연결 상태만 확인한다', async () => {
  let saved = { keyConfigured: false, verified: false, ready: false, ragEnabled: false, expiresAt: null }
  const makeHandler = (role) => createHandler({
    status: () => ({ firebase: true, openai: saved.ready, rag: saved.ragEnabled, sheets: false, classLogin: true }),
    verify: async () => ({ uid: `${role}-1`, tutorRole: role }),
    getTutorConnection: async () => ({ ...saved }),
    setTutorConnection: async ({ vectorStore, hours }) => {
      saved = {
        keyConfigured: true,
        verified: true,
        ready: true,
        ragEnabled: Boolean(vectorStore),
        expiresAt: new Date(Date.now() + hours * 3600_000).toISOString(),
      }
      return saved
    },
    limit: async () => {},
    answer: async () => ({ answer: '답변', sources: [], ragUsed: false, teacherReviewNeeded: false }),
    save: async () => ({ saved: true, id: 'rec-1', sheetStatus: '미설정' }),
    list: async () => [],
    review: async () => {},
  })

  const studentHandler = makeHandler('student')
  const teacherHandler = makeHandler('teacher')

  const forbidden = await studentHandler({
    path: '/api/tutor-connection',
    httpMethod: 'POST',
    headers: { authorization: 'Bearer tok' },
    body: JSON.stringify({ key: 'sk-student-attempt', hours: 4 }),
  })
  assert.equal(forbidden.statusCode, 403)

  const configured = await teacherHandler({
    path: '/api/tutor-connection',
    httpMethod: 'POST',
    headers: { authorization: 'Bearer tok' },
    body: JSON.stringify({ key: 'sk-teacher-live', vectorStore: '', hours: 24 }),
  })
  assert.equal(configured.statusCode, 200)
  const cfgBody = JSON.parse(configured.body)
  assert.equal(cfgBody.ready, true)
  assert.equal(cfgBody.ragEnabled, false)
  assert.equal(cfgBody.apiKey, undefined)

  const studentStatus = await studentHandler({
    path: '/api/tutor-connection',
    httpMethod: 'GET',
    headers: { authorization: 'Bearer tok' },
  })
  assert.equal(studentStatus.statusCode, 200)
  const statusBody = JSON.parse(studentStatus.body)
  assert.equal(statusBody.ready, true)
  assert.equal(statusBody.apiKey, undefined)
})

test('학급 명단은 20명 4모둠(모둠당 5명)으로 편성되고 유효한 XLSX 파일을 생성한다', () => {
  const roster = assignTeamsToRoster(buildDefaultRoster(2, 1))
  assert.equal(roster.students.length, 20)
  assert.equal(roster.assigned, true)
  const counts = new Map()
  for (const s of roster.students) counts.set(s.team, (counts.get(s.team) || 0) + 1)
  assert.equal(counts.size, 4)
  for (const count of counts.values()) assert.equal(count, 5)

  const b64 = createGradeCodesWorkbook(2, [roster])
  const buf = Buffer.from(b64, 'base64')
  assert.equal(buf.subarray(0, 4).toString('hex'), '504b0304')
})

test('교사는 모둠제출에 루브릭 점수와 피드백을 부여할 수 있고 학생은 부여할 수 없다', async () => {
  let savedArgs = null
  const makeHandler = (role) => createHandler({
    status: () => ({ firebase: true }),
    verify: async () => ({ uid: `${role}-1`, tutorRole: role }),
    limit: async () => {},
    answer: async () => ({ answer: '', sources: [] }),
    save: async () => ({ saved: true }),
    list: async () => [],
    review: async (id, feedback, evaluation) => { savedArgs = { id, feedback, evaluation } },
  })

  const payload = {
    id: 'sub-101',
    feedback: '전파 경로와 예방 우선순위가 명확합니다.',
    evaluation: {
      score: 90,
      maxScore: 100,
      gradeLevel: 'A',
      rubric: [{ id: 'cause', criterion: '원인·전파', standard: '기준', score: 25, max: 25 }],
    },
  }

  const forbidden = await makeHandler('student')({
    path: '/api/records',
    httpMethod: 'PATCH',
    headers: { authorization: 'Bearer tok' },
    body: JSON.stringify(payload),
  })
  assert.equal(forbidden.statusCode, 403)

  const ok = await makeHandler('teacher')({
    path: '/api/records',
    httpMethod: 'PATCH',
    headers: { authorization: 'Bearer tok' },
    body: JSON.stringify(payload),
  })
  assert.equal(ok.statusCode, 200)
  assert.equal(savedArgs.id, 'sub-101')
  assert.equal(savedArgs.evaluation.score, 90)
  assert.equal(savedArgs.evaluation.gradeLevel, 'A')
  assert.equal(savedArgs.feedback, payload.feedback)
})
