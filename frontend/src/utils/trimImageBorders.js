// Many ready-made banners have a plain coloured strip drawn down the left and right.
// This cuts those strips off before upload, so the artwork fills the banner width.
const MAX_SHARE = 0.1 // never cut more than 10% from a side
const TOLERANCE = 24 // JPEG colours vary slightly

export const trimImageBorders = async (file) => {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file
  try {
    const bitmap = await createImageBitmap(file)
    const { width, height } = bitmap
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    context.drawImage(bitmap, 0, 0)
    const { data } = context.getImageData(0, 0, width, height)

    // A column is part of the border when nearly every pixel matches the corner colour
    const isPlain = (x, cornerX) => {
      const ref = cornerX * 4
      let different = 0
      for (let y = 0; y < height; y += 1) {
        const i = (y * width + x) * 4
        if ([0, 1, 2].some((c) => Math.abs(data[i + c] - data[ref + c]) > TOLERANCE)) different += 1
      }
      return different <= height * 0.01
    }

    const limit = Math.floor(width * MAX_SHARE)
    let left = 0
    while (left <= limit && isPlain(left, 0)) left += 1
    let right = 0
    while (right <= limit && isPlain(width - 1 - right, width - 1)) right += 1
    // A wider plain area is part of the design, so leave it alone
    if (left > limit) left = 0
    if (right > limit) right = 0
    if (!left && !right) return file

    // Two extra pixels remove the soft edge of the strip
    if (left) left += 2
    if (right) right += 2
    const output = document.createElement('canvas')
    output.width = width - left - right
    output.height = height
    output.getContext('2d').drawImage(canvas, left, 0, output.width, height, 0, 0, output.width, height)
    const blob = await new Promise((resolve) => output.toBlob(resolve, file.type, 0.92))
    return blob ? new File([blob], file.name, { type: file.type }) : file
  } catch {
    return file
  }
}
