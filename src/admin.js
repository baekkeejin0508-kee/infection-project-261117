import './dec11-layout.css'
import '@noonnu/nanumsquareround'
import '@fontsource/gowun-dodum'
import '@fontsource-variable/noto-sans-kr'
import './style.css'
import './assessment-review.css'
import './theme-2026.css'
import './digital-report.css'

import { feedbackRecords, isAttachment, isGroup, isPersonal, visibleContent } from './assessment-review.js'
import { diseases } from './data.js'
import {
  buildStudentPortfolio,
  downloadPortfolioExcelCsv,
  downloadPortfolioPdf,
  openDigitalReportModal,
} from './digital-report.js'
import { openEbookFlipModal, parseScenesFromRecord } from './ebook-modal.js'
import { formatEvaluationSummary, gradeLevelFromScore, RUBRIC_CRITERIA } from './rubric.js'
import { apiRequest, logout, session, watchSession } from './session.js'
import { renderDonutChart, renderHorizontalCompareBar, renderStageCompletionChart } from './teacher-charts.js'
import { setupTutorSetupLock } from './tutor-setup-lock.js'

const $ = (selector) => document.querySelector(selector)

setupTutorSetupLock()

let allRecords = []
let activeTab = 'overview'
let overviewGrade = 2
let overviewClass = ''
let overviewDate = 'all'
let evalType = 'all'
let currentRoster = null
let showRosterCodes = false
let rosterBusy = false
let gradeTeamsBusy = false
let rosterReqId = 0
let toastTimer = null
let tutorConn = null

function notify(message) {
  const toast = $('#admin-toast')
  if (!toast) return
  toast.textContent = message
  toast.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toast.hidden = true }, 4500)
}

