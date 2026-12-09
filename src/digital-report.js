import { isAttachment, isGroup, isPersonal, visibleContent } from './assessment-review.js'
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
  const sections = []

  sections.push({
    title: '1. 나의 질문과 AI 튜터 피드백',
    entries: portfolio.chatQuestions.length
      ? portfolio.chatQuestions.map((item, idx) => ({
        label: `질문 ${idx + 1} (${item.disease || portfolio.disease})`,
        rows: [
          { label: '나의 질문', value: item.question || '-' },
          { label: 'AI 튜터 피드백', value: cleanText(item.answer) || '답변 대기' },
        ],
      }))
      : [],
  })

  sections.push({
    title: '2. 모둠 토의 탐구 기록',
    entries: portfolio.discussions.length
      ? portfolio.discussions.map((item, idx) => ({
        label: `토의 ${idx + 1} (${item.disease || portfolio.disease})`,
        rows: parseDiscussionSections(item.content).map(({ stage, detail }) => ({ label: stage, value: detail })),
      }))
      : [],
  })

  const latestSubmission = portfolio.submissions.at(-1)
  const practiceRows = latestSubmission
    ? parsePracticeSections(latestSubmission.content)
    : portfolio.draftPractice?.sections?.some((s) => s.value.trim())
      ? portfolio.draftPractice.sections.map(({ label, value }) => ({ label, value: value.trim() || '미작성' }))
      : []

  sections.push({
    title: '3. 모의실습 · 전자책 모둠 활동',
    entries: (practiceRows.length || portfolio.latestStorybook)
      ? [{
        label: `${latestSubmission?.disease || portfolio.disease}${portfolio.group ? ` · ${portfolio.group}` : ''}`,
        rows: [
          ...practiceRows,
          ...(practiceRows.length ? [{ label: '모의실습 AI 피드백', value: portfolio.practiceAiFeedback || '보건 튜터 피드백 대기' }] : []),
          ...(portfolio.latestStorybook ? [{
            label: `전자책 (총 ${portfolio.storybookAttemptCount}/3회 · 최종본)`,
            value: cleanText(portfolio.latestStorybook.content),
          }] : []),
          ...(portfolio.latestQuiz ? [{
            label: '퀴즈 퀘스트 성취',
            value: cleanText(portfolio.latestQuiz.content),
          }] : []),
        ],
      }]
      : [],
  })

  const teacherRows = []
  for (const item of portfolio.teacherEvaluations) {
    const ev = item.evaluation
    const lines = [formatEvaluationSummary(ev)]
    if (Array.isArray(ev.rubric) && ev.rubric.length) {
      lines.push(ev.rubric.map((c) => `• ${c.criterion}: ${c.score}/${c.max}점`).join('\n'))
    }
    if (item.feedback) lines.push(item.feedback)
    teacherRows.push({ label: item.label, value: lines.join('\n') })
  }
  for (const reply of portfolio.teacherReplies) {
    teacherRows.push({ label: reply.label, value: reply.feedback })
  }

  sections.push({
    title: '4. 담당 교사 피드백 및 루브릭 평가',
    entries: teacherRows.length ? [{ label: '교사 평가 및 피드백', rows: teacherRows }] : [],
  })

  const latestGrowth = portfolio.growthRecords.at(-1)
  sections.push({
    title: '5. 학생 성장기록',
    entries: latestGrowth
      ? [{
        label: latestGrowth.disease || portfolio.disease,
        rows: [
          { label: '성장기록', value: visibleContent(latestGrowth) || '미작성' },
          ...(portfolio.growthAiFeedback ? [{ label: 'AI 피드백', value: portfolio.growthAiFeedback }] : []),
        ],
      }]
      : [],
  })

  return {
    title: 'HEALTH QUEST — 디지털 학습 결과지',
    identity: `꽃별명: ${portfolio.alias} · ${portfolio.identityLine}`,
    sections,
  }
}

