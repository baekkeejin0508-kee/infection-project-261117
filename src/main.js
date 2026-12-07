import '@noonnu/nanumsquareround'
import '@fontsource/gowun-dodum'
import '@fontsource-variable/noto-sans-kr'
import './style.css'
import './classroom-layout.css'
import './student-classroom.css'
import './assessment-review.css'
import './theme-2026.css'

import { assessmentLabel, completeAssessment, feedbackRecords, growthContent, isAttachment, visibleContent } from './assessment-review.js'
import { initChat } from './chat.js'
import { cases, diseases, resources, SAMPLE_REPLY } from './data.js'
import { buildStudentPortfolio, downloadPortfolioPdf, openDigitalReportModal, printDigitalPortfolio } from './digital-report.js'
import { initInteractions } from './interactions.js'
import { initLearningMedia } from './learning-media.js'
import { setupPracticeReport } from './practice-report.js'
import { formatEvaluationSummary } from './rubric.js'
import { apiRequest, firebaseConfigured, login, loginWithClassCode, logout, session, watchSession } from './session.js'
import { createStudentNavigation, setupPracticeSteps } from './student-navigation.js'
import { setupTutorSetupLock } from './tutor-setup-lock.js'

const $ = (selector) => document.querySelector(selector)

const practiceSections = [
  ['가상 상황과 탐구질문', 'practice-situation'],
  ['원인 병원체와 전파 경로', 'practice-cause'],
  ['주요 증상과 구분할 단서', 'practice-symptoms'],
  ['우선순위에 따른 간호·예방 활동', 'practice-care'],
  ['교과서·공식 자료 근거와 평가 방법', 'practice-evidence'],
]

initInteractions()
setupTutorSetupLock()

let storageKey
let serverRecords = []
let serverStatus = null
let classProfile = null
let tutorConnection = null
let tutorConnectionRequestId = 0
let activeUid
let currentCase = 'school'
let toastTimer
let storageCorrupted = false

const serverConnected = () => Boolean(session().role && serverStatus?.firebase === true)
const tutorReady = () => serverConnected() && (
  tutorConnection && (!tutorConnection.expiresAt || Date.parse(tutorConnection.expiresAt) > Date.now())
    ? Boolean(tutorConnection.ready)
    : serverStatus?.openai === true
)

function loadLocal(key) {
  try {
    const parsed = key && JSON.parse(localStorage.getItem(key) || 'null')
    if (parsed && parsed.drafts && typeof parsed.drafts === 'object' && Array.isArray(parsed.records)) {
      parsed.records = parsed.records.filter(
        (item) => item && typeof item.id === 'string' && typeof item.createdAt === 'string' && Number.isFinite(Date.parse(item.createdAt)),
      )
      return parsed
    }
  } catch {
    storageCorrupted = true
  }
  return { drafts: {}, records: [], disease: 'flu', group: '' }
}

let localState = loadLocal(storageKey)
if (cases[localState.case]) currentCase = localState.case

function notify(message) {
  $('#toast').textContent = message
  $('#toast').hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { $('#toast').hidden = true }, 9000)
}

function saveLocal() {
  if (!storageKey || !session().role) return false
  try {
    localStorage.setItem(storageKey, JSON.stringify(localState))
    return true
  } catch {
    notify('이 기기에 저장할 수 없습니다. 창을 닫기 전에 활동지를 내려받아 주세요.')
    return false
  }
}

function el(tag, text, className) {
  const node = document.createElement(tag)
  if (text !== undefined) node.textContent = text
  if (className) node.className = className
  return node
}

function cleanDisplayText(text) {
  return String(text || '')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/__([^_\n]+)__/g, '$1')
    .replace(/(^|\n)#{1,6}\s+/g, '$1')
    .replace(/`([^`\n]+)`/g, '$1')
    .trim()
}

function externalLink(label, href) {
  const link = el('a', label, 'link-pill')
  link.href = href
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  return link
}

const currentDisease = () => diseases.find((item) => item.id === $('#disease').value) || diseases[0]
const currentGroup = () => (session().classCode ? classProfile?.team || '' : $('#group').value.trim())
const currentContext = () => ({
  disease: currentDisease().name,
  group: currentGroup(),
  context: ['discussion-observation', 'discussion-plan', 'discussion-question']
    .map((id) => $(`#${id}`).value)
    .join('\n')
    .slice(0, 6000),
})

const viewTitles = {
  learn: ['감염병 탐구', ''],
  materials: ['학습자료', ''],
  videos: ['교육영상', ''],
  diseases: ['감염병', ''],
  compare: ['증상 비교', ''],
  discuss: ['모둠 토의', ''],
  tutor: ['보건 튜터', ''],
  practice: ['모의실습', ''],
  records: ['활동기록', ''],
}

const studentNavigation = createStudentNavigation(activateView)

