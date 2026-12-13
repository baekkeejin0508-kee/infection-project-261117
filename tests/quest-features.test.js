import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHandler } from '../server/handler.js'
import { rankQuizAttempts } from '../server/services.js'
import { diseases } from '../src/data.js'
import { getDiscussionExample } from '../src/discussion-examples.js'
import { createStorybookEpubBlob } from '../src/epub-export.js'
import { getFlowerSvg } from '../src/flower-icons.js'
import { QUIZ_STAGES, STAGE_AWARDS, quizProgressLabel } from '../src/quiz-quest.js'
import { buildTuberculosisExemplarScenes, sanitizeSpokenDialogue } from '../src/storybook.js'
import { createRecordsXlsxBlob } from '../src/xlsx-export.js'

test('12종 감염병 모두 3줄 이상 모둠 예방 계획 예시를 제공한다', () => {
  assert.equal(diseases.length, 12)
  for (const d of diseases) {
    const ex = getDiscussionExample(d.id, d.name)
    assert.ok(ex.observation.split('\n').length >= 3, `${d.name} observation >= 3 lines`)
    assert.ok(ex.plan.split('\n').length >= 3, `${d.name} plan >= 3 lines`)
    assert.ok(ex.question.split('\n').length >= 3, `${d.name} question >= 3 lines`)
  }
})

test('모란·백합·동백·코스모스·해바라기 꽃 아이콘은 모두 서로 다른 SVG를 생성한다', () => {
  const names = ['모란', '백합', '동백', '코스모스', '해바라기']
  const svgs = new Set(names.map((n) => getFlowerSvg(n, 18)))
  assert.equal(svgs.size, 5)
})

test('실습 동화 결핵 모범 시나리오는 5쪽 삽화가 기본 연결되고 AI 음성 정제가 기호·쪽번호를 제거한다', () => {
  const scenes = buildTuberculosisExemplarScenes()
  assert.equal(scenes.length, 5)
  scenes.forEach((sc, idx) => {
    assert.equal(sc.defaultImage, `/storybook-scenes/scene-${idx + 1}.jpg`)
  })
  const cleaned = sanitizeSpokenDialogue('제 1쪽 어떻게 해요? 선생님~ 마스크 쓰면 되나요!')
  assert.doesNotMatch(cleaned, /1쪽|[~?!]/)
  assert.match(cleaned, /어떻게 해요/)
})

test('퀴즈 퀘스트는 12종×3문항=36문항이며 4단계 상장에 느낌표가 없다', () => {
  assert.equal(QUIZ_STAGES.length, 12)
  let totalQ = 0
  for (const st of QUIZ_STAGES) {
    assert.equal(st.questions.length, 3)
    for (const q of st.questions) {
      assert.equal(q.choices.length, 4)
      assert.ok(q.answer >= 0 && q.answer < 4)
      totalQ++
    }
  }
  assert.equal(totalQ, 36)
  assert.deepEqual(
    STAGE_AWARDS.map((a) => `${a.stage}:${a.title}`),
    ['3:도전왕', '6:탐구왕', '9:수호천사', '12:보건왕'],
  )
  assert.deepEqual(Array.from({ length: 13 }, (_, i) => quizProgressLabel(i)), [
    '미완료', '브론즈', '브론즈', '도전왕', '실버', '실버',
    '탐구왕', '골드', '골드', '수호천사', '마스터', '마스터', '보건왕',
  ])
})

test('누적 순위는 오래된 최고 기록을 복습 기록보다 우선하고 원본 기록을 보존한다', () => {
  const attempt = (ownerUid, studentAlias, coins, completedStages, createdAt) => ({
    ownerUid, studentAlias, createdAt, classNumber: 1,
    quizStats: { coins, completedStages, correctCount: completedStages * 3 },
    teacherFeedback: '보존할 교사 평가',
  })
  const oldBest = attempt('student-1', '해바라기', 840, 12, '2026-11-01T00:00:00.000Z')
  const retries = Array.from({ length: 320 }, () =>
    attempt('student-1', '해바라기', 70, 1, '2026-12-14T00:00:00.000Z'),
  )
  const records = [oldBest, ...retries, attempt('student-2', '모란', 830, 11, '2026-12-14T00:00:00.000Z')]
  const untouched = structuredClone(records)
  const rankings = rankQuizAttempts(records, 'student-1', 1)
  assert.deepEqual(rankings.map(({ alias, coins }) => [alias, coins]), [['해바라기', 840], ['모란', 830]])
  assert.equal(rankings[0].isMe, true)
  assert.equal(Object.hasOwn(rankings[0], 'ownerUid'), false)
  assert.equal(Object.hasOwn(rankings[0], 'teacherFeedback'), false)
  assert.deepEqual(records, untouched)
})

test('EPUB 3.0 전자책과 활동기록 엑셀(.xlsx)이 유효한 ZIP 바이너리를 생성한다', async () => {
  const epub = createStorybookEpubBlob({
    title: '별빛 모둠의 결핵 예방 전자책',
    team: '별빛 모둠',
    leaderAlias: '모란',
    diseaseName: '결핵',
    caseTitle: '학교 · 교실',
    scenes: buildTuberculosisExemplarScenes(),
  })
  const epubBuf = Buffer.from(await epub.arrayBuffer())
  assert.equal(epubBuf.subarray(0, 4).toString('hex'), '504b0304')
  assert.ok(epubBuf.toString('utf8').includes('application/epub+zip'))

  const xlsx = createRecordsXlsxBlob([
    ['번호', '감염병', '내용'],
    ['1', '결핵', '모둠 예방 계획 테스트'],
  ])
  const xlsxBuf = Buffer.from(await xlsx.arrayBuffer())
  assert.equal(xlsxBuf.subarray(0, 4).toString('hex'), '504b0304')
})

test('API 핸들러가 storybook·quiz 기록 저장과 퀴즈 순위 조회를 정상 처리한다', async () => {
  const savedKinds = []
  const handler = createHandler({
    status: () => ({ firebase: true }),
    verify: async () => ({ uid: 'stu-1', tutorRole: 'student' }),
    limit: async () => {},
    answer: async () => ({ answer: '', sources: [] }),
    save: async (_user, rec) => {
      savedKinds.push(rec.kind)
      return { saved: true, id: `rec-${savedKinds.length}` }
    },
    list: async () => [],
    review: async () => {},
    getQuizLeaderboard: async () => ({
      rankings: [{ rank: 1, alias: '해바라기', team: '별빛 모둠', completedStages: 12, coins: 600 }],
      teamMembers: [],
    }),
  })

  const r1 = await handler({
    path: '/api/records',
    httpMethod: 'POST',
    headers: { authorization: 'Bearer tok' },
    body: JSON.stringify({ kind: 'storybook', disease: '결핵', group: '별빛 모둠', content: '실습 동화 내용' }),
  })
  assert.equal(r1.statusCode, 200)

  const r2 = await handler({
    path: '/api/records',
    httpMethod: 'POST',
    headers: { authorization: 'Bearer tok' },
    body: JSON.stringify({ kind: 'quiz', disease: '결핵', group: '별빛 모둠', content: '퀴즈 12/12단계' }),
  })
  assert.equal(r2.statusCode, 200)
  assert.deepEqual(savedKinds, ['storybook', 'quiz'])

  const r3 = await handler({
    path: '/api/quiz-leaderboard',
    httpMethod: 'GET',
    headers: { authorization: 'Bearer tok' },
  })
  assert.equal(r3.statusCode, 200)
  assert.equal(JSON.parse(r3.body).rankings[0].alias, '해바라기')
})
