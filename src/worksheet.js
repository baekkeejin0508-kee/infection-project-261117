import { BorderStyle, Document, HeadingLevel, Packer, Paragraph, ShadingType, TextRun } from 'docx'

const navy = '34465E'
const coral = 'F2D1C8'
const blue = 'E7F0FB'
const title = '감염병 모의실습 활동지'

export function createWorksheet({ disease, group, sections }) {
  const document = new Document({
    title,
    styles: {
      default: {
        document: {
          run: { color: navy, font: '맑은 고딕', size: 22 },
          paragraph: { spacing: { line: 340 } },
        },
      },
    },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1020, right: 1100, bottom: 1020, left: 1100 } } },
      children: [
        new Paragraph({
          heading: HeadingLevel.TITLE,
          spacing: { after: 240 },
          children: [new TextRun({ text: title, color: navy, bold: true, size: 52 })],
        }),
        new Paragraph({
          shading: { type: ShadingType.CLEAR, fill: blue },
          indent: { left: 180, right: 180 },
          spacing: { line: 460, after: 180 },
          children: [new TextRun({ text: `학습 주제  ${disease}     ·     모둠  ${group || '미입력'}`, bold: true })],
        }),
        ...sections.flatMap(({ label, value }, index) => [
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            keepNext: true,
            border: { bottom: { style: BorderStyle.SINGLE, color: coral, size: 10, space: 5 } },
            spacing: { before: 240, after: 150 },
            children: [new TextRun({ text: `${String(index + 1).padStart(2, '0')}   ${label}`, color: navy, bold: true, size: 28 })],
          }),
          ...value.split(/\r?\n/).map((line) => new Paragraph({ text: line || ' ', spacing: { after: 90 } })),
        ]),
      ],
    }],
  })
  return Packer.toBlob(document)
}