function cleanDisplayText(text) {
  return String(text || '')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/__([^_\n]+)__/g, '$1')
    .replace(/(^|\n)#{1,6}\s+/g, '$1')
    .replace(/`([^`\n]+)`/g, '$1')
    .trim()
}

function el(tag, text, className) {
  const node = document.createElement(tag)
  if (text !== undefined) node.textContent = text
  if (className) node.className = className
  return node
}

function dateKey(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function formatDateTime(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '-'
  return d.toLocaleString('ko-KR', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

// Populate disease filter dropdowns
for (const d of diseases) {
  for (const selId of ['#eval-disease', '#rubric-disease', '#handoff-disease']) {
    const opt = el('option', d.name)
    opt.value = d.name
    $(selId)?.append(opt)
  }
}

// Render achievement standards summary once
const stdHost = $('#rubric-standards-summary')
if (stdHost) {
  for (const item of RUBRIC_CRITERIA) {
    const box = el('div', undefined, 'rubric-standard-item')
    box.append(
      el('strong', `${item.code} · ${item.criterion} (${item.max}점)`),
      el('p', item.standard),
    )
    stdHost.append(box)
  }
}

// Tab switching
function switchTab(next) {
  activeTab = next
  for (const btn of document.querySelectorAll('[data-teacher-tab]')) {
    btn.setAttribute('aria-selected', String(btn.dataset.teacherTab === next))
  }
  $('#panel-overview').hidden = next !== 'overview'
  $('#panel-evaluation').hidden = next !== 'evaluation'
  if ($('#panel-handoffs')) $('#panel-handoffs').hidden = next !== 'handoffs'
  $('#panel-rubric').hidden = next !== 'rubric'
  $('#panel-manage').hidden = next !== 'manage'
  if (next === 'manage' && !currentRoster) loadRoster()
  if (next === 'handoffs') renderHandoffQuestions()
  if (next === 'rubric') renderRubricList()
}

for (const btn of document.querySelectorAll('[data-teacher-tab]')) {
  btn.addEventListener('click', () => switchTab(btn.dataset.teacherTab))
}

// Auth gate
watchSession((user, role) => {
  if (role === 'teacher') {
    $('#admin-user-name').textContent = `${user.displayName || '교사'} · 담당 교사`
    $('#admin-user-email').textContent = user.email || user.uid
    $('#download-class-codes').disabled = false
    $('#assign-grade-teams').disabled = gradeTeamsBusy
    loadAllRecords()
    loadRoster()
  } else {
    window.location.replace('./')
  }
})

$('#admin-logout-btn').addEventListener('click', async () => {
  try { await logout() }
  catch { notify('로그아웃을 완료하지 못했습니다.') }
})

// Load all records from server
async function loadAllRecords() {
  try {
    const { records = [] } = await apiRequest('records')
    allRecords = records.map((r) => ({ ...r, dateKey: dateKey(r.createdAt) }))
    $('#teacher-scope-summary').textContent = `담당 학급 5개 · 누적 활동 기록 ${allRecords.filter((r) => !isAttachment(r)).length}건`
    populateOverviewDates()
    renderOverview()
    renderEvaluationList()
    renderHandoffQuestions()
    renderRubricList()
  } catch (error) {
    notify(error.message)
  }
}

function populateOverviewDates() {
  const select = $('#overview-date')
  const prev = select.value
  const dates = [...new Set(allRecords.map((r) => r.dateKey).filter(Boolean))].sort().reverse()
  select.replaceChildren(el('option', '전체 날짜'))
  select.options[0].value = 'all'
  for (const d of dates) {
    const opt = el('option', d)
    opt.value = d
    select.append(opt)
  }
  select.value = dates.includes(prev) ? prev : 'all'
  overviewDate = select.value
}

// =========================================================
// TAB 1: 학급 현황 (SVG Donut & Bar Charts)
// =========================================================
function renderOverview() {
  const scoped = allRecords.filter((r) => {
    if (isAttachment(r)) return false
    const recGrade = r.grade ?? 2
    if (recGrade !== overviewGrade) return false
    if (overviewClass && String(r.classNumber || '') !== overviewClass) return false
    if (overviewDate !== 'all' && r.dateKey !== overviewDate) return false
    return true
  })

  const classCount = overviewClass ? 1 : 5
  const expectedTeams = classCount * 4
  const expectedStudents = classCount * 20

  const uniqueStudents = (list) => new Set(list.map((r) => r.ownerUid || r.userName).filter(Boolean)).size
  const uniqueTeams = (list) => new Set(
    list
      .filter((r) => r.group)
      .map((r) => `${r.grade ?? 2}-${r.classNumber || 0}-${r.group}`),
  ).size

  const submissions = scoped.filter(isGroup)
  const personal = scoped.filter(isPersonal)
  const discussions = scoped.filter((r) => r.kind === 'discussion')
  const questions = scoped.filter((r) => r.kind === 'question')

  const submittedTeams = uniqueTeams(submissions)
  const pendingTeams = Math.max(0, expectedTeams - submittedTeams)

  const personalDone = uniqueStudents(personal)
  const personalPending = Math.max(0, expectedStudents - personalDone)

  const activeStudents = uniqueStudents(scoped)
  const inactiveStudents = Math.max(0, expectedStudents - activeStudents)

  // Chart 1: 모둠 제출 현황 (Donut)
  $('#chart-group-sub').textContent = `제출 ${submittedTeams}모둠 · 미제출 ${pendingTeams}모둠`
  $('#chart-group-svg').replaceChildren(
    renderDonutChart({
      done: submittedTeams,
      pending: pendingTeams,
      doneColor: '#2c5f9e',
      pendingColor: '#d6dfe9',
      centerLabel: `${submittedTeams}/${expectedTeams}모둠`,
    }),
  )

  // Chart 2: 개인 제출 현황 (Horizontal Bar)
  $('#chart-personal-sub').textContent = `제출 ${personalDone}명 · 미제출 ${personalPending}명`
  $('#chart-personal-svg').replaceChildren(
    renderHorizontalCompareBar({
      done: personalDone,
      pending: personalPending,
      max: expectedStudents,
      doneColor: '#2c5f9e',
      pendingColor: '#d99985',
    }),
  )

  // Chart 3: 활동 참여 현황 (Donut)
  $('#chart-active-sub').textContent = `참여 ${activeStudents}명 · 미기록 ${inactiveStudents}명`
  $('#chart-active-svg').replaceChildren(
    renderDonutChart({
      done: activeStudents,
      pending: inactiveStudents,
      doneColor: '#5c8ec4',
      pendingColor: '#d6dfe9',
      centerLabel: `${activeStudents}/${expectedStudents}명`,
    }),
  )

  // Bottom Chart: 단계별 완료 현황 (4 soft distinct pastel tones)
  const stages = [
    { label: '보건 튜터 질문', count: uniqueStudents(questions), color: '#7eb2e6' },
    { label: '모둠 토의', count: uniqueStudents(discussions), color: '#78ccb8' },
    { label: '개인 성장기록', count: personalDone, color: '#f2c572' },
    { label: '모의실습 제출', count: uniqueStudents(submissions), color: '#f09a8a' },
  ]
  const highestStage = Math.max(0, ...stages.map((s) => s.count))
  const chartMax = overviewClass
    ? Math.max(20, highestStage)
    : Math.max(10, Math.ceil(Math.max(highestStage, 5) / 5) * 5)
  $('#chart-stages-svg').replaceChildren(renderStageCompletionChart(stages, chartMax))
}

$('#overview-grade').addEventListener('change', () => {
  overviewGrade = Number($('#overview-grade').value)
  renderOverview()
})
$('#overview-date').addEventListener('change', () => {
  overviewDate = $('#overview-date').value
  renderOverview()
})
$('#overview-refresh').addEventListener('click', loadAllRecords)

for (const btn of document.querySelectorAll('[data-overview-class]')) {
  btn.addEventListener('click', () => {
    overviewClass = btn.dataset.overviewClass
    for (const b of document.querySelectorAll('[data-overview-class]')) {
      b.setAttribute('aria-pressed', String(b.dataset.overviewClass === overviewClass))
    }
    renderOverview()
  })
}

// =========================================================
// TAB 2: 제출·평가 (Student Unit Accordions + Digital Report)
// =========================================================
function recordsForStudentUnit(recordsList, sample) {
  const ownerKey = sample?.ownerUid || sample?.userName || 'unknown'
  const diseaseKey = sample?.disease || '감염병'
  const own = recordsList.filter(
    (r) => (r.ownerUid || r.userName || 'unknown') === ownerKey
      && (r.disease || '감염병') === diseaseKey,
  )
  const teamGroup = sample?.group || own.map((r) => r.group).filter(Boolean).at(-1) || ''
  if (!sample?.classNumber || !teamGroup) return own
  const grade = sample.grade ?? 2
  const teamDocs = recordsList.filter(
    (r) => (r.grade ?? 2) === grade
      && r.classNumber === sample.classNumber
      && r.group === teamGroup
      && (r.disease || '감염병') === diseaseKey,
  )
  const teamSubIds = new Set(teamDocs.filter((r) => r.kind === 'submission').map((r) => r.id))
  const seen = new Set(own.map((r) => r.id))
  const merged = [...own]
  for (const r of teamDocs) {
    if (seen.has(r.id)) continue
    const isSharedSub = r.kind === 'submission' || r.kind === 'storybook'
    const isLinkedAi = r.kind === 'question'
      && typeof r.question === 'string'
      && [...teamSubIds].some((sid) => r.question.startsWith(`[보건튜터 활동 피드백:v1:${sid}]`))
    const isLinkedTeacher = r.kind === 'handoff'
      && typeof r.content === 'string'
      && [...teamSubIds].some((sid) => r.content.startsWith(`[모둠 제출 검토:v1:${sid}]`))
    if (isSharedSub || isLinkedAi || isLinkedTeacher) {
      merged.push(r)
      seen.add(r.id)
    }
  }
  return merged
}

function buildStudentUnits() {
  const clsFilter = $('#eval-class').value
  const diseaseFilter = $('#eval-disease').value
  const search = $('#eval-search').value.trim().toLowerCase()

  const grouped = new Map()
  for (const r of allRecords) {
    const key = `${r.ownerUid || r.userName || 'unknown'}::${r.disease || '감염병'}`
    if (!grouped.has(key)) grouped.set(key, [])
    grouped.get(key).push(r)
  }

  const units = []
  for (const [, recs] of grouped) {
    const visibleRecs = recs.filter((r) => !isAttachment(r))
    if (!visibleRecs.length) continue
    const sample = visibleRecs[0]
    const mergedRecs = recordsForStudentUnit(allRecords, sample)
    const portfolio = buildStudentPortfolio(mergedRecs)
    if (clsFilter && String(sample.classNumber || '') !== clsFilter) continue
    if (diseaseFilter && portfolio.disease !== diseaseFilter) continue
    if (search) {
      const hay = `${portfolio.alias} ${portfolio.group} ${portfolio.disease} ${portfolio.classTag}`.toLowerCase()
      if (!hay.includes(search)) continue
    }
    if (evalType === 'submission' && !portfolio.submissions.length) continue
    if (evalType === 'storybook' && !portfolio.latestStorybook) continue
    if (evalType === 'discussion' && !portfolio.discussions.length) continue
    if (evalType === 'personal' && !portfolio.growthRecords.length) continue
    if (evalType === 'question' && !portfolio.chatQuestions.length) continue

    const latestAt = visibleRecs.map((r) => r.createdAt || '').sort().at(-1) || ''
    units.push({ portfolio, recs, latestAt })
  }

  units.sort((a, b) => b.latestAt.localeCompare(a.latestAt))
  return units
}

function renderEvaluationList() {
  const container = $('#student-unit-list')
  container.replaceChildren()
  const units = buildStudentUnits()
  $('#eval-summary-count').textContent = `조회된 학생 활동지 ${units.length}건`

  if (!units.length) {
    container.append(el('p', '조건에 맞는 학생 활동 기록이 없습니다.', 'empty-state card'))
    return
  }

  units.forEach(({ portfolio, recs }, idx) => {
    const card = el('details', undefined, 'student-unit-card')
    if (idx === 0) card.open = true

    const titleText = [
      portfolio.classTag || '수업 참여자',
      portfolio.alias,
      `[${portfolio.disease}]`,
      portfolio.group || '모둠 미지정',
    ].join(' · ')
    const summary = el('summary', titleText)
    card.append(summary)

    const body = el('div', undefined, 'student-unit-body')

    // Sub-accordion 1: 최신 학습 기록 (실습 동화는 제출 횟수와 맨 마지막 제출본만 표시!)
    const latestStorybook = portfolio.latestStorybook || null
    const storyAttemptCount = portfolio.storybookAttemptCount || (latestStorybook ? Number(latestStorybook.attemptNumber || 1) : 0)

    const accLatest = el('details', undefined, 'unit-sub-accordion')
    accLatest.append(el('summary', `최신 학습 기록 (${portfolio.discussions.length + portfolio.submissions.length + portfolio.chatQuestions.length + (latestStorybook ? 1 : 0)}건)`))
    const latestBody = el('div', undefined, 'unit-sub-body')
    if (latestStorybook) {
      const box = el('div', undefined, 'unit-entry')
      box.append(
        el('h4', `전자책 (총 ${storyAttemptCount}/3회 제출 · 최종 제출본) · ${formatDateTime(latestStorybook.createdAt)}`),
        el('p', visibleContent(latestStorybook)),
      )
      const previewEbookBtn = el('button', '📖 전자책 미리보기 (3D 책넘김)', 'button btn-coral-action small')
      previewEbookBtn.type = 'button'
      previewEbookBtn.style.marginTop = '8px'
      previewEbookBtn.addEventListener('click', () => {
        openEbookFlipModal({
          title: `${latestStorybook.group || portfolio.group || '우리 모둠'}의 ${latestStorybook.disease || portfolio.disease} 예방 전자책`,
          team: latestStorybook.group || portfolio.group || '우리 모둠',
          disease: latestStorybook.disease || portfolio.disease,
          scenes: parseScenesFromRecord(latestStorybook),
          externalUrl: latestStorybook.externalUrl || '',
          notify,
        })
      })
      box.append(previewEbookBtn)
      latestBody.append(box)
    }
    for (const s of portfolio.submissions) {
      const box = el('div', undefined, 'unit-entry')
      box.append(el('h4', `모의실습 제출 · ${formatDateTime(s.createdAt)}`), el('p', visibleContent(s)))
      latestBody.append(box)
    }
    for (const d of portfolio.discussions) {
      const box = el('div', undefined, 'unit-entry')
      box.append(el('h4', `모둠 토의 · ${formatDateTime(d.createdAt)}`), el('p', visibleContent(d)))
      latestBody.append(box)
    }
    for (const q of portfolio.chatQuestions) {
      const box = el('div', undefined, 'unit-entry')
      box.append(el('h4', `보건 튜터 질문 · ${formatDateTime(q.createdAt)}`), el('p', q.question || ''))
      latestBody.append(box)
    }
    if (!latestBody.childElementCount) latestBody.append(el('p', '작성된 학습 기록이 없습니다.', 'muted'))
    accLatest.append(latestBody)
    body.append(accLatest)

    // Sub-accordion 2: AI 보건튜터 피드백
    const accAi = el('details', undefined, 'unit-sub-accordion')
    const aiTotal = portfolio.aiFeedbacks.length + portfolio.chatQuestions.filter((q) => q.answer).length
    accAi.append(el('summary', `AI 보건튜터 피드백 (${aiTotal}건)`))
    const aiBody = el('div', undefined, 'unit-sub-body')
    for (const f of portfolio.aiFeedbacks) {
      const box = el('div', undefined, 'unit-entry ai-entry')
      box.append(el('h4', `활동지 자동 AI 피드백 · ${formatDateTime(f.createdAt)}`), el('p', cleanDisplayText(f.answer || '')))
      aiBody.append(box)
    }
    for (const q of portfolio.chatQuestions.filter((item) => item.answer)) {
      const box = el('div', undefined, 'unit-entry ai-entry')
      box.append(el('h4', `튜터 대화 답변 · ${formatDateTime(q.createdAt)}`), el('p', cleanDisplayText(q.answer)))
      aiBody.append(box)
    }
    if (!aiBody.childElementCount) aiBody.append(el('p', '아직 생성된 AI 피드백이 없습니다.', 'muted'))
    accAi.append(aiBody)
    body.append(accAi)

    // Sub-accordion 3: 담당교사 피드백 (+ rubric score + inline save form)
    const accTeacher = el('details', undefined, 'unit-sub-accordion')
    const totalTeacherCount = portfolio.teacherEvaluations.length + portfolio.teacherReplies.length
    accTeacher.append(el('summary', `담당교사 피드백 · 평가 (${totalTeacherCount}건)`))
    const tBody = el('div', undefined, 'unit-sub-body')
    for (const evItem of portfolio.teacherEvaluations) {
      const box = el('div', undefined, 'unit-entry teacher-entry')
      box.append(
        el('h4', `${evItem.label} · ${formatEvaluationSummary(evItem.evaluation)}`),
        el('p', [
          ...(evItem.evaluation.rubric || []).map((c) => `• ${c.criterion}: ${c.score}/${c.max}점`),
          evItem.feedback,
        ].filter(Boolean).join('\n')),
      )
      tBody.append(box)
    }
    for (const reply of portfolio.teacherReplies) {
      const box = el('div', undefined, 'unit-entry teacher-entry')
      box.append(el('h4', reply.label), el('p', reply.feedback))
      tBody.append(box)
    }
    // Find a reviewable record (linked submission review, personal growth, submission, or handoff question)
    const latestSub = portfolio.submissions.at(-1)
    const linkedHandoff = latestSub ? feedbackRecords(latestSub, recs).teacher : null
    const reviewTarget = latestSub || portfolio.latestStorybook || linkedHandoff || portfolio.growthRecords.at(-1) || recs.find((r) => r.kind === 'handoff')
    if (reviewTarget) {
      const form = el('form', undefined, 'unit-feedback-form')
      const ta = el('textarea')
      ta.placeholder = '학생에게 전달할 교사 피드백을 입력하세요.'
      ta.maxLength = 4000
      ta.required = true
      ta.value = reviewTarget.teacherFeedback || ''
      const saveBtn = el('button', '교사 피드백 저장', 'button small')
      saveBtn.type = 'submit'
      form.append(ta, saveBtn)
      form.addEventListener('submit', async (event) => {
        event.preventDefault()
        const text = ta.value.trim()
        if (!text || saveBtn.disabled) return
        saveBtn.disabled = true
        try {
          const res = await apiRequest('records', { method: 'PATCH', body: { id: reviewTarget.id, feedback: text } })
          if (!res.saved) throw new Error('교사 피드백 저장을 확인할 수 없습니다.')
          reviewTarget.teacherFeedback = text
          notify('담당교사 피드백을 저장했습니다.')
          renderEvaluationList()
          renderRubricList()
        } catch (error) {
          notify(error.message)
        } finally {
          saveBtn.disabled = false
        }
      })
      tBody.append(form)
    } else if (!portfolio.teacherReplies.length) {
      tBody.append(el('p', '학생이 모의실습·성장기록 또는 교사 질문을 제출하면 여기에서 바로 피드백을 남길 수 있습니다.', 'muted'))
    }
    accTeacher.append(tBody)
    body.append(accTeacher)

    // Sub-accordion 4: 학생 성장기록
    const accGrowth = el('details', undefined, 'unit-sub-accordion')
    accGrowth.append(el('summary', `학생 성장기록 (${portfolio.growthRecords.length}건)`))
    const gBody = el('div', undefined, 'unit-sub-body')
    for (const g of portfolio.growthRecords) {
      const box = el('div', undefined, 'unit-entry')
      box.append(el('h4', `개인 성장기록 · ${formatDateTime(g.createdAt)}`), el('p', visibleContent(g)))
      gBody.append(box)
    }
    if (!gBody.childElementCount) gBody.append(el('p', '작성된 개인 성장기록이 없습니다.', 'muted'))
    accGrowth.append(gBody)
    body.append(accGrowth)

    // Bottom 4 pastel action buttons (PDF Page 4 & Page 6)
    const actions = el('div', undefined, 'unit-action-grid')
    const excelBtn = el('button', '개인 활동지 Excel 받기', 'btn-excel')
    excelBtn.type = 'button'
    excelBtn.addEventListener('click', () => downloadPortfolioExcelCsv(portfolio))

    const pdfBtn = el('button', '개인 활동지 PDF 받기', 'btn-pdf')
    pdfBtn.type = 'button'
    pdfBtn.addEventListener('click', async () => {
      pdfBtn.disabled = true
      try { await downloadPortfolioPdf(portfolio, notify) }
      finally { pdfBtn.disabled = false }
    })

    const refreshThisPortfolio = async () => {
      await loadAllRecords()
      const freshRecs = recordsForStudentUnit(allRecords, recs[0])
      return buildStudentPortfolio(freshRecs.length ? freshRecs : recs)
    }

    const previewBtn = el('button', 'PDF 파일 미리보기', 'btn-preview')
    previewBtn.type = 'button'
    previewBtn.addEventListener('click', () => openDigitalReportModal(portfolio, notify, { initialMode: 'pdf', refreshPortfolio: refreshThisPortfolio }))

    const printBtn = el('button', '인쇄 / PDF 저장', 'btn-print')
    printBtn.type = 'button'
    printBtn.addEventListener('click', () => openDigitalReportModal(portfolio, notify, { initialMode: 'paper', refreshPortfolio: refreshThisPortfolio }))

    actions.append(excelBtn, pdfBtn, previewBtn, printBtn)
    body.append(actions)

    card.append(body)
    container.append(card)
  })
}

// =========================================================
// TAB 2.5: 선생님 찬스 · 교사 질문 모아보기 (학급별 · 모둠별 · 개인별)
// =========================================================
let handoffGroupMode = 'class'

function isDirectTeacherQuestion(r) {
  if (!r || r.kind !== 'handoff') return false
  if (isAttachment(r)) return false
  const text = String(r.content || '')
  if (text.startsWith('[개인 성장기록:') || text.startsWith('[모둠 제출 검토:')) return false
  return true
}

function renderHandoffQuestions() {
  const host = $('#teacher-handoff-list')
  if (!host) return
  host.replaceChildren()

  const clsFilter = $('#handoff-class')?.value || ''
  const disFilter = $('#handoff-disease')?.value || ''
  const qSearch = ($('#handoff-search')?.value || '').trim().toLowerCase()

  const questions = allRecords
    .filter(isDirectTeacherQuestion)
    .filter((r) => !clsFilter || String(r.classNumber || '') === clsFilter)
    .filter((r) => !disFilter || (r.disease || '') === disFilter)
    .filter((r) => {
      if (!qSearch) return true
      const hay = `${r.studentAlias || r.userName || ''} ${r.group || ''} ${r.disease || ''} ${r.content || ''}`.toLowerCase()
      return hay.includes(qSearch)
    })
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))

  const modeLabel = handoffGroupMode === 'class' ? '학급별' : handoffGroupMode === 'team' ? '모둠별' : '개인별(꽃별명)'
  if ($('#handoff-summary-count')) {
    $('#handoff-summary-count').textContent = `${modeLabel} 교사 질문 총 ${questions.length}건 (미답변 ${questions.filter((q) => !q.teacherFeedback).length}건)`
  }

  if (!questions.length) {
    host.append(el('p', '조건에 맞는 교사 질문(선생님 찬스) 기록이 아직 없습니다.', 'empty-state card'))
    return
  }

  const buckets = new Map()
  for (const q of questions) {
    const clsTag = q.classNumber ? `${q.grade ?? 2}학년 ${q.classNumber}반` : '학급 미지정'
    const teamTag = q.group || '모둠 미입력'
    const aliasTag = q.studentAlias || q.userName || '학생'
    const key = handoffGroupMode === 'class'
      ? `🏫 ${clsTag}`
      : handoffGroupMode === 'team'
        ? `👥 ${teamTag} (${clsTag})`
        : `🌸 ${aliasTag} (${teamTag} · ${clsTag})`
    if (!buckets.has(key)) buckets.set(key, [])
    buckets.get(key).push(q)
  }

  let idx = 0
  for (const [groupTitle, items] of buckets.entries()) {
    const card = el('details', undefined, 'student-unit-card')
    if (idx++ < 3) card.open = true
    const pendingCnt = items.filter((it) => !it.teacherFeedback).length
    const summary = el('summary')
    summary.append(
      el('span', `${groupTitle} · 질문 ${items.length}건`),
      el('span', pendingCnt ? `답변 대기 ${pendingCnt}건` : '답변 완료', `rubric-status-badge ${pendingCnt ? 'pending' : 'done'}`),
    )
    card.append(summary)

    const body = el('div', undefined, 'student-unit-body')
    for (const q of items) {
      const box = el('div', undefined, 'unit-entry')
      const who = `${q.studentAlias || q.userName || '학생'}${q.group ? ` · ${q.group}` : ''}${q.classNumber ? ` · ${q.grade ?? 2}학년 ${q.classNumber}반` : ''}`
      box.append(
        el('h4', `🙋 ${q.disease || '감염병'} · ${who} · ${formatDateTime(q.createdAt)}`),
        el('p', visibleContent(q)),
      )
      const form = el('form', undefined, 'unit-feedback-form')
      const ta = el('textarea')
      ta.placeholder = '학생에게 전달할 교사 답변을 입력하세요.'
      ta.maxLength = 4000
      ta.required = true
      ta.value = q.teacherFeedback || ''
      const saveBtn = el('button', q.teacherFeedback ? '교사 답변 수정 저장' : '교사 답변 보내기', 'button small')
      saveBtn.type = 'submit'
      form.append(ta, saveBtn)
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault()
        const text = ta.value.trim()
        if (!text || saveBtn.disabled) return
        saveBtn.disabled = true
        try {
          const res = await apiRequest('records', { method: 'PATCH', body: { id: q.id, feedback: text } })
          if (!res.saved) throw new Error('답변 저장을 확인할 수 없습니다.')
          q.teacherFeedback = text
          notify('교사 답변을 학생에게 전달했습니다.')
          renderHandoffQuestions()
          renderEvaluationList()
        } catch (error) {
          notify(error.message)
        } finally {
          saveBtn.disabled = false
        }
      })
      box.append(form)
      body.append(box)
    }
    card.append(body)
    host.append(card)
  }
}

for (const btn of document.querySelectorAll('[data-handoff-group]')) {
  btn.addEventListener('click', () => {
    handoffGroupMode = btn.dataset.handoffGroup
    for (const b of document.querySelectorAll('[data-handoff-group]')) {
      b.setAttribute('aria-pressed', String(b.dataset.handoffGroup === handoffGroupMode))
    }
    renderHandoffQuestions()
  })
}
$('#handoff-class')?.addEventListener('change', renderHandoffQuestions)
$('#handoff-disease')?.addEventListener('change', renderHandoffQuestions)
$('#handoff-search')?.addEventListener('input', renderHandoffQuestions)

// =========================================================
// TAB 3: 루브릭 평가 (모둠제출 성취기준 채점 → 학생 전달)
// =========================================================
function renderRubricList() {
  const container = $('#rubric-submission-list')
  if (!container) return
  container.replaceChildren()

  const clsFilter = $('#rubric-class')?.value || ''
  const diseaseFilter = $('#rubric-disease')?.value || ''
  const statusFilter = $('#rubric-status')?.value || 'all'

  // Deduplicate storybook submissions per team+disease so teacher sees ONLY total submission count + LAST submitted version!
  const storyGroups = new Map()
  for (const r of allRecords) {
    if (r.kind !== 'storybook') continue
    const key = `${r.grade ?? 2}::${r.classNumber || 0}::${r.group || r.ownerUid || ''}::${r.disease || ''}`
    const cur = storyGroups.get(key) || { count: 0, latest: null }
    cur.count += 1
    if (!cur.latest || String(r.createdAt || '') >= String(cur.latest.createdAt || '')) cur.latest = r
    storyGroups.set(key, cur)
  }
  const latestStoryIds = new Set([...storyGroups.values()].map((g) => g.latest?.id).filter(Boolean))
  const storyCountById = new Map([...storyGroups.values()].filter((g) => g.latest).map((g) => [g.latest.id, Math.max(g.count, Number(g.latest.attemptNumber || 1))]))

  const submissions = allRecords
    .filter((r) => isGroup(r) || (r.kind === 'storybook' && latestStoryIds.has(r.id)))
    .filter((r) => !clsFilter || String(r.classNumber || '') === clsFilter)
    .filter((r) => !diseaseFilter || r.disease === diseaseFilter)
    .filter((r) => {
      const done = Boolean(r.teacherEvaluation && typeof r.teacherEvaluation.score === 'number')
      if (statusFilter === 'done') return done
      if (statusFilter === 'pending') return !done
      return true
    })
    .map((r) => (r.kind === 'storybook' ? { ...r, _storyCount: storyCountById.get(r.id) || 1 } : r))
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))

  $('#rubric-count').textContent = `평가 대상 모둠제출 ${submissions.length}건`

  if (!submissions.length) {
    container.append(el('p', '조건에 맞는 모둠제출 활동지가 없습니다.', 'empty-state card'))
    return
  }

  submissions.forEach((sub, idx) => {
    const card = el('details', undefined, 'student-unit-card rubric-eval-card')
    if (idx === 0) card.open = true

    const alias = sub.studentAlias || (sub.ownerUid?.startsWith('hq-code:') ? sub.userName : '') || '꽃별명 학생'
    const classTag = sub.classNumber ? `${sub.grade ?? 2}학년 ${sub.classNumber}반` : '학급 미지정'
    const groupTag = sub.group || '모둠 미입력'
    const existing = sub.teacherEvaluation
    const statusText = existing ? formatEvaluationSummary(existing) : '평가 대기'

    const summary = el('summary')
    summary.append(
      el('span', `${classTag} · ${groupTag} · [${sub.disease || '감염병'}] · 꽃별명: ${alias}`),
      el('span', statusText, existing ? 'rubric-status-badge done' : 'rubric-status-badge pending'),
    )
    card.append(summary)

    const body = el('div', undefined, 'student-unit-body')

    // Submitted practice content preview
    const contentAcc = el('details', undefined, 'unit-sub-accordion')
    contentAcc.open = true
    contentAcc.append(el('summary', `모둠제출 내용 확인 (${formatDateTime(sub.createdAt)})`))
    const contentBody = el('div', undefined, 'unit-sub-body')
    const contentEntry = el('div', undefined, 'unit-entry')
    contentEntry.append(el('p', cleanDisplayText(visibleContent(sub))))
    contentBody.append(contentEntry)
    contentAcc.append(contentBody)
    body.append(contentAcc)

    // Rubric form
    const form = el('form', undefined, 'rubric-grading-form')
    const scoreMap = new Map()
    for (const c of RUBRIC_CRITERIA) {
      const savedItem = existing?.rubric?.find((item) => item.id === c.id)
      scoreMap.set(c.id, typeof savedItem?.score === 'number' ? savedItem.score : 20)
    }

    const totalBanner = el('div', undefined, 'rubric-total-banner')
    const updateTotal = () => {
      let sum = 0
      for (const val of scoreMap.values()) sum += Number(val || 0)
      const level = gradeLevelFromScore(sum)
      totalBanner.replaceChildren(
        el('span', '모둠 평가 총점'),
        el('strong', `${sum} / 100점 (성취수준 ${level})`),
      )
      return { sum, level }
    }

    const criteriaHost = el('div', undefined, 'rubric-criteria-list')
    for (const c of RUBRIC_CRITERIA) {
      const row = el('div', undefined, 'rubric-criterion-row')
      const head = el('div', undefined, 'rubric-criterion-head')
      head.append(
        el('strong', `${c.code} · ${c.criterion} (${c.max}점)`),
        el('p', c.standard),
      )

      const controls = el('div', undefined, 'rubric-level-controls')
      const scoreInput = document.createElement('input')
      scoreInput.type = 'number'
      scoreInput.min = '0'
      scoreInput.max = String(c.max)
      scoreInput.value = String(scoreMap.get(c.id))
      scoreInput.className = 'rubric-score-input'
      scoreInput.setAttribute('aria-label', `${c.criterion} 점수`)

      const levelBtns = c.levels.map((lv) => {
        const b = el('button', `${lv.label} (${lv.score})`, 'rubric-level-btn')
        b.type = 'button'
        b.setAttribute('aria-pressed', String(scoreMap.get(c.id) === lv.score))
        b.addEventListener('click', () => {
          scoreMap.set(c.id, lv.score)
          scoreInput.value = String(lv.score)
          levelBtns.forEach((btn, i) => btn.setAttribute('aria-pressed', String(c.levels[i].score === lv.score)))
          updateTotal()
        })
        return b
      })

      scoreInput.addEventListener('input', () => {
        const val = Math.max(0, Math.min(c.max, Number(scoreInput.value) || 0))
        scoreMap.set(c.id, val)
        levelBtns.forEach((btn, i) => btn.setAttribute('aria-pressed', String(c.levels[i].score === val)))
        updateTotal()
      })

      controls.append(...levelBtns, scoreInput)
      row.append(head, controls)
      criteriaHost.append(row)
    }

    updateTotal()

    const fbLabel = el('label', '담당 교사 종합 피드백 (학생 활동기록 및 디지털 학습지에 자동 전달)')
    const fbArea = document.createElement('textarea')
    fbArea.rows = 3
    fbArea.maxLength = 4000
    fbArea.placeholder = '잘한 점과 보완할 근거를 적어주세요.'
    fbArea.value = sub.teacherFeedback || ''

    const btnRow = el('div', undefined, 'rubric-submit-row')
    const saveBtn = el('button', '점수 확정 및 학생 전달', 'button')
    saveBtn.type = 'submit'

    const previewReportBtn = el('button', '디지털 학습지 PDF 미리보기', 'button secondary')
    previewReportBtn.type = 'button'
    previewReportBtn.addEventListener('click', () => {
      const related = recordsForStudentUnit(allRecords, sub)
      const portfolio = buildStudentPortfolio(related.length ? related : [sub])
      openDigitalReportModal(portfolio, notify, {
        initialMode: 'pdf',
        refreshPortfolio: async () => {
          await loadAllRecords()
          const fresh = recordsForStudentUnit(allRecords, sub)
          return buildStudentPortfolio(fresh.length ? fresh : [sub])
        },
      })
    })

    btnRow.append(previewReportBtn, saveBtn)
    form.append(criteriaHost, totalBanner, fbLabel, fbArea, btnRow)

    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      if (saveBtn.disabled) return
      const { sum, level } = updateTotal()
      const evaluation = {
        score: sum,
        maxScore: 100,
        gradeLevel: level,
        rubric: RUBRIC_CRITERIA.map((c) => ({
          id: c.id,
          criterion: c.criterion,
          standard: c.standard,
          score: Number(scoreMap.get(c.id) || 0),
          max: c.max,
        })),
      }
      saveBtn.disabled = true
      try {
        const res = await apiRequest('records', {
          method: 'PATCH',
          body: { id: sub.id, feedback: fbArea.value.trim(), evaluation },
        })
        if (!res.saved) throw new Error('평가 점수를 저장하지 못했습니다.')
        sub.teacherEvaluation = res.evaluation || evaluation
        if (fbArea.value.trim()) sub.teacherFeedback = fbArea.value.trim()
        sub.status = `평가 완료 · ${sum}/100점`
        notify(`${groupTag} 모둠 평가(${sum}/100점 · ${level})를 확정하여 학생에게 전달했습니다.`)
        renderEvaluationList()
        renderRubricList()
      } catch (error) {
        notify(error.message)
      } finally {
        saveBtn.disabled = false
      }
    })

    body.append(form)
    card.append(body)
    container.append(card)
  })
}

$('#rubric-class')?.addEventListener('change', renderRubricList)
$('#rubric-disease')?.addEventListener('change', renderRubricList)
$('#rubric-status')?.addEventListener('change', renderRubricList)

$('#eval-class').addEventListener('change', renderEvaluationList)
$('#eval-disease').addEventListener('change', renderEvaluationList)
$('#eval-search').addEventListener('input', renderEvaluationList)
for (const btn of document.querySelectorAll('[data-eval-type]')) {
  btn.addEventListener('click', () => {
    evalType = btn.dataset.evalType
    for (const b of document.querySelectorAll('[data-eval-type]')) {
      b.setAttribute('aria-pressed', String(b.dataset.evalType === evalType))
    }
    renderEvaluationList()
  })
}

// =========================================================
// TAB 3: 학급 관리 (Roster, Access Codes Excel, Team Assign)
// =========================================================
function renderRoster() {
  const grade = $('#manage-grade').value
  const cls = $('#manage-class').value
  $('#roster-title').textContent = `${grade}학년 ${cls}반 · 개인 접속코드와 모둠`
  $('#toggle-roster-codes').hidden = !currentRoster
  $('#toggle-roster-codes').textContent = showRosterCodes ? '접속코드 숨기기' : '접속코드 보기'
  $('#toggle-roster-codes').setAttribute('aria-expanded', String(showRosterCodes))
  $('#assign-teams').hidden = Boolean(currentRoster?.assigned)
  $('#assign-teams').disabled = rosterBusy || !currentRoster || currentRoster.assigned
  $('#roster-rows').replaceChildren(...(currentRoster?.students || []).map((student) => {
    const tr = el('tr')
    for (const text of [student.studentNumber, student.alias, showRosterCodes ? student.code : '숨김', student.team || '편성 대기']) {
      tr.append(el('td', String(text)))
    }
    return tr
  }))
}

async function loadRoster(assign = false) {
  const reqId = ++rosterReqId
  const { user, role } = session()
  if (role !== 'teacher') return
  const grade = $('#manage-grade').value
  const cls = $('#manage-class').value
  rosterBusy = true
  if (!assign) currentRoster = null
  renderRoster()
  const statusEl = $('#roster-status')
  statusEl.classList.remove('roster-complete')
  statusEl.textContent = assign ? '모둠을 편성하고 있습니다…' : '명단을 불러오는 중입니다…'
  try {
    const roster = await apiRequest(`class-roster?class=${cls}&grade=${grade}`, { method: assign ? 'POST' : 'GET' })
    if (reqId !== rosterReqId || session().user?.uid !== user.uid) return
    currentRoster = roster
    statusEl.textContent = roster.assigned ? '모둠 편성 완료 · 20명 · 4모둠 (모둠당 5명)' : '20명 · 모둠 편성 대기'
    statusEl.classList.toggle('roster-complete', roster.assigned)
  } catch (error) {
    if (reqId !== rosterReqId || session().user?.uid !== user.uid) return
    statusEl.textContent = error.message
  } finally {
    if (reqId === rosterReqId && session().user?.uid === user.uid) {
      rosterBusy = false
      renderRoster()
    }
  }
}

$('#manage-grade').addEventListener('change', () => { showRosterCodes = false; loadRoster() })
$('#manage-class').addEventListener('change', () => { showRosterCodes = false; loadRoster() })
$('#toggle-roster-codes').addEventListener('click', () => { showRosterCodes = !showRosterCodes; renderRoster() })
$('#assign-teams').addEventListener('click', () => loadRoster(true))

$('#download-class-codes').addEventListener('click', async (event) => {
  const button = event.currentTarget
  if (session().role !== 'teacher' || button.disabled) return
  const grade = $('#manage-grade').value
  button.disabled = true
  try {
    const { workbook } = await apiRequest(`class-codes?grade=${grade}`)
    const blob = new Blob([Uint8Array.from(atob(workbook), (ch) => ch.charCodeAt(0))], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `HEALTH_QUEST_${grade}학년_교사용_접속코드.xlsx`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (error) {
    notify(error.message)
  } finally {
    button.disabled = session().role !== 'teacher'
  }
})

$('#assign-grade-teams').addEventListener('click', async (event) => {
  const button = event.currentTarget
  if (session().role !== 'teacher' || gradeTeamsBusy) return
  const grade = $('#manage-grade').value
  const classes = ['1', '2', '3', '4', '5']
  const statusEl = $('#grade-team-status')
  gradeTeamsBusy = button.disabled = true
  statusEl.hidden = false
  statusEl.textContent = `${grade}학년 전체 반의 모둠을 편성하고 있습니다…`
  try {
    const results = await Promise.allSettled(classes.map((cls) => apiRequest(`class-roster?class=${cls}&grade=${grade}`, { method: 'POST' })))
    const failed = classes.filter((_, i) => results[i].status === 'rejected')
    statusEl.textContent = failed.length
      ? `${grade}학년 ${failed.join('반, ')}반 편성 실패`
      : `${grade}학년 5개 반 편성 완료 (반마다 5명씩 4모둠)`
    loadRoster()
  } finally {
    gradeTeamsBusy = false
    button.disabled = session().role !== 'teacher'
  }
})

// =========================================================
// OpenAI Connection Dialog on Teacher Dashboard
// =========================================================
const tutorDialog = $('#tutor-connection')
const tutorForm = $('#tutor-connection-form')

function renderTutorStatus() {
  const elStatus = $('#tutor-connection-status')
  if (!tutorConn?.keyConfigured) {
    elStatus.textContent = 'OpenAI API 키를 입력하고 연결을 확인하세요. (Vector Store 없이 바로 작동)'
  } else {
    const until = tutorConn.expiresAt
      ? new Date(tutorConn.expiresAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      : '서버 설정 유지'
    elStatus.textContent = tutorConn.ragEnabled
      ? `OpenAI 응답과 수업자료 검색 확인 완료 · ${until}까지 사용 가능`
      : `OpenAI 연결 확인 완료 (내장 수업자료 사용) · ${until}까지 사용 가능`
  }
}

$('#open-tutor-connection').addEventListener('click', async () => {
  if (session().role !== 'teacher') return
  tutorDialog.showModal()
  $('#tutor-connection-status').textContent = '연결 상태를 확인하고 있습니다…'
  try {
    tutorConn = await apiRequest('tutor-connection')
    renderTutorStatus()
  } catch (error) {
    $('#tutor-connection-status').textContent = error.message
  }
})

tutorDialog.addEventListener('close', () => tutorForm.reset())

tutorForm.addEventListener('submit', async (event) => {
  event.preventDefault()
  const btn = $('#check-openai')
  const keyInput = $('#openai-api-key')
  const key = keyInput.value.trim()
  if (!key || btn.disabled) return
  keyInput.value = ''
  btn.disabled = true
  $('#tutor-connection-status').textContent = 'OpenAI에 테스트 응답을 요청하고 있습니다…'
  try {
    tutorConn = await apiRequest('tutor-connection', {
      method: 'POST',
      body: {
        key,
        vectorStore: $('#tutor-vector-store').value.trim(),
        hours: Number($('#tutor-hours').value),
      },
    })
    renderTutorStatus()
    notify('OpenAI API 키가 연결되었습니다. 학생들이 바로 보건 튜터를 이용할 수 있습니다.')
  } catch (error) {
    $('#tutor-connection-status').textContent = error.message
  } finally {
    btn.disabled = false
  }
})
