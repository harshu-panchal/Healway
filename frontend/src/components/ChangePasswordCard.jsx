import { useState } from 'react'
import { IoLockClosedOutline, IoEyeOutline, IoEyeOffOutline } from 'react-icons/io5'
import { useToast } from '../contexts/ToastContext'

const PasswordInput = ({ id, label, value, onChange, placeholder, show, onToggle }) => (
  <div className="flex flex-col gap-1">
    <label htmlFor={id} className="text-xs font-semibold uppercase tracking-wide text-slate-500">
      {label}
    </label>
    <div className="relative">
      <input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
      />
      <button
        type="button"
        onClick={onToggle}
        className="absolute inset-y-0 right-3 flex items-center text-slate-400 hover:text-slate-600"
        aria-label={show ? 'Hide password' : 'Show password'}
      >
        {show ? <IoEyeOffOutline className="h-4 w-4" /> : <IoEyeOutline className="h-4 w-4" />}
      </button>
    </div>
  </div>
)

const ChangePasswordCard = ({ hasPassword = false, onSave, onSuccess, className = '' }) => {
  const toast = useToast()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [saving, setSaving] = useState(false)

  const handleSubmit = async () => {
    if (saving) return
    if (hasPassword && !currentPassword) {
      toast.error('Please enter your current password.')
      return
    }
    if (!newPassword || newPassword.length < 8) {
      toast.error('New password must be at least 8 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error('New password and confirm password do not match.')
      return
    }

    setSaving(true)
    try {
      const res = await onSave({
        ...(hasPassword ? { currentPassword } : {}),
        newPassword,
      })
      toast.success(res?.message || (hasPassword ? 'Password updated successfully.' : 'Password added successfully.'))
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      if (onSuccess) onSuccess()
    } catch (error) {
      toast.error(error?.message || 'Failed to update password.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={`rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm ${className}`}>
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <IoLockClosedOutline className="h-5 w-5" />
        </span>
        <div>
          <h3 className="text-base font-bold text-slate-900">
            {hasPassword ? 'Change Password' : 'Add Password'}
          </h3>
          <p className="text-xs text-slate-500">
            {hasPassword
              ? 'Update your password for email or mobile + password sign-in.'
              : 'No password set yet. Add a password so you can also sign in with your password.'}
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {hasPassword && (
          <div className="sm:col-span-2">
            <PasswordInput
              id="profile-current-password"
              label="Current Password"
              value={currentPassword}
              onChange={setCurrentPassword}
              placeholder="Enter current password"
              show={showCurrent}
              onToggle={() => setShowCurrent((v) => !v)}
            />
          </div>
        )}
        <PasswordInput
          id="profile-new-password"
          label="New Password"
          value={newPassword}
          onChange={setNewPassword}
          placeholder="Minimum 8 characters"
          show={showNew}
          onToggle={() => setShowNew((v) => !v)}
        />
        <PasswordInput
          id="profile-confirm-password"
          label="Confirm Password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          placeholder="Re-enter new password"
          show={showConfirm}
          onToggle={() => setShowConfirm((v) => !v)}
        />
      </div>

      <div className="mt-4 flex justify-end">
        <button
          type="button"
          onClick={handleSubmit}
          disabled={saving}
          className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? 'Saving...' : hasPassword ? 'Update Password' : 'Save Password'}
        </button>
      </div>
    </div>
  )
}

export default ChangePasswordCard
