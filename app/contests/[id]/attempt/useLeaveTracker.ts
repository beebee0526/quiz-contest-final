'use client'

import { useEffect, useRef } from 'react'
import { recordLeave } from '@/app/actions/attempts'

/**
 * 화면 이탈 기록(DESIGN 5.2절 응시 화면, R-28).
 * - hidden이나 blur가 나면 「떠남」이 아닐 때만 한 번 기록하고 「떠남」으로 둔다.
 * - visible이나 focus가 되면 「떠남」을 푼다.
 * - beforeunload 뒤(새로 고침, 다른 화면으로 이동)와 제출 요청이 나가 있는 동안에는 세지 않는다. 제출이 막히면 다시 센다.
 */
export function useLeaveTracker(contestId: string, onCount: (n: number) => void): { setSubmitting(on: boolean): void } {
  const away = useRef(false)
  const unloading = useRef(false)
  const submitting = useRef(false)
  const onCountRef = useRef(onCount)

  useEffect(() => {
    onCountRef.current = onCount
  }, [onCount])

  useEffect(() => {
    const leave = () => {
      if (away.current || unloading.current || submitting.current) return
      away.current = true
      void recordLeave(contestId).then((r) => {
        if (typeof r.count === 'number') onCountRef.current(r.count)
      })
    }
    const back = () => {
      away.current = false
    }
    const onVisibility = () => (document.visibilityState === 'hidden' ? leave() : back())
    const onUnload = () => {
      unloading.current = true
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('blur', leave)
    window.addEventListener('focus', back)
    window.addEventListener('beforeunload', onUnload)
    window.addEventListener('pagehide', onUnload)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', leave)
      window.removeEventListener('focus', back)
      window.removeEventListener('beforeunload', onUnload)
      window.removeEventListener('pagehide', onUnload)
    }
  }, [contestId])

  return {
    /** 제출 요청이 나가 있는 동안만 켠다. 막히면 끈다. */
    setSubmitting(on: boolean) {
      submitting.current = on
    },
  }
}
