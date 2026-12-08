import { useEffect, useRef, useState } from 'react'
import { IoMicOutline, IoStopCircle, IoTrashOutline } from 'react-icons/io5'

const MAX_SECONDS = 60
const PREFERRED_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']

const pickMimeType = () => {
  if (typeof MediaRecorder === 'undefined') return ''
  return PREFERRED_TYPES.find((t) => MediaRecorder.isTypeSupported(t)) || ''
}

const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/**
 * Optional voice note recorder. Calls onChange(blob) after recording and onChange(null) when removed.
 */
const VoiceRecorder = ({ onChange, initialBlob }) => {
  const [state, setState] = useState(initialBlob ? 'recorded' : 'idle') // idle | recording | recorded
  const [seconds, setSeconds] = useState(0)
  const [previewUrl, setPreviewUrl] = useState(() => (initialBlob ? URL.createObjectURL(initialBlob) : ''))
  const [error, setError] = useState('')
  const recorderRef = useRef(null)
  const streamRef = useRef(null)
  const chunksRef = useRef([])
  const timerRef = useRef(null)
  const supported = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined'

  const cleanupStream = () => {
    clearInterval(timerRef.current)
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
  }

  useEffect(() => () => { cleanupStream(); if (previewUrl) URL.revokeObjectURL(previewUrl) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const start = async () => {
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const mimeType = pickMimeType()
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      chunksRef.current = []
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data) }
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || mimeType || 'audio/webm' })
        cleanupStream()
        if (blob.size === 0) { setState('idle'); return }
        setPreviewUrl(URL.createObjectURL(blob))
        setState('recorded')
        onChange?.(blob)
      }
      recorderRef.current = recorder
      recorder.start()
      setSeconds(0)
      setState('recording')
      timerRef.current = setInterval(() => {
        setSeconds((s) => {
          if (s + 1 >= MAX_SECONDS) recorderRef.current?.state === 'recording' && recorderRef.current.stop()
          return s + 1
        })
      }, 1000)
    } catch {
      cleanupStream()
      setError('Microphone access was blocked. Allow it in your browser to record a voice note.')
      setState('idle')
    }
  }

  const stop = () => { if (recorderRef.current?.state === 'recording') recorderRef.current.stop() }

  const remove = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl('')
    setSeconds(0)
    setState('idle')
    onChange?.(null)
  }

  if (!supported) return <p className="text-xs text-slate-400">Voice notes are not supported on this browser.</p>

  return (
    <div>
      <label className="mb-1 block text-sm font-semibold text-slate-700">
        Voice Note <span className="font-normal text-slate-400">(optional, up to {MAX_SECONDS}s)</span>
      </label>
      {state === 'idle' && (
        <button type="button" onClick={start} className="flex items-center gap-2 rounded-xl border border-dashed border-slate-300 px-4 py-3 text-sm font-semibold text-slate-600 transition hover:border-primary hover:text-primary">
          <IoMicOutline className="h-5 w-5" /> Record voice note
        </button>
      )}
      {state === 'recording' && (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3">
          <span className="flex items-center gap-2 text-sm font-semibold text-red-600">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" /> Recording… {fmt(seconds)}
          </span>
          <button type="button" onClick={stop} className="flex items-center gap-1 text-sm font-semibold text-red-600"><IoStopCircle className="h-6 w-6" /> Stop</button>
        </div>
      )}
      {state === 'recorded' && (
        <div className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 p-2">
          <audio controls src={previewUrl} className="h-10 min-w-0 flex-1" />
          <button type="button" onClick={remove} aria-label="Remove voice note" className="rounded-lg p-2 text-red-500 hover:bg-red-50"><IoTrashOutline className="h-5 w-5" /></button>
        </div>
      )}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  )
}

export default VoiceRecorder
