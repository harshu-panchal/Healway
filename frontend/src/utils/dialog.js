// In-app replacements for window.confirm / window.prompt (<DialogModal /> is mounted in main.jsx)
export const DIALOG_EVENT = 'open-app-dialog'

const openDialog = (options) =>
  new Promise((resolve) => {
    window.dispatchEvent(new CustomEvent(DIALOG_EVENT, { detail: { ...options, resolve } }))
  })

// Resolves to true or false
export const confirmDialog = (options) => openDialog({ ...options, type: 'confirm' })

// Resolves to the entered text, or null when cancelled
export const promptDialog = (options) => openDialog({ ...options, type: 'prompt' })
