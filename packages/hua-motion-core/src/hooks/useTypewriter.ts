import { useState, useEffect, useRef, useCallback } from 'react'

export interface TypewriterOptions {
  /** 타이핑할 텍스트 */
  text: string
  /** 글자당 딜레이 (ms) @default 50 */
  speed?: number
  /** 시작 딜레이 (ms) @default 0 */
  delay?: number
  /** 활성화 여부 @default true */
  enabled?: boolean
  /** 완료 콜백 */
  onComplete?: () => void
}

export interface TypewriterReturn {
  /** 현재 표시 중인 텍스트 */
  displayText: string
  /** 타이핑 진행 중 여부 */
  isTyping: boolean
  /** 진행률 (0-1) */
  progress: number
  /** 타이핑 재시작 */
  restart: () => void
}

interface TypewriterRun {
  text: string
  // Null while this run is waiting for its initial delay.
  index: number | null
}

/**
 * useTypewriter - 타이핑 효과 훅
 *
 * @example
 * ```tsx
 * const { displayText, isTyping } = useTypewriter({ text: 'Hello, world!' })
 * return <h1>{displayText}<span className="animate-pulse">|</span></h1>
 * ```
 */
export function useTypewriter(options: TypewriterOptions): TypewriterReturn {
  const { text, speed = 50, delay = 0, enabled = true, onComplete } = options

  const [run, setRun] = useState<TypewriterRun>({ text, index: null })
  const completedRunRef = useRef<TypewriterRun | null>(null)

  const restart = useCallback(() => {
    setRun((current) => ({ text: current.text, index: null }))
  }, [])

  useEffect(() => {
    setRun((current) =>
      current.text === text ? current : { text, index: null },
    )
  }, [text])

  const currentText = run.text === text
  const index = currentText ? (run.index ?? 0) : 0
  const started = currentText && run.index !== null
  const complete = started && index >= text.length
  const wait = started ? speed : delay

  useEffect(() => {
    if (!currentText || !enabled || complete) return

    const id = setTimeout(() => {
      const nextIndex = run.index === null ? 0 : run.index + 1
      setRun((current) =>
        current === run ? { ...run, index: nextIndex } : current,
      )
    }, wait)
    return () => clearTimeout(id)
  }, [currentText, enabled, complete, run, wait])

  useEffect(() => {
    if (!enabled || !complete || completedRunRef.current === run) return

    completedRunRef.current = run
    onComplete?.()
  }, [enabled, complete, run, onComplete])

  return {
    displayText: text.slice(0, index),
    isTyping: started && index < text.length,
    progress: text.length > 0 ? index / text.length : 0,
    restart,
  }
}
