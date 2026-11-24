import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

// Minimal DOM fixture for testing conversation state without a browser dependency.
class Element {
  children = []
  listeners = {}
  value = ''
  textContent = ''
  disabled = false
  hidden = true
  addEventListener(type, listener) { this.listeners[type] = listener }
  append(...children) {
    for (const child of children) child.parent = this
    this.children.push(...children)
  }
  remove() { this.parent.children = this.parent.children.filter((child) => child !== this) }
  replaceChildren() { this.children = [] }
  focus() {}
}

const source = (await readFile(new URL('../src/chat.js', import.meta.url), 'utf8'))
  .replace('export function', 'function')

function setup(request) {
  const elements = new Map()
  const document = {
    querySelector(selector) {
      if (!elements.has(selector)) elements.set(selector, new Element())
      return elements.get(selector)
    },
    createElement() { return new Element() },
  }
  const chat = runInNewContext(source + '\ninitChat(options)', { document, options: { request, getContext: () => ({ disease: '인플루엔자', group: 'A모둠' }), onRecord() {} } })
  const ui = (selector) => document.querySelector(selector)
  return { ui, chat }
}

const submit = (ui) => ui('#chat-form').listeners.submit({ preventDefault() {} })

test('초기 화면과 예시 대화는 자동 API 요청을 보내지 않는다', async () => {
  let calls = 0
  const request = async () => { calls++; return '답변' }
  const { ui, chat } = setup(request)
  assert.equal(ui('#messages').children.length, 1)
  chat.showSample('고정된 체험 예시')
  assert.equal(ui('#messages').children.length, 2)
  assert.equal(chat.getTranscript(), '')
  assert.equal(calls, 0)
})

test('중복 전송을 막고 성공한 대화를 다음 요청에 전달하며 초기화한다', async () => {
  const calls = []
  let finish
  const { ui } = setup((path, options) => {
    assert.equal(path, 'tutor')
    calls.push(JSON.parse(JSON.stringify(options.body.input)))
    return new Promise((resolve) => { finish = resolve })
  })
  ui('#message').value = '첫 질문'
  const first = submit(ui)
  assert.equal(ui('#send').disabled, true)
  assert.equal(ui('#reset').disabled, true)
  assert.equal(ui('#loading').hidden, false)
  ui('#message').value = '중복 질문'
  await submit(ui)
  assert.equal(calls.length, 1)
  finish({ answer: '<script>텍스트로 표시</script>', sources: [] })
  await first
  assert.equal(ui('#api-status').textContent, '요청 성공')
  assert.equal(ui('#loading').hidden, true)
  assert.equal(ui('#messages').children.at(-1).children[1].textContent, '<script>텍스트로 표시</script>')
  ui('#message').value = '다음 질문'
  const second = submit(ui)
  assert.deepEqual(calls[1], [
    { role: 'user', content: '첫 질문' },
    { role: 'assistant', content: '<script>텍스트로 표시</script>' },
    { role: 'user', content: '다음 질문' },
  ])
  finish({ answer: '둘째 답변', sources: [] })
  await second
  ui('#reset').listeners.click()
  assert.equal(ui('#messages').children.length, 1)
  ui('#message').value = '새 대화'
  const third = submit(ui)
  assert.deepEqual(calls[2], [{ role: 'user', content: '새 대화' }])
  finish({ answer: '새 답변', sources: [] })
  await third
})

test('실패한 질문은 복원하고 대화 기록에 넣지 않는다', async () => {
  let fail = true
  const { ui } = setup(async (path, options) => {
    if (fail) throw new Error('크레딧을 확인해 주세요.')
    assert.equal(options.body.input.length, 1)
    return { answer: '답변', sources: [] }
  })
  ui('#message').value = '실패할 질문'
  await submit(ui)
  assert.equal(ui('#api-status').textContent, '요청 실패')
  assert.equal(ui('#chat-error').hidden, false)
  assert.equal(ui('#message').value, '실패할 질문')
  assert.equal(ui('#messages').children.length, 1)
  assert.equal(ui('#send').disabled, false)
  fail = false
  await submit(ui)
  assert.equal(ui('#api-status').textContent, '요청 성공')
  assert.equal(ui('#chat-error').hidden, true)
})

test('로그인 계정 변경 시 이전 계정의 지연된 응답을 표시하지 않는다', async () => {
  let finish
  const { ui, chat } = setup(() => new Promise((resolve) => { finish = resolve }))
  ui('#message').value = '이전 계정 질문'
  const pending = submit(ui)
  chat.clear()
  finish({ answer: '이전 계정 답변', sources: [] })
  await pending
  assert.equal(ui('#messages').children.length, 1)
  assert.equal(chat.getTranscript(), '')
})