function activateView(view) {
  if (view !== 'videos') media.stopVideo()
  if (view === 'tutor') void refreshTutorConnection()
  for (const section of document.querySelectorAll('.view')) {
    section.hidden = section.id !== `view-${view}`
  }
  for (const button of document.querySelectorAll('[data-view]')) {
    if (button.dataset.view === view) button.setAttribute('aria-current', 'page')
    else button.removeAttribute('aria-current')
  }
  $('#page-title').textContent = viewTitles[view][0]
  if ($('#page-description')) $('#page-description').textContent = viewTitles[view][1]
  if ($('#page-source-badge')) $('#page-source-badge').hidden = view !== 'videos'
  if (view === 'records') loadServerRecords()
  if (view === 'practice' || view === 'discuss') refreshClassProfile()
  $('#workspace').focus({ preventScroll: true })
  window.scrollTo({ top: 0 })
  studentNavigation.visit(view)
}

for (const button of document.querySelectorAll('[data-view], [data-go]')) {
  button.addEventListener('click', () => activateView(button.dataset.view || button.dataset.go))
}

for (const selector of ['#disease', '#compare-disease']) {
  for (const groupName of new Set(diseases.map((item) => item.group))) {
    const optgroup = el('optgroup')
    optgroup.label = groupName
    for (const disease of diseases.filter((item) => item.group === groupName)) {
      const option = el('option', disease.name)
      option.value = disease.id
      optgroup.append(option)
    }
    $(selector).append(optgroup)
  }
}

for (const disease of diseases) {
  const card = el('button', undefined, 'disease-card')
  card.type = 'button'
  card.dataset.disease = disease.id
  card.append(el('strong', disease.name), el('span', '→', 'disease-arrow'))
  card.addEventListener('click', () => {
    $('#disease').value = disease.id
    updateDisease()
    activateView('materials')
    $('#pathogen-name').focus({ preventScroll: true })
  })
  $('#disease-cards').append(card)
}

$('#disease').value = diseases.some((item) => item.id === localState.disease) ? localState.disease : 'flu'
$('#compare-disease').value = 'pertussis'
$('#group').value = typeof localState.group === 'string' ? localState.group : ''

for (const resource of resources) {
  const card = el('article', undefined, 'resource-card card')
  card.append(
    el('span', `${resource.org} / ${resource.type}`, 'eyebrow'),
    el('h3', resource.title),
    el('p', resource.description),
    externalLink('자료 열기 ↗', resource.url),
  )
  $('#resource-cards').append(card)
}

const media = initLearningMedia()

function renderComparison() {
  const primary = currentDisease()
  const secondary = diseases.find((item) => item.id === $('#compare-disease').value)
  const common = primary.symptoms.filter((symptom) => secondary.symptoms.includes(symptom))
  $('#common-symptoms').textContent = `${primary.name} · ${secondary.name} 공통 증상 — ${common.join(' · ') || '비교표에 겹치는 항목 없음'}`
  $('#map-title').textContent = `${primary.name} · 관찰할 증상`
  $('#symptom-tags').replaceChildren(...primary.symptoms.map((symptom) => el('span', symptom, 'pill')))
  $('#symptom-points').replaceChildren()

  const points = []
  if (primary.symptoms.some((s) => ['발열', '결막염', '콧물'].includes(s))) points.push([120, 40])
  if (primary.symptoms.includes('기침')) points.push([120, 117])
  if (primary.symptoms.some((s) => ['발진', '물집', '가려움'].includes(s))) points.push([106, 155], [137, 177], [99, 207])
  if (primary.symptoms.includes('근육통')) points.push([91, 275], [150, 199])
  if (primary.symptoms.includes('기침 후 구토')) points.push([120, 182])
  if (primary.symptoms.some((s) => ['복통', '구토', '설사'].includes(s))) points.push([120, 185])
  if (primary.symptoms.some((s) => ['귀밑샘 부종', '씹을 때 통증'].includes(s))) points.push([98, 64], [142, 64])
  if (primary.symptoms.some((s) => ['입안 통증', '딸기혀', '인후통'].includes(s))) points.push([120, 67])
  if (primary.symptoms.includes('손발 발진')) points.push([58, 209], [182, 209], [101, 328], [139, 328])
  if (primary.symptoms.includes('황달')) points.push([110, 43], [130, 43])

  for (const [cx, cy] of points) {
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
    circle.setAttribute('cx', cx)
    circle.setAttribute('cy', cy)
    circle.setAttribute('r', 7)
    $('#symptom-points').append(circle)
  }

  $('#compare-first').textContent = primary.name
  $('#compare-second').textContent = secondary.name
  $('#comparison-body').replaceChildren()
  for (const [label, key] of [
    ['원인 병원체', 'pathogen'],
    ['대표 증상', 'symptoms'],
    ['구분할 관찰 단서', 'clue'],
    ['전파 경로', 'transmission'],
    ['예방·보고', 'prevention'],
  ]) {
    const row = el('tr')
    const header = el('th', label)
    header.scope = 'row'
    row.append(
      header,
      el('td', Array.isArray(primary[key]) ? primary[key].join(', ') : primary[key]),
      el('td', Array.isArray(secondary[key]) ? secondary[key].join(', ') : secondary[key]),
    )
    $('#comparison-body').append(row)
  }

  const sourceRow = el('tr')
  const sourceHeader = el('th', '확인한 공식 자료')
  sourceHeader.scope = 'row'
  sourceRow.append(sourceHeader)
  for (const item of [primary, secondary]) {
    const cell = el('td')
    cell.append(externalLink('질병관리청 ↗', item.source))
    sourceRow.append(cell)
  }
  $('#comparison-body').append(sourceRow)
}

