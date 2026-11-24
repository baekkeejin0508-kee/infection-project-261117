import assert from 'node:assert/strict'
import { test } from 'node:test'
import { spawnSync } from 'node:child_process'
import { JWT } from 'google-auth-library'
import { appendSheet } from '../server/services.js'

test('Sheets는 지정한 질문기록 탭에 RAW 값으로 기록한다', async (t) => {
  const previous = process.env.GOOGLE_SHEET_ID
  process.env.GOOGLE_SHEET_ID = 'test-sheet-id'
  t.mock.method(JWT.prototype, 'getAccessToken', async () => ({ token: 'test-access-token' }))
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.match(url, /test-sheet-id\/values\//)
    assert.match(decodeURIComponent(url), /'질문기록'!A:K:append/)
    assert.match(url, /valueInputOption=RAW/)
    assert.equal(options.headers.Authorization, 'Bearer test-access-token')
    const row = JSON.parse(options.body).values[0]
    assert.equal(row.length, 11)
    assert.equal(row[6], '=IMPORTXML("example", "test")')
    return Response.json({ updates: { updatedRows: 1 } })
  })
  try {
    assert.equal(await appendSheet({ id: 'test-record', question: '=IMPORTXML("example", "test")', sources: [], status: '저장 완료' }, {}), '저장 완료')
  } finally {
    if (previous === undefined) delete process.env.GOOGLE_SHEET_ID
    else process.env.GOOGLE_SHEET_ID = previous
  }
})

test('역할 승인 도구는 잘못된 역할을 인증 전에 거부한다', () => {
  const result = spawnSync(process.execPath, ['scripts/set-role.mjs', 'test-uid', 'admin'], { encoding: 'utf8' })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /student\|teacher\|remove/)
})
