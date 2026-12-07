export function createStudentNavigation(activate) {
  const disease = document.querySelector('#disease')
  const workspace = document.querySelector('#workspace')
  const menu = document.querySelector('#student-menu')
  const back = document.querySelector('#student-back')
  const home = document.querySelector('#student-home')
  const backToList = document.querySelector('#student-disease-list')
  const previousTopic = document.querySelector('#previous-disease')
  const nextTopic = document.querySelector('#next-disease')

  let trail = []
  let current = null
  let goingBack = false

  function refresh() {
    workspace.dataset.studentView = current?.view || 'learn'
    back.hidden = trail.length === 0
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
    if (current && !goingBack && (current.view !== next.view || current.disease !== next.disease)) {
      trail.push(current)
      if (trail.length > 40) trail.shift()
    }
    current = next
    menu.open = false
    refresh()
  }

  function restore() {
    const prior = trail.pop()
    if (!prior) return
    goingBack = true
    if (prior.disease && disease.value !== prior.disease) {
      disease.value = prior.disease
      disease.dispatchEvent(new Event('change', { bubbles: true }))
    }
    activate(prior.view)
    goingBack = false
  }

  menu.addEventListener('toggle', () => {
    if (menu.open && !current) visit('learn')
  })
  back.addEventListener('click', restore)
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
    if (current?.view === 'materials' && !goingBack) visit('materials')
    else {
      if (current && !goingBack) current.disease = disease.value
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
