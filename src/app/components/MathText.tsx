/**
 * Renders text that may contain maths.
 *
 * $...$ inline and $$...$$ display are rendered with KaTeX; everything else is
 * normal React text, so no user input ever becomes raw HTML. KaTeX's own output
 * is trusted markup produced from the maths source.
 */
import { useMemo, type ReactNode } from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'

const MATH_PATTERN = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g

function renderMath(source: string, displayMode: boolean): string | null {
  try {
    return katex.renderToString(source.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
      output: 'html',
    })
  } catch {
    return null
  }
}

export function MathText({ text, className }: { text: string; className?: string }) {
  const parts = useMemo<ReactNode[]>(() => {
    const nodes: ReactNode[] = []
    const source = String(text ?? '')
    let lastIndex = 0
    let key = 0

    MATH_PATTERN.lastIndex = 0
    let match: RegExpExecArray | null
    while ((match = MATH_PATTERN.exec(source)) !== null) {
      if (match.index > lastIndex) nodes.push(source.slice(lastIndex, match.index))
      const isDisplay = match[1] !== undefined
      const html = renderMath(isDisplay ? match[1] : (match[2] ?? ''), isDisplay)
      if (html) {
        nodes.push(
          <span key={`math-${key++}`} className={isDisplay ? 'block overflow-x-auto py-1' : 'inline'} dangerouslySetInnerHTML={{ __html: html }} />,
        )
      } else {
        nodes.push(match[0])
      }
      lastIndex = match.index + match[0].length
    }
    if (lastIndex < source.length) nodes.push(source.slice(lastIndex))
    return nodes
  }, [text])

  return <span className={`whitespace-pre-wrap break-words ${className ?? ''}`}>{parts}</span>
}
