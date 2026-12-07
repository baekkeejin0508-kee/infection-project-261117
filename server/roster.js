import { createHash, createHmac } from 'node:crypto'

export const FLOWER_ALIASES = [
  '괭이밥', '진달래', '벚꽃', '목련', '민들레',
  '장미', '백합', '해바라기', '코스모스', '국화',
  '동백', '수선화', '나팔꽃', '튤립', '프리지아',
  '안개꽃', '수국', '무궁화', '은방울꽃', '채송화',
]

export const TEAM_NAMES_BY_CLASS = {
  1: ['햇살 모둠', '구름 모둠', '바람 모둠', '별빛 모둠'],
  2: ['무지개 모둠', '이슬 모둠', '노을 모둠', '파도 모둠'],
  3: ['새벽 모둠', '바다 모둠', '나무 모둠', '은하 모둠'],
  4: ['숲길 모둠', '달빛 모둠', '하늘 모둠', '샘물 모둠'],
  5: ['들판 모둠', '물결 모둠', '산들 모둠', '눈송이 모둠'],
}

export function classTeamsDocId(grade, classNumber) {
  return grade === 2 ? `2026-2-${classNumber}` : `2026-2-g${grade}-${classNumber}`
}

export function studentUid(grade, classNumber, studentNumber) {
  const num = `${classNumber}${String(studentNumber).padStart(2, '0')}`
  return grade === 2 ? `hq-code:2026-2:${num}` : `hq-code:2026-2-g${grade}:${num}`
}

export function normalizeCode(raw) {
  return String(raw || '').trim().toUpperCase().replace(/\s+/g, '')
}

export function hashCode(code) {
  return createHash('sha256').update(normalizeCode(code)).digest('hex')
}

export function deriveAccessCode(grade, classNumber, studentNumber, secret = 'local-dev-secret') {
  const digest = createHmac('sha256', secret)
    .update(`hq:2026:${grade}:${classNumber}:${studentNumber}`)
    .digest('hex')
    .slice(0, 6)
    .toUpperCase()
  return `HQ${grade}${classNumber}-${String(studentNumber).padStart(2, '0')}-${digest}`
}

export function buildDefaultRoster(grade, classNumber, { teamsMap = null, secret = 'local-dev-secret' } = {}) {
  const assigned = Boolean(teamsMap && Object.keys(teamsMap).length > 0)
  return {
    grade,
    classNumber,
    assigned,
    students: FLOWER_ALIASES.map((alias, idx) => {
      const studentNumber = idx + 1
      return {
        uid: studentUid(grade, classNumber, studentNumber),
        studentNumber,
        alias,
        code: deriveAccessCode(grade, classNumber, studentNumber, secret),
        team: teamsMap?.[String(studentNumber)] || '',
      }
    }),
  }
}

export function assignTeamsToRoster(roster) {
  const teamNames = TEAM_NAMES_BY_CLASS[roster.classNumber] || TEAM_NAMES_BY_CLASS[1]
  const indices = roster.students.map((_, i) => i)
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[indices[i], indices[j]] = [indices[j], indices[i]]
  }
  const teamsMap = {}
  indices.forEach((studentIndex, pos) => {
    const studentNumber = roster.students[studentIndex].studentNumber
    teamsMap[String(studentNumber)] = teamNames[Math.floor(pos / 5) % teamNames.length]
  })
  return {
    ...roster,
    assigned: true,
    teamsMap,
    students: roster.students.map((student) => ({
      ...student,
      team: student.team || teamsMap[String(student.studentNumber)],
    })),
  }
}
