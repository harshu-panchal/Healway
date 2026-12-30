/**
 * Flutter WebView bridge helpers for camera & image picking.
 * Falls back cleanly to null in standard web browsers so native <input type="file"> is used.
 */

const dataUrlToFile = (dataUrl, fileName = `photo-${Date.now()}.jpg`, fallbackMime = 'image/jpeg') => {
  if (!dataUrl || typeof dataUrl !== 'string') return null

  let mimeType = fallbackMime
  let base64Body = dataUrl

  if (dataUrl.startsWith('data:')) {
    const [head, body] = dataUrl.split(',')
    if (!body) return null
    const match = head.match(/data:([^;]+);base64/i)
    if (match?.[1]) mimeType = match[1]
    base64Body = body
  }

  try {
    const binary = atob(base64Body)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i)
    }
    const ext = mimeType.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg'
    const finalName = fileName.includes('.') ? fileName : `${fileName}.${ext}`
    return new File([bytes], finalName, { type: mimeType })
  } catch {
    return null
  }
}

const normalizeFlutterImagePayload = (payload) => {
  if (!payload) return []
  const items = Array.isArray(payload) ? payload : (Array.isArray(payload.files) ? payload.files : [payload])
  const files = []

  for (const item of items) {
    if (!item) continue
    if (item instanceof File) {
      files.push(item)
      continue
    }
    if (typeof item === 'string') {
      const file = dataUrlToFile(item)
      if (file) files.push(file)
      continue
    }
    const rawData = item.dataUrl || item.base64 || item.data || ''
    const mimeType = item.mimeType || item.type || 'image/jpeg'
    const fileName = item.fileName || item.name || `photo-${Date.now()}.jpg`
    const file = dataUrlToFile(
      rawData.startsWith('data:') ? rawData : `data:${mimeType};base64,${rawData}`,
      fileName,
      mimeType
    )
    if (file) files.push(file)
  }

  return files
}

export const isFlutterWebView = () => {
  if (typeof window === 'undefined') return false
  return Boolean(
    window.flutter_inappwebview?.callHandler ||
    window.FlutterBridge ||
    window.webkit?.messageHandlers?.FlutterBridge
  )
}

/**
 * Ask the Flutter WebView host to capture or pick an image.
 * @param {'camera'|'gallery'} source
 * @returns {Promise<File[]|null>} File[] if handled by Flutter, or null to use browser input fallback.
 */
export const pickImagesFromFlutter = async (source = 'gallery') => {
  if (typeof window === 'undefined') return null

  // 1. flutter_inappwebview handler
  if (window.flutter_inappwebview?.callHandler) {
    const handlerNames = ['pickImage', source === 'camera' ? 'openCamera' : 'openGallery']
    for (const handlerName of handlerNames) {
      try {
        const result = await window.flutter_inappwebview.callHandler(handlerName, {
          source,
          multiple: source === 'gallery',
        })
        if (result === undefined || result === null) continue
        if (result?.cancelled) return []
        const files = normalizeFlutterImagePayload(result)
        return files
      } catch {
        // Try next handler name or fall back to browser input
      }
    }
  }

  // 2. Generic postMessage bridge (Android JavascriptChannel / iOS WKScriptMessageHandler)
  const postBridge = window.FlutterBridge?.postMessage
    ? (msg) => window.FlutterBridge.postMessage(msg)
    : window.webkit?.messageHandlers?.FlutterBridge?.postMessage
      ? (msg) => window.webkit.messageHandlers.FlutterBridge.postMessage(msg)
      : null

  if (postBridge) {
    return new Promise((resolve) => {
      let settled = false
      const cleanup = () => {
        window.removeEventListener('flutterImagePicked', onEvent)
        if (window.__onFlutterImagePicked === onCallback) {
          delete window.__onFlutterImagePicked
        }
      }
      const finish = (payload) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        cleanup()
        if (payload === null) return resolve(null)
        if (payload?.cancelled) return resolve([])
        resolve(normalizeFlutterImagePayload(payload))
      }
      const onEvent = (e) => finish(e?.detail)
      const onCallback = (payload) => finish(payload)

      window.addEventListener('flutterImagePicked', onEvent)
      window.__onFlutterImagePicked = onCallback

      // Fall back to native input if host doesn't respond within 1.5s
      const timer = setTimeout(() => finish(null), 1500)

      try {
        postBridge(JSON.stringify({ action: 'pickImage', source, multiple: source === 'gallery' }))
      } catch {
        finish(null)
      }
    })
  }

  return null
}
