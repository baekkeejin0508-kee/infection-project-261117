import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'
import { JWT } from 'google-auth-library'
import { HttpError } from './handler.js'
import { answerFromMaterials, verifyOpenAIConnection } from './openai.js'
import { assignTeamsToRoster, buildDefaultRoster, classTeamsDocId, deriveAccessCode, FLOWER_ALIASES, normalizeCode, studentUid } from './roster.js'
import { createGradeCodesWorkbook } from './xlsx.js'

const TUTOR_SETTINGS_DOC = '2026-2'
let cachedTutorConn = null

function loadServiceAccount() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()) {
    return JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)
  }
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim()) {
    return JSON.parse(readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS.trim(), 'utf8'))
  }
  return null
}

function firebaseConfiguredServer() {
  return Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim() || process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim())
}

function admin() {
  if (!firebaseConfiguredServer()) throw new HttpError(503, 'Firebase 서버 설정이 필요합니다.')
  try {
    const credentials = loadServiceAccount()
    const app = getApps().length ? getApp() : initializeApp({ credential: cert(credentials) })
    return { auth: getAuth(app), db: getFirestore(app), credentials }
  } catch {
    throw new HttpError(503, 'Firebase 서버 설정 형식을 확인해 주세요.')
  }
}

function deriveSecretKey(credentials) {
  const seed = process.env.CLASS_CODE_SECRET || credentials?.private_key || 'local-dev-secret'
  return createHash('sha256').update(seed).digest()
}

function encryptApiKey(apiKey, credentials) {
  const key = deriveSecretKey(credentials)
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(apiKey, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return {
    iv: iv.toString('base64'),
    data: encrypted.toString('base64'),
    tag: tag.toString('base64'),
  }
}

function decryptApiKey(doc, credentials) {
  if (!doc?.iv || !doc?.data || !doc?.tag) return ''
  try {
    const key = deriveSecretKey(credentials)
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(doc.iv, 'base64'))
    decipher.setAuthTag(Buffer.from(doc.tag, 'base64'))
    return Buffer.concat([decipher.update(Buffer.from(doc.data, 'base64')), decipher.final()]).toString('utf8')
  } catch {
    return ''
  }
}

function adminUidSet() {
  const raw = process.env.FIREBASE_ADMIN_UIDS || process.env.VITE_FIREBASE_ADMIN_UID || ''
  return new Set(raw.split(',').map((item) => item.trim()).filter(Boolean))
}

function parseExpiryMs(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const ms = Date.parse(value)
    return Number.isFinite(ms) ? ms : 0
  }
  return 0
}

function isRuntimeValid(conn) {
  if (!conn?.apiKey) return false
  const exp = parseExpiryMs(conn.expiresAt)
  return !exp || exp > Date.now()
}

async function readStoredTutorConfig() {
  if (isRuntimeValid(cachedTutorConn)) return cachedTutorConn
  if (firebaseConfiguredServer()) {
    try {
      const { db, credentials } = admin()
      const snap = await db.collection('tutorSettings').doc(TUTOR_SETTINGS_DOC).get()
      if (snap.exists) {
        const doc = snap.data()
        const exp = parseExpiryMs(doc.expiresAt)
        if (!exp || exp > Date.now()) {
          const apiKey = decryptApiKey(doc, credentials)
          if (apiKey) {
            const loaded = {
              apiKey,
              vectorStore: doc.vectorStore || '',
              verified: true,
              ready: true,
              ragEnabled: Boolean(doc.vectorStore),
              expiresAt: exp ? new Date(exp).toISOString() : null,
            }
            cachedTutorConn = loaded
            return loaded
          }
        }
      }
    } catch {
      // Fall through to env fallback
    }
  }
  cachedTutorConn = null
  return null
}

async function loadRoster(grade, classNumber) {
  const { db, credentials } = admin()
  const docId = classTeamsDocId(grade, classNumber)
  const snap = await db.collection('classTeams').doc(docId).get()
  const teamsMap = snap.exists ? snap.data()?.teams || null : null
  const secret = process.env.CLASS_CODE_SECRET || credentials?.private_key || 'local-dev-secret'
  return buildDefaultRoster(grade, classNumber, { teamsMap, secret })
}

