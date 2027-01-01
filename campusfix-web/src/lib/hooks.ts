import { useEffect, useState } from 'react'

export function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · CampusFix`
  }, [title])
}

export function useDebounced<T>(value: T, delay = 300): T {
  const [current, setCurrent] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setCurrent(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return current
}
