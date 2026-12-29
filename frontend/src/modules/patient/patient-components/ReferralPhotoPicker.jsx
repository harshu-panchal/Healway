import { useRef } from 'react'
import { IoCameraOutline, IoCloseOutline, IoImagesOutline } from 'react-icons/io5'
import { getFileUrl } from '../../../utils/apiClient'
import { isFlutterWebView, pickImagesFromFlutter } from '../../../utils/flutterBridge'

const MAX_PHOTOS = 5
const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5MB

/**
 * Referral photo picker supporting Camera capture and Gallery upload,
 * with Flutter WebView bridge integration and standard browser fallback.
 */
const ReferralPhotoPicker = ({
  existingPhotos = [],
  newPhotos = [],
  onAddFiles,
  onRemoveExisting,
  onRemoveNew,
  onError,
}) => {
  const cameraInputRef = useRef(null)
  const galleryInputRef = useRef(null)

  const totalCount = existingPhotos.length + newPhotos.length
  const remaining = Math.max(0, MAX_PHOTOS - totalCount)

  const handleIncomingFiles = (fileList) => {
    const rawFiles = Array.from(fileList || [])
    if (rawFiles.length === 0) return

    if (remaining <= 0) {
      onError?.(`You can attach up to ${MAX_PHOTOS} photos.`)
      return
    }

    const validFiles = []
    for (const file of rawFiles) {
      if (!String(file.type || '').startsWith('image/')) {
        onError?.('Only image files are allowed.')
        continue
      }
      if (file.size > MAX_FILE_SIZE) {
        onError?.(`${file.name || 'Image'} exceeds the 5MB limit.`)
        continue
      }
      if (validFiles.length < remaining) {
        validFiles.push(file)
      } else {
        onError?.(`Only up to ${MAX_PHOTOS} photos can be attached.`)
        break
      }
    }

    if (validFiles.length > 0) {
      onAddFiles?.(validFiles)
    }
  }

  const handleCameraClick = () => {
    if (remaining <= 0) {
      onError?.(`You can attach up to ${MAX_PHOTOS} photos.`)
      return
    }
    if (!isFlutterWebView()) {
      cameraInputRef.current?.click()
      return
    }
    pickImagesFromFlutter('camera').then((flutterFiles) => {
      if (flutterFiles !== null) {
        handleIncomingFiles(flutterFiles)
      } else {
        cameraInputRef.current?.click()
      }
    })
  }

  const handleGalleryClick = () => {
    if (remaining <= 0) {
      onError?.(`You can attach up to ${MAX_PHOTOS} photos.`)
      return
    }
    if (!isFlutterWebView()) {
      galleryInputRef.current?.click()
      return
    }
    pickImagesFromFlutter('gallery').then((flutterFiles) => {
      if (flutterFiles !== null) {
        handleIncomingFiles(flutterFiles)
      } else {
        galleryInputRef.current?.click()
      }
    })
  }

  return (
    <div>
      <p className="mb-1 text-sm font-semibold text-slate-700">
        Add Photos <span className="font-normal text-slate-400">(optional, up to {MAX_PHOTOS})</span>
      </p>
      <p className="mb-2.5 text-xs text-slate-500">
        Capture a photo with the camera or upload prescription, report, or clinical images.
      </p>

      {/* Hidden inputs for standard webapp / browser fallback */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={(e) => {
          handleIncomingFiles(e.target.files)
          e.target.value = ''
        }}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        onChange={(e) => {
          handleIncomingFiles(e.target.files)
          e.target.value = ''
        }}
      />

      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={handleCameraClick}
          disabled={remaining <= 0}
          className="inline-flex items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-secondary transition hover:border-primary hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <IoCameraOutline className="h-5 w-5 text-primary" />
          Camera
        </button>

        <button
          type="button"
          onClick={handleGalleryClick}
          disabled={remaining <= 0}
          className="inline-flex items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-secondary transition hover:border-primary hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <IoImagesOutline className="h-5 w-5 text-primary" />
          Upload Image
        </button>
      </div>

      {totalCount > 0 && (
        <div className="mt-3 flex flex-wrap gap-2.5">
          {existingPhotos.map((url, idx) => (
            <div
              key={`existing-${url}-${idx}`}
              className="group relative h-20 w-20 overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
            >
              <img
                src={getFileUrl(url)}
                alt={`Referral attachment ${idx + 1}`}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => onRemoveExisting?.(idx)}
                aria-label="Remove photo"
                className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/70 text-white transition hover:bg-red-600"
              >
                <IoCloseOutline className="h-4 w-4" />
              </button>
            </div>
          ))}

          {newPhotos.map((item, idx) => (
            <div
              key={`new-${item.previewUrl}-${idx}`}
              className="group relative h-20 w-20 overflow-hidden rounded-xl border border-primary/40 bg-slate-50"
            >
              <img
                src={item.previewUrl}
                alt={`Selected attachment ${idx + 1}`}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => onRemoveNew?.(idx)}
                aria-label="Remove photo"
                className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/70 text-white transition hover:bg-red-600"
              >
                <IoCloseOutline className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default ReferralPhotoPicker
