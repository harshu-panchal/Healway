import AnnouncementCard from '../../../components/AnnouncementCard'
import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { IoMegaphoneOutline } from 'react-icons/io5'
import { getAnnouncements } from '../patient-services/patientService'
import { getPublicFooterSettings } from '../../../services/publicSettingsService'
import { useToast } from '../../../contexts/ToastContext'
import PageLoader from '../../../components/PageLoader'

const PatientAnnouncements = () => {
  const navigate = useNavigate()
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
      const data = await getAnnouncements()
      setAnnouncements(data)
    } catch (error) {
      toast.error('Failed to fetch announcements')
    } finally {
      setLoading(false)
    }
  }

  if (loading && announcements.length === 0) return <PageLoader />

  return (
    <div className="container mx-auto px-4 py-6 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900">Announcements</h1>
        <p className="text-slate-500 text-sm mt-1">Stay updated with latest news from your doctors and RefNex</p>
      </div>

      {announcements.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-dashed border-slate-300">
          <div className="bg-slate-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
            <IoMegaphoneOutline className="text-3xl text-slate-400" />
          </div>
          <h3 className="text-lg font-semibold text-slate-900">No announcements for you</h3>
          <p className="text-slate-500 mt-1 max-w-xs mx-auto">You'll see updates here when your doctors or admin post something new.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {announcements.map((ann) => {
            const sender = ann.senderRole !== 'Admin' ? ann.senderId : null
            return (
              <AnnouncementCard
                key={ann._id}
                announcement={ann}
                from={ann.senderRole === 'Admin' ? 'RefNex Admin' : `Dr. ${sender?.name || sender?.firstName || 'Unknown'}`}
                phone={supportPhone}
                whatsapp={whatsappNumber}
                onViewSender={sender ? () => navigate(`/patient/doctors/${sender._id || sender.id || sender}`) : undefined}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}

export default PatientAnnouncements
