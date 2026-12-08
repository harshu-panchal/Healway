import { useEffect, useState } from 'react'
import { IoCallOutline, IoChevronForwardOutline, IoLogoWhatsapp, IoMegaphoneOutline } from 'react-icons/io5'
import { openFileViewer } from '../utils/fileViewer'
import { getFileUrl } from '../utils/apiClient'

const formatWhatsappNumber = (number) => {
  const cleaned = String(number || '').replace(/\D/g, '')
  if (cleaned.length === 10) return `91${cleaned}`
  if (cleaned.length === 11 && cleaned.startsWith('0')) return `91${cleaned.substring(1)}`
  return cleaned
}

const LONG_TEXT = 180

const actionClass = 'flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition'

const AnnouncementCard = ({ announcement: ann, from, phone, whatsapp, onViewSender }) => {
  const [expanded, setExpanded] = useState(false)
  const [imgError, setImgError] = useState(false)
  const official = ann.senderRole === 'Admin'
  const isLong = (ann.content || '').length > LONG_TEXT || (ann.content || '').split('\n').length > 4
  const callNumber = ann.contactNumber || phone
  const chatNumber = ann.whatsappNumber || whatsapp
  const imageUrl = getFileUrl(ann.image)

  useEffect(() => {
    setImgError(false)
  }, [imageUrl])

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm sm:flex sm:items-start sm:gap-5 sm:p-4">
      {imageUrl && !imgError && (
        <button type="button" onClick={() => openFileViewer(imageUrl, 'Announcement')} className="block w-full cursor-zoom-in sm:w-56 sm:shrink-0">
          <img src={imageUrl} alt={ann.title} onError={() => setImgError(true)} className="h-auto w-full sm:rounded-xl" />
        </button>
      )}

      <div className="min-w-0 flex-1 p-4 sm:p-0">
        <div className="flex items-center justify-between gap-3">
          <span className={`inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold ${official ? 'text-primary-dark' : 'text-slate-600'}`}>
            <IoMegaphoneOutline className="h-4 w-4 shrink-0" />
            <span className="truncate">{from}</span>
          </span>
          <time className="shrink-0 text-xs text-slate-400">
            {new Date(ann.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
          </time>
        </div>

        <h2 className="mt-2 break-words text-base font-bold leading-snug text-secondary">{ann.title}</h2>
        <p className={`mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-600 ${isLong && !expanded ? 'line-clamp-4' : ''}`}>{ann.content}</p>
        {isLong && (
          <button type="button" onClick={() => setExpanded(!expanded)} className="mt-1 text-xs font-bold text-primary">
            {expanded ? 'Show less' : 'Read more'}
          </button>
        )}

        {(callNumber || chatNumber || onViewSender) && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            {callNumber && (
              <a href={`tel:${callNumber.replace(/[^\d+]/g, '')}`} className={`${actionClass} border-slate-200 text-slate-700 hover:bg-slate-50`}>
                <IoCallOutline className="h-4 w-4" /> Call Support
              </a>
            )}
            {chatNumber && (
              <a href={`https://wa.me/${formatWhatsappNumber(chatNumber)}`} target="_blank" rel="noopener noreferrer" className={`${actionClass} border-emerald-200 text-emerald-700 hover:bg-emerald-50`}>
                <IoLogoWhatsapp className="h-4 w-4" /> WhatsApp
              </a>
            )}
            {onViewSender && (
              <button type="button" onClick={onViewSender} className="ml-auto flex items-center gap-1 text-xs font-bold text-primary">
                View Doctor <IoChevronForwardOutline />
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  )
}

export default AnnouncementCard
