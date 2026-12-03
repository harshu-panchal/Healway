import { useRef, useState } from 'react'
import { IoCameraOutline, IoImageOutline } from 'react-icons/io5'
import { isFlutterApp, pickFromFlutter, shrinkImage } from '../utils/imagePicker'

/**
 * "Take Photo" + "Upload from Gallery" buttons.
 * Take Photo shows on mobile / tablet widths and inside the Flutter app.
 * onChange receives an event-like object: { target: { files, value } }
 */
const ImagePicker = ({ onChange, multiple = false, maxBytes = 2 * 1024 * 1024, className = '' }) => {
  const cameraRef = useRef(null)
  const galleryRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const inApp = isFlutterApp()

  const deliver = async (files) => {
    if (!files.length) return
    const prepared = await Promise.all(files.map((file) => shrinkImage(file, maxBytes)))
    await onChange({ target: { files: prepared, value: '' } })
  }

  const run = async (task) => {
    setBusy(true)
    try {
      await task()
    } finally {
      setBusy(false)
    }
  }

  const pick = (source, inputRef) => {
    if (!inApp) {
      inputRef.current?.click()
      return
    }
    run(async () => {
      const files = await pickFromFlutter(source, multiple)
      // null means the app has no handler yet: use the normal file input
      if (files === null) inputRef.current?.click()
      else await deliver(files)
    })
  }

  const handleInput = (event) => {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    run(() => deliver(files))
  }

  const buttonClass =
    'flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-primary hover:text-primary disabled:opacity-50'

  return (
    <div className={`flex flex-col gap-2 sm:flex-row ${className}`}>
      <button type="button" disabled={busy} onClick={() => pick('camera', cameraRef)} className={`${buttonClass} ${inApp ? '' : 'lg:hidden'}`}>
        <IoCameraOutline className="h-5 w-5 shrink-0" />
        Take Photo
      </button>
      <button type="button" disabled={busy} onClick={() => pick('gallery', galleryRef)} className={buttonClass}>
        <IoImageOutline className="h-5 w-5 shrink-0" />
        Upload from Gallery
      </button>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={handleInput} className="hidden" />
      <input ref={galleryRef} type="file" accept="image/*" multiple={multiple} onChange={handleInput} className="hidden" />
    </div>
  )
}

export default ImagePicker
