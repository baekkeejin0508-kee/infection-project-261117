import './style.css'
import { diseases, resources, cases, SAMPLE_REPLY } from './data.js'
import { apiRequest, firebaseConfigured, login, logout, session, watchSession } from './session.js'
import { db, isAdminUid } from './firebaseConfig.js'
import { collection, addDoc, serverTimestamp } from 'firebase/firestore'
import { initChat } from './chat.js'
import { initLearningMedia } from './learning-media.js'
import { initInteractions } from './interactions.js'

const $ = (selector) => document.querySelector(selector)
const demoBanner = $('#connection-banner').textContent
const practiceFields = [
  ['가상 상황과 탐구질문', 'practice-situation'],
  ['원인 병원체와 전파 경로', 'practice-cause'],
  ['주요 증상과 구분할 단서', 'practice-symptoms'],
  ['우선순위에 따른 간호·예방 활동', 'practice-care'],
  ['교과서·공식 자료 근거와 평가 방법', 'practice-evidence'],
]
initInteractions()

const storageKey = 'health-quest-classroom-v1'
let state = { drafts: {}, records: [], disease: 'flu', group: '' }
let remoteRecords = []
let currentCase = 'school'
let toastTimer
let storageError = false

try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || 'null')
  if (saved && saved.drafts && typeof saved.drafts === 'object' && Array.isArray(saved.records)) {
    state = saved
    state.records = state.records.filter((item) => item && typeof item.id === 'string' && typeof item.createdAt === 'string' && Number.isFinite(Date.parse(item.createdAt)))
  }
} catch { storageError = true }
if (cases[state.case]) currentCase = state.case

function notify(message) {
  $('#toast').textContent = message
  $('#toast').hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { $('#toast').hidden = true }, 9000)
}
function persist() {
  try { localStorage.setItem(storageKey, JSON.stringify(state)); return true }
  catch { notify('이 기기에 저장할 수 없습니다. 창을 닫기 전에 활동지를 내려받아 주세요.'); return false }
}
function node(tag, content, className) {
  const element = document.createElement(tag)
  if (content !== undefined) element.textContent = content
  if (className) element.className = className
  return element
}
function link(title, url) {
  const anchor = node('a', title, 'text-link')
  anchor.href = url
  anchor.target = '_blank'
  anchor.rel = 'noopener noreferrer'
  return anchor
}
const topic = () => diseases.find((item) => item.id === $('#disease').value) || diseases[0]
const context = () => ({
  disease: topic().name,
  group: $('#group').value.trim(),
  context: ['discussion-observation', 'discussion-plan', 'discussion-question'].map((id) => $(`#${id}`).value).join('\n').slice(0, 6000),
})
const labels = {
  learn: ['보고, 질문하고, 함께 알아가요.', '원인에서 예방까지, 감염병을 이해하는 탐구를 시작해 보세요.'],
  compare: ['비슷한 증상 속, 다른 단서 찾기.', '눈에 보이는 단서를 비교하고, 더 확인해야 할 정보를 생각해 보세요.'],
  discuss: ['함께 생각하면, 예방이 보여요.', '집단의 상황을 살피고 교과서와 실제 자료를 근거로 토의해 보세요.'],
  tutor: ['좋은 질문이, 이해를 깊게 해요.', '나의 생각을 먼저 설명하고, 수업자료를 바탕으로 질문을 이어가세요.'],
  practice: ['배운 것을, 우리의 상황으로.', '원인·증상·간호와 예방을 연결한 가상 모의실습을 만들어 보세요.'],
  records: ['탐구의 과정이, 배움의 기록으로.', '질문, 토의, 모의실습과 교사 피드백을 한곳에서 확인해요.']
}

function navigate(view) {
  if (view !== 'learn') learningMedia.stopVideo()
  for (const element of document.querySelectorAll('.view')) element.hidden = element.id !== `view-${view}`
  for (const button of document.querySelectorAll('[data-view]')) {
    if (button.dataset.view === view) button.setAttribute('aria-current', 'page')
    else button.removeAttribute('aria-current')
  }
  $('#page-title').textContent = labels[view][0]
  $('#page-description').textContent = labels[view][1]
  if (view === 'records') refreshRecords()
  $('#workspace').focus({ preventScroll: true })
  window.scrollTo({ top: 0 })
}
for (const button of document.querySelectorAll('[data-view], [data-go]')) button.addEventListener('click', () => navigate(button.dataset.view || button.dataset.go))

