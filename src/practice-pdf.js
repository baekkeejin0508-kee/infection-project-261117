import { jsPDF } from 'jspdf'

const FONT_FILE = 'NanumGothic-Regular.ttf'
let fontBase64Promise

function loadFontBase64() {
  fontBase64Promise ||= fetch(`/report-font/${FONT_FILE}`)
    .then(async (response) => {
      if (!response.ok) throw new Error('PDF용 한글 글꼴을 읽지 못했습니다. 다시 시도해 주세요.')
      const bytes = new Uint8Array(await response.arrayBuffer())
      let binary = ''
      for (let i = 0; i < bytes.length; i += 16384) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 16384))
      }
      return btoa(binary)
    })
    .catch((error) => {
      fontBase64Promise = undefined
      throw error
    })
  return fontBase64Promise
}

export async function createLearningPdf(report) {
  const doc = new jsPDF({ format: 'a4', putOnlyUsedFonts: true, compress: true })
  doc.addFileToVFS(FONT_FILE, await loadFontBase64())
  doc.addFont(FONT_FILE, 'NanumGothic', 'normal')
  doc.setFont('NanumGothic')
  doc.setProperties({ title: report.title })

  const contentWidth = doc.internal.pageSize.getWidth() - 34
  const pageBottom = doc.internal.pageSize.getHeight() - 17
  let y = 17

  function ensureSpace(height) {
    if (y + height > pageBottom) {
      doc.addPage()
      y = 17
    }
  }

  function writeLines(text, size, lineHeight, color = '#1e3554') {
    doc.setFontSize(size)
    doc.setTextColor(color)
    for (const line of doc.splitTextToSize(String(text || ''), contentWidth)) {
      ensureSpace(lineHeight)
      doc.text(line, 17, y + lineHeight * 0.7)
      y += lineHeight
    }
  }

  function drawRow(label, value, header = false, palette = { head: '#dceafa', left: '#edf4fc', border: '#aac6e6' }) {
    doc.setFontSize(10)
    const leftLines = doc.splitTextToSize(String(label || ''), 45)
    const rightLines = doc.splitTextToSize(String(value || ''), contentWidth - 52 - 8)
    while (leftLines.length || rightLines.length) {
      if (!header && y + 11 > pageBottom) {
        ensureSpace(11)
        drawRow('항목', '작성 내용', true, palette)
      }
      const maxLines = Math.max(1, Math.floor((pageBottom - y - 5) / 5))
      const leftChunk = leftLines.splice(0, maxLines)
      const rightChunk = rightLines.splice(0, maxLines)
      const rowHeight = Math.max(leftChunk.length, rightChunk.length) * 5 + 5
      doc.setFillColor(header ? palette.head : palette.left)
      doc.setDrawColor(palette.border)
      doc.rect(17, y, 52, rowHeight, 'FD')
      doc.setFillColor(header ? palette.head : '#ffffff')
      doc.rect(69, y, contentWidth - 52, rowHeight, 'FD')
      doc.setTextColor('#1c314e')
      leftChunk.forEach((line, idx) => doc.text(line, 20, y + 5.5 + idx * 5))
      rightChunk.forEach((line, idx) => doc.text(line, 72, y + 5.5 + idx * 5))
      y += rowHeight
    }
  }

  const sectionPalettes = [
    { bar: '#dceafa', head: '#dceafa', left: '#edf4fc', border: '#9ebfe3' },
    { bar: '#e8dcfb', head: '#e8dcfb', left: '#f5effd', border: '#c9b5ec' },
    { bar: '#f6ebd0', head: '#f6ebd0', left: '#fdf9ed', border: '#dfcfa2' },
    { bar: '#fdded2', head: '#fdded2', left: '#fce8e1', border: '#e3ad9b' },
    { bar: '#e8dcfb', head: '#e8dcfb', left: '#f5effd', border: '#c9b5ec' },
  ]

  doc.setFillColor('#f3eefc')
  doc.setDrawColor('#cbb7ec')
  doc.roundedRect(15, y, contentWidth + 4, 31, 2.5, 2.5, 'FD')
  doc.setFillColor('#1a5ec4')
  doc.rect(15, y, contentWidth + 4, 1.8, 'F')
  y += 4.5
  writeLines('서울의료보건고등학교 · 보건간호', 10, 6, '#1a5ec4')
  writeLines(report.title, 18, 9.5, '#1c314e')
  writeLines(report.identity, 10.5, 6.5, '#3b5170')
  y += 5

  report.sections.forEach((sec, sIdx) => {
    const pal = sectionPalettes[sIdx % sectionPalettes.length]
    y += 5
    ensureSpace(40)
    doc.setFillColor(pal.bar)
    doc.setDrawColor(pal.border)
    doc.roundedRect(15, y, contentWidth + 4, 8.5, 2, 2, 'FD')
    writeLines(sec.title, 12.5, 8.2, '#1c314e')
    y += 2
    if (!sec.entries.length) writeLines('저장된 기록이 없습니다.', 10, 5, '#4b617d')
    for (const entry of sec.entries) {
      ensureSpace(32)
      if (entry.label) writeLines(entry.label, 10, 6, '#27538e')
      drawRow('항목', '작성 내용', true, pal)
      for (const { label, value } of entry.rows) drawRow(label, value, false, pal)
      y += 5
    }
  })

  for (let page = 1; page <= doc.getNumberOfPages(); page++) {
    doc.setPage(page)
    doc.setFontSize(9)
    doc.setTextColor('#405979')
    doc.text(`${page} / ${doc.getNumberOfPages()}`, doc.internal.pageSize.getWidth() - 17, pageBottom + 7, { align: 'right' })
  }
  return doc
}
