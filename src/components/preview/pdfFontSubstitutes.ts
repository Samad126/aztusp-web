// Many PDFs name their fonts (Times New Roman, Arial, Calibri, Courier New) without including them. pdf.js then draws
// the text with a font from the device, through a FontFace it builds from a list of local() names, and still places
// each letter where the original font would. A phone has none of those fonts, so the text came out in the phone's own
// serif or sans, wider than the original, with letters overlapping. This inserts a metric-compatible font from
// public/pdf-fonts (same letter widths, Azerbaijani letters included) right after the original font's own name in that
// list: a device with the real font still uses it, any other gets the look-alike. See public/pdf-fonts/README.md.

/** The folder of fonts for PDFs (public/pdf-fonts), also pdf.js's `standardFontDataUrl`. */
export const PDF_FONTS_URL = `${import.meta.env.BASE_URL}pdf-fonts/`

// The first local() name pdf.js lists for each font family, and the look-alike file for it.
const SUBSTITUTES: [first: RegExp, file: string][] = [
  [/^local\(Times New Roman/, 'LiberationSerif'],
  [/^local\(Helvetica/, 'LiberationSans'], // pdf.js's list for Arial and Helvetica
  [/^local\(Courier/, 'LiberationMono'], // Courier and Courier New
  [/^local\(Calibri/, 'Carlito'],
]

// pdf.js names the FontFaces of substituted fonts `<document>_s<font>`, e.g. `g_d0_sf4`.
const PDFJS_SUBSTITUTE = /^g_d\d+_s/

function variant(descriptors?: FontFaceDescriptors) {
  const weight = String(descriptors?.weight ?? 'normal')
  const bold = weight === 'bold' || Number(weight) >= 600
  const italic = /italic|oblique/.test(descriptors?.style ?? '')
  return bold && italic ? 'BoldItalic' : bold ? 'Bold' : italic ? 'Italic' : 'Regular'
}

/**
 * The FontFace source with the look-alike inserted after the original font's local() name; unchanged for other fonts.
 * The list may start with the PDF's own font name (`local(TimesNewRomanPSMT)`) before the family's usual names.
 */
export function withSubstitute(source: string, descriptors?: FontFaceDescriptors): string {
  const parts = source.split(/,(?=\s*(?:local|url)\()/)
  for (const [index, part] of parts.entries()) {
    const file = SUBSTITUTES.find(([first]) => first.test(part.trim()))?.[1]
    if (file) {
      parts.splice(index + 1, 0, `url(${PDF_FONTS_URL}${file}-${variant(descriptors)}.ttf)`)
      return parts.join(',')
    }
  }
  return source
}

let installed = false

/** Wraps the browser's FontFace so pdf.js's substitutes get the look-alike. Other FontFaces pass through untouched. */
export function installPdfFontSubstitutes() {
  if (installed || typeof FontFace === 'undefined') return
  installed = true
  const Native = FontFace
  class PdfAwareFontFace extends Native {
    constructor(family: string, source: string | BufferSource, descriptors?: FontFaceDescriptors) {
      super(family, typeof source === 'string' && PDFJS_SUBSTITUTE.test(family) ? withSubstitute(source, descriptors) : source, descriptors)
    }
  }
  globalThis.FontFace = PdfAwareFontFace
}
