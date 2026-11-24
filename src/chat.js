export function initChat({ request, getContext, onRecord, onChatProgress }) {
  const form = document.querySelector('#chat-form')
  const input = document.querySelector('#message')
  const send = document.querySelector('#send')
  const reset = document.querySelector('#reset')
  const messages = document.querySelector('#messages')
  const status = document.querySelector('#api-status')
  const loading = document.querySelector('#loading')
  const error = document.querySelector('#chat-error')
  let history = []
  let busy = false
  let generation = 0

  function addMessage(role, text, sources = []) {
    const article = document.createElement('article')
    article.className = `message ${role}`
    const label = document.createElement('h3')
    label.textContent = role === 'user' ? '나의 질문' : '보건튜터'
    const content = document.createElement('p')
    content.textContent = text
    article.append(label, content)
    if (sources.length) {
      const source = document.createElement('p')
      source.className = 'source-note'
      source.textContent = `검색 근거: ${sources.join(' · ')} (정확한 쪽수는 원문에서 확인)`
      article.append(source)
    }
    messages.append(article)
    messages.scrollTop = messages.scrollHeight
    return article
  }
  const welcome = () => addMessage('assistant', '어떤 부분이 궁금한가요? 먼저 알고 있는 내용을 한 문장으로 적어보세요. 수업자료를 근거로 함께 생각해 볼게요.')
  welcome()

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    const question = input.value.trim()
    if (busy || !question) return
    busy = true
    send.disabled = reset.disabled = input.disabled = true
    loading.hidden = false
    error.hidden = true
    const userMessage = addMessage('user', question)
    const pending = [...history, { role: 'user', content: question }].slice(-20)
    const context = getContext()
    const requestGeneration = generation
    input.value = ''
    try {
      const result = await request('tutor', { method: 'POST', body: { input: pending, ...context } })
      if (requestGeneration !== generation) return
      history = [...pending, { role: 'assistant', content: result.answer }]
      addMessage('assistant', result.answer, result.sources)
      status.textContent = '요청 성공'
      onRecord({ ...result, question, disease: context.disease, group: context.group })
      if (typeof onChatProgress === 'function') {
        onChatProgress({
          history,
          turns: history.filter((m) => m.role === 'user').length,
        })
      }
      if (result.warning || result.teacherReviewNeeded) {
        error.textContent = result.warning || '근거가 부족하거나 교사 확인이 필요합니다. 아래 교사 질문 보내기를 이용해 주세요.'
        error.hidden = false
      }
    } catch (cause) {
      if (requestGeneration !== generation) return
      status.textContent = '요청 실패'
      error.textContent = cause.message
      error.hidden = false
      userMessage.remove()
      input.value = question
    } finally {
      busy = false
      send.disabled = reset.disabled = input.disabled = false
      loading.hidden = true
      input.focus()
    }
  })
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
      event.preventDefault()
      form.requestSubmit()
    }
  })
  reset.addEventListener('click', () => {
    if (busy) return
    history = []
    messages.replaceChildren()
    input.value = ''
    error.hidden = true
    welcome()
    if (typeof onChatProgress === 'function') {
      onChatProgress({ history: [], turns: 0 })
    }
    input.focus()
  })
  return {
    clear() {
      generation++
      history = []
      messages.replaceChildren()
      input.value = ''
      error.hidden = true
      welcome()
      if (typeof onChatProgress === 'function') {
        onChatProgress({ history: [], turns: 0 })
      }
    },
    showSample(text) { if (!busy) addMessage('assistant', text) },
    getTranscript() { return history.map((item) => `${item.role === 'user' ? '학생' : '보건튜터'}: ${item.content}`).join('\n\n') },
    getRawHistory() { return [...history] },
  }
}
