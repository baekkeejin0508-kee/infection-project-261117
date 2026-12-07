export function setupTutorSetupLock() {
  const dialog = document.querySelector('#tutor-connection')
  const unlock = document.querySelector('#unlock-tutor-settings')
  const fields = document.querySelector('#tutor-settings-fields')
  if (!dialog || !unlock || !fields) return

  unlock.addEventListener('click', () => {
    if (!dialog.open) return
    fields.disabled = false
    unlock.hidden = true
    document.querySelector('#openai-api-key')?.focus()
  })

  dialog.addEventListener('close', () => {
    fields.disabled = true
    unlock.hidden = false
  })
}
