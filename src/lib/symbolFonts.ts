// Word draws bullets and many symbols with the Symbol and Wingdings fonts: the file stores a code (often in the
// private-use range U+F020-U+F0FF) whose picture only those fonts have. Browsers without them show an empty box, so the
// codes are turned into the Unicode characters they stand for.

// `dingbats` (Wingdings 2/3, Webdings) has no table here: only its bullets are replaced, by a plain bullet.
type FontKind = 'symbol' | 'wingdings' | 'dingbats'

const KINDS: Record<string, FontKind> = {
  symbol: 'symbol',
  wingdings: 'wingdings',
  'wingdings 2': 'dingbats',
  'wingdings 3': 'dingbats',
  webdings: 'dingbats',
}
// A quick test before parsing: is any symbol font named at all?
const MENTIONS_SYMBOL_FONT = /wingdings|webdings|symbol/i

// Symbol font: Latin letters are Greek, and the upper half holds maths and arrows.
const SYMBOL: Record<number, string> = {
  0x22: '∀', 0x24: '∃', 0x27: '∋', 0x2a: '∗', 0x2d: '−', 0x40: '≅', 0x5c: '∴', 0x5e: '⊥',
  0xa2: '′', 0xa3: '≤', 0xa5: '∞', 0xa7: '♣', 0xa8: '♦', 0xa9: '♥', 0xaa: '♠', 0xab: '↔', 0xac: '←', 0xad: '↑',
  0xae: '→', 0xaf: '↓', 0xb0: '°', 0xb1: '±', 0xb2: '″', 0xb3: '≥', 0xb4: '×', 0xb5: '∝', 0xb6: '∂', 0xb7: '•',
  0xb8: '÷', 0xb9: '≠', 0xba: '≡', 0xbb: '≈', 0xbc: '…', 0xc4: '⊗', 0xc5: '⊕', 0xc6: '∅', 0xc7: '∩', 0xc8: '∪',
  0xc9: '⊃', 0xca: '⊇', 0xcb: '⊄', 0xcc: '⊂', 0xcd: '⊆', 0xce: '∈', 0xcf: '∉', 0xd0: '∠', 0xd1: '∇', 0xd5: '∏',
  0xd6: '√', 0xd7: '⋅', 0xd8: '¬', 0xd9: '∧', 0xda: '∨', 0xdb: '⇔', 0xdc: '⇐', 0xdd: '⇑', 0xde: '⇒', 0xdf: '⇓',
  0xe0: '◊', 0xe5: '∑', 0xf2: '∫',
}
const GREEK_UPPER = 'ΑΒΧΔΕΦΓΗΙϑΚΛΜΝΟΠΘΡΣΤΥςΩΞΨΖ'
const GREEK_LOWER = 'αβχδεφγηιϕκλμνοπθρστυϖωξψζ'
for (let i = 0; i < 26; i++) {
  SYMBOL[0x41 + i] = GREEK_UPPER[i]
  SYMBOL[0x61 + i] = GREEK_LOWER[i]
}

// Wingdings: the shapes Word offers for bullets, plus ticks and arrows.
const WINGDINGS: Record<number, string> = {
  0x6c: '●', 0x6d: '❍', 0x6e: '■', 0x6f: '□', 0x70: '◻', 0x71: '❑', 0x72: '❒', 0x73: '⬧', 0x74: '⧫', 0x75: '◆',
  0x76: '❖', 0x77: '⬥', 0x9f: '•', 0xa1: '○', 0xa7: '▪', 0xa8: '◻', 0xd8: '➢', 0xe0: '➔', 0xe8: '➔', 0xef: '⇦',
  0xf0: '⇨', 0xfb: '✗', 0xfc: '✓', 0xfd: '☒', 0xfe: '☑', 0x4a: '☺', 0x4c: '☹',
}

/**
 * The symbol font a CSS font-family uses, judged by its first family only: a stack such as
 * `"Segoe UI Symbol", sans-serif` or `Calibri, Symbol` draws ordinary text.
 */
export function fontKind(fontFamily: string): FontKind | null {
  const first = fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, '').toLowerCase()
  return KINDS[first] ?? null
}

/**
 * The Unicode text for characters set in a symbol font. A private-use code that isn't known becomes `fallback`
 * (a bullet for list markers); other characters stay as they are.
 */
export function mapSymbols(text: string, kind: FontKind, fallback?: string): string {
  const table = kind === 'symbol' ? SYMBOL : kind === 'wingdings' ? WINGDINGS : {}
  return Array.from(text, (char) => {
    const code = char.codePointAt(0)!
    const privateUse = code >= 0xf000 && code <= 0xf0ff
    const mapped = table[privateUse ? code - 0xf000 : code]
    return mapped ?? (privateUse && fallback !== undefined ? fallback : char)
  }).join('')
}

/** Maps the literal characters inside the quoted strings of a CSS `content` value, leaving escapes like `\9` alone. */
function mapContent(value: string, kind: FontKind): string {
  return value.replace(/"((?:[^"\\]|\\[0-9a-fA-F]{1,6} ?|\\.)*)"/g, (_, inner: string) => {
    const parts = inner.split(/(\\[0-9a-fA-F]{1,6} ?|\\.)/)
    return `"${parts.map((part) => (part.startsWith('\\') ? part : mapSymbols(part, kind, '•'))).join('')}"`
  })
}

/**
 * Rewrites rules whose `content` is drawn in a symbol font (Word's list bullets as docx-preview writes them): the
 * characters become Unicode and the font is dropped, so the page's own font draws them.
 */
export function fixSymbolCss(css: string): string {
  return css.replace(/([^{}]+)\{([^{}]*)\}/g, (rule, selector: string, body: string) => {
    const font = /font-family\s*:\s*([^;]+);?/i.exec(body)
    const kind = font && fontKind(font[1])
    if (!kind || !/content\s*:/i.test(body)) return rule
    const fixed = body
      .replace(/(content\s*:\s*)([^;]+)/i, (_, label: string, value: string) => label + mapContent(value, kind))
      .replace(font[0], '')
    return `${selector}{${fixed}}`
  })
}

/**
 * Fixes a rendered document or slide: the bullet rules in its <style> elements and text set in a symbol font.
 * A lone character is taken for a bullet, so an unknown code there becomes `•` instead of staying a box.
 */
export function fixSymbolFonts(root: HTMLElement) {
  for (const style of root.querySelectorAll('style')) {
    const css = style.textContent ?? ''
    if (MENTIONS_SYMBOL_FONT.test(css)) style.textContent = fixSymbolCss(css)
  }
  for (const element of root.querySelectorAll<HTMLElement>('[style*="font-family"]')) {
    const kind = fontKind(element.style.fontFamily)
    if (!kind) continue
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent ?? ''
      node.textContent = mapSymbols(text, kind, text.trim().length === 1 ? '•' : undefined)
    }
    element.style.fontFamily = ''
  }
}