function findStudentByCode(normalizedCode, secret) {
  for (let grade = 1; grade <= 3; grade++) {
    for (let classNumber = 1; classNumber <= 5; classNumber++) {
      for (let studentNumber = 1; studentNumber <= FLOWER_ALIASES.length; studentNumber++) {
        const expected = deriveAccessCode(grade, classNumber, studentNumber, secret)
        if (expected === normalizedCode) {
          return {
            uid: studentUid(grade, classNumber, studentNumber),
            grade,
            classNumber,
            studentNumber,
            alias: FLOWER_ALIASES[studentNumber - 1],
          }
        }
      }
    }
  }
  return null
}

export async function appendSheet(record, credentials) {
  const sheetId = process.env.GOOGLE_SHEET_ID
  if (!sheetId) return '미설정'
  const auth = new JWT({
    email: credentials.client_email,
    key: credentials.private_key,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    transporterOptions: { timeout: 6000 },
  })
  const { token } = await auth.getAccessToken()
  const range = encodeURIComponent("'질문기록'!A:K")
  const response = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        values: [[
          record.id,
          record.createdAt,
          record.ownerUid,
          record.group,
          record.disease,
          record.kind,
          record.question || record.content || '',
          record.answer || '',
          (record.sources || []).join(', '),
          record.teacherReviewNeeded ? '교사 확인 필요' : '',
          record.status,
        ]],
      }),
      signal: AbortSignal.timeout(6000),
    },
  )
  if (!response.ok) throw new Error('Sheet append failed')
  return '저장 완료'
}