export function renderDigitalReportPaper(portfolio) {
  const paper = el('article', undefined, 'digital-report-paper')
  // Inline color SVG header banner (browsers preserve SVG vector fills in both screen & print!)
  const colorBanner = document.createElement('div')
  colorBanner.className = 'report-color-svg-banner'
  colorBanner.innerHTML = `
    <svg viewBox="0 0 760 54" width="100%" height="54" preserveAspectRatio="none" aria-hidden="true" style="display:block;border-radius:10px;margin-bottom:14px">
      <defs>
        <linearGradient id="hqReportGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#dbeafe"/>
          <stop offset="52%" stop-color="#ede9fe"/>
          <stop offset="100%" stop-color="#fce8e1"/>
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="760" height="54" rx="10" fill="url(#hqReportGrad)"/>
      <rect x="0" y="0" width="8" height="54" rx="4" fill="#1a5ec4"/>
      <text x="24" y="34" font-size="20" font-weight="800" fill="#1c314e">HEALTH QUEST — 디지털 학습 결과지</text>
      <rect x="612" y="13" width="132" height="28" rx="14" fill="#ffffff" stroke="#8eb1d9" stroke-width="1.5"/>
      <text x="678" y="31" text-anchor="middle" font-size="12" font-weight="800" fill="#1a5ec4">컬러 포트폴리오</text>
    </svg>`
  paper.append(colorBanner)

  const idGrid = el('div', undefined, 'report-id-grid')
  const aliasCol = el('div')
  aliasCol.append(el('small', '꽃별명'), el('strong', portfolio.alias))
  const unitCol = el('div')
  unitCol.append(el('small', '학급과 단원'), el('strong', portfolio.identityLine))
  idGrid.append(aliasCol, unitCol)
  paper.append(idGrid)

  // Section 1: Questions & AI Tutor Feedback
  const sec1 = el('section', undefined, 'report-section')
  sec1.append(el('h4', '나의 질문과 AI 튜터 피드백', 'report-section-title'))
  const qBlock = el('div', undefined, 'report-block sky-box')
  if (!portfolio.chatQuestions.length) {
    qBlock.append(el('p', '아직 보건 튜터 질문 기록이 없습니다.', 'muted'))
  } else {
    portfolio.chatQuestions.forEach((item, idx) => {
      const qItem = el('div', undefined, 'report-qa-item')
      qItem.append(el('h4', `질문 ${idx + 1} (${item.disease || ''})`), el('p', item.question || '-'))
      const aItem = el('div', undefined, 'report-qa-item')
      aItem.append(el('h4', `단원 질문 ${idx + 1} AI 피드백`), el('p', cleanText(item.answer) || '답변 대기'))
      qBlock.append(qItem, aItem)
    })
  }
  sec1.append(qBlock)
  paper.append(sec1)

  // Section 2: Group Discussion Stage Table
  const sec2 = el('section', undefined, 'report-section')
  sec2.append(el('h4', '모둠 토의 탐구 기록', 'report-section-title'))
  if (!portfolio.discussions.length) {
    const emptyBlock = el('div', undefined, 'report-block')
    emptyBlock.append(el('p', '저장된 모둠 토의 기록이 없습니다.', 'muted'))
    sec2.append(emptyBlock)
  } else {
    const tableWrap = el('div', undefined, 'table-scroll')
    const table = el('table', undefined, 'report-stage-table')
    const thead = el('thead')
    const headRow = el('tr')
    headRow.append(el('th', '단계'), el('th', '관찰 · 계획 · 근거'))
    thead.append(headRow)
    const tbody = el('tbody')
    for (const disc of portfolio.discussions) {
      for (const { stage, detail } of parseDiscussionSections(disc.content)) {
        const row = el('tr')
        const th = el('th', stage)
        th.scope = 'row'
        row.append(th, el('td', detail))
        tbody.append(row)
      }
    }
    table.append(thead, tbody)
    tableWrap.append(table)
    sec2.append(tableWrap)
  }
  paper.append(sec2)

  // Section 3: Practice Simulation & Group Activity
  const sec3 = el('section', undefined, 'report-section')
  sec3.append(el('h4', '모의실습과 모둠 활동', 'report-section-title'))
  const pBlock = el('div', undefined, 'report-block cream-box')
  const latestPractice = portfolio.submissions.at(-1)
  const practiceFields = latestPractice
    ? parsePracticeSections(latestPractice.content)
    : portfolio.draftPractice?.sections?.some((s) => s.value.trim())
      ? portfolio.draftPractice.sections.map(({ label, value }) => ({ label, value: value.trim() || '미작성' }))
      : []

  if (!practiceFields.length && !portfolio.latestStorybook) {
    pBlock.append(el('p', '제출된 모의실습 활동지가 없습니다.', 'muted'))
  } else {
    for (const { label, value } of practiceFields) {
      const f = el('div', undefined, 'report-field-item')
      f.append(el('h4', label), el('p', value))
      pBlock.append(f)
    }
    if (practiceFields.length) {
      const aiF = el('div', undefined, 'report-field-item')
      aiF.append(el('h4', '모의실습 AI 피드백'), el('p', portfolio.practiceAiFeedback || '보건 튜터 피드백 대기'))
      pBlock.append(aiF)
    }
    if (portfolio.latestStorybook) {
      const sbF = el('div', undefined, 'report-field-item')
      sbF.append(
        el('h4', `전자책 시나리오 (총 ${portfolio.storybookAttemptCount}/3회 제출 · 최종본)`),
        el('p', cleanText(portfolio.latestStorybook.content)),
      )
      pBlock.append(sbF)
    }
  }
  sec3.append(pBlock)
  paper.append(sec3)

  // Section 4: Teacher Feedback & Rubric Score (matches PDF Page 6!)
  const sec4 = el('section', undefined, 'report-section')
  sec4.append(el('h4', '담당 교사 피드백', 'report-section-title'))
  const tBlock = el('div', undefined, 'report-block teacher-box')
  if (!portfolio.teacherEvaluations.length && !portfolio.teacherReplies.length) {
    tBlock.append(el('p', '담당 교사 평가 및 피드백 대기 중입니다.', 'muted'))
  } else {
    for (const item of portfolio.teacherEvaluations) {
      const ev = item.evaluation
      const box = el('div', undefined, 'report-field-item')
      box.append(
        el('h4', item.label),
        el('p', formatEvaluationSummary(ev), 'report-score-line'),
      )
      if (Array.isArray(ev.rubric) && ev.rubric.length) {
        const list = el('ul', undefined, 'report-rubric-list')
        for (const c of ev.rubric) {
          list.append(el('li', `${c.criterion}: ${c.score}/${c.max}점`))
        }
        box.append(list)
      }
      if (item.feedback) box.append(el('p', item.feedback))
      tBlock.append(box)
    }
    for (const reply of portfolio.teacherReplies) {
      const item = el('div', undefined, 'report-field-item')
      item.append(el('h4', reply.label), el('p', reply.feedback))
      tBlock.append(item)
    }
  }
  sec4.append(tBlock)
  paper.append(sec4)

  // Section 5: Student Growth Record
  const sec5 = el('section', undefined, 'report-section')
  sec5.append(el('h4', '학생 성장기록', 'report-section-title'))
  const gBlock = el('div', undefined, 'report-block lavender-box')
  const latestGrowth = portfolio.growthRecords.at(-1)
  if (!latestGrowth) {
    gBlock.append(el('p', '작성된 개인 성장기록이 없습니다.', 'muted'))
  } else {
    const item = el('div', undefined, 'report-field-item')
    item.append(el('h4', '학생 성장기록'), el('p', visibleContent(latestGrowth)))
    gBlock.append(item)
    if (portfolio.growthAiFeedback) {
      const aiG = el('div', undefined, 'report-field-item')
      aiG.append(el('h4', '성장기록 AI 피드백'), el('p', portfolio.growthAiFeedback))
      gBlock.append(aiG)
    }
  }
  sec5.append(gBlock)
  paper.append(sec5)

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
  return JSON.stringify({
    alias: portfolio.alias,
    identityLine: portfolio.identityLine,
    q: portfolio.chatQuestions.map((r) => [r.id, r.question, r.answer]),
    d: portfolio.discussions.map((r) => [r.id, r.content]),
    s: portfolio.submissions.map((r) => [r.id, r.content, r.teacherFeedback, r.teacherEvaluation]),
    g: portfolio.growthRecords.map((r) => [r.id, r.content, r.teacherFeedback]),
    aiP: portfolio.practiceAiFeedback,
    aiG: portfolio.growthAiFeedback,
    te: portfolio.teacherEvaluations,
    tr: portfolio.teacherReplies,
  })
}

