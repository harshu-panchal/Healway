import { useEffect, useState } from 'react'
import { IoCloudOfflineOutline } from 'react-icons/io5'

// Tells the user when the device loses its connection, and when it comes back
const OfflineBanner = () => {
  const [online, setOnline] = useState(() => navigator.onLine)
  const [restored, setRestored] = useState(false)

  useEffect(() => {
    let timer
    const goOffline = () => {
      clearTimeout(timer)
      setRestored(false)
      setOnline(false)
    }
    const goOnline = () => {
      setOnline(true)
      setRestored(true)
      timer = setTimeout(() => setRestored(false), 3000)
    }
    window.addEventListener('offline', goOffline)
    window.addEventListener('online', goOnline)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('online', goOnline)
    }
  }, [])

  if (online && !restored) return null

  return (
    <div role="status" className={`fixed inset-x-0 top-0 z-[10002] flex items-center justify-center gap-2 px-4 pb-2 pt-[calc(0.5rem+var(--app-safe-top))] text-center text-sm font-semibold text-white shadow-lg ${online ? 'bg-primary' : 'bg-red-600'}`}>
      {!online && <IoCloudOfflineOutline className="h-5 w-5 shrink-0" aria-hidden="true" />}
      {online ? 'You are back online' : 'No internet connection. Please check your network.'}
    </div>
  )
}

export default OfflineBanner
