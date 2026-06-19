// Math/LaTeX normalization
// Handles:
// - Double-escaped backslashes: \\( → \(, \\tau → \tau
// - Bare LaTeX commands: \frac{a}{b} not inside \( \)
// - Wraps inline LaTeX in \( \) delimiters
// - Wraps block LaTeX in \[ \] delimiters

/**
 * Normalize double-escaped backslashes to single.
 * "\\(" becomes "\(", "\\tau" becomes "\tau".
 * But preserves "\\\\" (literal backslash) by first collapsing pairs.
 */
export function normalizeDoubleEscapes(s: string): string {
  if (!s) return s
  // Collapse \\\\ → \\ (literal backslash in source becomes single backslash)
  // Then any remaining \\X where X is a LaTeX-relevant char becomes \X
  // We do this carefully: replace \\ followed by a non-backslash char with \
  let out = ''
  let i = 0
  const n = s.length
  while (i < n) {
    if (s[i] === '\\' && s[i + 1] === '\\') {
      // Two backslashes in a row — collapse to one
      out += '\\'
      i += 2
    } else {
      out += s[i]
      i++
    }
  }
  return out
}

/**
 * Check if a string contains LaTeX-like content.
 */
export function hasLatex(s: string | null | undefined): boolean {
  if (!s) return false
  return /\\[a-zA-Z]+|\\\(|\\\[|\\\{|\\\^|\\_|\\frac|\\sum|\\int|\\tau|\\alpha|\\beta|\\gamma|\\delta|\\pi|\\theta|\\rho|\\sigma|\\omega|\\lambda|\\mu|\\nu|\\phi|\\psi|\\chi|\\epsilon|\\kappa|\\eta|\\zeta|\\iota|\\xi|\\upsilon/.test(
    s
  )
}

/**
 * Wrap bare LaTeX commands in inline math delimiters if not already wrapped.
 * E.g., "the formula \tau = mgd describes torque" → "the formula \( \tau = mgd \) describes torque"
 */
export function wrapBareLatex(s: string): string {
  if (!s) return s
  // If the string already has \( ... \) or \[ ... \], leave it alone (mostly)
  // But we still want to handle bare \cmd patterns outside of existing delimiters

  // Tokenize: find existing math regions and process the text outside them
  const result: string[] = []
  let i = 0
  const n = s.length
  while (i < n) {
    // Look for \( or \[ opening
    if (s[i] === '\\' && (s[i + 1] === '(' || s[i + 1] === '[')) {
      const open = s[i + 1]
      const close = open === '(' ? ')' : ']'
      // Find the matching close \)
      let j = i + 2
      while (j < n) {
        if (s[j] === '\\' && s[j + 1] === close) {
          break
        }
        j++
      }
      if (j < n) {
        // Copy the entire \( ... \) block as-is (after escape normalization)
        result.push(s.slice(i, j + 2))
        i = j + 2
        continue
      }
    }
    // Look for $...$ or $$...$$ math delimiters (also valid for KaTeX)
    if (s[i] === '$') {
      if (s[i + 1] === '$') {
        // Block math $$...$$
        const end = s.indexOf('$$', i + 2)
        if (end !== -1) {
          result.push(s.slice(i, end + 2))
          i = end + 2
          continue
        }
      } else {
        // Inline math $...$
        const end = s.indexOf('$', i + 1)
        if (end !== -1 && end - i < 200) {
          // Heuristic: only treat as math if it contains LaTeX-like content
          const inner = s.slice(i + 1, end)
          if (/[\\^_{}]/.test(inner) || /[a-zA-Z]\^[0-9]/.test(inner)) {
            result.push(s.slice(i, end + 1))
            i = end + 1
            continue
          }
        }
      }
    }
    // Look for bare LaTeX commands in regular text
    if (s[i] === '\\' && /[a-zA-Z]/.test(s[i + 1] || '')) {
      // This is a bare \command. Find the end of the command name
      let j = i + 1
      while (j < n && /[a-zA-Z]/.test(s[j])) j++
      const cmd = s.slice(i, j)
      // Known LaTeX commands we want to wrap
      const knownCommands = new Set([
        '\\frac', '\\sqrt', '\\sum', '\\int', '\\prod', '\\lim', '\\tau', '\\alpha',
        '\\beta', '\\gamma', '\\delta', '\\epsilon', '\\zeta', '\\eta', '\\theta',
        '\\iota', '\\kappa', '\\lambda', '\\mu', '\\nu', '\\xi', '\\pi', '\\rho',
        '\\sigma', '\\upsilon', '\\phi', '\\chi', '\\psi', '\\omega', '\\Gamma',
        '\\Delta', '\\Theta', '\\Lambda', '\\Xi', '\\Pi', '\\Sigma', '\\Phi',
        '\\Psi', '\\Omega', '\\cdot', '\\times', '\\div', '\\pm', '\\mp', '\\infty',
        '\\partial', '\\nabla', '\\approx', '\\neq', '\\leq', '\\geq', '\\equiv',
        '\\propto', '\\sim', '\\forall', '\\exists', '\\in', '\\notin', '\\subset',
        '\\supset', '\\cup', '\\cap', '\\emptyset', '\\rightarrow', '\\leftarrow',
        '\\Rightarrow', '\\Leftarrow', '\\leftrightarrow', '\\to', '\\mapsto',
        '\\hat', '\\bar', '\\vec', '\\dot', '\\ddot', '\\tilde', '\\overline',
        '\\underline', '\\text', '\\mathrm', '\\mathbb', '\\mathcal', '\\mathbf',
        '\\sin', '\\cos', '\\tan', '\\cot', '\\sec', '\\csc', '\\log', '\\ln',
        '\\exp', '\\max', '\\min', '\\sinh', '\\cosh', '\\tanh', '\\arcsin',
        '\\arccos', '\\arctan', '\\angle', '\\degree', '\\circ', '\\cdots',
        '\\ldots', '\\vdots', '\\ddots', '\\prime', '\\nabla', '\\hbar', '\\infty',
      ])
      if (knownCommands.has(cmd)) {
        // Try to capture the full math expression starting from this command
        // Walk forward and capture groups, subscripts, superscripts, etc.
        let k = j
        let depth = 0
        // Capture trailing groups/subscripts/superscripts
        let lastValidEnd = j
        while (k < n) {
          const c = s[k]
          if (c === '{') {
            depth++
            k++
            while (k < n && depth > 0) {
              if (s[k] === '{') depth++
              else if (s[k] === '}') depth--
              k++
            }
            lastValidEnd = k
          } else if (c === '^' || c === '_') {
            k++
            if (s[k] === '{') {
              depth++
              k++
              while (k < n && depth > 0) {
                if (s[k] === '{') depth++
                else if (s[k] === '}') depth--
                k++
              }
              lastValidEnd = k
            } else if (s[k] !== ' ' && s[k] !== undefined) {
              k++
              lastValidEnd = k
            }
          } else if (/[0-9a-zA-Z.]/.test(c)) {
            // Allow trailing variable/number chars (e.g., \tau = mgd)
            k++
            // Don't update lastValidEnd for trailing chars after operators
            // Actually, let's be permissive and update
            lastValidEnd = k
          } else if (c === '=' || c === '+' || c === '-' || c === '*' || c === '/' || c === '(' || c === ')') {
            // Continue capturing through operators
            k++
            lastValidEnd = k
          } else if (c === ' ') {
            // Allow one space, then check if more math follows
            k++
            // Don't update lastValidEnd yet
          } else {
            break
          }
        }
        const mathExpr = s.slice(i, lastValidEnd).trim()
        result.push('\\(' + mathExpr + '\\)')
        i = lastValidEnd
        continue
      }
    }
    result.push(s[i])
    i++
  }
  return result.join('')
}

/**
 * Full normalization pipeline for a single text string.
 */
export function normalizeMath(s: string | null | undefined): string {
  if (!s) return ''
  let out = s
  out = normalizeDoubleEscapes(out)
  out = wrapBareLatex(out)
  return out
}

/**
 * Normalize an array of strings (e.g., formula_used).
 */
export function normalizeMathArray(arr: string[] | null | undefined): string[] {
  if (!arr || !Array.isArray(arr)) return []
  return arr.map((s) => normalizeMath(s)).filter(Boolean)
}
