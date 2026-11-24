export function initInteractions(root = document, motion = window.matchMedia('(prefers-reduced-motion: reduce)')) {
  root.addEventListener('click', (event) => {
    const button = event.target.closest('button')
    if (!button || button.disabled || motion.matches) return
    button.animate([
      { transform: 'translateY(0) scale(1)' },
      { transform: 'translateY(2px) scale(.96)', offset: .35 },
      { transform: 'translateY(-2px) scale(1.02)', offset: .7 },
      { transform: 'translateY(0) scale(1)' },
    ], { duration: 320, easing: 'ease-out' })
    if (button.matches('[data-view], [data-go]')) {
      root.querySelector('.view:not([hidden])')?.animate([
        { opacity: .4, transform: 'translateY(9px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ], { duration: 260, easing: 'ease-out' })
    }
  })
}
