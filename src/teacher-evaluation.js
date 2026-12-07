import { assessmentLabel, assessmentPreview, feedbackRecords, isAttachment, isGroup, isPersonal } from './assessment-review.js'

const label = {
  all: '전체 활동',
  personal: '개인 성장기록',
  group: '모둠 제출',
}
const get = (selector) => document.querySelector(selector)
const make = (tag, text, className) => {
  const element = document.createElement(tag)
  if (text !== undefined) element.textContent = text
  if (className) element.className = className
  return element
}
const unique = (values) => new Set(values.filter(Boolean)).size
const className = (record) => [record.grade, record.classNumber].filter(Boolean).join('학년 ')
const team = (record) => record.group && className(record) + '/' + record.group
const student = (record) => record.ownerUid || record.userName

export function setupEvaluation(render) {
  let kind = 'all'

  function selectKind(next) {
    kind = next
    for (const button of document.querySelectorAll('[data-evaluation-filter]')) {
      button.setAttribute('aria-pressed', String(button.dataset.evaluationFilter === kind))
    }
    render()
  }

  for (const button of document.querySelectorAll('[data-evaluation-filter]')) {
    button.addEventListener('click', () => selectKind(button.dataset.evaluationFilter))
  }
  get('#evaluation-mode').addEventListener('click', () => {
    get('#teacher-evaluation').scrollIntoView({ block: 'start', behavior: 'smooth' })
  })
  get('#teacher-roster-mode').addEventListener('click', () => {
    const roster = get('#class-roster')
    const target = roster.hidden ? get('#monitor-class') : roster
    target.focus({ preventScroll: true })
    target.scrollIntoView({ block: 'start' })
  })

  return {
    update(records, roster) {
      const personal = records.filter(isPersonal)
      const groups = records.filter(isGroup)
      const peopleWithWork = unique(personal.map(student))
      const groupsWithWork = unique(groups.map(team))
      const numberOfStudents = roster?.students?.length || 0
      const numberOfTeams = unique((roster?.students || []).map((row) => row.team))
      const selectedClass = Boolean(get('#monitor-class').value)

      const totals = [
        { title: '개인 성장기록 제출', value: peopleWithWork + '명', base: selectedClass && numberOfStudents ? '명단 ' + numberOfStudents + '명' : '조회 범위 내 학생', tone: 'mint' },
        { title: '모둠 제출', value: groupsWithWork + '모둠', base: selectedClass && numberOfTeams ? '편성 ' + numberOfTeams + '모둠' : '모둠명이 있는 제출', tone: 'blue' },
        {
          title: '확인할 활동지',
          value: [...personal, ...groups].filter((record) => !(record.teacherFeedback || feedbackRecords(record, records).teacher?.teacherFeedback)).length + '건',
          base: '교사 답변 대기',
          tone: 'pink',
        },
      ]
      get('#evaluation-cards').replaceChildren(...totals.map((metric) => {
        const card = make('article', undefined, 'evaluation-metric')
        card.dataset.tone = metric.tone
        card.append(make('h3', metric.title), make('strong', metric.value), make('p', metric.base))
        return card
      }))

      const bars = [
        ['보건튜터 질문', unique(records.filter((record) => record.kind === 'question' && !isAttachment(record)).map(student)), 'blue'],
        ['모둠 토의', unique(records.filter((record) => record.kind === 'discussion').map(student)), 'coral'],
        ['개인 성장기록', peopleWithWork, 'yellow'],
        ['모의실습 제출', unique(groups.map(student)), 'mint'],
      ]
      const max = Math.max(1, selectedClass ? numberOfStudents : 0, ...bars.map((bar) => bar[1]))
      get('#evaluation-bars').replaceChildren(...bars.map(([title, count, tone]) => {
        const row = make('div', undefined, 'evaluation-bar-row')
        const meter = make('progress')
        meter.dataset.tone = tone
        meter.setAttribute('aria-label', title)
        meter.max = max
        meter.value = count
        row.append(make('span', title), meter, make('strong', count + '명'))
        return row
      }))
      get('#evaluation-filter-label').textContent = label[kind]
    },
    filter(records) {
      if (kind === 'personal') return records.filter(isPersonal)
      if (kind === 'group') return records.filter(isGroup)
      return records.filter((record) => !isAttachment(record))
    },
    detail(record, records) {
      const title = assessmentLabel(record)
      const button = get('#teacher-worksheet')
      button.hidden = !title
      button.onclick = title ? () => assessmentPreview(record, records) : null
      const linked = title ? feedbackRecords(record, records).teacher : null
      return linked || (record.kind === 'handoff' ? record : null)
    },
  }
}
