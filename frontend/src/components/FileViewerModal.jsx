import { useEffect, useState } from 'react'
import { IoCloseOutline, IoDownloadOutline } from 'react-icons/io5'
import { FILE_VIEWER_EVENT } from '../utils/fileViewer'

const getKind = (type, source) => {
  if (type.startsWith('image/')) return 'image'
  if (type === 'application/pdf') return 'pdf'
  if (/\.(jpe?g|png|webp|gif)(\?|$)/i.test(source) || source.startsWith('data:image/')) return 'image'
  if (/\.pdf(\?|$)/i.test(source) || source.startsWith('data:application/pdf')) return 'pdf'
  return 'other'
}

const FileViewer = ({ url, name, onClose }) => {
  const [file, setFile] = useState(null)

  useEffect(() => {
    let active = true
    let objectUrl = ''

    // Load as a blob: the API forbids framing its own URL, and this also covers data: URLs
    fetch(url)
      .then(async (response) => {
        if (!response.ok) throw new Error('Could not load file')
        const blob = await response.blob()
        const kind = getKind(blob.type, `${url} ${name}`.trim())
        const typed = kind === 'pdf' ? new Blob([blob], { type: 'application/pdf' }) : blob
        objectUrl = URL.createObjectURL(typed)
        if (active) setFile({ src: objectUrl, kind })
        else URL.revokeObjectURL(objectUrl)
      })
      .catch((error) => {
        console.warn('File preview fetch failed:', error)
        const kind = getKind('', url)
        if (active) setFile({ src: url, kind: kind === 'image' ? 'image' : 'error' })
      })

    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [url, name])

  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && onClose()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const title = name || 'Preview'

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/80 p-2 sm:p-6" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <p className="truncate text-sm font-bold text-slate-900">{title}</p>
          <div className="flex shrink-0 items-center gap-2">
            {file && file.kind !== 'error' && (
              <a href={file.src} download={name || 'file'} aria-label="Download" className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100">
                <IoDownloadOutline className="h-5 w-5" />
              </a>
            )}
            <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100">
              <IoCloseOutline className="h-6 w-6" />
            </button>
          </div>
        </div>
        <div className="flex min-h-[40vh] flex-1 items-center justify-center overflow-auto bg-slate-100 p-3">
          {!file && <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-r-transparent" />}
          {file?.kind === 'image' && <img src={file.src} alt={title} className="max-h-[75vh] max-w-full object-contain" />}
          {file?.kind === 'pdf' && <iframe src={file.src} title={title} className="h-[75vh] w-full rounded-lg bg-white" />}
          {(file?.kind === 'other' || file?.kind === 'error') && (
            <p className="px-4 text-center text-sm text-slate-600">
              {file.kind === 'other' ? 'No preview for this file type. Use the download button.' : 'Could not load this file.'}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

const FileViewerModal = () => {
  const [target, setTarget] = useState(null)
  const [close] = useState(() => () => setTarget(null))

  useEffect(() => {
    const open = (event) => setTarget(event.detail)
    window.addEventListener(FILE_VIEWER_EVENT, open)
    return () => window.removeEventListener(FILE_VIEWER_EVENT, open)
  }, [])

  return target ? <FileViewer key={target.url} url={target.url} name={target.name} onClose={close} /> : null
}

export default FileViewerModal
