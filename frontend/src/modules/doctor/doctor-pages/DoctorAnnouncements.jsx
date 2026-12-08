import AnnouncementCard from '../../../components/AnnouncementCard'
import React, { useState, useEffect } from 'react'
import { IoMegaphoneOutline } from 'react-icons/io5'
import { useToast } from '../../../contexts/ToastContext'
import { getMyAnnouncements } from '../doctor-services/doctorService'
import { getPublicFooterSettings } from '../../../services/publicSettingsService'
import PageLoader from '../../../components/PageLoader'

const DoctorAnnouncements = () => {
  const [announcements, setAnnouncements] = useState([])
  const [loading, setLoading] = useState(true)
  const [supportPhone, setSupportPhone] = useState('')
  const [whatsappNumber, setWhatsappNumber] = useState('')
  const toast = useToast()

  useEffect(() => {
    fetchAnnouncements()
    fetchSupportSettings()
  }, [])

  const fetchSupportSettings = async () => {
    try {
      const response = await getPublicFooterSettings()
      if (response) {
        setSupportPhone(response.supportPhone || '')
        setWhatsappNumber(response.whatsappNumber || '')
      }
    } catch (error) {
      console.error('Failed to fetch support settings:', error)
    }
  }

  const fetchAnnouncements = async () => {
    try {
      setLoading(true)
      const data = await getMyAnnouncements()
      setAnnouncements(data || [])
    } catch (error) {
      toast.error('Failed to fetch announcements')
    } finally {
      setLoading(false)
    }
  }

  if (loading && announcements.length === 0) return <PageLoader />

  return (
    <div className="container mx-auto px-4 py-6 max-w-4xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Announcements</h1>
          <p className="text-slate-500 text-sm mt-1">Updates from RefNex Admin</p>
        </div>
      </div>

      {announcements.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-dashed border-slate-300">
          <div className="bg-slate-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
            <IoMegaphoneOutline className="text-3xl text-slate-400" />
          </div>
          <h3 className="text-lg font-semibold text-slate-900">No announcements yet</h3>
          <p className="text-slate-500 mt-1 max-w-xs mx-auto">Wait for official updates from admin.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {announcements.map((ann) => (
            <AnnouncementCard
              key={ann._id}
              announcement={ann}
              from={ann.senderRole === 'Admin' ? 'RefNex Admin' : `Dr. ${ann.senderId?.firstName || 'Staff'}`}
              phone={supportPhone}
              whatsapp={whatsappNumber}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default DoctorAnnouncements
