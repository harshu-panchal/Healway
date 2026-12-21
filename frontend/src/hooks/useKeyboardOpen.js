import { useEffect, useRef, useState } from 'react'

const TEXT_INPUT_TYPES = new Set([
  'text',
  'email',
  'tel',
  'number',
  'password',
  'search',
  'url',
  'date',
  'time',
  'datetime-local',
])

const isEditableElement = (el) => {
  if (!el || !el.tagName) return false
  const tag = el.tagName.toUpperCase()
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (tag === 'INPUT') {
    const type = (el.getAttribute('type') || 'text').toLowerCase()
    return TEXT_INPUT_TYPES.has(type)
  }
  return Boolean(el.isContentEditable)
}

/**
 * Detects whether a mobile virtual keyboard is likely open so fixed bottom bars
 * don't ride up over form fields while typing.
 */
export const useKeyboardOpen = () => {
  const [keyboardOpen, setKeyboardOpen] = useState(false)
  const maxHeightRef = useRef(typeof window !== 'undefined' ? window.innerHeight : 0)
  const blurTimerRef = useRef(null)

  useEffect(() => {
    if (typeof window === 'undefined') return undefined

    const isMobileViewport = () => window.innerWidth < 1024

    const checkViewport = () => {
      if (!isMobileViewport()) {
        setKeyboardOpen(false)
        return
      }
      const vvHeight = window.visualViewport?.height || window.innerHeight
      if (vvHeight > maxHeightRef.current) {
        maxHeightRef.current = vvHeight
      }
      const shrunk = maxHeightRef.current > 0 && vvHeight < maxHeightRef.current * 0.78
      if (shrunk) {
        setKeyboardOpen(true)
      } else if (!isEditableElement(document.activeElement)) {
        setKeyboardOpen(false)
      }
    }

    const onFocusIn = (e) => {
      if (!isMobileViewport()) return
      if (blurTimerRef.current) {
        clearTimeout(blurTimerRef.current)
        blurTimerRef.current = null
      }
      if (isEditableElement(e.target)) {
        setKeyboardOpen(true)
      }
    }

    const onFocusOut = () => {
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current)
      blurTimerRef.current = setTimeout(() => {
        if (!isEditableElement(document.activeElement)) {
          checkViewport()
          setKeyboardOpen(false)
        }
      }, 150)
    }

    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    window.addEventListener('resize', checkViewport)
    window.visualViewport?.addEventListener('resize', checkViewport)

    return () => {
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
      window.removeEventListener('resize', checkViewport)
      window.visualViewport?.removeEventListener('resize', checkViewport)
    }
  }, [])

  return keyboardOpen
}