export function openDigitalReportModal(initialPortfolio, notify, { initialMode = 'paper', refreshPortfolio } = {}) {
  let currentPortfolio = initialPortfolio
  let lastSignature = portfolioSignature(initialPortfolio)
  let activeMode = initialMode
  let pdfBlobUrl = ''
  let syncTimer = null
  let syncInFlight = false

  const dialog = el('dialog', undefined, 'digital-report-dialog')
  const titleId = 'digital-report-dialog-title'
  dialog.setAttribute('aria-labelledby', titleId)

  const bar = el('div', undefined, 'digital-report-bar')
  const title = el('h2', '디지털 학습 결과지 · 인쇄')
  title.id = titleId
  const barRight = el('div', undefined, 'digital-report-bar-controls')

  const syncStatus = typeof refreshPortfolio === 'function'
    ? el('button', '실시간 자동 반영 ↻', 'report-sync-pill report-sync-btn')
    : null
  if (syncStatus) {
    syncStatus.type = 'button'
    syncStatus.title = '클릭하면 최신 서버 활동 기록과 피드백을 즉시 다시 불러옵니다.'
    syncStatus.addEventListener('click', () => void syncNow(true))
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
    pdfHost.replaceChildren(el('p', 'PDF 문서를 생성하고 있습니다…', 'pdf-loading-msg'))
    try {
      const { createLearningPdf } = await import('./practice-pdf.js')
      const pdf = await createLearningPdf(portfolioToPdfDocument(currentPortfolio))
      revokePdf()
      pdfBlobUrl = URL.createObjectURL(pdf.output('blob'))
      const frame = document.createElement('iframe')
      frame.src = pdfBlobUrl
      frame.title = '디지털 학습 결과지 PDF 미리보기'
      frame.className = 'pdf-preview-frame'
      const mobileHint = el('p', '모바일 브라우저에서 PDF 미리보기가 보이지 않으면 아래 PDF 파일 저장 또는 인쇄 버튼을 눌러 주세요.', 'pdf-mobile-hint')
      pdfHost.replaceChildren(frame, mobileHint)
    } catch {
      pdfHost.replaceChildren(el('p', 'PDF 미리보기를 불러오지 못했습니다. 아래 인쇄 / PDF 저장 버튼을 이용해 주세요.', 'pdf-loading-msg'))
    }
  }

  function setMode(mode) {
    activeMode = mode
    paperTab.setAttribute('aria-pressed', String(mode === 'paper'))
    pdfTab.setAttribute('aria-pressed', String(mode === 'pdf'))
    paperHost.hidden = mode !== 'paper'
    pdfHost.hidden = mode !== 'pdf'
    if (mode === 'paper') renderPaper()
    else void renderPdfPreview()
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
  const colorHint = el('span', '💡 흑백 전용 프린터(Samsung M262x 등)가 선택되어 있으면 인쇄 미리보기가 흑백으로 보입니다. 프린터를 "PDF로 저장" 또는 컬러 프린터로 바꾸거나 "컬러 PDF 바로 저장/열기"를 눌러 주세요!', 'report-color-hint')
  footer.append(colorHint)
  if (typeof refreshPortfolio === 'function') {
    const syncBtn = el('button', '최신 피드백 불러오기 ↻', 'button secondary small')
    syncBtn.type = 'button'
    syncBtn.addEventListener('click', async () => {
      syncBtn.disabled = true
      try { await runSync(true) }
      finally { syncBtn.disabled = false }
    })
    footer.append(syncBtn)
  }

  const openColorPdfTabBtn = el('button', '🎨 새 탭 컬러 PDF 열기·인쇄', 'button btn-coral-action')
  openColorPdfTabBtn.type = 'button'
  openColorPdfTabBtn.addEventListener('click', async () => {
    openColorPdfTabBtn.disabled = true
    try {
      const { createLearningPdf } = await import('./practice-pdf.js')
      const pdf = await createLearningPdf(portfolioToPdfDocument(currentPortfolio))
      const url = URL.createObjectURL(pdf.output('blob'))
      window.open(url, '_blank', 'noopener')
    } catch {
      notify?.('컬러 PDF 탭을 열지 못했습니다. 옆의 PDF 파일 저장 버튼을 눌러 주세요.')
    } finally {
      openColorPdfTabBtn.disabled = false
    }
  })

  const pdfBtn = el('button', '💾 컬러 PDF 파일 저장', 'button secondary')
  pdfBtn.type = 'button'
  pdfBtn.addEventListener('click', async () => {
    pdfBtn.disabled = true
    try { await downloadPortfolioPdf(currentPortfolio, notify) }
    finally { pdfBtn.disabled = false }
  })

  const printBtn = el('button', '🖨️ 바로 인쇄', 'btn-primary-navy')
  printBtn.type = 'button'
  printBtn.addEventListener('click', () => {
    dialog.close()
    setTimeout(() => printDigitalPortfolio(currentPortfolio, notify), 80)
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
