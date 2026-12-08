import { useEffect, useRef, useState } from 'react'
import { IoImageOutline } from 'react-icons/io5'
import { getAdminSettings, updateAdminSettings, uploadBrandingLogo } from '../admin-services/adminService'
import { useBranding } from '../../../contexts/BrandingContext'
import { useToast } from '../../../contexts/ToastContext'
import PageLoader from '../../../components/PageLoader'

const input = 'w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20'

const AdminBranding = () => {
  const toast = useToast()
  const { refresh } = useBranding()
  const fileRef = useRef(null)
  const [form, setForm] = useState({ name: '', tagline: '', logo: '' })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    getAdminSettings()
      .then((res) => {
        const p = res?.data?.platformSettings || {}
        setForm({ name: p.name || 'RefNex', tagline: p.tagline || '', logo: p.logo || '' })
      })
      .catch((e) => toast.error(e.message || 'Failed to load branding'))
      .finally(() => setLoading(false))
  }, [toast])

  const onLogo = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploading(true)
    try {
      const { url } = await uploadBrandingLogo(file)
      setForm((f) => ({ ...f, logo: url }))
      toast.success('Logo uploaded. Click Save to apply.')
    } catch (error) {
      toast.error(error.message || 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  const save = async () => {
    if (!form.name.trim()) return toast.error('App name is required')
    setSaving(true)
    try {
      await updateAdminSettings({ platformSettings: { name: form.name.trim(), tagline: form.tagline.trim(), logo: form.logo } })
      await refresh()
      toast.success('Branding updated')
    } catch (error) {
      toast.error(error.message || 'Failed to save')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <PageLoader />

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-secondary">Branding</h1>
        <p className="text-sm text-slate-500">The app name, tagline and logo shown across the website and apps.</p>
      </div>

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
        <div>
          <label className="mb-1 block text-sm font-semibold text-slate-700">App name</label>
          <input className={input} value={form.name} maxLength={40} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-semibold text-slate-700">Tagline</label>
          <input className={input} value={form.tagline} maxLength={80} onChange={(e) => setForm({ ...form, tagline: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-semibold text-slate-700">Logo</label>
          <div className="flex items-center gap-4">
            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
              {form.logo ? <img src={form.logo} alt="Logo preview" className="h-full w-full object-contain" /> : <IoImageOutline className="h-8 w-8 text-slate-300" />}
            </div>
            <div className="space-y-1">
              <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-primary disabled:opacity-60">
                {uploading ? 'Uploading…' : 'Upload logo'}
              </button>
              {form.logo && <button type="button" onClick={() => setForm({ ...form, logo: '' })} className="block text-xs font-semibold text-red-600 hover:underline">Use default logo</button>}
              <p className="text-xs text-slate-400">Square PNG works best (max 5MB).</p>
            </div>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onLogo} />
          </div>
        </div>
        <button onClick={save} disabled={saving} className="h-11 w-full rounded-xl bg-primary font-semibold text-white hover:bg-primary-dark disabled:opacity-60">{saving ? 'Saving…' : 'Save branding'}</button>
      </div>
    </div>
  )
}

export default AdminBranding
