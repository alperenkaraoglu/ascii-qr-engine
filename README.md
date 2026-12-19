# ASCII QR Engine

A zero-dependency Web Component (`<ascii-qr>`) and interactive showcase that transforms text ASCII art or images (`PNG`, `JPG`, `WebP`) into real, scannable QR codes via physical pixel migration on hover or tap.

**Live Demo:** [alperenk.com/ascii-qr-engine](https://alperenk.com/ascii-qr-engine/) · **GitHub Pages Mirror:** [alperenkaraoglu.github.io/ascii-qr-engine](https://alperenkaraoglu.github.io/ascii-qr-engine/)

<p align="center">
  <img src="./docs/demo.gif" alt="ASCII QR Engine live hover-to-QR morph demo" width="324" />
</p>

![ASCII QR Engine 9-Card Showcase Preview](./docs/preview.png)

## Features

- **Single File, Zero Dependencies:** `ascii-qr.js` works in all modern browsers with no framework or external runtime dependencies.
- **Physical Pixel Migration (`Uint32Array`):** No fade tricks — every ink pixel physically travels to its nearest-neighbor QR module along a quadratic Bézier curve and returns with `0 px` diff.
- **Velocity-Preserving Spring Physics:** `120 Hz` sub-stepped critically-damped spring physics preserves momentum even when the cursor leaves mid-transition; respects `prefers-reduced-motion`.
- **Text ASCII & Image (`src`) Support:** Supports both `<pre>` text ASCII art and raster images (`PNG`, `JPG`, `WebP`), including transparent PNGs and full-bleed photo/gradient scenes (`edge-clamp`).
- **HSL Hue-Preserving Auto Palette (`theme="auto"`):** Extracts the image's main color theme while keeping WCAG contrast high enough for reliable QR scanning across light, dark, and mid-tone images.
- **9-Card Showcase & Custom Upload ([index.html](./index.html)):** Includes 9 locked showcase cards, EN/TR language toggle (default English), client-side upload guardrails (`PNG`/`JPG`/`WebP` MIME + magic-byte, max `5 MB`, `4096×4096 px`, max `12` custom cards), and two embed modes for custom uploads: **Self-Contained** *(compresses up to `256 px` WebP `data:` URI inline — paste and go)* or **Short Code** *(`./assets/<file>` path)*.

## Quick Embed (2 Lines)

Paste these two lines into any HTML page — no files to download:

```html
<script src="https://alperenkaraoglu.github.io/ascii-qr-engine/ascii-qr.js"></script>
<ascii-qr value="https://github.com/alperenkaraoglu"></ascii-qr>
```

### Image & Custom ASCII Examples

```html
<!-- Image + automatic hue-preserving QR color palette -->
<script src="https://alperenkaraoglu.github.io/ascii-qr-engine/ascii-qr.js"></script>
<ascii-qr src="https://alperenkaraoglu.github.io/ascii-qr-engine/assets/10-sky-bird.jpg" theme="auto" value="https://github.com/alperenkaraoglu"></ascii-qr>
```

To self-host, download `ascii-qr.js` into your project and reference `<script src="./ascii-qr.js"></script>`.

```html
<!-- Custom text ASCII art -->
<ascii-qr theme="dark-gold" value="https://example.com" size="320">
  <pre>
   /\
  /  \
 /____\
  </pre>
</ascii-qr>
```

## Attributes

| Attribute | Default | Description |
| --- | --- | --- |
| `value` | `https://github.com/alperenkaraoglu` | URL or text encoded in the QR code |
| `src` | none | Image path, URL, or `data:` URI (`PNG`, `JPG`, `WebP`) |
| `theme` | `dark-gold` (text) / `auto` (image) | `auto`, `dark-gold`, `gold-dark`, `mono`, `light`, `dark-mono` |
| `size` | `360` | Square size in CSS pixels (`160..1024`) |
| `accent` | per theme | Initial foreground accent color |
| `bg` | per theme | Initial background color |
| `qr-fg` | per theme | QR module foreground color |
| `qr-bg` | per theme | QR quiet-zone background color |
| `label` | automatic | Accessibility (`aria-label`) description |

## Workspace Skill

This repository also includes the agent workflow skill at [SKILL.md](./.agents/skills/ascii-qr-engine/SKILL.md):

- Motion feel and transition polish guided by `apple-design` principles
- Real QR scannability verification via Playwright + `jsQR`
- Single-file embeddable Web Component output

## Development & Verification

```bash
npm install
npm run build   # src/ascii-qr.template.js + qrcode-generator -> ascii-qr.js & assets-inline.js
npm test        # Playwright + jsQR verification (9 showcase cards, color palettes, return diff, upload guardrails, file://)
```

## License

[MIT](./LICENSE)
