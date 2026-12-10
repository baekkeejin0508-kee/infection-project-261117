import assert from 'node:assert/strict'
import test from 'node:test'
import * as roster from '../server/roster.js'

const { buildDefaultRoster, findStudentByCode, parseClassAliases, studentUid } = roster

test('보존 별명을 유지하고 로그인·교사 명단에서 300개의 고유 별명을 같은 코드로 제공한다', () => {
  const protectedAliases = {
    [studentUid(2, 1, 1)]: '괭이밥',
    [studentUid(2, 3, 2)]: '진달래',
  }
  const aliases = parseClassAliases(JSON.stringify(protectedAliases))
  const names = new Set()
  for (const grade of [1, 2, 3]) {
    for (let classNumber = 1; classNumber <= 5; classNumber++) {
      const original = buildDefaultRoster(grade, classNumber, {secret: 'test-class-secret', teamsMap: {1: '예시 모둠'}})
      const revised = buildDefaultRoster(grade, classNumber, {secret: 'test-class-secret', teamsMap: {1: '예시 모둠'}, aliases})
      assert.equal(revised.students.length, 20)
      for (const [index, student] of revised.students.entries()) {
        const previous = original.students[index]
        assert.deepEqual({...student, alias: previous.alias}, previous)
        assert.equal(student.alias, aliases[student.uid])
        assert.equal(names.has(student.alias), false)
        names.add(student.alias)
        if (protectedAliases[student.uid]) assert.equal(student.alias, previous.alias)
        else assert.notEqual(student.alias, previous.alias)
        const {code, team, ...profile} = student
        assert.deepEqual(findStudentByCode(code, 'test-class-secret', aliases), {...profile, grade, classNumber})
      }
    }
  }
  assert.equal(names.size, 300)
})

test('미적용 환경과 잘못된 보존 명단을 구분한다', () => {
  assert.equal(parseClassAliases(undefined), undefined)
  assert.throws(() => parseClassAliases('[]'), /보존 명단/)
  assert.throws(() => parseClassAliases('{"wrong":"꽃"}'), /보존 명단/)
  assert.throws(() => parseClassAliases(JSON.stringify({[studentUid(2, 1, 1)]: '<꽃>'})), /보존 명단/)
  assert.throws(() => parseClassAliases(JSON.stringify({
    [studentUid(2, 1, 1)]: '괭이밥',
    [studentUid(2, 3, 1)]: '괭이밥',
  })), /중복/)
})

test('기존 명단에 없는 기록 별명도 보존하고 새 별명으로 다시 쓰지 않는다', () => {
  const preservedUid = studentUid(2, 3, 2)
  const otherUid = studentUid(2, 1, 1)
  const proposedAlias = '라벤더'
  const aliases = parseClassAliases(JSON.stringify({[preservedUid]: proposedAlias}))
  assert.equal(aliases[preservedUid], proposedAlias)
  assert.notEqual(aliases[otherUid], proposedAlias)
  assert.equal(new Set(Object.values(aliases)).size, 300)
})

test('이전 로그인 토큰의 별명은 새 기록에서 배정된 별명으로 해석한다', () => {
  const uid = studentUid(2, 1, 1)
  const aliases = parseClassAliases('{}')
  assert.equal(roster.currentStudentAlias(uid, '괭이밥', aliases), aliases[uid])
  assert.equal(roster.currentStudentAlias(uid, '괭이밥'), '괭이밥')
  assert.equal(roster.currentStudentAlias('other-user', '별명', aliases), '별명')
})

test('여분 별명보다 충돌이 많으면 보존 대상 좌석에 배정되지 않은 별명을 사용한다', () => {
  const initial = parseClassAliases('{}')
  const preserved = Object.fromEntries(Array.from({length: 11}, (_, index) => [
    studentUid(2, 2, index + 1), initial[studentUid(2, 1, index + 1)],
  ]))
  const aliases = parseClassAliases(JSON.stringify(preserved))
  assert.equal(new Set(Object.values(aliases)).size, 300)
  for (const [uid, alias] of Object.entries(preserved)) assert.equal(aliases[uid], alias)
})
