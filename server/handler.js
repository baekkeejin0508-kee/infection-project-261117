export class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message)
    this.status = status
    if (extra.code) this.code = extra.code
    if (extra.indexUrl) this.indexUrl = extra.indexUrl
  }
}

function text(value, name, max = 4000) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) {
    throw new HttpError(400, `${name}을(를) 1~${max}자로 입력해 주세요.`)
  }
  return value.trim()
}

function parseIntParam(raw, name, min, max, required = false) {
  if (raw === undefined || raw === null || raw === '') {
    if (required) throw new HttpError(400, `${name}을(를) 선택해 주세요.`)
    return null
  }
  const parsed = Number(raw)
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new HttpError(400, `올바르지 않은 ${name}입니다.`)
  }
  return parsed
}

function parseQuery(event) {
  const params = { ...(event.queryStringParameters || {}) }
  if (typeof event.rawQuery === 'string' && event.rawQuery) {
    for (const [k, v] of new URLSearchParams(event.rawQuery)) params[k] = v
  }
  const pathStr = String(event.path || '')
  const qIdx = pathStr.indexOf('?')
  if (qIdx >= 0) {
    for (const [k, v] of new URLSearchParams(pathStr.slice(qIdx + 1))) {
      if (!(k in params)) params[k] = v
    }
  }
  return params
}

export function validateHistory(input) {
  if (!Array.isArray(input) || !input.length || input.length > 20) {
    throw new HttpError(400, '대화는 최대 20개 메시지까지 전송할 수 있습니다.')
  }
  const result = input.map((item) => {
    if (!item || !['user', 'assistant'].includes(item.role)) {
      throw new HttpError(400, '올바르지 않은 대화 형식입니다.')
    }
    return { role: item.role, content: text(item.content, '메시지', item.role === 'assistant' ? 16000 : 4000) }
  })
  if (result.at(-1).role !== 'user') throw new HttpError(400, '마지막 메시지는 학생 질문이어야 합니다.')
  return result
}

function sanitizeEvaluation(raw) {
  if (raw === undefined || raw === null) return null
  if (typeof raw !== 'object' || Array.isArray(raw)) throw new HttpError(400, '올바르지 않은 평가 형식입니다.')
  const score = Number(raw.score)
  const maxScore = Number(raw.maxScore ?? 100)
  if (!Number.isFinite(score) || score < 0 || score > maxScore || maxScore <= 0 || maxScore > 1000) {
    throw new HttpError(400, '평가 점수는 0~100점 범위여야 합니다.')
  }
  const rubric = Array.isArray(raw.rubric)
    ? raw.rubric.slice(0, 10).map((item) => ({
      id: String(item?.id || '').slice(0, 40),
      criterion: String(item?.criterion || '').trim().slice(0, 80),
      standard: String(item?.standard || '').trim().slice(0, 180),
      score: Math.max(0, Math.min(Number(item?.max || 25), Number(item?.score || 0))),
      max: Math.max(1, Math.min(100, Number(item?.max || 25))),
    }))
    : []
  const gradeLevel = typeof raw.gradeLevel === 'string' ? raw.gradeLevel.trim().slice(0, 20) : ''
  return {
    score: Math.round(score),
    maxScore: Math.round(maxScore),
    gradeLevel,
    rubric,
    evaluatedAt: new Date().toISOString(),
  }
}

function parseJsonBody(event) {
  if ((event.body || '').length > 200000) throw new HttpError(413, '입력한 내용이 너무 큽니다.')
  let body
  try { body = JSON.parse(event.body || '{}') } catch { throw new HttpError(400, '요청 형식을 읽을 수 없습니다.') }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, '올바르지 않은 요청입니다.')
  return body
}