for (const selector of ['#disease', '#compare-disease']) {
  for (const group of new Set(diseases.map((item) => item.group))) {
    const options = node('optgroup')
    options.label = group
    for (const disease of diseases.filter((item) => item.group === group)) {
      const option = node('option', disease.name)
      option.value = disease.id
      options.append(option)
    }
    $(selector).append(options)
  }
}
for (const disease of diseases) {
  const button = node('button', undefined, 'disease-card')
  button.type = 'button'
  button.dataset.disease = disease.id
  button.append(node('span', `${disease.type} · 제${disease.grade}급`, 'pill'), node('h3', disease.name), node('p', disease.summary), node('span', disease.english + ' ↗', 'card-foot'))
  button.addEventListener('click', () => { $('#disease').value = disease.id; updateTopic() })
  $('#disease-cards').append(button)
}
$('#disease').value = diseases.some((item) => item.id === state.disease) ? state.disease : 'flu'
$('#compare-disease').value = 'pertussis'
$('#group').value = typeof state.group === 'string' ? state.group : ''
for (const resource of resources) {
  const card = node('article', undefined, 'resource-card card')
  card.append(node('span', `${resource.org} / ${resource.type}`, 'eyebrow'), node('h3', resource.title), node('p', resource.description), link('자료 열기 ↗', resource.url))
  $('#resource-cards').append(card)
}

const learningMedia = initLearningMedia()

function renderComparison() {
  const first = topic()
  const second = diseases.find((item) => item.id === $('#compare-disease').value)
  $('#map-title').textContent = `${first.name} · 관찰할 증상`
  $('#symptom-tags').replaceChildren(...first.symptoms.map((symptom) => node('span', symptom, 'pill')))
  $('#symptom-points').replaceChildren()
  const locations = []
  if (first.symptoms.some((item) => ['발열', '결막염', '콧물'].includes(item))) locations.push([120, 40])
  if (first.symptoms.includes('기침')) locations.push([120, 117])
  if (first.symptoms.some((item) => ['발진', '물집', '가려움'].includes(item))) locations.push([106, 155], [137, 177], [99, 207])
  if (first.symptoms.includes('근육통')) locations.push([91, 275], [150, 199])
  if (first.symptoms.includes('기침 후 구토')) locations.push([120, 182])
  if (first.symptoms.some((item) => ['복통', '구토', '설사'].includes(item))) locations.push([120, 185])
  if (first.symptoms.some((item) => ['귀밑샘 부종', '씹을 때 통증'].includes(item))) locations.push([98, 64], [142, 64])
  if (first.symptoms.some((item) => ['입안 통증', '딸기혀', '인후통'].includes(item))) locations.push([120, 67])
  if (first.symptoms.includes('손발 발진')) locations.push([58, 209], [182, 209], [101, 328], [139, 328])
  if (first.symptoms.includes('황달')) locations.push([110, 43], [130, 43])
  for (const [x, y] of locations) {
    const point = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
    point.setAttribute('cx', x)
    point.setAttribute('cy', y)
    point.setAttribute('r', 7)
    $('#symptom-points').append(point)
  }
  $('#compare-first').textContent = first.name
  $('#compare-second').textContent = second.name
  $('#comparison-body').replaceChildren()
  for (const [label, key] of [['원인 병원체', 'pathogen'], ['대표 증상', 'symptoms'], ['구분할 관찰 단서', 'clue'], ['전파 경로', 'transmission'], ['예방·보고', 'prevention']]) {
    const row = node('tr')
    const heading = node('th', label)
    heading.scope = 'row'
    row.append(heading, node('td', Array.isArray(first[key]) ? first[key].join(', ') : first[key]), node('td', Array.isArray(second[key]) ? second[key].join(', ') : second[key]))
    $('#comparison-body').append(row)
  }
  const row = node('tr')
  const heading = node('th', '확인한 공식 자료')
  heading.scope = 'row'
  row.append(heading)
  for (const item of [first, second]) { const cell = node('td'); cell.append(link('질병관리청 ↗', item.source)); row.append(cell) }
  $('#comparison-body').append(row)
}