function updateDisease() {
  const disease = currentDisease()
  localState.disease = disease.id
  saveLocal()
  if ($('#topic-type')) $('#topic-type').textContent = `${disease.english} / ${disease.type}`
  $('#topic-law').textContent = `제${disease.grade}급 · 법정 분류 원문 ↗`
  $('#topic-pathogen').textContent = disease.pathogen
  if ($('#topic-summary')) $('#topic-summary').textContent = ''
  $('#topic-source').href = disease.source
  $('#topic-question').textContent = disease.question
  media.update(disease)
  for (const card of document.querySelectorAll('[data-disease]')) {
    card.setAttribute('aria-pressed', String(card.dataset.disease === disease.id))
  }
  if ($('#compare-disease').value === disease.id) {
    $('#compare-disease').value = diseases.find((item) => item.id !== disease.id).id
  }
  for (const option of $('#compare-disease').options) {
    option.disabled = option.value === disease.id
  }
  renderComparison()
}

$('#disease').addEventListener('change', updateDisease)
$('#compare-disease').addEventListener('change', renderComparison)
$('#group').addEventListener('input', () => {
  localState.group = $('#group').value
  saveLocal()
})
updateDisease()

function updateCase() {
  const selected = cases[currentCase]
  $('#case-title').textContent = selected.title
  $('#case-scenario').textContent = selected.scenario
  $('#case-prompt').textContent = selected.prompt
  for (const button of document.querySelectorAll('[data-case]')) {
    button.setAttribute('aria-pressed', String(button.dataset.case === currentCase))
  }
}

for (const button of document.querySelectorAll('[data-case]')) {
  button.addEventListener('click', () => {
    currentCase = button.dataset.case
    localState.case = currentCase
    saveLocal()
    updateCase()
  })
}
updateCase()

for (const field of document.querySelectorAll('[data-draft]')) {
  field.value = typeof localState.drafts[field.id] === 'string' ? localState.drafts[field.id] : ''
  field.addEventListener('input', () => {
    localState.drafts[field.id] = field.value
    saveLocal()
  })
}

const chat = initChat({
  async request(path, options) {
    if (!session().role) {
      throw new Error('개인 접속코드나 승인된 Google 계정으로 로그인하면 AI 튜터를 이용할 수 있어요.')
    }
    if (!tutorReady()) await refreshTutorConnection()
    if (!tutorReady()) {
      throw new Error('현재 AI 튜터 연결이 준비되지 않았습니다. 교사가 OpenAI API 키를 연결하면 바로 이용할 수 있어요.')
    }
    return apiRequest(path, options)
  },
  getContext: currentContext,
  onRecord(result) {
    notify(result.saved ? '질문과 답변을 학습 기록에 저장했습니다. 교사가 확인할 수 있어요.' : result.warning)
    if (result.saved) void loadServerRecords()
  },
})

function askTutor(promptText) {
  activateView('tutor')
  $('#message').value = promptText
  $('#message').focus()
}

$('#topic-question').addEventListener('click', () => askTutor(currentDisease().question))
$('#compare-question').addEventListener('click', () => {
  const secondary = diseases.find((item) => item.id === $('#compare-disease').value)
  askTutor(`${currentDisease().name}와 ${secondary.name}의 비슷한 증상과 구분할 관찰 단서는 무엇인가요?`)
})
$('#discussion-to-tutor').addEventListener('click', () => {
  askTutor($('#discussion-question').value.trim() || `${currentDisease().name} 예방 계획을 세우기 전에 어떤 근거를 확인해야 할까요?`)
})
$('#demo-reply').addEventListener('click', () => chat.showSample(SAMPLE_REPLY))

