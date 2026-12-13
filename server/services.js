import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'
import { JWT } from 'google-auth-library'
import { HttpError } from './handler.js'
import { answerFromMaterials, verifyOpenAIConnection } from './openai.js'
import { assignTeamsToRoster, buildDefaultRoster, classTeamsDocId, currentStudentAlias, findStudentByCode, normalizeCode, parseClassAliases } from './roster.js'
import { createGradeCodesWorkbook } from './xlsx.js'
import { nextReviewCount, MAX_REVIEWS } from '../src/quiz-review.js'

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
  const aliases = parseClassAliases(process.env.CLASS_ALIAS_PRESERVATIONS)
  return buildDefaultRoster(grade, classNumber, { teamsMap, secret, aliases })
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

export function rankQuizAttempts(records, userUid, targetClass) {
  const byStudent = new Map()
  for (const r of records) {
    const alias = r.studentAlias || (r.userName && !r.userName.includes('@') ? r.userName : '꽃별명 학생')
    const key = r.ownerUid || alias
    const stats = r.quizStats || {}
    const coins = Number(stats.coins || 0)
    const stages = Number(stats.completedStages || 0)
    if (!coins && !stages) continue
    const prev = byStudent.get(key)
    if (!prev || coins > prev.coins || (coins === prev.coins && stages > prev.completedStages)) {
      byStudent.set(key, {
        alias,
        team: r.group || '',
        classNumber: r.classNumber || targetClass || 1,
        completedStages: stages,
        coins,
        correctCount: Number(stats.correctCount || 0),
        updatedAt: r.createdAt,
        isMe: r.ownerUid === userUid,
      })
    }
  }

  return [...byStudent.values()]
    .sort((a, b) => (b.coins - a.coins) || (b.completedStages - a.completedStages) || String(a.updatedAt).localeCompare(String(b.updatedAt)))
    .map((entry, idx) => ({ rank: idx + 1, ...entry }))
}

