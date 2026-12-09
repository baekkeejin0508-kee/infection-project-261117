// User-provided 10 classroom activity illustrations + Laser border sweep animation

export const MENU_ICON_PATHS = {
  materials: '/menu-icons/materials.png',
  compare: '/menu-icons/compare.png',
  discuss: '/menu-icons/discuss.png',
  practice: '/menu-icons/practice.png',
  storybook: '/menu-icons/storybook.png',
  quiz: '/menu-icons/quiz.png',
  tutor: '/menu-icons/tutor.png',
  records: '/menu-icons/records.png',
  videos: '/menu-icons/videos.png',
  diseases: '/menu-icons/diseases.png',
}

export function decorateActivityButtons(root = document) {
  // Home screen 10 buttons: moderate illustration on TOP, single-line bold text BELOW
  const homeButtons = root.querySelectorAll('.student-home-links button[data-go]')
  for (const btn of homeButtons) {
    const key = btn.dataset.go
    const src = MENU_ICON_PATHS[key]
    if (!src || btn.querySelector('.btn-menu-illust')) continue
    const labelText = btn.textContent.trim()
    btn.innerHTML = `
      <img class="btn-menu-illust" src="${src}" alt="" width="48" height="48" decoding="async">
      <span class="btn-label-text">${labelText}</span>
    `
    btn.classList.add('laser-box-btn')
  }

  // Top "메뉴" dropdown 10 buttons: compact icon + single-line label
  const menuButtons = root.querySelectorAll('.activity-tabs button[data-view]')
  for (const btn of menuButtons) {
    const key = btn.dataset.view
    const src = MENU_ICON_PATHS[key]
    if (!src || btn.querySelector('.btn-menu-mini-illust')) continue
    const labelText = btn.textContent.trim()
    btn.innerHTML = `
      <img class="btn-menu-mini-illust" src="${src}" alt="" width="24" height="24" decoding="async">
      <span class="btn-label-text">${labelText}</span>
    `
    btn.classList.add('laser-box-btn')
  }

  const navTargets = root.querySelectorAll('#student-back, #student-forward, #student-home, #student-disease-list, #student-menu > summary, #logout')
  for (const el of navTargets) {
    el.classList.add('laser-box-btn')
  }

  root.addEventListener('click', (event) => {
    const target = event.target.closest('.laser-box-btn')
    if (!target || target.disabled) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    target.classList.remove('is-laser-sweeping')
    void target.offsetWidth
    target.classList.add('is-laser-sweeping')
    clearTimeout(target._laserTimer)
    target._laserTimer = setTimeout(() => {
      target.classList.remove('is-laser-sweeping')
    }, 850)
  })
}