function updateTopic() {
  const item = topic()
  state.disease = item.id
  persist()
  $('#topic-type').textContent = `${item.english} / ${item.type}`
  $('#topic-law').textContent = `제${item.grade}급 · 법정 분류 원문 ↗`
  $('#topic-pathogen').textContent = item.pathogen
  $('#topic-summary').textContent = item.summary
  $('#topic-source').href = item.source
  $('#topic-question').textContent = item.question
  learningMedia.update(item)
  for (const card of document.querySelectorAll('[data-disease]')) card.setAttribute('aria-pressed', String(card.dataset.disease === item.id))
  if ($('#compare-disease').value === item.id) $('#compare-disease').value = diseases.find((entry) => entry.id !== item.id).id
  renderComparison()
}
$('#disease').addEventListener('change', updateTopic)
$('#compare-disease').addEventListener('change', renderComparison)
$('#group').addEventListener('input', () => { state.group = $('#group').value; persist() })
updateTopic()

function updateCase() {
  const item = cases[currentCase]
  $('#case-title').textContent = item.title
  $('#case-scenario').textContent = item.scenario
  $('#case-prompt').textContent = item.prompt
  for (const button of document.querySelectorAll('[data-case]')) button.setAttribute('aria-pressed', String(button.dataset.case === currentCase))
}
for (const button of document.querySelectorAll('[data-case]')) button.addEventListener('click', () => { currentCase = button.dataset.case; state.case = currentCase; persist(); updateCase() })
updateCase()
for (const input of document.querySelectorAll('[data-draft]')) {
  input.value = typeof state.drafts[input.id] === 'string' ? state.drafts[input.id] : ''
  input.addEventListener('input', () => { state.drafts[input.id] = input.value; persist() })
}

const chat = initChat({
  request: apiRequest,
  getContext: context,
  async onRecord(result) {
    notify(result.saved ? '질문과 답변을 학습 기록에 저장했습니다. 교사가 확인할 수 있어요.' : result.warning)
    // Directly save tutor interaction to Firestore if logged in
    const user = session().user
    if (user && db) {
      try {
        await addDoc(collection(db, 'studentActivities'), {
          userId: user.uid,
          userName: user.displayName || user.email?.split('@')[0] || '학생',
          userEmail: user.email,
          disease: context().disease,
          group: context().group,
          kind: 'question',
          question: result.question,
          answer: result.answer,
          sources: result.sources || [],
          status: 'Firebase 저장 완료',
          createdAt: serverTimestamp(),
        })
      } catch (e) {
        console.warn('Tutor question Firestore log note:', e)
      }
    }
  }
})

function ask(question) { navigate('tutor'); $('#message').value = question; $('#message').focus() }
$('#topic-question').addEventListener('click', () => ask(topic().question))
$('#compare-question').addEventListener('click', () => ask(`${topic().name}와 ${diseases.find((item) => item.id === $('#compare-disease').value).name}의 비슷한 증상과 구분할 관찰 단서는 무엇인가요?`))
$('#discussion-to-tutor').addEventListener('click', () => ask($('#discussion-question').value.trim() || `${topic().name} 예방 계획을 세우기 전에 어떤 근거를 확인해야 할까요?`))
$('#demo-reply').addEventListener('click', () => chat.showSample(SAMPLE_REPLY))

async function saveActivity(event, kind, content) {
  event.preventDefault()
  const button = event.currentTarget.querySelector('[type="submit"]')
  if (button.disabled) return
  button.disabled = true

  try {
    const user = session().user
    if (user && db) {
      // Direct Firestore studentActivities write
      const activityData = {
        userId: user.uid,
        userName: user.displayName || user.email?.split('@')[0] || '학생',
        userEmail: user.email,
        disease: topic().name,
        group: context().group,
        kind,
        content,
        status: 'Firebase 전송 완료',
        createdAt: serverTimestamp(),
      }

      await addDoc(collection(db, 'studentActivities'), activityData)

      // Also trigger backend api if netlify serverless function is running
      try {
        await apiRequest('records', { method: 'POST', body: { kind, content, ...context() } })
      } catch {
        // Safe to ignore if using client Firestore
      }

      notify(kind === 'submission'
        ? '모의실습이 Firebase에 정상 제출되었습니다! 교사가 모니터링에서 확인할 수 있습니다.'
        : '교사에게 전달할 탐구 기록을 Firebase에 저장했습니다.')
    } else {
      // Device-only fallback
      if (state.records.length >= 100) throw new Error('이 기기의 기록이 100개입니다. 기록을 내려받고 기기 기록을 지운 뒤 다시 저장해 주세요.')
      const record = {
        id: crypto.randomUUID(),
        kind,
        content,
        disease: topic().name,
        group: context().group,
        createdAt: new Date().toISOString(),
        status: '이 기기 저장 · 교사 전송 안 됨',
      }
      state.records.push(record)
      if (!persist()) { state.records.pop(); return }
      notify('체험 기록을 이 기기에 저장했습니다. 교사에게 전송하거나 제출한 기록은 아닙니다.')
    }
    renderRecords()
  } catch (error) {
    notify(error.message)
  } finally {
    button.disabled = false
  }
}