export const services = {
  async getQuizReview(user) {
    const { db } = admin()
    const doc = await db.collection('quizReviews').doc(user.uid).get()
    return { reviewCount: doc.exists ? Number(doc.data().reviewCount || 0) : 0, maxReviews: MAX_REVIEWS }
  },
  async startQuizReview(user) {
    const { db } = admin()
    const ref = db.collection('quizReviews').doc(user.uid)
    return db.runTransaction(async tx => {
      const doc = await tx.get(ref)
      let reviewCount
      try { reviewCount = nextReviewCount(doc.exists ? Number(doc.data().reviewCount || 0) : 0) }
      catch (error) { throw new HttpError(409, error.message) }
      tx.set(ref, { reviewCount, updatedAt: new Date().toISOString() })
      return { reviewCount, maxReviews: MAX_REVIEWS }
    })
  },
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
    const aliases = parseClassAliases(process.env.CLASS_ALIAS_PRESERVATIONS)
    const entry = findStudentByCode(normalized, secret, aliases)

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

  async loadClassDoc(grade, classNumber) {
    const { db, credentials } = admin()
    const docId = classTeamsDocId(grade, classNumber)
    const snap = await db.collection('classTeams').doc(docId).get()
    const data = snap.exists ? snap.data() || {} : {}
    const teamsMap = data.teams || null
    const leadersMap = data.leaders && typeof data.leaders === 'object' ? data.leaders : {}
    const secret = process.env.CLASS_CODE_SECRET || credentials?.private_key || 'local-dev-secret'
    const aliases = parseClassAliases(process.env.CLASS_ALIAS_PRESERVATIONS)
    const roster = buildDefaultRoster(grade, classNumber, { teamsMap, secret, aliases })
    return { roster, leadersMap, docId }
  },

  async getClassProfile(user) {
    const grade = user.grade
    const classNumber = user.classNumber
    const alias = user.alias || ''
    if (!grade || !classNumber) return { alias, team: '', teammates: [], teamLeaderAlias: '' }
    const { roster, leadersMap } = await this.loadClassDoc(grade, classNumber)
    const me = roster.students.find((s) => s.uid === user.uid || s.studentNumber === user.studentNumber)
    const team = me?.team || ''
    const teammates = team
      ? roster.students.filter((s) => s.team === team).map((s) => ({ alias: s.alias, studentNumber: s.studentNumber }))
      : []
    const teamLeaderAlias = team ? (leadersMap[team] || '') : ''
    return {
      alias: me?.alias || alias,
      team,
      teammates,
      teamLeaderAlias,
      grade,
      classNumber,
      studentNumber: me?.studentNumber || user.studentNumber,
    }
  },

  async setTeamLeader(user, { leaderAlias, team: requestedTeam = '' }) {
    const grade = user.grade ?? 2
    const classNumber = user.classNumber
    if (!classNumber) {
      return { team: requestedTeam || '자율 모둠', leaderAlias, teammates: [{ alias: leaderAlias }] }
    }
    const { db } = admin()
    const { roster, leadersMap, docId } = await this.loadClassDoc(grade, classNumber)
    const me = roster.students.find((s) => s.uid === user.uid || s.studentNumber === user.studentNumber)
    const team = user.tutorRole === 'teacher' ? (requestedTeam || me?.team || '') : (me?.team || '')
    if (!team) throw new HttpError(400, '아직 교사가 모둠을 편성하지 않았습니다.')
    const teammates = roster.students.filter((s) => s.team === team)
    if (!teammates.some((s) => s.alias === leaderAlias)) {
      throw new HttpError(400, '우리 모둠 구성원 중에서만 모둠 대표를 선정할 수 있습니다.')
    }
    const nextLeaders = { ...leadersMap, [team]: leaderAlias }
    await db.collection('classTeams').doc(docId).set({ leaders: nextLeaders, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
    return {
      team,
      leaderAlias,
      teammates: teammates.map((s) => ({ alias: s.alias, studentNumber: s.studentNumber })),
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
    const aliases = user.tutorRole === 'student' && user.uid.startsWith('hq-code:')
      ? parseClassAliases(process.env.CLASS_ALIAS_PRESERVATIONS)
      : undefined
    const alias = currentStudentAlias(user.uid, user.alias, aliases)
    const userName = alias || user.name || user.email?.split('@')[0] || ''
    let extraFields = {}

    if (data.kind === 'storybook') {
      const teamName = (data.group || '').trim()
      if (user.tutorRole !== 'teacher' && user.grade && user.classNumber) {
        const profile = await this.getClassProfile(user)
        if (!profile.team) throw new HttpError(400, '모둠 편성 후에 실습 동화를 제출할 수 있습니다.')
        if (!profile.teamLeaderAlias) {
          throw new HttpError(400, '먼저 모둠 구성원 중 모둠 대표를 선정해 주세요.')
        }
        if (profile.teamLeaderAlias !== profile.alias) {
          throw new HttpError(403, `모둠 대표로 선정된 학생(${profile.teamLeaderAlias})만 실습 동화를 제출할 수 있습니다.`)
        }
        data.group = profile.team
        extraFields.leaderAlias = profile.teamLeaderAlias
      } else if (data.meta?.leaderAlias) {
        extraFields.leaderAlias = String(data.meta.leaderAlias).slice(0, 40)
      }

      // Enforce max 3 submissions per team + disease
      let existingQuery = db.collection('records').where('kind', '==', 'storybook')
      if (user.grade && user.classNumber && data.group) {
        existingQuery = existingQuery
          .where('grade', '==', user.grade)
          .where('classNumber', '==', user.classNumber)
          .where('group', '==', data.group)
      } else {
        existingQuery = existingQuery.where('ownerUid', '==', user.uid)
      }
      const existingSnap = await existingQuery.limit(50).get()
      const sameTopic = existingSnap.docs
        .map((d) => d.data())
        .filter((r) => r.disease === data.disease && (!teamName || r.group === data.group))
      if (sameTopic.length >= 3) {
        throw new HttpError(400, '실습 동화는 모둠당 최대 3회까지만 수정·제출할 수 있습니다. (3/3회 완료)')
      }
      extraFields.attemptNumber = sameTopic.length + 1
      extraFields.maxAttempts = 3
      if (Array.isArray(data.meta?.scenes)) {
        extraFields.scenes = data.meta.scenes.slice(0, 8).map((sc) => ({
          role: String(sc?.role || '').slice(0, 40),
          actor: String(sc?.actor || '').slice(0, 40),
          title: String(sc?.title || '').slice(0, 80),
          narration: String(sc?.narration || '').slice(0, 600),
          dialogue: String(sc?.dialogue || '').slice(0, 600),
        }))
      }
    }

    if (data.kind === 'quiz' && data.meta) {
      extraFields.quizStats = {
        completedStages: Math.max(0, Math.min(12, Number(data.meta.completedStages || 0))),
        coins: Math.max(0, Math.min(10000, Number(data.meta.coins || 0))),
        correctCount: Math.max(0, Math.min(36, Number(data.meta.correctCount || 0))),
        clearedIds: Array.isArray(data.meta.clearedIds)
          ? data.meta.clearedIds.slice(0, 12).map((id) => String(id).slice(0, 30))
          : [],
      }
    }

    const { meta: _omitMeta, ...cleanData } = data
    const reference = db.collection('records').doc()
    const record = {
      ...cleanData,
      ...extraFields,
      id: reference.id,
      ownerUid: user.uid,
      ...(userName ? { userName } : {}),
      ...(alias ? { studentAlias: alias } : {}),
      ...(user.grade ? { grade: user.grade } : {}),
      ...(user.classNumber ? { classNumber: user.classNumber } : {}),
      ...(user.studentNumber ? { studentNumber: user.studentNumber } : {}),
      createdAt: new Date().toISOString(),
      status: data.kind === 'handoff'
        ? '교사 답변 대기'
        : data.kind === 'storybook'
          ? `모둠 동화 제출 (${extraFields.attemptNumber || 1}/3회)`
          : '저장 완료',
      sheetStatus: '대기',
    }
    await reference.set(record)
    let sheetStatus = '해당 없음'
    if (['question', 'handoff'].includes(data.kind)) {
      try { sheetStatus = await appendSheet(record, credentials) }
      catch { sheetStatus = '저장 실패 — Firebase에 보관됨' }
    }
    try { await reference.update({ sheetStatus }) } catch { sheetStatus += ' / 동기화 상태 기록 실패' }
    return {
      saved: true,
      id: reference.id,
      sheetStatus,
      ...(extraFields.attemptNumber ? { attemptNumber: extraFields.attemptNumber, maxAttempts: 3 } : {}),
    }
  },

  async getQuizLeaderboard(user, filter = {}) {
    const { db } = admin()
    const teacher = user.tutorRole === 'teacher'
    const targetGrade = (teacher ? filter.grade : user.grade) || user.grade || 2
    const targetClass = (teacher ? filter.classNumber : user.classNumber) || user.classNumber || null

    let query = db.collection('records').where('kind', '==', 'quiz')
    if (targetClass) query = query.where('classNumber', '==', targetClass)
    else if (!teacher) query = query.where('ownerUid', '==', user.uid)
    const snap = await query.select(
      'ownerUid', 'studentAlias', 'userName', 'group', 'grade', 'classNumber', 'quizStats', 'createdAt',
    ).get()
    const records = snap.docs.map((doc) => doc.data())
      .filter((record) => (record.grade ?? 2) === targetGrade)
    const rankings = rankQuizAttempts(records, user.uid, targetClass)

    // Build team members breakdown if student belongs to a class/team
    let teamMembers = []
    if (user.grade && user.classNumber) {
      try {
        const profile = await this.getClassProfile(user)
        if (profile.team && profile.teammates?.length) {
          teamMembers = profile.teammates.map((tm) => {
            const found = rankings.find((rk) => rk.alias === tm.alias && rk.classNumber === user.classNumber)
            return {
              alias: tm.alias,
              team: profile.team,
              completedStages: found?.completedStages || 0,
              coins: found?.coins || 0,
              isMe: tm.alias === profile.alias,
            }
          })
        }
      } catch {
        // Ignore optional roster lookup errors
      }
    }

    return {
      rankings,
      teamMembers,
      updatedAt: new Date().toISOString(),
    }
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
            const isSharedSub = rec.kind === 'submission' || rec.kind === 'storybook'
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
    if (!snapshot.exists || !['handoff', 'submission', 'storybook'].includes(snapshot.data().kind)) {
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
