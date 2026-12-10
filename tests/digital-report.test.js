import assert from 'node:assert/strict'
import test from 'node:test'
import { growthContent } from '../src/assessment-review.js'
import { buildStudentPortfolio, portfolioToPdfDocument } from '../src/digital-report.js'

test('digital report has four sections and includes quiz results without a practice submission', () => {
  const portfolio = buildStudentPortfolio([
    { kind: 'quiz', content: '정답 18개', disease: '결핵' },
  ], { alias: '라벤더', classNumber: 1, grade: 2 })
  const report = portfolioToPdfDocument(portfolio)

  assert.equal(report.title, 'HEALTH QUEST — 디지털 학습 결과지')
  assert.deepEqual(report.sections.map(({ title }) => title), [
    '나의 단원 질문과 AI 튜터 피드백', '모의상황실습과 모둠 활동', '담당 교사 피드백', '학생 성장기록',
  ])
  assert.deepEqual(report.sections[1].entries.flatMap(({ rows }) => rows), [
    { label: '퀴즈 퀘스트 성취', value: '정답 18개' },
  ])
  assert.match(report.identity, /라벤더.*2학년 1반/)
})

test('growth history shows each entry and pairs AI feedback with that record and student', () => {
  const record = (id, createdAt, learned, ownerUid = 'student') => ({
    kind: 'handoff', disease: '결핵', ownerUid, id, createdAt, content: growthContent(learned, '근거 비교'),
  })
  const answer = (id, createdAt, value, ownerUid) => ({
    ...record('feedback-'+id, createdAt, '', ownerUid),
    kind: 'question', question: `[보건튜터 활동 피드백:v1:${id}]\n활동 피드백`, answer: value,
  })
  const portfolio = buildStudentPortfolio([
    record('early', '2026-12-07', '첫 작성'), record('late', '2026-12-08', '다음 작성'),
    answer('early', '2026-12-08', '첫 작성에 대한 답변'),
    answer('late', '2026-12-09', '다른 학생의 답변', 'other-student'),
  ])
  const { entries } = portfolioToPdfDocument(portfolio).sections[3]
  assert.equal(entries.length, 2)
  assert.ok(entries[0].rows.some(({ value }) => value === '첫 작성에 대한 답변'))
  assert.ok(entries[1].rows.every(({ label }) => !label.includes('AI')))
})
