export function createStudentNavigation(activate) {
  const disease = document.querySelector('#disease')
  const workspace = document.querySelector('#workspace')
  const menu = document.querySelector('#student-menu')
  const back = document.querySelector('#student-back')
  const forward = document.querySelector('#student-forward')
  const home = document.querySelector('#student-home')
  const backToList = document.querySelector('#student-disease-list')
  const previousTopic = document.querySelector('#previous-disease')
  const nextTopic = document.querySelector('#next-disease')

  let trail = []
  let forwardTrail = []
  let current = null
  let navigatingHistory = false

  function refresh() {
    workspace.dataset.studentView = current?.view || 'learn'
    back.hidden = false
    back.disabled = trail.length === 0
    if (forward) {
      forward.hidden = false
      forward.disabled = forwardTrail.length === 0
    }
    home.hidden = workspace.dataset.studentView === 'learn'
    backToList.hidden = workspace.dataset.studentView !== 'materials'
    const choices = [...disease.options]
    const index = choices.findIndex((option) => option.value === disease.value)
    previousTopic.disabled = index < 1
    nextTopic.disabled = index < 0 || index >= choices.length - 1
    previousTopic.textContent = previousTopic.disabled ? '이전 질환' : '← ' + choices[index - 1].text
    nextTopic.textContent = nextTopic.disabled ? '다음 질환' : choices[index + 1].text + ' →'
  }

  function visit(view) {
    const next = { view, disease: disease.value }
    if (current && !navigatingHistory && (current.view !== next.view || current.disease !== next.disease)) {
      trail.push(current)
      forwardTrail = []
      if (trail.length > 40) trail.shift()
    }
    current = next
    menu.open = false
    refresh()
  }

  function applyEntry(entry) {
    navigatingHistory = true
    if (entry.disease && disease.value !== entry.disease) {
      disease.value = entry.disease
      disease.dispatchEvent(new Event('change', { bubbles: true }))
    }
    activate(entry.view)
    navigatingHistory = false
  }

  function restore() {
    const prior = trail.pop()
    if (!prior) return
    if (current) forwardTrail.push(current)
    applyEntry(prior)
  }

  function goForward() {
    const next = forwardTrail.pop()
    if (!next) return
    if (current) trail.push(current)
    applyEntry(next)
  }

  menu.addEventListener('toggle', () => {
    if (menu.open && !current) visit('learn')
  })
  back.addEventListener('click', restore)
  forward?.addEventListener('click', goForward)
  home.addEventListener('click', () => activate('learn'))
  backToList.addEventListener('click', () => activate('diseases'))

  function stepTopic(offset) {
    const options = Array.from(disease.options)
    const chosen = options[options.findIndex((option) => option.value === disease.value) + offset]
    if (!chosen) return
    disease.value = chosen.value
    disease.dispatchEvent(new Event('change', { bubbles: true }))
  }

  previousTopic.addEventListener('click', () => stepTopic(-1))
  nextTopic.addEventListener('click', () => stepTopic(1))
  disease.addEventListener('change', () => {
    if (current?.view === 'materials' && !navigatingHistory) visit('materials')
    else {
      if (current && !navigatingHistory) current.disease = disease.value
      refresh()
    }
  })
  requestAnimationFrame(() => { if (!current) visit('learn') })
  return { visit }
}

export function setupPracticeSteps() {
  const form = document.querySelector('#practice-form')
  const pages = [...form.querySelectorAll('[data-practice-step]')]
  const prev = form.querySelector('#practice-back')
  const next = form.querySelector('#practice-next')
  const progress = form.querySelector('#practice-progress')
  let step = 0

  function show(index, focus = true) {
    step = index
    pages.forEach((page, pageIndex) => {
      page.hidden = pageIndex !== index
    })
    prev.hidden = index === 0
    next.hidden = index === pages.length - 1
    progress.textContent = (index + 1) + ' / ' + pages.length + '단계'
    if (focus) pages[index].querySelector('legend')?.focus({ preventScroll: true })
  }

  prev.addEventListener('click', () => show(step - 1))
  next.addEventListener('click', () => {
    const invalid = pages[step].querySelector(':invalid')
    if (invalid) invalid.reportValidity()
    else show(step + 1)
  })
  form.addEventListener('invalid', (event) => {
    const page = event.target.closest('[data-practice-step]')
    if (page?.hidden) show(pages.indexOf(page), false)
  }, true)
  show(0, false)
}