async function submitRecord(event, kind, content) {
  event.preventDefault()
  const button = event.currentTarget.querySelector('[type="submit"]')
  if (button.disabled || !session().role) return
  button.disabled = true
  try {
    if (serverConnected()) {
      const uid = session().user.uid
      const result = await apiRequest('records', { method: 'POST', body: { kind, content, ...currentContext() } })
      if (session().user?.uid !== uid) return
      if (!result.saved) throw new Error('서버 저장을 확인할 수 없습니다.')
      if (result.id && (kind === 'submission' || content.startsWith('[개인 성장기록:v1]\n'))) {
        void syncAssessment(result.id, uid)
      }
      await loadServerRecords()
      notify(kind === 'submission' ? '모의실습을 제출했습니다. 교사가 확인할 수 있어요.' : '수업 기록을 저장했습니다. 교사가 확인할 수 있어요.')
    } else {
      if (localState.records.length >= 100) {
        throw new Error('이 기기의 기록이 100개입니다. 기록을 내려받고 기기 기록을 지운 뒤 다시 저장해 주세요.')
      }
      const entry = {
        id: crypto.randomUUID(),
        kind,
        content,
        disease: currentDisease().name,
        group: currentContext().group,
        createdAt: new Date().toISOString(),
        status: '이 기기 저장 · 교사 전송 안 됨',
      }
      localState.records.push(entry)
      if (!saveLocal()) {
        localState.records.pop()
        return
      }
      notify('이 기기에 저장했습니다. 교사에게 제출하려면 수업 서버에 연결해 주세요.')
    }
    renderRecords()
  } catch (error) {
    notify(error.message)
  } finally {
    button.disabled = false
  }
}

$('#discussion-form').addEventListener('submit', (event) => {
  const selected = cases[currentCase]
  submitRecord(
    event,
    'discussion',
    `상황: ${selected.title}\n${selected.scenario}\n\n관찰과 확인할 정보\n${$('#discussion-observation').value}\n\n예방 계획과 이유\n${$('#discussion-plan').value}\n\n남은 질문\n${$('#discussion-question').value}`,
  )
})

$('#handoff-form').addEventListener('submit', (event) => {
  submitRecord(
    event,
    'handoff',
    `질문\n${$('#handoff-question').value}\n\n이전 튜터 대화\n${chat.getTranscript().slice(-8000)}`,
  )
})

function readPracticeDraft() {
  return {
    disease: currentDisease().name,
    group: currentGroup(),
    alias: session().classCode ? classProfile?.alias : undefined,
    sections: practiceSections.map(([label, id]) => ({ label, value: $(`#${id}`).value })),
  }
}

function ownOrAllRecords(recordsList) {
  if (session().role === 'teacher' && session().user?.uid) {
    return recordsList.filter((r) => r.ownerUid === session().user.uid)
  }
  return recordsList
}

function buildCurrentStudentPortfolio(recordsList, includeDraft = false) {
  return buildStudentPortfolio(ownOrAllRecords(recordsList), {
    alias: session().classCode ? classProfile?.alias : undefined,
    grade: classProfile?.grade,
    classNumber: classProfile?.classNumber,
    group: currentGroup(),
    disease: currentDisease().name,
    draftPractice: includeDraft ? readPracticeDraft() : null,
  })
}

async function fetchFreshStudentPortfolio(includeDraft = false) {
  if (serverConnected()) {
    await loadServerRecords()
    return buildCurrentStudentPortfolio(serverRecords, includeDraft)
  }
  return buildCurrentStudentPortfolio(localState.records, includeDraft)
}

setupPracticeReport(readPracticeDraft, notify, {
  openLivePreview: () => {
    const list = serverConnected() ? serverRecords : localState.records
    openDigitalReportModal(buildCurrentStudentPortfolio(list, true), notify, {
      initialMode: 'pdf',
      refreshPortfolio: () => fetchFreshStudentPortfolio(true),
    })
  },
  downloadLivePdf: async () => {
    const portfolio = await fetchFreshStudentPortfolio(true)
    await downloadPortfolioPdf(portfolio, notify)
  },
  printLiveSheet: async () => {
    const portfolio = await fetchFreshStudentPortfolio(true)
    printDigitalPortfolio(portfolio, notify)
  },
})
setupPracticeSteps()

$('#practice-form').addEventListener('submit', (event) => {
  const { disease, group, sections } = readPracticeDraft()
  const header = ['HEALTH QUEST · 감염병 모의실습', `학습 주제: ${disease}`]
  if (!session().classCode) header.push(`모둠: ${group || '미입력'}`)
  const content = [...header, ...sections.map(({ label, value }) => `${label}\n${value}`)].join('\n\n')
  submitRecord(event, 'submission', content)
})

