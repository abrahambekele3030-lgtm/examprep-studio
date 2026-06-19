'use client'

import * as React from 'react'
import katex from 'katex'
import { normalizeMath, hasLatex } from '@/lib/math-normalize'

interface MathProps {
  children: string | null | undefined
  display?: boolean
  className?: string
}

/**
 * Render a string that may contain LaTeX math.
 * Splits the string by \( ... \) and \[ ... \] delimiters and renders
 * the math parts with KaTeX, the rest as plain text.
 */
export function MathText({ children, className }: MathProps) {
  const text = children || ''
  if (!text) return null

  // First normalize the math
  const normalized = normalizeMath(text)

  // Split by math delimiters
  const parts = splitMathParts(normalized)

  if (parts.length === 0) {
    return <span className={className}>{text}</span>
  }

  return (
    <span className={className}>
      {parts.map((part, i) => {
        if (part.type === 'inline') {
          return <InlineMath key={i} tex={part.content} />
        }
        if (part.type === 'block') {
          return <BlockMath key={i} tex={part.content} />
        }
        return <React.Fragment key={i}>{part.content}</React.Fragment>
      })}
    </span>
  )
}

interface MathPart {
  type: 'text' | 'inline' | 'block'
  content: string
}

function splitMathParts(s: string): MathPart[] {
  const parts: MathPart[] = []
  let i = 0
  const n = s.length
  let buffer = ''

  function flushText() {
    if (buffer) {
      parts.push({ type: 'text', content: buffer })
      buffer = ''
    }
  }

  while (i < n) {
    // Inline math: \( ... \)
    if (s[i] === '\\' && s[i + 1] === '(') {
      const end = findClosing(s, i + 2, '\\)')
      if (end !== -1) {
        flushText()
        parts.push({ type: 'inline', content: s.slice(i + 2, end) })
        i = end + 2
        continue
      }
    }
    // Block math: \[ ... \]
    if (s[i] === '\\' && s[i + 1] === '[') {
      const end = findClosing(s, i + 2, '\\]')
      if (end !== -1) {
        flushText()
        parts.push({ type: 'block', content: s.slice(i + 2, end) })
        i = end + 2
        continue
      }
    }
    // Inline math: $...$
    if (s[i] === '$' && s[i + 1] !== '$') {
      const end = s.indexOf('$', i + 1)
      if (end !== -1 && end - i < 500) {
        flushText()
        parts.push({ type: 'inline', content: s.slice(i + 1, end) })
        i = end + 1
        continue
      }
    }
    // Block math: $$...$$
    if (s[i] === '$' && s[i + 1] === '$') {
      const end = s.indexOf('$$', i + 2)
      if (end !== -1) {
        flushText()
        parts.push({ type: 'block', content: s.slice(i + 2, end) })
        i = end + 2
        continue
      }
    }
    buffer += s[i]
    i++
  }
  flushText()
  return parts
}

function findClosing(s: string, start: number, closeSeq: string): number {
  // closeSeq is like "\)" or "\]"
  for (let i = start; i < s.length - closeSeq.length + 1; i++) {
    if (s[i] === '\\' && s[i + 1] === closeSeq[1]) {
      return i
    }
  }
  return -1
}

function InlineMath({ tex }: { tex: string }) {
  const html = React.useMemo(() => {
    try {
      return katex.renderToString(tex, {
        throwOnError: false,
        displayMode: false,
        output: 'html',
        trust: false,
        strict: false,
      })
    } catch {
      return tex
    }
  }, [tex])
  return <span dangerouslySetInnerHTML={{ __html: html }} />
}

function BlockMath({ tex }: { tex: string }) {
  const html = React.useMemo(() => {
    try {
      return katex.renderToString(tex, {
        throwOnError: false,
        displayMode: true,
        output: 'html',
        trust: false,
        strict: false,
      })
    } catch {
      return tex
    }
  }, [tex])
  return <span className="block my-2 overflow-x-auto" dangerouslySetInnerHTML={{ __html: html }} />
}

/**
 * Render a single math expression (no text mixing).
 */
export function MathExpr({ tex, display = false }: { tex: string; display?: boolean }) {
  const html = React.useMemo(() => {
    const normalized = normalizeMath(tex)
    // Strip delimiters if present
    let expr = normalized
    if (expr.startsWith('\\(') && expr.endsWith('\\)')) {
      expr = expr.slice(2, -2)
    } else if (expr.startsWith('\\[') && expr.endsWith('\\]')) {
      expr = expr.slice(2, -2)
    }
    try {
      return katex.renderToString(expr, {
        throwOnError: false,
        displayMode: display,
        output: 'html',
        trust: false,
        strict: false,
      })
    } catch {
      return expr
    }
  }, [tex, display])
  return <span dangerouslySetInnerHTML={{ __html: html }} />
}

export { hasLatex }
