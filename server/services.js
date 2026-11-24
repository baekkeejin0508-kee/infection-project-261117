import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'
import { JWT } from 'google-auth-library'
import { HttpError } from './handler.js'
import { answerFromMaterials } from './openai.js'

function admin() {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON) throw new HttpError(503, 'Firebase 서버 설정이 필요합니다.')
  try {
    const credentials = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)
    const app = getApps().length ? getApp() : initializeApp({ credential: cert(credentials) })
    return { auth: getAuth(app), db: getFirestore(app), credentials }
  } catch { throw new HttpError(503, 'Firebase 서버 설정 형식을 확인해 주세요.') }
}

export async function appendSheet(record, credentials) {
  const sheetId = process.env.GOOGLE_SHEET_ID
  if (!sheetId) return '미설정'
  const auth = new JWT({ email: credentials.client_email, key: credentials.private_key, scopes: ['https://www.googleapis.com/auth/spreadsheets'], transporterOptions: { timeout: 6000 } })
  const { token } = await auth.getAccessToken()
  const range = encodeURIComponent("'질문기록'!A:K")
  const response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ values: [[record.id, record.createdAt, record.ownerUid, record.group, record.disease, record.kind, record.question || record.content || '', record.answer || '', (record.sources || []).join(', '), record.teacherReviewNeeded ? '교사 확인 필요' : '', record.status]] }),
    signal: AbortSignal.timeout(6000),
  })
  if (!response.ok) throw new Error('Sheet append failed')
  return '저장 완료'
}

export const services = {
  status: () => ({
    firebase: Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON),
    openai: Boolean(process.env.OPENAI_API_KEY),
    rag: Boolean(process.env.OPENAI_VECTOR_STORE_ID),
    sheets: Boolean(process.env.GOOGLE_SHEET_ID),
  }),
  async verify(token) {
    const { auth } = admin()
    try { return await auth.verifyIdToken(token, true) }
    catch { throw new HttpError(401, '로그인이 만료되었거나 유효하지 않습니다. 다시 로그인해 주세요.') }
  },
  async limit(uid, kind, maximum) {
    const { db } = admin()
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
    const reference = db.collection('usage').doc(`${uid}_${day}_${kind}`)
    await db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(reference)
      const count = snapshot.data()?.count || 0
      if (count >= maximum) throw new HttpError(429, `오늘의 ${kind === 'tutor' ? 'AI 질문' : '기록 저장'} 한도(${maximum}회)에 도달했습니다. 교사에게 알려 주세요.`)
      transaction.set(reference, { count: count + 1, updatedAt: FieldValue.serverTimestamp() })
    })
  },
  answer: answerFromMaterials,
  async save(user, data) {
    const { db, credentials } = admin()
    const reference = db.collection('records').doc()
    const record = { ...data, id: reference.id, ownerUid: user.uid, createdAt: new Date().toISOString(), status: data.kind === 'handoff' ? '교사 답변 대기' : '저장 완료', sheetStatus: '대기' }
    await reference.set(record)
    let sheetStatus = '해당 없음'
    if (['question', 'handoff'].includes(data.kind)) {
      // shortcut: Sheets 실패는 Firebase 기록으로 복구하며, 자동 복구가 필요할 때 재시도 큐를 추가합니다.
      try { sheetStatus = await appendSheet(record, credentials) }
      catch { sheetStatus = '저장 실패 — Firebase에 보관됨' }
    }
    try { await reference.update({ sheetStatus }) } catch { sheetStatus += ' / 동기화 상태 기록 실패' }
    return { saved: true, id: reference.id, sheetStatus }
  },
  async list(user) {
    const { db } = admin()
    let query = db.collection('records')
    // shortcut: 프로젝트 하나를 한 수업으로 사용하며, 여러 수업을 운영할 때 수업별 권한을 추가합니다.
    if (user.tutorRole !== 'teacher') query = query.where('ownerUid', '==', user.uid)
    const snapshot = await query.orderBy('createdAt', 'desc').limit(100).get()
    return snapshot.docs.map((document) => document.data())
  },
  async review(id, feedback) {
    const { db } = admin()
    const reference = db.collection('records').doc(id)
    const snapshot = await reference.get()
    if (!snapshot.exists || snapshot.data().kind !== 'handoff') throw new HttpError(404, '교사 확인 요청을 찾을 수 없습니다.')
    await reference.update({ teacherFeedback: feedback, status: '교사 답변 완료', reviewedAt: new Date().toISOString() })
  },
}
