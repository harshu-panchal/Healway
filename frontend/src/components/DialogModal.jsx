import { useEffect, useState } from 'react'
import { DIALOG_EVENT } from '../utils/dialog'

const DialogModal = () => {
  const [dialog, setDialog] = useState(null)
  const [value, setValue] = useState('')

  useEffect(() => {
    const open = (event) => {
      setValue(event.detail.defaultValue || '')
      setDialog(event.detail)
    }
    window.addEventListener(DIALOG_EVENT, open)
    return () => window.removeEventListener(DIALOG_EVENT, open)
  }, [])

  useEffect(() => {
    if (!dialog) return undefined
    const onKey = (event) => {
      if (event.key !== 'Escape') return
      dialog.resolve(dialog.type === 'prompt' ? null : false)
      setDialog(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dialog])

  if (!dialog) return null

  const isPrompt = dialog.type === 'prompt'
  const finish = (result) => {
    dialog.resolve(result)
    setDialog(null)
  }
  const cancel = () => finish(isPrompt ? null : false)
  const submit = (event) => {
    event.preventDefault()
    finish(isPrompt ? value.trim() : true)
  }

  return (
    <div className="fixed inset-0 z-[10001] flex items-center justify-center bg-slate-900/60 p-4" onClick={cancel}>
      <form
        role="dialog"
        aria-modal="true"
        aria-label={dialog.title || 'Please confirm'}
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl"
      >
        <h2 className="text-lg font-bold text-slate-900">{dialog.title || 'Please confirm'}</h2>
        <p className="mt-2 text-sm text-slate-600">{dialog.message}</p>
        {isPrompt && (
          <input
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-label={dialog.message}
            className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-primary focus:outline-none"
          />
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={cancel} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            {dialog.cancelText || 'Cancel'}
          </button>
          <button
            type="submit"
            autoFocus={!isPrompt}
            disabled={isPrompt && !dialog.optional && !value.trim()}
            className={`rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 ${dialog.danger ? 'bg-red-600 hover:bg-red-700' : 'bg-primary hover:bg-primary-dark'}`}
          >
            {dialog.confirmText || 'OK'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default DialogModal