function downloadFile(filename, data, mimeType) {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: mimeType }))
  const link = el('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

$('#download-practice').addEventListener('click', async (event) => {
  const button = event.currentTarget
  const draft = readPracticeDraft()
  button.disabled = true
  try {
    const { createWorksheet } = await import('./worksheet.js')
    downloadFile('감염병-모의실습-활동지.docx', await createWorksheet(draft))
  } catch {
    notify('활동지를 만들지 못했습니다. 다시 내려받아 주세요.')
  } finally {
    button.disabled = false
  }
})

const kindLabels = {
  question: '보건튜터 질문',
  discussion: '모둠 토의',
  handoff: '교사 질문',
  submission: '모의실습 제출',
}

async function syncAssessment(id, uid) {
  try {
    await completeAssessment({
      id,
      ownerUid: uid,
      request: apiRequest,
      tutorReady: async () => {
        await refreshTutorConnection()
        return tutorReady()
      },
      isActive: () => session().user?.uid === uid,
    })
    if (session().user?.uid === uid) await loadServerRecords()
  } catch (error) {
    if (session().user?.uid === uid) notify(error.message)
  }
}

$('#growth-form').addEventListener('submit', (event) => {
  submitRecord(event, 'handoff', growthContent($('#growth-learned').value, $('#growth-next').value))
})

function renderRecords() {
  const connected = serverConnected()
  const isTeacher = connected && session().role === 'teacher'
  $('#records-title').textContent = isTeacher ? '교사 검토 · 활동기록' : '활동기록'
  $('#records-description').textContent = connected ? '' : '이 기기에 임시 저장된 기록입니다.'
  const all = connected ? serverRecords : localState.records
  const filter = $('#record-filter').value
  $('#records-list').replaceChildren()
  const visible = all
    .filter((item) => !isAttachment(item) && (filter === 'all' || item.kind === filter))
    .slice()
    .sort((a, b) => (b.createdAt?.localeCompare ? b.createdAt.localeCompare(a.createdAt) : 0))

  if (!visible.length) {
    $('#records-list').append(el('p', '아직 기록이 없어요. 토의나 모의실습 활동을 저장해 보세요.', 'empty-state card'))
  }
  for (const record of visible) {
    const card = el('article', undefined, 'record-card card')
    card.append(
      el('p', `${assessmentLabel(record) || kindLabels[record.kind] || '학습 기록'} / ${record.disease} / ${record.group || '모둠 미입력'}`, 'eyebrow'),
      el('p', new Date(record.createdAt).toLocaleString('ko-KR'), 'caption'),
      el('p', cleanDisplayText(visibleContent(record) || record.question || ''), 'record-content'),
    )
    const linked = assessmentLabel(record) ? feedbackRecords(record, all) : {}
    if (record.answer) card.append(el('p', cleanDisplayText(record.answer), 'record-answer'))
    if (linked.ai?.answer) {
      card.append(el('h3', 'AI 보건튜터 자동 피드백'), el('p', cleanDisplayText(linked.ai.answer), 'record-answer'))
    }
    card.append(el('span', record.status || 'Firebase 전송 완료', 'pill'))
    if (record.sources?.length) card.append(el('p', `검색 근거: ${record.sources.join(', ')}`, 'caption'))
    if (record.teacherReviewNeeded) card.append(el('p', '교사 확인 필요', 'pill'))
    if (record.teacherEvaluation && typeof record.teacherEvaluation.score === 'number') {
      const evalBox = el('div', undefined, 'student-score-card')
      evalBox.append(
        el('strong', `모둠 교사 평가 · ${formatEvaluationSummary(record.teacherEvaluation)}`),
      )
      if (Array.isArray(record.teacherEvaluation.rubric) && record.teacherEvaluation.rubric.length) {
        const list = el('ul', undefined, 'student-rubric-scores')
        for (const c of record.teacherEvaluation.rubric) {
          list.append(el('li', `${c.criterion}: ${c.score}/${c.max}점`))
        }
        evalBox.append(list)
      }
      card.append(evalBox)
    }
    const mergedTeacherFeedback = record.teacherFeedback || linked.teacher?.teacherFeedback
    if (mergedTeacherFeedback) card.append(el('h3', '교사 피드백'), el('p', cleanDisplayText(mergedTeacherFeedback), 'record-answer'))
    if (assessmentLabel(record)) {
      const previewBtn = el('button', '디지털 학습지 · PDF 보기', 'button secondary small')
      previewBtn.type = 'button'
      previewBtn.onclick = () => {
        const filterForRecord = (source) => {
          const sameOwner = record.ownerUid ? source.filter((r) => r.ownerUid === record.ownerUid || r.sharedTeamSubmission) : source
          const sameDisease = sameOwner.filter((r) => r.disease === record.disease)
          return sameDisease.length ? sameDisease : sameOwner
        }
        const initialList = filterForRecord(all)
        openDigitalReportModal(
          buildStudentPortfolio(initialList, {
            alias: record.studentAlias || (session().classCode ? classProfile?.alias : undefined),
            grade: record.grade ?? classProfile?.grade,
            classNumber: record.classNumber ?? classProfile?.classNumber,
            group: record.group || currentGroup(),
            disease: record.disease || currentDisease().name,
          }),
          notify,
          {
            initialMode: 'pdf',
            refreshPortfolio: async () => {
              if (!serverConnected()) return buildStudentPortfolio(filterForRecord(localState.records), { disease: record.disease })
              await loadServerRecords()
              return buildStudentPortfolio(filterForRecord(serverRecords), {
                alias: record.studentAlias || (session().classCode ? classProfile?.alias : undefined),
                grade: record.grade ?? classProfile?.grade,
                classNumber: record.classNumber ?? classProfile?.classNumber,
                group: record.group || currentGroup(),
                disease: record.disease || currentDisease().name,
              })
            },
          },
        )
      }
      card.append(previewBtn)
    }
    $('#records-list').append(card)
  }
}

async function loadServerRecords() {
  const uid = session().user?.uid
  if (!serverConnected()) {
    serverRecords = []
    renderRecords()
    return
  }
  $('#refresh-records').disabled = true
  try {
    const data = await apiRequest('records')
    if (session().user?.uid !== uid || !serverConnected()) return
    serverRecords = data.records || []
    renderRecords()
  } catch (error) {
    if (session().user?.uid === uid) notify(error.message)
  } finally {
    $('#refresh-records').disabled = false
  }
}

$('#record-filter').addEventListener('change', renderRecords)
$('#refresh-records').addEventListener('click', loadServerRecords)
$('#open-full-portfolio')?.addEventListener('click', () => {
  const connected = serverConnected()
  const list = connected ? serverRecords : localState.records
  openDigitalReportModal(buildCurrentStudentPortfolio(list, true), notify, {
    initialMode: 'paper',
    refreshPortfolio: () => fetchFreshStudentPortfolio(true),
  })
})
$('#download-records').addEventListener('click', () => {
  const connected = serverConnected()
  downloadFile(
    '감염병-학습기록.json',
    JSON.stringify({ source: connected ? 'server' : 'this-device-only', records: connected ? serverRecords : localState.records, tutorTranscript: chat.getTranscript() }, null, 2),
    'application/json',
  )
})
$('#clear-local').addEventListener('click', () => {
  if (!window.confirm('이 기기에 저장된 기록과 초안을 지울까요? 필요한 기록은 먼저 내려받아 주세요.')) return
  try {
    localStorage.removeItem(storageKey)
  } catch {
    notify('기기 기록을 삭제하지 못했습니다. 브라우저 저장소 설정을 확인해 주세요.')
    return
  }
  localState = { drafts: {}, records: [], disease: currentDisease().id, group: '' }
  currentCase = 'school'
  updateCase()
  for (const field of document.querySelectorAll('[data-draft], #group')) field.value = ''
  renderRecords()
  notify('이 기기 기록과 초안을 지웠습니다. 클라우드 기록은 유지됩니다.')
})

// Login UI & Access Gate
const accessScreen = $('#class-access')
const classroomShell = $('#classroom')
const loginError = $('#login-error')
const approvalNotice = $('#approval-notice')
const codeLoginForm = $('#code-login-form')
const studentCodeInput = $('#student-code')
const tutorDialog = $('#tutor-connection')
const tutorForm = $('#tutor-connection-form')
const accessButtons = accessScreen.querySelectorAll('#access-roles button, #access-methods button, #google-login, #code-login')
let loginBusy = false

function updateAccessMode(isTeacher = false, useGoogle = isTeacher) {
  $('#access-description').textContent = isTeacher
    ? '승인된 교사 Google 계정으로 로그인하세요.'
    : useGoogle
      ? '선생님이 승인한 학생 Google 계정으로 로그인하세요.'
      : '선생님에게 받은 개인 접속코드를 입력하세요.'
  $('#access-methods').hidden = isTeacher
  $('#access-student').setAttribute('aria-pressed', String(!isTeacher))
  $('#access-teacher').setAttribute('aria-pressed', String(isTeacher))
  $('#access-code').setAttribute('aria-pressed', String(!useGoogle))
  $('#access-google').setAttribute('aria-pressed', String(useGoogle))
  codeLoginForm.hidden = useGoogle
  if (useGoogle) codeLoginForm.reset()
  $('#google-login').hidden = !useGoogle
  loginError.hidden = firebaseConfigured
  loginError.textContent = firebaseConfigured ? '' : '현재 로그인이 연결되지 않았습니다. 수업 담당 교사에게 확인해 주세요.'
  $('#google-login').disabled = $('#code-login').disabled = !firebaseConfigured || loginBusy
}

$('#access-student').addEventListener('click', () => updateAccessMode())
$('#access-teacher').addEventListener('click', () => updateAccessMode(true))
$('#access-code').addEventListener('click', () => updateAccessMode())
$('#access-google').addEventListener('click', () => updateAccessMode(false, true))

$('#logout').addEventListener('click', async (event) => {
  const button = event.currentTarget
  button.disabled = true
  try {
    await logout()
  } catch {
    notify('로그아웃을 완료하지 못했습니다. 다시 시도해 주세요.')
  } finally {
    button.disabled = false
  }
})

async function runLogin(action, fallbackMessage) {
  if (loginBusy || !firebaseConfigured) return
  loginBusy = true
  for (const btn of accessButtons) btn.disabled = true
  loginError.hidden = true
  try {
    await action()
  } catch (error) {
    const authMessages = {
      'auth/popup-closed-by-user': 'Google 계정 선택 창이 닫혔습니다. 계속하려면 다시 눌러 주세요.',
      'auth/popup-blocked': '브라우저에서 팝업을 허용한 뒤 다시 시도해 주세요.',
      'auth/unauthorized-domain': '이 주소에서는 Google 로그인 연결이 준비되지 않았습니다.',
    }
    loginError.textContent = authMessages[error.code] || (error.code ? fallbackMessage : error.message || fallbackMessage)
    loginError.hidden = false
  } finally {
    loginBusy = false
    for (const btn of accessButtons) btn.disabled = false
    $('#google-login').disabled = $('#code-login').disabled = !firebaseConfigured
  }
}

$('#google-login').addEventListener('click', () => runLogin(login, 'Google 로그인을 완료하지 못했습니다. 다시 시도해 주세요.'))
codeLoginForm.addEventListener('submit', (event) => {
  event.preventDefault()
  const code = studentCodeInput.value.trim()
  if (!code) return
  runLogin(() => {
    if (serverStatus?.classLogin === false) {
      throw new Error('현재 개인 접속코드 연결이 준비되지 않았습니다. 교사에게 확인해 주세요.')
    }
    return loginWithClassCode(code)
  }, '개인 접속코드 로그인을 완료하지 못했습니다. 다시 시도해 주세요.')
})
updateAccessMode()

// Teacher OpenAI Connection Dialog
tutorDialog.addEventListener('close', () => tutorForm.reset())

function renderTutorConnectionStatus() {
  const statusEl = $('#tutor-connection-status')
  if (!tutorConnection?.keyConfigured) {
    statusEl.textContent = 'OpenAI API 키를 입력하고 연결을 확인하세요. (Vector Store 없이도 바로 작동합니다.)'
  } else if (!tutorConnection.verified) {
    statusEl.textContent = '서버 키가 설정되어 있습니다. 입력한 키의 실제 연결은 확인 버튼으로 검증할 수 있어요.'
  } else {
    const until = tutorConnection.expiresAt
      ? new Date(tutorConnection.expiresAt).toLocaleString('ko-KR', {
        timeZone: 'Asia/Seoul',
        hour: '2-digit',
        minute: '2-digit',
        month: 'numeric',
        day: 'numeric',
      })
      : '서버 설정 유지'
    if (tutorConnection.ready && tutorConnection.ragEnabled) {
      statusEl.textContent = `OpenAI 응답과 수업자료 검색 확인 완료 · ${until}까지 사용 가능`
    } else if (tutorConnection.ready) {
      statusEl.textContent = `OpenAI 연결 확인 완료 (내장 수업자료 사용) · ${until}까지 사용 가능`
    } else {
      statusEl.textContent = `OpenAI 연결 상태를 확인해 주세요. 만료 시각: ${until}`
    }
  }
}

async function refreshTutorConnection(updateModal = false) {
  const { user, role } = session()
  if (!user || !role) return
  const reqId = ++tutorConnectionRequestId
  try {
    const data = await apiRequest('tutor-connection')
    if (reqId !== tutorConnectionRequestId || session().user?.uid !== user.uid) return
    tutorConnection = data
    $('#api-status').textContent = tutorReady() ? 'AI 튜터 연결 가능' : '예시 대화 이용 가능'
    if (updateModal && tutorDialog.open && !$('#check-openai').disabled) renderTutorConnectionStatus()
  } catch (error) {
    if (reqId === tutorConnectionRequestId && updateModal && session().user?.uid === user.uid && tutorDialog.open && !$('#check-openai').disabled) {
      $('#tutor-connection-status').textContent = error.message
    }
  }
}

$('#open-tutor-connection').addEventListener('click', () => {
  if (session().role !== 'teacher') return
  renderTutorConnectionStatus()
  tutorDialog.showModal()
  refreshTutorConnection(true)
})

tutorForm.addEventListener('submit', async (event) => {
  event.preventDefault()
  const submitBtn = $('#check-openai')
  const { user, role } = session()
  if (role !== 'teacher' || submitBtn.disabled) return
  const keyInput = $('#openai-api-key')
  const key = keyInput.value.trim()
  if (!key) return
  keyInput.value = ''
  const statusEl = $('#tutor-connection-status')
  tutorConnectionRequestId++
  submitBtn.disabled = true
  statusEl.textContent = 'OpenAI에 테스트 응답을 요청하고 있습니다…'
  try {
    const data = await apiRequest('tutor-connection', {
      method: 'POST',
      body: {
        key,
        vectorStore: $('#tutor-vector-store').value.trim(),
        hours: Number($('#tutor-hours').value),
      },
    })
    if (session().user?.uid !== user.uid) return
    tutorConnection = data
    tutorConnectionRequestId++
    renderTutorConnectionStatus()
    $('#api-status').textContent = tutorReady() ? 'AI 튜터 연결 가능' : '예시 대화 이용 가능'
    notify('OpenAI API 키가 연결되었습니다. 학생들이 지금 바로 AI 보건튜터를 사용할 수 있어요.')
  } catch (error) {
    if (session().user?.uid === user.uid) statusEl.textContent = error.message
  } finally {
    submitBtn.disabled = false
  }
})

function updateUiForSession() {
  const { role, classCode } = session()
  const isTeacher = role === 'teacher'
  const connected = serverConnected()
  $('#open-tutor-connection').hidden = !isTeacher
  $('#teacher-monitor-link').hidden = !isTeacher
  $('#manual-group').hidden = classCode
  $('#assigned-group').hidden = !classCode
  $('#student-alias').textContent = classProfile?.alias || ''
  $('#my-team').textContent = classProfile?.team || '편성 대기'

  const offlineHint = '현재 이 기기에 저장됩니다. 교사 제출에는 수업 서버 연결이 필요합니다.'
  $('#discussion-note').textContent = connected ? '저장하면 교사가 토의 기록을 확인할 수 있어요.' : offlineHint
  $('#submission-note').textContent = connected
    ? classCode && !classProfile?.team
      ? '모둠 편성 후 제출할 수 있어요. 지금은 초안을 작성할 수 있습니다.'
      : '제출하면 교사가 모의실습을 확인할 수 있어요.'
    : offlineHint
  $('#discussion-form button[type="submit"]').textContent = connected ? '토의 기록 저장' : '이 기기에 저장'
  $('#practice-submit').textContent = connected ? '모의실습 제출' : '이 기기에 저장'
  $('#handoff-submit').textContent = connected ? '교사 질문 보내기' : '질문을 이 기기에 저장'
  $('#api-status').textContent = tutorReady() ? 'AI 튜터 연결 가능' : '예시 대화 이용 가능'
  renderRecords()
}

async function refreshClassProfile(showToast = false) {
  const { user, classCode } = session()
  if (!classCode || !serverConnected()) return
  const btn = $('#refresh-team')
  btn.disabled = true
  try {
    const profile = await apiRequest('class-profile')
    if (session().user?.uid !== user.uid) return
    classProfile = profile
    updateUiForSession()
    if (showToast) notify(profile.team || '아직 교사가 모둠을 편성하지 않았어요.')
  } catch (error) {
    if (session().user?.uid === user.uid && showToast) notify(error.message)
  } finally {
    btn.disabled = false
  }
}

$('#refresh-team').addEventListener('click', () => refreshClassProfile(true))

watchSession((user, role) => {
  const uid = role ? user?.uid : undefined
  if (activeUid !== uid) {
    activeUid = uid
    classProfile = null
    tutorConnection = null
    tutorConnectionRequestId++
    storageKey = uid ? `health-quest-classroom-v1:${uid}` : undefined
    localState = loadLocal(storageKey)
    currentCase = cases[localState.case] ? localState.case : 'school'
    updateCase()
    $('#group').value = typeof localState.group === 'string' ? localState.group : ''
    $('#disease').value = diseases.some((item) => item.id === localState.disease) ? localState.disease : 'flu'
    updateDisease()
    for (const field of document.querySelectorAll('[data-draft]')) {
      field.value = typeof localState.drafts[field.id] === 'string' ? localState.drafts[field.id] : ''
    }
    serverRecords = []
    chat.clear()
  }

  const wasOpen = !classroomShell.hidden
  classroomShell.hidden = !uid
  accessScreen.hidden = Boolean(uid)
  if (role !== 'teacher' && tutorDialog.open) tutorDialog.close()
  approvalNotice.hidden = !user || Boolean(role)
  approvalNotice.textContent = approvalNotice.hidden
    ? ''
    : `교사가 수업 계정을 승인하면 입장할 수 있어요. 승인 요청용 UID: ${user.uid}`
  updateUiForSession()

  if (uid && !wasOpen) {
    codeLoginForm.reset()
    activateView('learn')
    if (storageCorrupted) {
      storageCorrupted = false
      notify('저장된 초안을 읽지 못했습니다. 이 기기 저장소를 확인해 주세요.')
    }
  } else if (!uid && wasOpen) {
    media.stopVideo()
    updateAccessMode()
    $('#access-title').focus()
    window.scrollTo({ top: 0 })
  }

  if (uid) {
    if (!classProfile) refreshClassProfile()
    void refreshTutorConnection()
    if (!$('#view-records').hidden) loadServerRecords()
  }
})

fetch('/api/status', { signal: AbortSignal.timeout(6000) })
  .then((res) => (res.ok ? res.json() : null))
  .then((status) => {
    if (typeof status?.firebase === 'boolean') {
      serverStatus = status
      updateUiForSession()
      if (!classProfile) refreshClassProfile()
      if (serverConnected()) {
        void refreshTutorConnection()
        if (!$('#view-records').hidden) loadServerRecords()
      }
    }
  })
  .catch(() => {})
