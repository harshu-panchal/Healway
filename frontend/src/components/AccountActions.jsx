import { useState } from 'react'
import { IoLogOutOutline, IoTrashOutline } from 'react-icons/io5'
import { confirmDialog, promptDialog } from '../utils/dialog'
import { useToast } from '../contexts/ToastContext'

// Sign out + delete profile, shown at the end of every profile page
const AccountActions = ({ onSignOut, onDelete, className = '' }) => {
  const toast = useToast()
  const [deleting, setDeleting] = useState(false)

  const remove = async () => {
    const proceed = await confirmDialog({
      title: 'Warning: delete profile?',
      message: 'Your profile will be permanently deleted and open referrals will be cancelled. This cannot be undone.',
      confirmText: 'Continue',
      danger: true,
    })
    if (!proceed) return

    const typed = await promptDialog({ title: 'Confirm deletion', message: 'Type DELETE to confirm', confirmText: 'Next', danger: true })
    if (typed === null) return
    if (typed.toUpperCase() !== 'DELETE') {
      toast.error('Profile not deleted. Type DELETE to confirm.')
      return
    }

    const reason = await promptDialog({ title: 'Why are you leaving?', message: 'Optional: tell us why you are deleting your profile.', confirmText: 'Delete profile', danger: true, optional: true })
    if (reason === null) return

    setDeleting(true)
    try {
      await onDelete(reason)
      // Full reload so no data of the deleted account stays in memory
      window.location.href = '/doctor/login?force=1'
    } catch (error) {
      toast.error(error.message || 'Could not delete the profile')
      setDeleting(false)
    }
  }

  return (
    <div className={`flex flex-wrap items-center gap-2.5 ${className}`}>
      <button type="button" onClick={onSignOut} className="inline-flex w-fit items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">
        <IoLogOutOutline className="h-4 w-4" /> Sign out
      </button>
      <button type="button" onClick={remove} disabled={deleting} className="inline-flex w-fit items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-4 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50">
        <IoTrashOutline className="h-4 w-4" /> {deleting ? 'Deleting…' : 'Delete profile'}
      </button>
    </div>
  )
}

export default AccountActions
