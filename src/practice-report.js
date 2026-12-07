export function setupPracticeReport(readDraft, notify, liveHandlers = {}) {
  const element = (selector) => document.querySelector(selector)

  const details = () => {
    const { disease, alias, group, sections } = readDraft()
    return {
      title: 'HEALTH QUEST — 디지털 학습 결과지',
      identity: [alias || '꽃별명 학생', group, disease].filter(Boolean).join(' · '),
      sections: [{
        title: '작성 중인 모의실습',
        entries: [{
          label: '',
          rows: sections.map(({ label, value }) => ({ label, value: value.trim() || '미작성' })),
        }],
      }],
    }
  }

  const render = (container, report, titleId) => {
    const heading = document.createElement('h2')
    heading.id = titleId
    heading.textContent = report.title
    const identity = document.createElement('p')
    identity.textContent = report.identity
    const list = document.createElement('dl')
    for (const { label, value } of report.sections[0].entries[0].rows) {
      const row = document.createElement('div')
      const name = document.createElement('dt')
      const answer = document.createElement('dd')
      name.textContent = label
      answer.textContent = value
      row.append(name, answer)
      list.append(row)
    }
    container.replaceChildren(heading, identity, list)
  }

  element('#preview-practice').addEventListener('click', () => {
    if (typeof liveHandlers.openLivePreview === 'function') {
      liveHandlers.openLivePreview()
      return
    }
    render(element('#practice-preview-content'), details(), 'practice-preview-title')
    element('#practice-preview').showModal()
  })

  element('#print-practice').addEventListener('click', async () => {
    if (typeof liveHandlers.printLiveSheet === 'function') {
      await liveHandlers.printLiveSheet()
      return
    }
    const printSheet = element('#practice-print-sheet')
    render(printSheet, details(), 'practice-print-title')
    const clear = () => {
      delete document.body.dataset.printPractice
      printSheet.hidden = true
      printSheet.replaceChildren()
    }
    printSheet.hidden = false
    document.body.dataset.printPractice = ''
    window.addEventListener('afterprint', clear, { once: true })
    try {
      window.print()
    } catch {
      clear()
      notify('인쇄 창을 열지 못했습니다.')
    }
  })

  element('#pdf-practice').addEventListener('click', async (event) => {
    const button = event.currentTarget
    button.disabled = true
    try {
      if (typeof liveHandlers.downloadLivePdf === 'function') {
        await liveHandlers.downloadLivePdf()
        return
      }
      const { createLearningPdf } = await import('./practice-pdf.js')
      const pdf = await createLearningPdf(details())
      pdf.save('감염병_디지털_학습결과지.pdf')
    } catch {
      notify('PDF 저장에 실패했습니다. 인쇄 메뉴에서 PDF로 저장할 수 있습니다.')
    } finally {
      button.disabled = false
    }
  })
}
