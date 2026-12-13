# Fonts for PDFs that don't embed theirs

Many PDFs name their fonts (Times New Roman, Arial, Calibri, Courier New) without including them. pdf.js then draws the
text with a font from the device, through a FontFace built from a list of `local()` names, and places each letter where
the original font would. Phones have none of those fonts, so the text was drawn in the phone's own serif or sans, wider
than the original, with letters overlapping.

`src/components/preview/pdfFontSubstitutes.ts` inserts a file from this folder right after the original font's own
name in that list, so a device with the real font still uses it and any other gets a look-alike with the same letter
widths and Azerbaijani letters (ə, ş, ğ, ı), Greek and Cyrillic:

| Files | Stands in for |
| --- | --- |
| `LiberationSerif-*.ttf` | Times New Roman |
| `LiberationSans-*.ttf` | Arial, Helvetica (as shipped by pdf.js) |
| `LiberationMono-*.ttf` | Courier New, Courier |
| `Carlito-*.ttf` | Calibri |

pdf.js also loads `LiberationSans-*.ttf`, `FoxitSymbol.pfb` and `FoxitDingbats.pfb` from here by itself
(`standardFontDataUrl`). Only the files a PDF needs are downloaded.

The Liberation Serif/Mono and Carlito files are cut to Latin (with Azerbaijani and Turkish), Greek, Cyrillic,
punctuation and common symbols:
`pyftsubset <font>.ttf --unicodes=U+0000-024F,U+0250-02FF,U+0300-036F,U+0370-03FF,U+0400-052F,U+1E00-1EFF,U+2000-206F,U+20A0-20CF,U+2100-214F,U+2150-218F,U+2190-21FF,U+2200-22FF,U+2300-23FF,U+25A0-25FF,U+2600-26FF,U+FB00-FB06 --layout-features='*' --no-hinting`.

Licenses: Liberation and Carlito, SIL Open Font License 1.1 (`LICENSE_LIBERATION`, `LICENSE_CARLITO`); Foxit fonts,
`LICENSE_FOXIT`.
