// Pure browser EPUB 3.0 Digital Picture Book (.epub) generator (zero external dependencies, works offline & online)

function escXml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1)
    table[n] = c >>> 0
  }
  return table
})()

function crc32(bytes) {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

function buildZipStore(files) {
  const enc = new TextEncoder()
  const localParts = []
  const centralParts = []
  let offset = 0

  for (const file of files) {
    const nameBytes = enc.encode(file.name)
    const dataBytes = typeof file.data === 'string' ? enc.encode(file.data) : file.data
    const crc = crc32(dataBytes)
    const size = dataBytes.length

    const local = new Uint8Array(30 + nameBytes.length + size)
    const lv = new DataView(local.buffer)
    lv.setUint32(0, 0x04034b50, true)
    lv.setUint16(4, 20, true)
    lv.setUint16(6, 0x0800, true) // UTF-8 filename flag
    lv.setUint16(8, 0, true)      // STORE (uncompressed, required for EPUB mimetype)
    lv.setUint16(10, 0, true)
    lv.setUint16(12, 0x21, true)
    lv.setUint32(14, crc, true)
    lv.setUint32(18, size, true)
    lv.setUint32(22, size, true)
    lv.setUint16(26, nameBytes.length, true)
    lv.setUint16(28, 0, true)
    local.set(nameBytes, 30)
    local.set(dataBytes, 30 + nameBytes.length)
    localParts.push(local)

    const central = new Uint8Array(46 + nameBytes.length)
    const cv = new DataView(central.buffer)
    cv.setUint32(0, 0x02014b50, true)
    cv.setUint16(4, 20, true)
    cv.setUint16(6, 20, true)
    cv.setUint16(8, 0x0800, true)
    cv.setUint16(10, 0, true)
    cv.setUint16(12, 0, true)
    cv.setUint16(14, 0x21, true)
    cv.setUint32(16, crc, true)
    cv.setUint32(20, size, true)
    cv.setUint32(24, size, true)
    cv.setUint16(28, nameBytes.length, true)
    cv.setUint16(30, 0, true)
    cv.setUint16(32, 0, true)
    cv.setUint16(34, 0, true)
    cv.setUint16(36, 0, true)
    cv.setUint32(38, 0, true)
    cv.setUint32(42, offset, true)
    central.set(nameBytes, 46)
    centralParts.push(central)

    offset += local.length
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0)
  const eocd = new Uint8Array(22)
  const ev = new DataView(eocd.buffer)
  ev.setUint32(0, 0x06054b50, true)
  ev.setUint16(4, 0, true)
  ev.setUint16(6, 0, true)
  ev.setUint16(8, files.length, true)
  ev.setUint16(10, files.length, true)
  ev.setUint32(12, centralSize, true)
  ev.setUint32(16, offset, true)
  ev.setUint16(20, 0, true)

  return new Blob([...localParts, ...centralParts, eocd], { type: 'application/epub+zip' })
}

export function createStorybookEpubBlob({ title, team, leaderAlias, diseaseName, caseTitle, scenes, sceneSvgBuilder }) {
  const bookId = `urn:uuid:hq-storybook-${Date.now()}`
  const nowIso = new Date().toISOString().replace(/\.\d+Z$/, 'Z')

  const css = `
    body { font-family: "Malgun Gothic", "Apple SD Gothic Neo", sans-serif; color: #1c314e; line-height: 1.7; margin: 0; padding: 18px; background: #f8fbff; }
    .cover { background: #edf4fc; border: 2px solid #8eb1d9; border-radius: 16px; padding: 28px 22px; text-align: center; }
    .cover h1 { color: #1a5ec4; font-size: 1.6em; margin: 0 0 10px; }
    .meta { color: #4b617d; font-size: 0.95em; margin: 6px 0; }
    .scene-box { background: #ffffff; border: 1.5px solid #c9d9ee; border-radius: 14px; padding: 18px; }
    .role-pill { display: inline-block; background: #fce8e1; border: 1px solid #dfa08c; border-radius: 999px; padding: 4px 12px; font-weight: bold; font-size: 0.9em; margin-bottom: 10px; }
    h2 { color: #1a5ec4; font-size: 1.25em; margin: 6px 0 12px; }
    .illust { margin: 10px 0 14px; text-align: center; }
    .illust svg, .illust img { max-width: 100%; height: auto; border-radius: 12px; }
    .narration { background: #f5effd; border-left: 4px solid #7c5cc4; padding: 10px 14px; border-radius: 8px; margin: 10px 0; }
    .dialogue { background: #fdf9ed; border: 1px solid #e6dbb4; padding: 12px 14px; border-radius: 10px; font-weight: bold; white-space: pre-line; }
  `

  const coverXhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="ko" lang="ko">
<head><meta charset="UTF-8"/><title>${escXml(title)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head>
<body>
  <div class="cover">
    <p class="meta">HEALTH QUEST · 감염병 탐구 교실 디지털 그림책</p>
    <h1>${escXml(title)}</h1>
    <p class="meta"><strong>제출 모둠:</strong> ${escXml(team)} (모둠 대표: 🌸 ${escXml(leaderAlias || '모둠원')})</p>
    <p class="meta"><strong>탐구 주제:</strong> ${escXml(diseaseName)} · ${escXml(caseTitle)}</p>
    <p class="meta">모둠토의와 모의실습을 바탕으로 역할별 시나리오를 구성한 전자책(EPUB 3)입니다.</p>
  </div>
</body>
</html>`

  const chapterFiles = scenes.map((sc, idx) => {
    const visual = sc.customImage
      ? `<img src="${escXml(sc.customImage)}" alt="${escXml(sc.title)}"/>`
      : (typeof sceneSvgBuilder === 'function' ? sceneSvgBuilder(idx, sc) : '')
    const xhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="ko" lang="ko">
<head><meta charset="UTF-8"/><title>${idx + 1}장면 · ${escXml(sc.title)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head>
<body>
  <div class="scene-box">
    <div class="role-pill">${idx + 1}장면 · 🌸 ${escXml(sc.actor)} (${escXml(sc.role)})</div>
    <h2>${escXml(sc.title)}</h2>
    <div class="illust">${visual}</div>
    ${sc.narration ? `<div class="narration">${escXml(sc.narration)}</div>` : ''}
    <div class="dialogue">${escXml(sc.dialogue)}</div>
  </div>
</body>
</html>`
    return { id: `chap${idx + 1}`, href: `chapter${idx + 1}.xhtml`, title: `${idx + 1}장면 · ${sc.title}`, xhtml }
  })

  const navXhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="ko" lang="ko">
<head><meta charset="UTF-8"/><title>목차</title></head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>목차</h1>
    <ol>
      <li><a href="cover.xhtml">표지</a></li>
      ${chapterFiles.map((c) => `<li><a href="${c.href}">${escXml(c.title)}</a></li>`).join('\n      ')}
    </ol>
  </nav>
</body>
</html>`

  const opf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="ko">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">${escXml(bookId)}</dc:identifier>
    <dc:title>${escXml(title)}</dc:title>
    <dc:creator>${escXml(team)} (${escXml(leaderAlias || '모둠 대표')})</dc:creator>
    <dc:language>ko</dc:language>
    <meta property="dcterms:modified">${nowIso}</meta>
  </metadata>
  <manifest>
    <item id="style" href="style.css" media-type="text/css"/>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>
    ${chapterFiles.map((c) => `<item id="${c.id}" href="${c.href}" media-type="application/xhtml+xml" properties="svg"/>`).join('\n    ')}
  </manifest>
  <spine>
    <itemref idref="cover"/>
    ${chapterFiles.map((c) => `<itemref idref="${c.id}"/>`).join('\n    ')}
  </spine>
</package>`

  const containerXml = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`

  const files = [
    { name: 'mimetype', data: 'application/epub+zip' },
    { name: 'META-INF/container.xml', data: containerXml },
    { name: 'OEBPS/style.css', data: css },
    { name: 'OEBPS/content.opf', data: opf },
    { name: 'OEBPS/nav.xhtml', data: navXhtml },
    { name: 'OEBPS/cover.xhtml', data: coverXhtml },
    ...chapterFiles.map((c) => ({ name: `OEBPS/${c.href}`, data: c.xhtml })),
  ]

  return buildZipStore(files)
}
