/**
 * Image picking helpers: Flutter WebView bridge and client side compression.
 *
 * Flutter (flutter_inappwebview) must register a JavaScript handler named "pickImage".
 *   Argument: { source: 'camera' | 'gallery', multiple: boolean }
 *   Returns:  { files: [{ base64, fileName, mimeType }] }   ({ files: [] } if the user cancels)
 */

export const isFlutterApp = () => Boolean(window.flutter_inappwebview?.callHandler)

const toFile = (item) => {
  const raw = item?.base64 || item?.dataUrl || item?.data || ''
  const mimeType = item?.mimeType || item?.type || 'image/jpeg'
  const data = raw.includes(',') ? raw.split(',')[1] : raw
  const bytes = Uint8Array.from(atob(data), (char) => char.charCodeAt(0))
  return new File([bytes], item?.fileName || item?.name || `photo_${Date.now()}.jpg`, { type: mimeType })
}

// Resolves to a list of Files, or null when the bridge is not available
export const pickFromFlutter = async (source, multiple = false) => {
  if (!isFlutterApp()) return null
  try {
    let result = await window.flutter_inappwebview.callHandler('pickImage', { source, multiple })
    if (typeof result === 'string') {
      try {
        result = JSON.parse(result)
      } catch {
        return null
      }
    }
    if (!result) return null
    if (result.cancelled === true) return []

    const rawList = Array.isArray(result)
      ? result
      : Array.isArray(result.files)
        ? result.files
        : (result.base64 || result.dataUrl || result.data)
          ? [result]
          : null

    if (!rawList) return null
    return rawList.filter((file) => file?.base64 || file?.dataUrl || file?.data).map(toFile)
  } catch (error) {
    console.error('Flutter image picker failed:', error)
    return null
  }
}

// Camera photos are large: scale down and re-encode as JPEG until they fit the upload limit
export const shrinkImage = async (file, maxBytes) => {
  if (!file.type.startsWith('image/') || file.size <= maxBytes) return file

  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()

    let side = 1600
    let blob = null
    do {
      const scale = Math.min(1, side / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(image.width * scale)
      canvas.height = Math.round(image.height * scale)
      const context = canvas.getContext('2d')
      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
      side = Math.round(side * 0.75)
    } while (blob && blob.size > maxBytes && side >= 400)

    if (!blob) return file
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' })
  } catch (error) {
    console.warn('Could not compress image, using the original', error)
    return file
  } finally {
    URL.revokeObjectURL(url)
  }
}

// Verification documents may be PDFs or images
export const DOCUMENT_ACCEPT = 'application/pdf,image/jpeg,image/png,image/webp'

export const isDocumentFile = (file) => DOCUMENT_ACCEPT.split(',').includes(file.type)
