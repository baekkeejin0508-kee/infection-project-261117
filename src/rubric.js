export const RUBRIC_CRITERIA = [
  {
    id: 'cause',
    criterion: '원인 병원체·전파 경로 이해',
    code: '보간-감염-01',
    standard: '감염병의 원인 병원체 특성과 전파 경로를 정확히 연결하여 설명할 수 있다.',
    max: 25,
    levels: [
      { label: '매우 우수', score: 25 },
      { label: '우수', score: 20 },
      { label: '보통', score: 15 },
      { label: '보완 필요', score: 10 },
    ],
  },
  {
    id: 'clue',
    criterion: '증상 비교·관찰 단서 파악',
    code: '보간-감염-02',
    standard: '유사 증상 감염병의 공통점과 구분 관찰 단서, 추가 확인 정보를 제시할 수 있다.',
    max: 25,
    levels: [
      { label: '매우 우수', score: 25 },
      { label: '우수', score: 20 },
      { label: '보통', score: 15 },
      { label: '보완 필요', score: 10 },
    ],
  },
  {
    id: 'care',
    criterion: '우선순위 간호·예방 활동 설계',
    code: '보간-감염-03',
    standard: '집단 상황에 맞는 비침습적 예방·격리·보고 우선순위를 안전하게 계획할 수 있다.',
    max: 25,
    levels: [
      { label: '매우 우수', score: 25 },
      { label: '우수', score: 20 },
      { label: '보통', score: 15 },
      { label: '보완 필요', score: 10 },
    ],
  },
  {
    id: 'evidence',
    criterion: '공식 자료 근거·모둠 협업 성찰',
    code: '보간-감염-04',
    standard: '질병관리청 등 공식 자료 근거를 제시하고 모둠 활동 결과를 평가할 수 있다.',
    max: 25,
    levels: [
      { label: '매우 우수', score: 25 },
      { label: '우수', score: 20 },
      { label: '보통', score: 15 },
      { label: '보완 필요', score: 10 },
    ],
  },
]

export function gradeLevelFromScore(score) {
  const n = Number(score || 0)
  if (n >= 90) return 'A'
  if (n >= 80) return 'B'
  if (n >= 70) return 'C'
  if (n >= 60) return 'D'
  return 'E'
}

export function formatEvaluationSummary(evaluation) {
  if (!evaluation || typeof evaluation.score !== 'number') return ''
  const max = evaluation.maxScore || 100
  const level = evaluation.gradeLevel || gradeLevelFromScore(evaluation.score)
  return `평가 완료 · ${evaluation.score}/${max}점 (${level})`
}
