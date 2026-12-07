import { readFileSync } from 'node:fs'
import { diseases } from '../src/data.js'

let exampleMaterialText = ''
try {
  exampleMaterialText = readFileSync(new URL('../materials/수업자료-예시.md', import.meta.url), 'utf8').trim()
} catch {
  exampleMaterialText = ''
}

export function buildClassroomReference(diseaseName = '') {
  const normalized = String(diseaseName || '').trim()
  const matched = diseases.find((item) => item.name === normalized || item.id === normalized)
  const summaryLines = diseases.map(
    (item) => `- ${item.name} (${item.type}, 제${item.grade}급): 원인 ${item.pathogen} / 증상: ${item.symptoms.join(', ')} / 관찰 단서: ${item.clue} / 전파: ${item.transmission} / 예방·보고: ${item.prevention}`,
  )
  const focusBlock = matched
    ? [
        `[현재 선택 감염병 상세: ${matched.name}]`,
        `- 병원체: ${matched.pathogen} (${matched.type}, 제${matched.grade}급 법정감염병)`,
        `- 핵심 요약: ${matched.summary}`,
        `- 대표 증상: ${matched.symptoms.join(', ')}`,
        `- 관찰 단서: ${matched.clue}`,
        `- 전파 경로: ${matched.transmission}`,
        `- 예방·보고: ${matched.prevention}`,
        `- 공식 출처: ${matched.source}`,
      ].join('\n')
    : ''

  return [
    '[내장 수업자료 · 보건간호 감염병 탐구 12종 (질병관리청 기준 요약)]',
    focusBlock,
    '[전체 12종 비교 요약]',
    summaryLines.join('\n'),
    exampleMaterialText ? `[수업자료 원칙 및 예시]\n${exampleMaterialText}` : '',
  ]
    .filter(Boolean)
    .join('\n\n')
}
