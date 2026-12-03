/**
 * Image picking helpers: Flutter WebView bridge and client side compression.
 *
 * Flutter (flutter_inappwebview) must register a JavaScript handler named "pickImage".
 *   Argument: { source: 'camera' | 'gallery', multiple: boolean }
 *   Returns:  { files: [{ base64, fileName, mimeType }] }   ({ files: [] } if the user cancels)
 */

export const isFlutterApp = () => Boolean(window.flutter_inappwebview?.callHandler)

const toFile = ({ base64, fileName, mimeType = 'image/jpeg' }) => {
  const data = base64.includes(',') ? base64.split(',')[1] : base64
  const bytes = Uint8Array.from(atob(data), (char) => char.charCodeAt(0))
  return new File([bytes], fileName || `photo_${Date.now()}.jpg`, { type: mimeType })
}

// Resolves to a list of Files, or null when the bridge is not available
export const pickFromFlutter = async (source, multiple = false) => {
  try {
    const result = await window.flutter_inappwebview.callHandler('pickImage', { source, multiple })
    if (!Array.isArray(result?.files)) return null
    return result.files.filter((file) => file?.base64).map(toFile)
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
