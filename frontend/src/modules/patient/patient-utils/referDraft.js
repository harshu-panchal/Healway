// Keeps a half-filled referral form across a page refresh. sessionStorage: gone when the tab or app is closed.
const keyOf = (id) => `refer-draft:${id}`

export const readDraft = (id) => {
  try {
    return JSON.parse(sessionStorage.getItem(keyOf(id))) || null
  } catch {
    return null
  }
}

export const writeDraft = (id, draft) => {
  try {
    sessionStorage.setItem(keyOf(id), JSON.stringify(draft))
  } catch {
    // Storage full: keep the typed details and drop the recording
    try { sessionStorage.setItem(keyOf(id), JSON.stringify({ ...draft, voice: '' })) } catch { /* storage unavailable */ }
  }
}

export const clearDraft = (id) => sessionStorage.removeItem(keyOf(id))

export const blobToDataUrl = (blob) =>
  new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => resolve('')
    reader.readAsDataURL(blob)
  })

export const dataUrlToBlob = (dataUrl) => {
  const [head, body] = dataUrl.split(',')
  const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0))
  return new Blob([bytes], { type: head.slice(5).replace(';base64', '') })
}
