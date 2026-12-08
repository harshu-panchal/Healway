import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

/** Auto-scrolling banner (admin managed banners). Renders nothing when empty. */
const BannerSlider = ({ banners = [] }) => {
  const navigate = useNavigate()
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (banners.length <= 1) return undefined
    const t = setInterval(() => setIndex((i) => (i + 1) % banners.length), 4000)
    return () => clearInterval(t)
  }, [banners.length])

  if (!banners.length) return null

  const open = (link) => {
    if (!link) return
    if (/^https?:\/\//.test(link)) window.open(link, '_blank', 'noopener,noreferrer')
    else navigate(link)
  }

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
      <div className="flex transition-transform duration-500 ease-out" style={{ transform: `translateX(-${index * 100}%)` }}>
        {banners.map((b, i) => (
          <div
            key={b._id || i}
            onClick={() => open(b.link)}
            className={`relative aspect-[21/9] w-full flex-shrink-0 overflow-hidden sm:aspect-[24/8] md:aspect-[3/1] lg:aspect-auto lg:h-64 ${b.link ? 'cursor-pointer' : ''}`}
          >
            <img src={b.imageUrl} alt={b.title || 'Banner'} className="h-full w-full object-cover" loading="lazy" />
            {b.title && (
              <div className="absolute inset-0 flex items-end bg-gradient-to-t from-slate-950/70 via-slate-900/20 to-transparent p-4">
                <h3 className="line-clamp-1 text-sm font-bold text-white drop-shadow-sm sm:text-base">{b.title}</h3>
              </div>
            )}
          </div>
        ))}
      </div>
      {banners.length > 1 && (
        <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1.5">
          {banners.map((b, i) => (
            <button
              key={b._id || i}
              onClick={() => setIndex(i)}
              aria-label={`Banner ${i + 1}`}
              className={`h-1.5 rounded-full transition-all ${i === index ? 'w-5 bg-white' : 'w-1.5 bg-white/60'}`}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default BannerSlider