export function createHandler(services) {
  return async (event) => {
    const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
    const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) })
    const cleanPath = String(event.path || '').split('?')[0]
    const route = cleanPath.split('/').filter(Boolean).at(-1)
    const query = parseQuery(event)

    try {
      if (event.httpMethod === 'GET' && route === 'status') {
        return reply(200, await services.status())
      }
      if (event.httpMethod === 'POST' && route === 'class-login') {
        if (typeof services.classLogin !== 'function') throw new HttpError(503, '개인 접속코드 로그인이 설정되지 않았습니다.')
        const body = parseJsonBody(event)
        const code = text(body.code, '개인 접속코드', 60)
        return reply(200, await services.classLogin(code))
      }

      if (!['GET', 'POST', 'PATCH'].includes(event.httpMethod)) {
        throw new HttpError(405, '지원하지 않는 요청 방식입니다.')
      }

      const authorization = event.headers?.authorization || event.headers?.Authorization || ''
      if (!authorization.startsWith('Bearer ')) throw new HttpError(401, '로그인이 필요합니다.')
      const user = await services.verify(authorization.slice(7))
      if (!['student', 'teacher'].includes(user.tutorRole)) {
        throw new HttpError(403, '교사의 수업 참여 승인이 필요합니다. 화면의 사용자 UID를 교사에게 전달해 주세요.')
      }

      if (event.httpMethod === 'GET' && route === 'tutor-connection') {
        if (typeof services.getTutorConnection !== 'function') {
          const st = await services.status()
          return reply(200, { keyConfigured: Boolean(st.openai), verified: false, ready: Boolean(st.openai), ragEnabled: Boolean(st.rag), expiresAt: null })
        }
        return reply(200, await services.getTutorConnection())
      }

      if (event.httpMethod === 'POST' && route === 'tutor-connection') {
        if (user.tutorRole !== 'teacher') throw new HttpError(403, '교사만 OpenAI 연결을 설정할 수 있습니다.')
        if (typeof services.setTutorConnection !== 'function') throw new HttpError(503, 'OpenAI 연결 설정 기능을 사용할 수 없습니다.')
        const body = parseJsonBody(event)
        const key = text(body.key, 'OpenAI API Key', 512)
        const vectorStore = typeof body.vectorStore === 'string' ? body.vectorStore.trim().slice(0, 120) : ''
        const rawHours = Number(body.hours)
        const hours = Number.isFinite(rawHours) ? Math.min(24, Math.max(1, Math.round(rawHours))) : 24
        return reply(200, await services.setTutorConnection({ key, vectorStore, hours }, user))
      }

      if (event.httpMethod === 'GET' && route === 'class-profile') {
        if (typeof services.getClassProfile !== 'function') return reply(200, { alias: '', team: '', teammates: [], teamLeaderAlias: '' })
        return reply(200, await services.getClassProfile(user))
      }

      if (event.httpMethod === 'POST' && route === 'team-leader') {
        if (typeof services.setTeamLeader !== 'function') throw new HttpError(503, '모둠 대표 설정 기능을 사용할 수 없습니다.')
        const body = parseJsonBody(event)
        const leaderAlias = text(body.leaderAlias, '모둠 대표 별명', 40)
        const team = typeof body.team === 'string' ? body.team.trim().slice(0, 40) : ''
        return reply(200, await services.setTeamLeader(user, { leaderAlias, team }))
      }

      if (route === 'quiz-review' && event.httpMethod === 'GET') {
        return reply(200, await services.getQuizReview(user))
      }
      if (route === 'quiz-review' && event.httpMethod === 'POST') {
        return reply(200, await services.startQuizReview(user))
      }

      if (event.httpMethod === 'GET' && route === 'quiz-leaderboard') {
        if (typeof services.getQuizLeaderboard !== 'function') return reply(200, { rankings: [], teamMembers: [] })
        const grade = parseIntParam(query.grade, '학년', 1, 3, false)
        const classNumber = parseIntParam(query.class, '반', 1, 5, false)
        return reply(200, await services.getQuizLeaderboard(user, { grade, classNumber }))
      }

      if (event.httpMethod === 'GET' && route === 'class-roster') {
        if (user.tutorRole !== 'teacher') throw new HttpError(403, '교사만 학급 명단을 조회할 수 있습니다.')
        if (typeof services.getClassRoster !== 'function') throw new HttpError(503, '학급 명단 기능을 사용할 수 없습니다.')
        const grade = parseIntParam(query.grade ?? '2', '학년', 1, 3, true)
        const classNumber = parseIntParam(query.class, '반', 1, 5, true)
        return reply(200, await services.getClassRoster(grade, classNumber))
      }

      if (event.httpMethod === 'POST' && route === 'class-roster') {
        if (user.tutorRole !== 'teacher') throw new HttpError(403, '교사만 모둠을 편성할 수 있습니다.')
        if (typeof services.assignClassTeams !== 'function') throw new HttpError(503, '모둠 편성 기능을 사용할 수 없습니다.')
        const grade = parseIntParam(query.grade ?? '2', '학년', 1, 3, true)
        const classNumber = parseIntParam(query.class, '반', 1, 5, true)
        return reply(200, await services.assignClassTeams(grade, classNumber))
      }

      if (event.httpMethod === 'GET' && route === 'class-codes') {
        if (user.tutorRole !== 'teacher') throw new HttpError(403, '교사만 접속코드 엑셀을 내려받을 수 있습니다.')
        if (typeof services.exportClassCodes !== 'function') throw new HttpError(503, '접속코드 내려받기 기능을 사용할 수 없습니다.')
        const grade = parseIntParam(query.grade ?? '2', '학년', 1, 3, true)
        return reply(200, await services.exportClassCodes(grade))
      }

      if (event.httpMethod === 'GET' && route === 'records') {
        const grade = parseIntParam(query.grade, '학년', 1, 3, false)
        const classNumber = parseIntParam(query.class, '반', 1, 5, false)
        const records = classNumber !== null
          ? await services.list(user, { grade: grade ?? 2, classNumber })
          : await services.list(user)
        return reply(200, { records })
      }

      const body = parseJsonBody(event)

      if (event.httpMethod === 'PATCH' && route === 'records') {
        if (user.tutorRole !== 'teacher') throw new HttpError(403, '교사만 답변할 수 있습니다.')
        const id = text(body.id, '기록 ID', 100)
        if (!/^[\w-]+$/.test(id)) throw new HttpError(400, '올바르지 않은 기록 ID입니다.')
        const evaluation = sanitizeEvaluation(body.evaluation)
        const feedback = evaluation
          ? (typeof body.feedback === 'string' ? body.feedback.trim().slice(0, 4000) : '')
          : text(body.feedback, '교사 답변')
        if (evaluation) await services.review(id, feedback, evaluation)
        else await services.review(id, feedback)
        return reply(200, { saved: true, ...(evaluation ? { evaluation } : {}) })
      }

      if (event.httpMethod !== 'POST' || !['tutor', 'records'].includes(route)) {
        throw new HttpError(404, '요청한 기능을 찾을 수 없습니다.')
      }

      const group = typeof body.group === 'string' ? body.group.trim().slice(0, 40) : ''
      const disease = text(body.disease, '학습 주제', 40)

      if (route === 'tutor') {
        const input = validateHistory(body.input)
        const context = typeof body.context === 'string' ? body.context.slice(0, 6000) : ''
        await services.limit(user.uid, 'tutor', 30)
        const result = await services.answer(input, { disease, context })
        let record
        try {
          record = await services.save(user, { kind: 'question', group, disease, question: input.at(-1).content, ...result })
        } catch {
          record = { saved: false, warning: '답변은 받았지만 학습 기록을 저장하지 못했습니다. 기록을 내려받아 교사에게 전달해 주세요.' }
        }
        return reply(200, { ...result, ...record })
      }

      if (!['discussion', 'handoff', 'submission', 'storybook', 'quiz'].includes(body.kind)) {
        throw new HttpError(400, '지원하지 않는 기록 종류입니다.')
      }
      const maxLen = body.kind === 'storybook' ? 16000 : 12000
      const content = text(body.content, '활동 내용', maxLen)
      const meta = body.meta && typeof body.meta === 'object' && !Array.isArray(body.meta) ? body.meta : null
      await services.limit(user.uid, 'records', 120)
      return reply(200, await services.save(user, { kind: body.kind, group, disease, content, ...(meta ? { meta } : {}) }))
    } catch (error) {
      const payload = {
        error: error.status ? error.message : '서버에서 처리하지 못했습니다. 연결 설정을 확인하고 잠시 후 다시 시도해 주세요.',
      }
      if (error.code) payload.code = error.code
      if (error.indexUrl) payload.indexUrl = error.indexUrl
      return reply(error.status || 500, payload)
    }
  }
}
