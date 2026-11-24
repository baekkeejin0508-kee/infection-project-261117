export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status }
}

function text(value, name, max = 4000) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) {
    throw new HttpError(400, `${name}을(를) 1~${max}자로 입력해 주세요.`)
  }
  return value.trim()
}

export function validateHistory(input) {
  if (!Array.isArray(input) || !input.length || input.length > 20) throw new HttpError(400, '대화는 최대 20개 메시지까지 전송할 수 있습니다.')
  const result = input.map((item) => {
    if (!item || !['user', 'assistant'].includes(item.role)) throw new HttpError(400, '올바르지 않은 대화 형식입니다.')
    return { role: item.role, content: text(item.content, '메시지', item.role === 'assistant' ? 16000 : 4000) }
  })
  if (result.at(-1).role !== 'user') throw new HttpError(400, '마지막 메시지는 학생 질문이어야 합니다.')
  return result
}

export function createHandler(services) {
  return async (event) => {
    const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
    const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) })
    const route = event.path.split('/').filter(Boolean).at(-1)
    try {
      if (event.httpMethod === 'GET' && route === 'status') return reply(200, services.status())
      if (!['GET', 'POST', 'PATCH'].includes(event.httpMethod)) throw new HttpError(405, '지원하지 않는 요청 방식입니다.')
      const authorization = event.headers.authorization || event.headers.Authorization || ''
      if (!authorization.startsWith('Bearer ')) throw new HttpError(401, '로그인이 필요합니다.')
      const user = await services.verify(authorization.slice(7))
      if (!['student', 'teacher'].includes(user.tutorRole)) throw new HttpError(403, '교사의 수업 참여 승인이 필요합니다. 화면의 사용자 UID를 교사에게 전달해 주세요.')
      if (event.httpMethod === 'GET' && route === 'records') return reply(200, { records: await services.list(user) })
      if ((event.body || '').length > 200000) throw new HttpError(413, '입력한 내용이 너무 큽니다.')
      let body
      try { body = JSON.parse(event.body || '{}') } catch { throw new HttpError(400, '요청 형식을 읽을 수 없습니다.') }
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, '올바르지 않은 요청입니다.')
      if (event.httpMethod === 'PATCH' && route === 'records') {
        if (user.tutorRole !== 'teacher') throw new HttpError(403, '교사만 답변할 수 있습니다.')
        const id = text(body.id, '기록 ID', 100)
        if (!/^[\w-]+$/.test(id)) throw new HttpError(400, '올바르지 않은 기록 ID입니다.')
        await services.review(id, text(body.feedback, '교사 답변'))
        return reply(200, { saved: true })
      }
      if (event.httpMethod !== 'POST' || !['tutor', 'records'].includes(route)) throw new HttpError(404, '요청한 기능을 찾을 수 없습니다.')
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
      if (!['discussion', 'handoff', 'submission'].includes(body.kind)) throw new HttpError(400, '지원하지 않는 기록 종류입니다.')
      const content = text(body.content, '활동 내용', 12000)
      await services.limit(user.uid, 'records', 60)
      return reply(200, await services.save(user, { kind: body.kind, group, disease, content }))
    } catch (error) {
      return reply(error.status || 500, { error: error.status ? error.message : '서버에서 처리하지 못했습니다. 연결 설정을 확인하고 잠시 후 다시 시도해 주세요.' })
    }
  }
}
