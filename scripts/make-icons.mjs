// Draws the app icon and writes every size Android needs to public/icons.
// Run `npm run icons` after changing it.
import { mkdir, writeFile } from 'node:fs/promises'
import sharp from 'sharp'

const OUT = new URL('../public/icons/', import.meta.url)

/** A barbell that is also a tally mark: four plates, struck through by the bar. */
const barbell = (plates, bar) => `
  <g fill="none" stroke-linecap="round" stroke-width="42">
    <path stroke="${plates}" d="M-126-68V68M-62-112V112M62-112V112M126-68V68"/>
    <path stroke="${bar}" d="M-188 46 188-46"/>
  </g>`

const svg = ({ background = '', scale = 1, plates = '#ffc933', bar = '#fff' }) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${background}
  <g transform="translate(256 256) scale(${scale})">${barbell(plates, bar)}
  </g>
</svg>
`

const rounded = '<rect width="512" height="512" rx="112" fill="#000"/>'
const fullBleed = '<rect width="512" height="512" fill="#000"/>'

const icon = svg({ background: rounded })
// Android may crop a maskable icon to a circle 80% as wide, so the bar has to
// end within 204px of the centre. At this scale it ends at 172px.
const maskable = svg({ background: fullBleed, scale: 0.8 })
// Themed icons only use the shape; Android supplies the colours.
const monochrome = svg({ scale: 0.8, plates: '#fff' })

const files = [
  ['icon-192.png', icon, 192],
  ['icon-512.png', icon, 512],
  ['maskable-192.png', maskable, 192],
  ['maskable-512.png', maskable, 512],
  ['monochrome-512.png', monochrome, 512],
  ['shortcut-96.png', icon, 96],
]

await mkdir(OUT, { recursive: true })
await writeFile(new URL('icon.svg', OUT), icon)
for (const [name, source, size] of files) {
  const png = await sharp(Buffer.from(source), { density: 288 }).resize(size, size).png().toBuffer()
  await writeFile(new URL(name, OUT), png)
}
console.log(`Wrote icon.svg and ${files.length} PNGs to public/icons`)
