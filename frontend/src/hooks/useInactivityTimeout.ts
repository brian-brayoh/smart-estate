import { useEffect, useRef, useState, useCallback } from 'react'

const INACTIVITY_LIMIT = 30 * 60 * 1000  // 30 minutes
const WARNING_BEFORE   =  2 * 60 * 1000  // warn 2 minutes before logout

interface Options {
  onLogout: () => void
  enabled?: boolean
}

export function useInactivityTimeout({ onLogout, enabled = true }: Options) {
  const [warningVisible, setWarningVisible] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(120)

  const logoutTimer  = useRef<ReturnType<typeof setTimeout> | null>(null)
  const warningTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const clearAllTimers = useCallback(() => {
    if (logoutTimer.current)  clearTimeout(logoutTimer.current)
    if (warningTimer.current) clearTimeout(warningTimer.current)
    if (countdownRef.current) clearInterval(countdownRef.current)
  }, [])

  const resetTimers = useCallback(() => {
    if (!enabled) return
    clearAllTimers()
    setWarningVisible(false)
    setSecondsLeft(120)

    // Show warning 2 minutes before timeout
    warningTimer.current = setTimeout(() => {
      setWarningVisible(true)
      setSecondsLeft(120)

      // Countdown every second
      countdownRef.current = setInterval(() => {
        setSecondsLeft(prev => {
          if (prev <= 1) {
            if (countdownRef.current) clearInterval(countdownRef.current)
            return 0
          }
          return prev - 1
        })
      }, 1000)
    }, INACTIVITY_LIMIT - WARNING_BEFORE)

    // Final logout timer
    logoutTimer.current = setTimeout(() => {
      clearAllTimers()
      setWarningVisible(false)
      onLogout()
    }, INACTIVITY_LIMIT)
  }, [enabled, clearAllTimers, onLogout])

  // User activity resets the timer
  const handleActivity = useCallback(() => {
    if (warningVisible) return // don't reset if warning is already showing — user must click "Stay logged in"
    resetTimers()
  }, [warningVisible, resetTimers])

  const stayLoggedIn = useCallback(() => {
    resetTimers()
    setWarningVisible(false)
  }, [resetTimers])

  useEffect(() => {
    if (!enabled) return

    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click']
    events.forEach(e => window.addEventListener(e, handleActivity, { passive: true }))
    resetTimers()

    return () => {
      events.forEach(e => window.removeEventListener(e, handleActivity))
      clearAllTimers()
    }
  }, [enabled, handleActivity, resetTimers, clearAllTimers])

  return { warningVisible, secondsLeft, stayLoggedIn }
}