export const services = {
  async status() {
    const stored = await readStoredTutorConfig()
    return {
      firebase: firebaseConfiguredServer(),
      openai: Boolean(process.env.OPENAI_API_KEY?.trim() || stored?.apiKey),
      rag: Boolean(process.env.OPENAI_VECTOR_STORE_ID?.trim() || stored?.vectorStore),
      sheets: Boolean(process.env.GOOGLE_SHEET_ID),
      classLogin: firebaseConfiguredServer(),
    }
  },

  async verify(token) {
    const { auth } = admin()
    let decoded
    try {
      decoded = await auth.verifyIdToken(token, true)
    } catch {
      throw new HttpError(401, '로그인이 만료되었거나 유효하지 않습니다. 다시 로그인해 주세요.')
    }
    if (!decoded.tutorRole && adminUidSet().has(decoded.uid)) {
      return { ...decoded, tutorRole: 'teacher' }
    }
    return decoded
  },

  async classLogin(code) {
    const normalized = normalizeCode(code)
    if (!normalized) throw new HttpError(400, '개인 접속코드를 입력해 주세요.')
    const { auth, credentials } = admin()
    const secret = process.env.CLASS_CODE_SECRET || credentials?.private_key || 'local-dev-secret'
    const entry = findStudentByCode(normalized, secret)

    if (!entry?.uid) {
      throw new HttpError(401, '개인 접속코드를 확인해 주세요. 교사 모니터링 화면의 접속코드를 입력해 주세요.')
    }

    const token = await auth.createCustomToken(entry.uid, {
      tutorRole: 'student',
      grade: entry.grade,
      classNumber: entry.classNumber,
      studentNumber: entry.studentNumber,
      alias: entry.alias,
    })
    return { token }
  },

  async getClassProfile(user) {
    const grade = user.grade
    const classNumber = user.classNumber
    const alias = user.alias || ''
    if (!grade || !classNumber) return { alias, team: '' }
    const roster = await loadRoster(grade, classNumber)
    const me = roster.students.find((s) => s.uid === user.uid || s.studentNumber === user.studentNumber)
    return {
      alias: me?.alias || alias,
      team: me?.team || '',
      grade,
      classNumber,
      studentNumber: me?.studentNumber || user.studentNumber,
    }
  },

  async getClassRoster(grade, classNumber) {
    return loadRoster(grade, classNumber)
  },

  async assignClassTeams(grade, classNumber) {
    const { db } = admin()
    const roster = await loadRoster(grade, classNumber)
    if (roster.assigned) return roster
    const updated = assignTeamsToRoster(roster)
    await db.collection('classTeams').doc(classTeamsDocId(grade, classNumber)).set({
      teams: updated.teamsMap,
      createdAt: FieldValue.serverTimestamp(),
    })
    return {
      grade: updated.grade,
      classNumber: updated.classNumber,
      assigned: true,
      students: updated.students,
    }
  },

  async exportClassCodes(grade) {
    const rosters = []
    for (let classNumber = 1; classNumber <= 5; classNumber++) {
      rosters.push(await loadRoster(grade, classNumber))
    }
    return { workbook: createGradeCodesWorkbook(grade, rosters) }
  },

  async getTutorConnection() {
    const stored = await readStoredTutorConfig()
    if (stored) {
      return {
        keyConfigured: true,
        verified: Boolean(stored.verified),
        ready: Boolean(stored.ready),
        ragEnabled: Boolean(stored.vectorStore),
        expiresAt: stored.expiresAt || null,
      }
    }
    const envKey = Boolean(process.env.OPENAI_API_KEY?.trim())
    const envStore = Boolean(process.env.OPENAI_VECTOR_STORE_ID?.trim())
    return {
      keyConfigured: envKey,
      verified: envKey,
      ready: envKey,
      ragEnabled: envStore,
      expiresAt: null,
    }
  },

  async setTutorConnection({ key, vectorStore = '', hours = 24 }, user) {
    const verified = await verifyOpenAIConnection({ key, vectorStore })
    const expiresAtMs = Date.now() + hours * 3600 * 1000
    const expiresAtIso = new Date(expiresAtMs).toISOString()
    const runtime = {
      apiKey: key.trim(),
      vectorStore: vectorStore.trim(),
      verified: verified.verified,
      ready: verified.ready,
      ragEnabled: verified.ragEnabled,
      expiresAt: expiresAtIso,
    }
    cachedTutorConn = runtime
    if (firebaseConfiguredServer()) {
      const { db, credentials } = admin()
      const encrypted = encryptApiKey(runtime.apiKey, credentials)
      await db.collection('tutorSettings').doc(TUTOR_SETTINGS_DOC).set({
        expiresAt: expiresAtMs,
        vectorStore: runtime.vectorStore,
        ...encrypted,
        updatedBy: user.uid,
        updatedAt: FieldValue.serverTimestamp(),
      })
    }
    return {
      keyConfigured: true,
      verified: runtime.verified,
      ready: runtime.ready,
      ragEnabled: runtime.ragEnabled,
      expiresAt: runtime.expiresAt,
    }
  },

  async limit(uid, kind, maximum) {
    const { db } = admin()
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
    const reference = db.collection('usage').doc(`${uid}_${day}_${kind}`)
    await db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(reference)
      const count = snapshot.data()?.count || 0
      if (count >= maximum) {
        throw new HttpError(429, `오늘의 ${kind === 'tutor' ? 'AI 질문' : '기록 저장'} 한도(${maximum}회)에 도달했습니다. 교사에게 알려 주세요.`)
      }
      transaction.set(reference, { count: count + 1, updatedAt: FieldValue.serverTimestamp() })
    })
  },

  async answer(input, context) {
    const stored = await readStoredTutorConfig()
    const runtimeEnv = {
      ...process.env,
      ...(stored?.apiKey ? { OPENAI_API_KEY: stored.apiKey } : {}),
      OPENAI_VECTOR_STORE_ID: stored ? (stored.vectorStore || '') : (process.env.OPENAI_VECTOR_STORE_ID || ''),
    }
    return answerFromMaterials(input, context, runtimeEnv)
  },

  async save(user, data) {
    const { db, credentials } = admin()
    const reference = db.collection('records').doc()
    const userName = user.alias || user.name || user.email?.split('@')[0] || ''
    const record = {
      ...data,
      id: reference.id,
      ownerUid: user.uid,
      ...(userName ? { userName } : {}),
      ...(user.alias ? { studentAlias: user.alias } : {}),
      ...(user.grade ? { grade: user.grade } : {}),
      ...(user.classNumber ? { classNumber: user.classNumber } : {}),
      ...(user.studentNumber ? { studentNumber: user.studentNumber } : {}),
      createdAt: new Date().toISOString(),
      status: data.kind === 'handoff' ? '교사 답변 대기' : '저장 완료',
      sheetStatus: '대기',
    }
    await reference.set(record)
    let sheetStatus = '해당 없음'
    if (['question', 'handoff'].includes(data.kind)) {
      try { sheetStatus = await appendSheet(record, credentials) }
      catch { sheetStatus = '저장 실패 — Firebase에 보관됨' }
    }
    try { await reference.update({ sheetStatus }) } catch { sheetStatus += ' / 동기화 상태 기록 실패' }
    return { saved: true, id: reference.id, sheetStatus }
  },

  async list(user, filter = {}) {
    const { db } = admin()
    let query = db.collection('records')
    if (user.tutorRole !== 'teacher') {
      query = query.where('ownerUid', '==', user.uid)
    } else if (filter.classNumber) {
      query = query.where('grade', '==', filter.grade ?? 2).where('classNumber', '==', filter.classNumber)
    }
    let items
    try {
      const snapshot = await query.orderBy('createdAt', 'desc').limit(200).get()
      items = snapshot.docs.map((document) => document.data())
    } catch (error) {
      const message = String(error?.message || '')
      if (message.includes('index')) {
        const snapshot = await query.limit(200).get()
        items = snapshot.docs
          .map((document) => document.data())
          .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
      } else {
        throw error
      }
    }

    // For class-code students with an assigned team, include their team's group submissions,
    // linked AI tutor feedback, and teacher evaluations/feedback.
    if (user.tutorRole !== 'teacher' && user.grade && user.classNumber) {
      try {
        const profile = await this.getClassProfile(user)
        if (profile.team) {
          const teamSnap = await db.collection('records')
            .where('grade', '==', user.grade)
            .where('classNumber', '==', user.classNumber)
            .where('group', '==', profile.team)
            .limit(60)
            .get()
          const teamDocs = teamSnap.docs.map((docSnap) => docSnap.data())
          const teamSubmissions = teamDocs.filter((rec) => rec.kind === 'submission')
          const teamSubIds = new Set(teamSubmissions.map((rec) => rec.id))
          const seen = new Set(items.map((r) => r.id))
          for (const rec of teamDocs) {
            if (seen.has(rec.id)) continue
            const isSharedSub = rec.kind === 'submission'
            const isLinkedAi = rec.kind === 'question'
              && typeof rec.question === 'string'
              && [...teamSubIds].some((sid) => rec.question.startsWith(`[보건튜터 활동 피드백:v1:${sid}]`))
            const isLinkedTeacher = rec.kind === 'handoff'
              && typeof rec.content === 'string'
              && [...teamSubIds].some((sid) => rec.content.startsWith(`[모둠 제출 검토:v1:${sid}]`))
            if (isSharedSub || isLinkedAi || isLinkedTeacher) {
              items.push({ ...rec, sharedTeamSubmission: true })
              seen.add(rec.id)
            }
          }
          items.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
        }
      } catch {
        // Ignore optional team submission merge errors
      }
    }
    return items
  },

  async review(id, feedback, evaluation = null) {
    const { db } = admin()
    const reference = db.collection('records').doc(id)
    const snapshot = await reference.get()
    if (!snapshot.exists || !['handoff', 'submission'].includes(snapshot.data().kind)) {
      throw new HttpError(404, '평가하거나 답변할 제출 기록을 찾을 수 없습니다.')
    }
    const effectiveEval = evaluation || snapshot.data().teacherEvaluation || null
    const patch = {
      status: effectiveEval
        ? `평가 완료 · ${effectiveEval.score}/${effectiveEval.maxScore || 100}점`
        : '교사 답변 완료',
      reviewedAt: new Date().toISOString(),
    }
    if (feedback) patch.teacherFeedback = feedback
    if (evaluation) patch.teacherEvaluation = evaluation
    await reference.update(patch)
  },
}
