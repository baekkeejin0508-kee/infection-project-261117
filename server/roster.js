import { createHash, createHmac } from 'node:crypto'

export const FLOWER_ALIASES = [
  '괭이밥', '진달래', '벚꽃', '목련', '민들레',
  '장미', '백합', '해바라기', '코스모스', '국화',
  '동백', '수선화', '나팔꽃', '튤립', '프리지아',
  '안개꽃', '수국', '무궁화', '은방울꽃', '채송화',
]

const NEW_FLOWERS = `
라벤더 카네이션 철쭉 매화 봉선화 해란초 작약 모란 금잔화 금어초
제비꽃 양귀비 맨드라미 접시꽃 히아신스 라일락 물망초 패랭이꽃 과꽃 아마꽃
소국 여우꼬리꽃 팬지 거베라 데이지 루피너스 글라디올러스 리시안셔스 스톡 수레국화
스위트피 알리움 클레마티스 아네모네 라넌큘러스 베고니아 제라늄 페튜니아 메리골드 봉래화
꽃잔디 뻐꾹나리 하늘나리 참나리 등꽃 능소화 꽃창포 아이리스 도라지 초롱꽃
자란 풍란 춘란 보춘화 석곡 에델바이스 구절초 벌개미취 쑥부쟁이 샤스타데이지
큰금계국 금낭화 꽃양귀비 금불초 황매화 할미꽃 산수유 배롱나무꽃 복수초 솜다리
옥잠화 비비추 설강화 크로커스 용담 산철쭉 치자꽃 백일홍 연꽃 수련
골담초 앵초 바위취 개불알풀 노루귀 금강초롱꽃 피나물 처녀치마 은방울수선 상사화
붓꽃 범부채 원추리 딱지꽃 산자고 난쟁이붓꽃 물매화 솔체꽃 구기자꽃 자주달개비
히비스커스 금사매 능금꽃 흰제비꽃 은매화 만병초 금강제비꽃 산딸나무꽃 자귀나무꽃 모감주나무꽃
`.trim().split(/\s+/)
const GRADE_ALIAS_PREFIX = { 1: '봄날 ', 2: '', 3: '별빛 ' }
const GRADE_SIZE = 5 * FLOWER_ALIASES.length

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

// The production audit supplies only protected UID-to-alias pairs as a server setting.
export function parseClassAliases(raw) {
  if (raw === undefined) return undefined
  let preserved
  try {
    preserved = JSON.parse(raw)
  } catch {
    throw new Error('별명 보존 명단의 형식이 잘못되었습니다.')
  }
  if (!preserved || Array.isArray(preserved) || typeof preserved !== 'object') {
    throw new Error('별명 보존 명단은 학생 계정과 별명의 대응표여야 합니다.')
  }

  const seats = [1, 2, 3].flatMap(grade => Array.from({ length: 5 }, (_, classIndex) =>
    FLOWER_ALIASES.map((_, index) => ({
      uid: studentUid(grade, classIndex + 1, index + 1),
      grade,
      alias: GRADE_ALIAS_PREFIX[grade] + NEW_FLOWERS[classIndex * FLOWER_ALIASES.length + index],
    }))).flat())
  const eligibleUids = new Set(seats.map(({ uid }) => uid))
  const reserved = new Set()
  for (const [uid, alias] of Object.entries(preserved)) {
    if (!eligibleUids.has(uid) || typeof alias !== 'string' || alias.length > 40 ||
        !/^[\p{L}\p{N}]+(?:[ .·-][\p{L}\p{N}]+)*$/u.test(alias)) {
      throw new Error('별명 보존 명단에 유효하지 않은 학생 계정 또는 별명이 있습니다.')
    }
    if (reserved.has(alias)) throw new Error('기존 학생 별명이 중복되어 배정을 적용할 수 없습니다.')
    reserved.add(alias)
  }

  if (NEW_FLOWERS.length < GRADE_SIZE || new Set(NEW_FLOWERS).size !== NEW_FLOWERS.length) {
    throw new Error('전체 학생 별명에 중복 또는 누락이 있습니다.')
  }
  const replacements = Object.entries(GRADE_ALIAS_PREFIX).flatMap(([grade, prefix]) =>
    NEW_FLOWERS.slice(GRADE_SIZE).map(name => ({ grade: Number(grade), alias: prefix + name })))
  replacements.push(...seats.filter(({ uid }) => Object.hasOwn(preserved, uid)))
  return Object.fromEntries(seats.map(({ uid, grade, alias }) => {
    if (Object.hasOwn(preserved, uid)) return [uid, preserved[uid]]
    let available = alias
    if (reserved.has(alias)) {
      const spare = replacements.find(candidate => candidate.grade === grade && !reserved.has(candidate.alias))
        ?? replacements.find(candidate => !reserved.has(candidate.alias))
      available = spare?.alias
    }
    if (!available) throw new Error('배정할 수 있는 고유 학생 별명이 부족합니다.')
    reserved.add(available)
    return [uid, available]
  }))
}

export function currentStudentAlias(uid, fallback, aliases) {
  return aliases && Object.hasOwn(aliases, uid) ? aliases[uid] : fallback
}

export function findStudentByCode(normalizedCode, secret, aliases) {
  for (const grade of [1, 2, 3]) {
    for (let classNumber = 1; classNumber <= 5; classNumber++) {
      for (let studentNumber = 1; studentNumber <= FLOWER_ALIASES.length; studentNumber++) {
        if (deriveAccessCode(grade, classNumber, studentNumber, secret) === normalizedCode) {
          const uid = studentUid(grade, classNumber, studentNumber)
          return {
            uid,
            grade,
            classNumber,
            studentNumber,
            alias: currentStudentAlias(uid, FLOWER_ALIASES[studentNumber - 1], aliases),
          }
        }
      }
    }
  }
  return null
}

export function buildDefaultRoster(grade, classNumber, { teamsMap = null, secret = 'local-dev-secret', aliases } = {}) {
  const assigned = Boolean(teamsMap && Object.keys(teamsMap).length > 0)
  return {
    grade,
    classNumber,
    assigned,
    students: FLOWER_ALIASES.map((alias, idx) => {
      const studentNumber = idx + 1
      const uid = studentUid(grade, classNumber, studentNumber)
      return {
        uid,
        studentNumber,
        alias: currentStudentAlias(uid, alias, aliases),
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