$('#discussion-form').addEventListener('submit', (event) => saveActivity(event, 'discussion', `상황: ${cases[currentCase].title}\n${cases[currentCase].scenario}\n\n관찰과 확인할 정보\n${$('#discussion-observation').value}\n\n예방 계획과 이유\n${$('#discussion-plan').value}\n\n남은 질문\n${$('#discussion-question').value}`))
$('#handoff-form').addEventListener('submit', (event) => saveActivity(event, 'handoff', `질문\n${$('#handoff-question').value}\n\n이전 튜터 대화\n${chat.getTranscript().slice(-8000)}`))

function practiceDraft() {
  return {
    disease: topic().name,
    group: $('#group').value.trim(),
    sections: practiceFields.map(([label, id]) => ({ label, value: $(`#${id}`).value })),
  }
}
$('#practice-form').addEventListener('submit', (event) => {
  const { disease, group, sections } = practiceDraft()
  const text = ['HEALTH QUEST · 감염병 모의실습', `학습 주제: ${disease}`, `모둠: ${group || '미입력'}`, ...sections.map(({ label, value }) => `${label}\n${value}`)].join('\n\n')
  saveActivity(event, 'submission', text)
})

function download(name, content, type) {
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }))
  const anchor = node('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
$('#download-practice').addEventListener('click', async (event) => {
  const button = event.currentTarget
  const worksheet = practiceDraft()
  button.disabled = true
  try {
    const { createWorksheet } = await import('./worksheet.js')
    download('감염병-모의실습-활동지.docx', await createWorksheet(worksheet))
  } catch {
    notify('활동지를 만들지 못했습니다. 다시 내려받아 주세요.')
  } finally {
    button.disabled = false
  }
})

const kindNames = { question: '보건튜터 질문', discussion: '모둠 토의', handoff: '교사 질문', submission: '모의실습 제출' }
function renderRecords() {
  const isCloud = Boolean(session().user)
  const isTeacher = session().role === 'teacher' || session().isAdmin
  $('#records-title').textContent = isTeacher ? '교사 검토 · 수업 학습 기록' : isCloud ? '나의 수업 학습 기록' : '이 기기의 학습 기록'
  $('#records-description').textContent = isCloud ? '서버 및 Firebase의 최신 기록입니다.' : '체험 기록은 교사에게 전송되지 않습니다. 로그인 후에도 자동 전송되지 않습니다.'
  const list = isCloud ? remoteRecords : state.records
  const filter = $('#record-filter').value
  $('#records-list').replaceChildren()
  const records = list.filter((item) => filter === 'all' || item.kind === filter).slice().sort((a, b) => b.createdAt?.localeCompare ? b.createdAt.localeCompare(a.createdAt) : 0)
  if (!records.length) $('#records-list').append(node('p', '아직 기록이 없어요. 토의나 모의실습 활동을 저장해 보세요.', 'empty-state card'))
  for (const record of records) {
    const article = node('article', undefined, 'record-card card')
    article.append(node('p', `${kindNames[record.kind] || '학습 기록'} / ${record.disease} / ${record.group || '모둠 미입력'}`, 'eyebrow'), node('p', new Date(record.createdAt).toLocaleString('ko-KR'), 'caption'), node('p', record.content || record.question || '', 'record-content'))
    if (record.answer) article.append(node('p', record.answer, 'record-answer'))
    article.append(node('span', record.status || 'Firebase 전송 완료', 'pill'))
    if (record.sheetStatus) article.append(node('p', `Google Sheets: ${record.sheetStatus}`, 'caption'))
    if (record.sources?.length) article.append(node('p', `검색 근거: ${record.sources.join(', ')}`, 'caption'))
    if (record.teacherReviewNeeded) article.append(node('p', '교사 확인 필요', 'pill'))
    if (record.teacherFeedback) article.append(node('h3', '교사 피드백'), node('p', record.teacherFeedback, 'record-answer'))
    $('#records-list').append(article)
  }
}

async function refreshRecords() {
  const uid = session().user?.uid
  if (!uid) { remoteRecords = []; renderRecords(); return }
  $('#refresh-records').disabled = true
  try {
    const data = await apiRequest('records').catch(() => ({ records: [] }))
    if (session().user?.uid !== uid) return
    remoteRecords = data.records || []
    renderRecords()
  } catch (error) { notify(error.message) }
  finally { $('#refresh-records').disabled = false }
}
$('#record-filter').addEventListener('change', renderRecords)
$('#refresh-records').addEventListener('click', refreshRecords)
$('#download-records').addEventListener('click', () => {
  const cloud = Boolean(session().user)
  download('감염병-학습기록.json', JSON.stringify({ source: cloud ? 'server' : 'this-device-only', records: cloud ? remoteRecords : state.records, tutorTranscript: chat.getTranscript() }, null, 2), 'application/json')
})
$('#clear-local').addEventListener('click', () => {
  if (!window.confirm('이 기기에 저장된 토의·활동지 초안과 체험 기록을 지울까요? 필요한 기록은 먼저 내려받아 주세요.')) return
  try { localStorage.removeItem(storageKey) } catch { notify('기기 기록을 삭제하지 못했습니다. 브라우저 저장소 설정을 확인해 주세요.'); return }
  state = { drafts: {}, records: [], disease: topic().id, group: '' }
  currentCase = 'school'
  updateCase()
  for (const input of document.querySelectorAll('[data-draft], #group')) input.value = ''
  renderRecords()
  notify('이 기기 기록과 초안을 지웠습니다. 클라우드 기록은 유지됩니다.')
})

$('#login').addEventListener('click', async () => {
  $('#login').disabled = true
  try {
    if (session().user) await logout()
    else await login()
  }
  catch {
    notify(firebaseConfigured ? '로그인을 완료하지 못했습니다. 팝업 차단, 승인된 도메인과 Firebase 로그인 설정을 확인해 주세요.' : '로그인 연결 전입니다. 지금은 화면 체험과 이 기기 저장을 이용할 수 있습니다.')
  }
  finally { $('#login').disabled = false }
})

// Watch session and toggle Admin/Teacher link
watchSession((user, role) => {
  remoteRecords = []
  chat.clear()

  $('#login').textContent = user ? '로그아웃' : 'Google 로그인'
  const isTeacher = role === 'teacher' || (user && isAdminUid(user.uid))
  $('#session-label').textContent = user ? (isTeacher ? '교사 (관리자)' : '학생') : '체험 모드'
  
  // Show Teacher Monitor Link ONLY if logged in as admin/teacher UID
  const monitorLink = $('#teacher-monitor-link')
  if (monitorLink) {
    monitorLink.hidden = !isTeacher
  }

  $('#user-uid').hidden = !user
  $('#user-uid').textContent = user ? `로그인 UID: ${user.uid}` : ''
  $('#discussion-note').textContent = user ? '저장한 토의는 교사가 모니터링 화면에서 확인할 수 있습니다.' : '초안은 이 브라우저에 보관됩니다. 교사와 공유하려면 로그인해 주세요.'
  $('#submission-note').textContent = user ? '모의실습 제출 시 Firebase로 전송되어 교사가 실시간으로 확인할 수 있습니다.' : '교사에게 모의실습을 제출하려면 로그인해 주세요.'
  $('#practice-submit').textContent = user ? '모의실습 Firebase 제출' : '이 기기에 저장'
  $('#handoff-submit').textContent = user ? '교사 질문 보내기' : '질문을 이 기기에 저장'
  $('#connection-banner').textContent = isTeacher
    ? '교사 권한으로 접속 중입니다. 오른쪽 위 [교사 모니터링 ↗] 버튼을 통해 학생 활동을 확인하세요.'
    : user
    ? `학생으로 참여 중입니다 (${user.displayName || user.email}). 감염병 탐구 활동이 안전하게 기록됩니다.`
    : demoBanner
  renderRecords()
})

fetch('/api/status', { signal: AbortSignal.timeout(6000) }).then((response) => response.ok ? response.json() : null).then((config) => {
  if (typeof config?.openai !== 'boolean' || $('#api-status').textContent !== '예시 대화 이용 가능') return
  $('#api-status').textContent = config.openai && config.rag && config.firebase && firebaseConfigured ? '로그인 후 보건튜터 이용' : '예시 대화 이용 가능'
}).catch(() => {})
if (storageError) notify('저장된 초안을 읽지 못했습니다. 이 기기 저장소를 확인해 주세요.')
