import { feedbackRecords, isAttachment, isGroup, isPersonal, visibleContent } from './assessment-review.js'
import { formatEvaluationSummary } from './rubric.js'

const AI_PREFIX = '[보건튜터 활동 피드백:v1:'
const TEACHER_PREFIX = '[모둠 제출 검토:v1:'

function cleanText(text) {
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

/**
 * Privacy guard: Digital learning worksheets show ONLY the student's flower alias.
 * Never expose real names, emails, or student ID numbers.
 */
function resolveSafeAlias(records, meta = {}) {
  const fromRecord = records.map((r) => r.studentAlias).find(Boolean)
  if (fromRecord) return fromRecord
  const candidate = String(meta.alias || '').trim()
  if (candidate && !candidate.includes('@') && !/\d{4,}/.test(candidate)) {
    return candidate
  }
  const ownerBased = records.find((r) => /^(hq-code|hq-student):/.test(r.ownerUid || '') && r.userName)?.userName
  if (ownerBased && !ownerBased.includes('@')) return ownerBased
  return '꽃별명 학생'
}

function parseDiscussionSections(content = '') {
  const text = String(content || '').trim()
  if (!text) return []
  const labels = [
    ['상황', /상황:\s*([\s\S]*?)(?=\n\n관찰과 확인할 정보|\n\n예방 계획과 이유|\n\n남은 질문|$)/],
    ['관찰과 확인', /관찰과 확인할 정보\n([\s\S]*?)(?=\n\n예방 계획과 이유|\n\n남은 질문|$)/],
    ['예방·간호 계획', /예방 계획과 이유\n([\s\S]*?)(?=\n\n남은 질문|$)/],
    ['남은 질문', /남은 질문\n([\s\S]*?)$/],
  ]
  const parsed = labels
    .map(([stage, regex]) => {
      const m = text.match(regex)
      return m?.[1]?.trim() ? { stage, detail: m[1].trim() } : null
    })
    .filter(Boolean)
  return parsed.length ? parsed : [{ stage: '모둠 토의', detail: text }]
}

function parsePracticeSections(content = '') {
  const text = String(content || '').trim()
  if (!text) return []
  const headings = [
    '가상 상황과 탐구질문',
    '원인 병원체와 전파 경로',
    '주요 증상과 구분할 단서',
    '우선순위에 따른 간호·예방 활동',
    '교과서·공식 자료 근거와 평가 방법',
  ]
  const found = []
  for (let i = 0; i < headings.length; i++) {
    const start = text.indexOf(headings[i])
    if (start < 0) continue
    const contentStart = start + headings[i].length
    let end = text.length
    for (let j = i + 1; j < headings.length; j++) {
      const nextIdx = text.indexOf(headings[j], contentStart)
      if (nextIdx >= 0) {
        end = nextIdx
        break
      }
    }
    const value = text.slice(contentStart, end).trim()
    found.push({ label: headings[i], value: value || '미작성' })
  }
  return found.length ? found : [{ label: '모의실습 내용', value: text }]
}

export function buildStudentPortfolio(records, meta = {}) {
  const sorted = [...records].sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')))
  const first = sorted.at(-1) || {}
  const alias = resolveSafeAlias(sorted, meta)
  const grade = meta.grade ?? first.grade
  const classNumber = meta.classNumber ?? first.classNumber
  const group = meta.group || sorted.map((r) => r.group).filter(Boolean).at(-1) || ''
  const diseases = [...new Set(sorted.map((r) => r.disease).filter(Boolean))]
  const diseaseLabel = meta.disease || diseases.join(', ') || '감염병 탐구'
  const classTag = classNumber ? `${grade ?? 2}학년 ${classNumber}반` : ''

  const chatQuestions = sorted.filter((r) => r.kind === 'question' && !r.question?.startsWith(AI_PREFIX))
  const aiFeedbacks = sorted.filter((r) => r.kind === 'question' && r.question?.startsWith(AI_PREFIX) && r.answer)
  const discussions = sorted.filter((r) => r.kind === 'discussion')
  const submissions = sorted.filter(isGroup)
  const storybooks = sorted.filter((r) => r.kind === 'storybook')
  const latestStorybook = storybooks.at(-1) || null
  const storybookAttemptCount = latestStorybook ? Math.max(storybooks.length, Number(latestStorybook.attemptNumber || 1)) : 0
  const quizRecords = sorted.filter((r) => r.kind === 'quiz')
  const latestQuiz = quizRecords.at(-1) || null
  const growthRecords = sorted.filter(isPersonal)

  const teacherEvaluations = sorted
    .filter((r) => r.teacherEvaluation && typeof r.teacherEvaluation.score === 'number')
    .map((r) => ({
      label: isGroup(r) ? '모둠 교사 평가' : '개인 교사 평가',
      disease: r.disease || '',
      group: r.group || '',
      evaluation: r.teacherEvaluation,
      feedback: cleanText(r.teacherFeedback || ''),
    }))

  const teacherReplies = sorted
    .filter((r) => r.teacherFeedback && !r.teacherEvaluation)
    .map((r) => ({
      label: isPersonal(r)
        ? '개인 성장기록 교사 피드백'
        : r.content?.startsWith(TEACHER_PREFIX) || isGroup(r)
          ? '모둠 제출 교사 피드백'
          : '교사 질문 답변',
      disease: r.disease || '',
      feedback: cleanText(r.teacherFeedback),
      reviewedAt: r.reviewedAt || r.createdAt || '',
    }))

  const submissionIds = new Set(submissions.map((r) => r.id))
  const growthIds = new Set(growthRecords.map((r) => r.id))
  const practiceAiFeedback = submissions.length
    ? cleanText(
      aiFeedbacks.find((r) => r.question?.startsWith(`${AI_PREFIX}${submissions.at(-1).id}]`))?.answer
      || [...aiFeedbacks].reverse().find((r) => [...submissionIds].some((sid) => r.question?.startsWith(`${AI_PREFIX}${sid}]`)))?.answer
      || '',
    )
    : ''
  const growthAiFeedback = growthRecords.length
    ? cleanText(
      aiFeedbacks.find((r) => r.question?.startsWith(`${AI_PREFIX}${growthRecords.at(-1).id}]`))?.answer
      || [...aiFeedbacks].reverse().find((r) => [...growthIds].some((gid) => r.question?.startsWith(`${AI_PREFIX}${gid}]`)))?.answer
      || '',
    )
    : ''

  return {
    alias,
    classTag,
    group,
    disease: diseaseLabel,
    identityLine: [classTag, group, `[감염병 탐구] ${diseaseLabel}`].filter(Boolean).join(' · '),
    chatQuestions,
    aiFeedbacks,
    discussions,
    submissions,
    latestStorybook,
    storybookAttemptCount,
    latestQuiz,
    growthRecords,
    teacherEvaluations,
    teacherReplies,
    practiceAiFeedback,
    growthAiFeedback,
    draftPractice: meta.draftPractice || null,
    allRecords: sorted,
  }
}

export function portfolioToPdfDocument(portfolio) {
  const { alias, classTag, group, disease } = portfolio
  const activityLabel = (record, label) => [label, record.disease || disease].filter(Boolean).join(' · ')
  const activityRows = []

  for (const item of portfolio.discussions) {
    activityRows.push({
      label: activityLabel(item, '모둠 토의'),
      rows: parseDiscussionSections(item.content).map(({ stage, detail }) => ({ label: stage, value: detail })),
    })
  }

  for (const item of portfolio.submissions) {
    const feedback = cleanText(feedbackRecords(item, portfolio.allRecords).ai?.answer)
    activityRows.push({
      label: activityLabel(item, '모의상황실습 제출'),
      rows: [
        ...parsePracticeSections(item.content),
        { label: '모의실습 AI 피드백', value: feedback || '보건 튜터 피드백 대기' },
      ],
    })
  }

  const draft = portfolio.draftPractice
  const draftRows = (draft?.sections || [])
    .map(({ label, value }) => ({ label, value: String(value || '').trim() }))
    .filter(({ value }) => value)
  const matchingSubmission = portfolio.submissions.some((item) =>
    item.disease === draft?.disease && draftRows.every(({ label, value }) =>
      parsePracticeSections(item.content).some((field) => field.label === label && field.value === value),
    ),
  )
  if (draftRows.length && !matchingSubmission) {
    activityRows.push({ label: activityLabel(draft, '모의상황실습 작성 중'), rows: draftRows })
  }

  if (portfolio.latestStorybook) {
    activityRows.push({
      label: activityLabel(portfolio.latestStorybook, ''),
      rows: [{
        label: '전자책 시나리오 (' + portfolio.storybookAttemptCount + '/3회 제출 · 최종본)',
        value: cleanText(portfolio.latestStorybook.content),
      }],
    })
  }
  if (portfolio.latestQuiz) {
    activityRows.push({
      label: activityLabel(portfolio.latestQuiz, ''),
      rows: [{ label: '퀴즈 퀘스트 성취', value: cleanText(portfolio.latestQuiz.content) }],
    })
  }

  const teacherRows = portfolio.teacherEvaluations.map(({ label, disease: unit, evaluation, feedback }) => {
    const lines = [formatEvaluationSummary(evaluation)]
    for (const item of evaluation.rubric || []) {
      lines.push(item.criterion + ': ' + item.score + '/' + item.max + '점')
    }
    if (feedback) lines.push(feedback)
    return { label: activityLabel({ disease: unit }, label), value: lines.join('\n') }
  })
  for (const reply of portfolio.teacherReplies) {
    teacherRows.push({ label: activityLabel(reply, reply.label), value: reply.feedback })
  }

  return {
    presentation: 'portfolio',
    title: 'HEALTH QUEST — 디지털 학습 결과지',
    identity: ['꽃별명: ' + alias, portfolio.identityLine].filter(Boolean).join(' · '),
    metadata: [
      { label: '꽃별명', value: alias },
      { label: '학급과 단원', value: [classTag, group, disease].filter(Boolean).join(' · ') },
    ],
    sections: [
      {
        title: '나의 단원 질문과 AI 튜터 피드백',
        empty: '아직 보건 튜터 질문 기록이 없습니다.',
        entries: portfolio.chatQuestions.map((item, index) => ({
          label: activityLabel(item, '질문 ' + (index + 1)),
          rows: [
            { label: '나의 질문', value: item.question || '-' },
            { label: 'AI 튜터 피드백', value: cleanText(item.answer) || '답변 대기' },
          ],
        })),
      },
      {
        title: '모의상황실습과 모둠 활동',
        empty: '저장된 모의상황실습과 모둠 활동이 없습니다.',
        entries: activityRows,
      },
      {
        title: '담당 교사 피드백',
        empty: '담당 교사 평가 및 피드백 대기 중입니다.',
        tone: 'teacher',
        entries: teacherRows.length ? [{ rows: teacherRows }] : [],
      },
      {
        title: '학생 성장기록',
        empty: '작성된 개인 성장기록이 없습니다.',
        entries: portfolio.growthRecords.map((item) => {
          const ai = cleanText(feedbackRecords(item, portfolio.allRecords).ai?.answer)
          const date = item.createdAt?.slice(0, 10)
          return {
            label: [item.disease || disease, date].filter(Boolean).join(' · '),
            rows: [
              { label: '성장기록', value: visibleContent(item) || '미작성' },
              ...(ai ? [{ label: '성장기록 AI 피드백', value: ai }] : []),
            ],
          }
        }),
      },
    ],
  }
}

export function renderDigitalReportPaper(portfolio) {
  const { title, metadata, sections } = portfolioToPdfDocument(portfolio)
  const paper = el('article', undefined, 'digital-report-paper')
  paper.append(el('h3', title, 'report-title'))

  const identity = el('dl', undefined, 'report-id-grid')
  for (const { label, value } of metadata) {
    const cell = el('div')
    cell.append(el('dt', label), el('dd', value))
    identity.append(cell)
  }
  paper.append(identity)

  for (const { title: heading, empty, entries, tone } of sections) {
    const section = el('section', undefined, 'report-section')
    section.append(el('h4', heading, 'report-section-title'))
    const block = el('div', undefined, tone === 'teacher' ? 'report-block teacher-box' : 'report-block')
    if (!entries.length) block.append(el('p', empty, 'report-empty'))
    for (const { label, rows } of entries) {
      const entry = el('div', undefined, 'report-entry')
      if (label) entry.append(el('h5', label, 'report-entry-title'))
      for (const row of rows) {
        const field = el('div', undefined, 'report-field-item')
        field.append(el('h6', row.label), el('p', row.value))
        entry.append(field)
      }
      block.append(entry)
    }
    section.append(block)
    paper.append(section)
  }
  return paper
}

export async function downloadPortfolioPdf(portfolio, notify) {
  try {
    const { createLearningPdf } = await import('./practice-pdf.js')
    const pdf = await createLearningPdf(portfolioToPdfDocument(portfolio))
    const safeName = `${portfolio.alias}_${portfolio.disease}_디지털학습결과지.pdf`.replace(/[\\/:*?"<>|]/g, '_')
    pdf.save(safeName)
  } catch {
    notify?.('PDF 저장에 실패했습니다. 인쇄 메뉴에서 PDF로 저장할 수 있습니다.')
  }
}

export function downloadPortfolioExcelCsv(portfolio) {
  const rows = [
    ['구분', '일시', '꽃별명', '감염병', '모둠', '작성 내용', 'AI 튜터 / 교사 피드백', '교사 평가 점수'],
  ]
  for (const r of portfolio.allRecords) {
    if (isAttachment(r)) continue
    const kindName = isPersonal(r)
      ? '개인 성장기록'
      : isGroup(r)
        ? '모의실습 제출'
        : r.kind === 'question'
          ? '보건튜터 질문'
          : r.kind === 'discussion'
            ? '모둠 토의'
            : '교사 질문'
    rows.push([
      kindName,
      r.createdAt ? new Date(r.createdAt).toLocaleString('ko-KR') : '',
      portfolio.alias,
      r.disease || '',
      r.group || '',
      visibleContent(r) || r.question || '',
      cleanText(r.answer || r.teacherFeedback || ''),
      r.teacherEvaluation ? formatEvaluationSummary(r.teacherEvaluation) : '',
    ])
  }
  const csv = '\uFEFF' + rows
    .map((cols) => cols.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\r\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${portfolio.alias}_${portfolio.disease}_학습활동지.csv`.replace(/[\\/:*?"<>|]/g, '_')
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function printDigitalPortfolio(portfolio, notify) {
  let sheet = document.querySelector('#digital-print-sheet')
  if (!sheet) {
    sheet = el('section')
    sheet.id = 'digital-print-sheet'
    document.body.append(sheet)
  }
  sheet.replaceChildren(renderDigitalReportPaper(portfolio))
  const cleanup = () => {
    window.removeEventListener('afterprint', cleanup)
    delete document.body.dataset.printDigital
    sheet.hidden = true
    sheet.replaceChildren()
  }
  sheet.hidden = false
  document.body.dataset.printDigital = ''
  window.addEventListener('afterprint', cleanup, { once: true })
  try {
    window.print()
  } catch {
    cleanup()
    notify?.('인쇄 창을 열지 못했습니다.')
  }
}

function portfolioSignature(portfolio) {
  return JSON.stringify(portfolioToPdfDocument(portfolio))
}

export function openDigitalReportModal(initialPortfolio, notify, { initialMode = 'paper', refreshPortfolio } = {}) {
  let currentPortfolio = initialPortfolio
  let lastSignature = portfolioSignature(initialPortfolio)
  let activeMode = initialMode
  let pdfBlobUrl = ''
  let pdfGeneration = 0
  let syncTimer = null
  let syncInFlight = false

  const dialog = el('dialog', undefined, 'digital-report-dialog')
  const titleId = 'digital-report-dialog-title'
  dialog.setAttribute('aria-labelledby', titleId)

  const bar = el('div', undefined, 'digital-report-bar')
  const title = el('h2', '디지털 학습 결과지')
  title.id = titleId
  const barRight = el('div', undefined, 'digital-report-bar-controls')

  const syncStatus = typeof refreshPortfolio === 'function'
    ? el('button', '실시간 자동 반영 ↻', 'report-sync-pill report-sync-btn')
    : null
  if (syncStatus) {
    syncStatus.type = 'button'
    syncStatus.title = '클릭하면 최신 서버 활동 기록과 피드백을 즉시 다시 불러옵니다.'
    syncStatus.addEventListener('click', () => void runSync(true))
  }

  const paperTab = el('button', '결과지 보기', 'report-mode-btn')
  paperTab.type = 'button'
  const pdfTab = el('button', 'PDF 미리보기', 'report-mode-btn')
  pdfTab.type = 'button'

  const closeBtn = el('button', '×', 'digital-report-close')
  closeBtn.type = 'button'
  closeBtn.setAttribute('aria-label', '닫기')
  closeBtn.addEventListener('click', () => dialog.close())

  if (syncStatus) barRight.append(syncStatus)
  barRight.append(paperTab, pdfTab, closeBtn)
  bar.append(title, barRight)

  const scroll = el('div', undefined, 'digital-report-scroll')
  const paperHost = el('div')
  const pdfHost = el('div', undefined, 'pdf-preview-host')
  pdfHost.hidden = true
  scroll.append(paperHost, pdfHost)

  function revokePdf() {
    if (pdfBlobUrl) {
      URL.revokeObjectURL(pdfBlobUrl)
      pdfBlobUrl = ''
    }
  }

  function renderPaper() {
    paperHost.replaceChildren(renderDigitalReportPaper(currentPortfolio))
  }

  async function renderPdfPreview() {
    const generation = ++pdfGeneration
    const report = portfolioToPdfDocument(currentPortfolio)
    const isActive = () => generation === pdfGeneration && dialog.open && activeMode === 'pdf'
    pdfHost.replaceChildren(el('p', 'PDF 문서를 생성하고 있습니다…', 'pdf-loading-msg'))
    try {
      const { createLearningPdf } = await import('./practice-pdf.js')
      const pdf = await createLearningPdf(report)
      if (!isActive()) return
      revokePdf()
      pdfBlobUrl = URL.createObjectURL(pdf.output('blob'))
      const frame = document.createElement('iframe')
      frame.src = pdfBlobUrl
      frame.title = '디지털 학습 결과지 PDF 미리보기'
      frame.className = 'pdf-preview-frame'
      const mobileHint = el('p', '모바일 브라우저에서 PDF 미리보기가 보이지 않으면 아래 PDF 파일 저장 또는 인쇄 버튼을 눌러 주세요.', 'pdf-mobile-hint')
      pdfHost.replaceChildren(frame, mobileHint)
    } catch {
      if (!isActive()) return
      pdfHost.replaceChildren(el('p', 'PDF 미리보기를 불러오지 못했습니다. 아래 인쇄 / PDF 저장 버튼을 이용해 주세요.', 'pdf-loading-msg'))
    }
  }

  function setMode(mode) {
    activeMode = mode
    paperTab.setAttribute('aria-pressed', String(mode === 'paper'))
    pdfTab.setAttribute('aria-pressed', String(mode === 'pdf'))
    paperHost.hidden = mode !== 'paper'
    pdfHost.hidden = mode !== 'pdf'
    if (mode === 'paper') {
      pdfGeneration++
      revokePdf()
      pdfHost.replaceChildren()
      renderPaper()
    } else void renderPdfPreview()
  }

  async function runSync(manual = false) {
    if (typeof refreshPortfolio !== 'function' || syncInFlight || !dialog.open) return
    syncInFlight = true
    try {
      const fresh = await refreshPortfolio()
      if (!fresh || !dialog.open) return
      const nextSig = portfolioSignature(fresh)
      if (nextSig !== lastSignature) {
        currentPortfolio = fresh
        lastSignature = nextSig
        setMode(activeMode)
        if (syncStatus) {
          syncStatus.textContent = `방금 자동 반영됨 (${new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })})`
        }
        if (manual) notify?.('최신 교사·보건튜터 피드백으로 갱신했습니다.')
      } else if (manual) {
        notify?.('이미 최신 교사·보건튜터 피드백이 반영되어 있습니다.')
      }
    } catch (error) {
      if (manual) notify?.(error.message || '최신 기록을 불러오지 못했습니다.')
    } finally {
      syncInFlight = false
    }
  }

  paperTab.addEventListener('click', () => setMode('paper'))
  pdfTab.addEventListener('click', () => setMode('pdf'))

  const footer = el('div', undefined, 'digital-report-footer')
  const openColorPdfTabBtn = el('button', 'PDF 새 탭 열기', 'button secondary')
  openColorPdfTabBtn.type = 'button'
  openColorPdfTabBtn.addEventListener('click', async () => {
    const tab = window.open('', '_blank')
    if (!tab) {
      notify?.('PDF 탭이 차단되었습니다. PDF 파일 저장 또는 인쇄를 이용해 주세요.')
      return
    }
    tab.opener = null
    openColorPdfTabBtn.disabled = true
    try {
      const { createLearningPdf } = await import('./practice-pdf.js')
      const pdf = await createLearningPdf(portfolioToPdfDocument(currentPortfolio))
      if (tab.closed) return
      const url = URL.createObjectURL(pdf.output('blob'))
      tab.location.replace(url)
      const checkClosed = setInterval(() => {
        if (!tab.closed) return
        clearInterval(checkClosed)
        URL.revokeObjectURL(url)
      }, 1000)
    } catch {
      tab.close()
      notify?.('컬러 PDF 탭을 열지 못했습니다. 옆의 PDF 파일 저장 버튼을 눌러 주세요.')
    } finally {
      openColorPdfTabBtn.disabled = false
    }
  })

  const pdfBtn = el('button', 'PDF 파일 저장', 'button secondary')
  pdfBtn.type = 'button'
  pdfBtn.addEventListener('click', async () => {
    pdfBtn.disabled = true
    try { await downloadPortfolioPdf(currentPortfolio, notify) }
    finally { pdfBtn.disabled = false }
  })

  const printBtn = el('button', '인쇄 / PDF 저장', 'btn-primary-navy report-print-btn')
  printBtn.type = 'button'
  printBtn.addEventListener('click', () => {
    dialog.close()
    printDigitalPortfolio(currentPortfolio, notify)
  })

  footer.append(openColorPdfTabBtn, pdfBtn, printBtn)
  dialog.append(bar, scroll, footer)
  dialog.addEventListener('close', () => {
    if (syncTimer) clearInterval(syncTimer)
    syncTimer = null
    revokePdf()
    dialog.remove()
  }, { once: true })

  document.body.append(dialog)
  dialog.showModal()
  setMode(initialMode)

  // Real-time auto-sync: refresh immediately on open and every 6s while visible
  if (typeof refreshPortfolio === 'function') {
    void runSync(false)
    syncTimer = setInterval(() => {
      if (dialog.open && !document.hidden) void runSync(false)
    }, 6000)
  }
}
