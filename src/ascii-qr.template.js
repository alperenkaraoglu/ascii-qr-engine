(function () {
  'use strict';

  const qrcode = (function () {
    const module = { exports: {} };
    const exports = module.exports;
    const define = undefined;
    /*__QRCODE_VENDOR__*/
    return module.exports;
  })();

  if (qrcode && qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs['UTF-8']) {
    qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
  }

  const DEFAULT_ASCII = [
    '                           .oMc',
    '                        .MMMMMP',
    '                      .MM888MM',
    '....                .MM88888MP',
    'MMMMMMMMb.         d8MM8tt8MM',
    ' MM88888MMMMc `:\' dMME8ttt8MM',
    '  MM88tt888EMMc:dMM8E88tt88MP',
    '   MM8ttt888EEM8MMEEE8E888MC',
    '   `MM888t8EEEM8MMEEE8t8888Mb',
    '    "MM88888tEM8"MME88ttt88MM',
    '     dM88ttt8EM8"MMM888ttt8MM',
    '     MM8ttt88MM" " "MMNICKMM"',
    '     3M88888MM"      "MMMP"',
    '      "MNICKM"'
  ].join('\n');

  const THEMES = {
    'dark-gold': {
      bg: '#000000',
      accent: '#f4cb5a',
      qrBg: '#000000',
      qrFg: '#f4cb5a',
      border: 'rgba(244, 203, 90, 0.18)',
      hoverBorder: 'rgba(244, 203, 90, 0.34)',
      focusRing: '#f4cb5a'
    },
    'gold-dark': {
      bg: '#000000',
      accent: '#f4cb5a',
      qrBg: '#f4cb5a',
      qrFg: '#000000',
      border: 'rgba(244, 203, 90, 0.22)',
      hoverBorder: 'rgba(244, 203, 90, 0.5)',
      focusRing: '#f4cb5a'
    },
    mono: {
      bg: '#000000',
      accent: '#ffffff',
      qrBg: '#ffffff',
      qrFg: '#09090b',
      border: 'rgba(255, 255, 255, 0.14)',
      hoverBorder: 'rgba(255, 255, 255, 0.32)',
      focusRing: '#ffffff'
    },
    light: {
      bg: '#ffffff',
      accent: '#09090b',
      qrBg: '#ffffff',
      qrFg: '#09090b',
      border: 'rgba(255, 255, 255, 0.18)',
      hoverBorder: 'rgba(244, 203, 90, 0.45)',
      focusRing: '#f4cb5a'
    },
    'dark-mono': {
      bg: '#000000',
      accent: '#f4f4f8',
      qrBg: '#000000',
      qrFg: '#f4f4f8',
      border: 'rgba(255, 255, 255, 0.16)',
      hoverBorder: 'rgba(244, 203, 90, 0.4)',
      focusRing: '#f4cb5a'
    }
  };

  const QUIET_MODULES = 4;
  const SPRING_STIFFNESS = 175;
  const SPRING_DAMPING = 26.5;
  const SUBSTEP = 1 / 120;
  const MAX_RAW_PIXELS = 24000;

  const IS_LITTLE_ENDIAN = (function () {
    const u32 = new Uint32Array([0x11223344]);
    return new Uint8Array(u32.buffer)[0] === 0x44;
  })();

  function pack32(r, g, b) {
    if (IS_LITTLE_ENDIAN) {
      return (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
    }
    return ((r << 24) | (g << 16) | (b << 8) | 0xff) >>> 0;
  }

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function parseHex(hex, fallback) {
    const clean = String(hex || '').trim().replace('#', '');
    if (/^[0-9a-fA-F]{6}$/.test(clean)) {
      return [
        parseInt(clean.slice(0, 2), 16),
        parseInt(clean.slice(2, 4), 16),
        parseInt(clean.slice(4, 6), 16)
      ];
    }
    if (/^[0-9a-fA-F]{3}$/.test(clean)) {
      return [
        parseInt(clean[0] + clean[0], 16),
        parseInt(clean[1] + clean[1], 16),
        parseInt(clean[2] + clean[2], 16)
      ];
    }
    return fallback;
  }

  function rgbStr(rgb) {
    return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
  }

  function rgbToHex(rgb) {
    const h = (n) => Math.max(0, Math.min(255, n | 0)).toString(16).padStart(2, '0');
    return `#${h(rgb[0])}${h(rgb[1])}${h(rgb[2])}`;
  }

  function sameRgb(a, b) {
    return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  }

  function medianByte(arr) {
    const copy = arr.slice().sort((a, b) => a - b);
    return copy[(copy.length / 2) | 0];
  }

  function linearChannel(c) {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }

  function relativeLuminance(rgb) {
    return 0.2126 * linearChannel(rgb[0]) + 0.7152 * linearChannel(rgb[1]) + 0.0722 * linearChannel(rgb[2]);
  }

  function contrastRatio(rgbA, rgbB) {
    const l1 = relativeLuminance(rgbA);
    const l2 = relativeLuminance(rgbB);
    const hi = l1 > l2 ? l1 : l2;
    const lo = l1 > l2 ? l2 : l1;
    return (hi + 0.05) / (lo + 0.05);
  }

  function rgbToHsl(rgb) {
    const r = rgb[0] / 255;
    const g = rgb[1] / 255;
    const b = rgb[2] / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) * 0.5;
    const d = max - min;
    if (d === 0) return [0, 0, l];
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h;
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
    return [h, s, l];
  }

  function hslToRgb(h, s, l) {
    if (s <= 0) {
      const v = Math.round(Math.max(0, Math.min(1, l)) * 255);
      return [v, v, v];
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const hue2rgb = (t) => {
      let tt = t;
      if (tt < 0) tt += 1;
      if (tt > 1) tt -= 1;
      if (tt < 1 / 6) return p + (q - p) * 6 * tt;
      if (tt < 0.5) return q;
      if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
      return p;
    };
    return [
      Math.round(hue2rgb(h + 1 / 3) * 255),
      Math.round(hue2rgb(h) * 255),
      Math.round(hue2rgb(h - 1 / 3) * 255)
    ];
  }

  function tintSurface(rgb, targetLightness, maxSat) {
    const [h, s] = rgbToHsl(rgb);
    return hslToRgb(h, Math.min(s, maxSat), targetLightness);
  }

  function ensureContrastKeepHue(fgRgb, bgRgb, minRatio = 5.2) {
    if (contrastRatio(fgRgb, bgRgb) >= minRatio) {
      return [fgRgb[0], fgRgb[1], fgRgb[2]];
    }
    const [h, s0, l0] = rgbToHsl(fgRgb);
    const goDark = relativeLuminance(bgRgb) > 0.5;
    const s = Math.min(1, Math.max(s0, s0 > 0.12 ? Math.min(0.88, s0 * 1.08) : s0));

    let lo = goDark ? 0.04 : l0;
    let hi = goDark ? l0 : 0.94;
    let best = null;
    for (let i = 0; i < 16; i++) {
      const mid = (lo + hi) * 0.5;
      const cand = hslToRgb(h, s, mid);
      if (contrastRatio(cand, bgRgb) >= minRatio) {
        best = cand;
        if (goDark) lo = mid;
        else hi = mid;
      } else {
        if (goDark) hi = mid;
        else lo = mid;
      }
    }
    if (best) return best;

    const target = goDark ? [0, 0, 0] : [255, 255, 255];
    let tLo = 0;
    let tHi = 1;
    let fallback = target;
    const startRgb = hslToRgb(h, s, goDark ? 0.06 : 0.92);
    for (let i = 0; i < 16; i++) {
      const mid = (tLo + tHi) * 0.5;
      const cand = [
        Math.round(startRgb[0] + (target[0] - startRgb[0]) * mid),
        Math.round(startRgb[1] + (target[1] - startRgb[1]) * mid),
        Math.round(startRgb[2] + (target[2] - startRgb[2]) * mid)
      ];
      if (contrastRatio(cand, bgRgb) >= minRatio) {
        fallback = cand;
        tHi = mid;
      } else {
        tLo = mid;
      }
    }
    return fallback;
  }

  function darkenForWhiteContrast(bgRgb, minRatio = 5.8) {
    const white = [255, 255, 255];
    if (contrastRatio(white, bgRgb) >= minRatio) {
      return [bgRgb[0], bgRgb[1], bgRgb[2]];
    }
    let lo = 0;
    let hi = 1;
    let best = [0, 0, 0];
    for (let i = 0; i < 16; i++) {
      const mid = (lo + hi) * 0.5;
      const cand = [
        Math.round(bgRgb[0] * (1 - mid)),
        Math.round(bgRgb[1] * (1 - mid)),
        Math.round(bgRgb[2] * (1 - mid))
      ];
      if (contrastRatio(white, cand) >= minRatio) {
        best = cand;
        hi = mid;
      } else {
        lo = mid;
      }
    }
    return best;
  }

  function detectDominantFg(pData, sw, sh, bgRgb) {
    const buckets = new Map();
    const bgR = bgRgb[0];
    const bgG = bgRgb[1];
    const bgB = bgRgb[2];
    let totalFg = 0;
    let chromaticCount = 0;

    for (let py = 0; py < sh; py++) {
      const rowOff = py * sw * 4;
      for (let px = 0; px < sw; px++) {
        const idx = rowOff + px * 4;
        if (pData[idx + 3] < 40) continue;
        const r = pData[idx];
        const g = pData[idx + 1];
        const b = pData[idx + 2];
        const diff = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
        if (diff <= 28) continue;

        totalFg++;
        const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
        const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
        const sat = maxC - minC;
        if (sat >= 34) chromaticCount++;

        const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
        let entry = buckets.get(key);
        if (!entry) {
          entry = { count: 0, sumR: 0, sumG: 0, sumB: 0 };
          buckets.set(key, entry);
        }
        entry.count++;
        entry.sumR += r;
        entry.sumG += g;
        entry.sumB += b;
      }
    }

    const bgLum = relativeLuminance(bgRgb);
    const achromaticFallback = bgLum > 0.5 ? [9, 9, 11] : [244, 244, 248];
    if (totalFg === 0 || (chromaticCount / totalFg) < 0.06) {
      return achromaticFallback;
    }

    let bestScore = -1;
    let bestRgb = achromaticFallback;

    buckets.forEach((entry) => {
      const avg = [
        Math.round(entry.sumR / entry.count),
        Math.round(entry.sumG / entry.count),
        Math.round(entry.sumB / entry.count)
      ];
      const maxC = Math.max(avg[0], avg[1], avg[2]);
      const minC = Math.min(avg[0], avg[1], avg[2]);
      const sat = maxC - minC;
      if (sat < 34) return;

      const cr = contrastRatio(avg, bgRgb);
      const score = entry.count * (1 + (sat / 72) * 1.4) * (0.6 + Math.min(cr, 7) / 7);
      if (score > bestScore) {
        bestScore = score;
        bestRgb = avg;
      }
    });

    if (bestScore < 0) return achromaticFallback;
    return ensureContrastKeepHue(bestRgb, bgRgb, 5.2);
  }

  function extractScenePalette(offData, W, detBg) {
    const buckets = new Map();
    const step = 2;
    let total = 0;
    let lumSum = 0;
    let chromaticCount = 0;
    let centerCount = 0;
    let brightCenterCount = 0;
    let darkChrCount = 0;
    let darkChrR = 0;
    let darkChrG = 0;
    let darkChrB = 0;

    const cMin = Math.floor(W * 0.2);
    const cMax = Math.ceil(W * 0.8);

    for (let py = 0; py < W; py += step) {
      const rowOff = py * W * 4;
      const inCenterY = py >= cMin && py <= cMax;
      for (let px = 0; px < W; px += step) {
        const idx = rowOff + px * 4;
        const r = offData[idx];
        const g = offData[idx + 1];
        const b = offData[idx + 2];
        total++;
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        lumSum += lum;

        const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
        const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
        const sat = maxC - minC;

        if (inCenterY && px >= cMin && px <= cMax) {
          centerCount++;
          if (lum > 0.78 && sat < 36) brightCenterCount++;
        }

        if (sat >= 30) {
          chromaticCount++;
          if (lum < 0.42) {
            darkChrCount++;
            darkChrR += r;
            darkChrG += g;
            darkChrB += b;
          }
          const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
          let entry = buckets.get(key);
          if (!entry) {
            entry = { count: 0, sumR: 0, sumG: 0, sumB: 0 };
            buckets.set(key, entry);
          }
          entry.count++;
          entry.sumR += r;
          entry.sumG += g;
          entry.sumB += b;
        }
      }
    }

    const avgLum = total > 0 ? lumSum / total : 0;
    const chromaticRatio = total > 0 ? chromaticCount / total : 0;
    const brightCenterRatio = centerCount > 0 ? brightCenterCount / centerCount : 0;
    const detSat = Math.max(detBg[0], detBg[1], detBg[2]) - Math.min(detBg[0], detBg[1], detBg[2]);
    const detLum = relativeLuminance(detBg);

    if (chromaticRatio < 0.06 || buckets.size === 0) {
      if (avgLum > 0.55) {
        return { qrBg: [248, 248, 250], qrFg: [9, 9, 11] };
      }
      return { qrBg: [14, 14, 17], qrFg: [244, 244, 248] };
    }

    let bestScore = -1;
    let bestChromatic = detBg;
    buckets.forEach((entry) => {
      const avg = [
        Math.round(entry.sumR / entry.count),
        Math.round(entry.sumG / entry.count),
        Math.round(entry.sumB / entry.count)
      ];
      const maxC = Math.max(avg[0], avg[1], avg[2]);
      const minC = Math.min(avg[0], avg[1], avg[2]);
      const sat = maxC - minC;
      const lum = (0.299 * avg[0] + 0.587 * avg[1] + 0.114 * avg[2]) / 255;
      const midBoost = 1 - Math.abs(lum - 0.52) * 0.7;
      const score = entry.count * (1 + (sat / 64) * 1.6) * Math.max(0.35, midBoost);
      if (score > bestScore) {
        bestScore = score;
        bestChromatic = avg;
      }
    });

    // Case A: Bright white subject on a chromatic backdrop (e.g. white ASCII bird on blue sky)
    if (detSat >= 28 && brightCenterRatio >= 0.14 && detLum < 0.55) {
      const qrBg = darkenForWhiteContrast(detBg, 6.2);
      return { qrBg, qrFg: [255, 255, 255] };
    }

    // Case B: Light/pastel colorful scene
    if (avgLum > 0.62 && detLum > 0.52) {
      const bgSeed = detSat >= 18 ? detBg : bestChromatic;
      const qrBg = tintSurface(bgSeed, 0.95, 0.30);
      const qrFg = ensureContrastKeepHue(bestChromatic, qrBg, 5.2);
      return { qrBg, qrFg };
    }

    // Case C: Dark or rich mid-tone colorful scene (sunset, neon, colorful art, portraits)
    let bgSeed = bestChromatic;
    if (detSat >= 24) {
      bgSeed = detBg;
    } else if (darkChrCount > 0) {
      bgSeed = [
        Math.round(darkChrR / darkChrCount),
        Math.round(darkChrG / darkChrCount),
        Math.round(darkChrB / darkChrCount)
      ];
    }
    let qrBg = tintSurface(bgSeed, 0.10, 0.52);
    if (relativeLuminance(qrBg) > 0.045) {
      qrBg = tintSurface(bgSeed, 0.08, 0.48);
    }
    const qrFg = ensureContrastKeepHue(bestChromatic, qrBg, 5.4);
    return { qrBg, qrFg };
  }

  function buildQrMatrix(text) {
    const qr = qrcode(0, 'M');
    qr.addData(text || 'https://github.com/alperenkaraoglu', 'Byte');
    qr.make();
    const count = qr.getModuleCount();
    const matrix = [];
    for (let r = 0; r < count; r++) {
      const row = new Uint8Array(count);
      for (let c = 0; c < count; c++) {
        row[c] = qr.isDark(r, c) ? 1 : 0;
      }
      matrix.push(row);
    }
    return { count, matrix };
  }

  function normalizeAsciiLines(raw) {
    const lines = String(raw || DEFAULT_ASCII).replace(/\r\n/g, '\n').split('\n');
    while (lines.length && lines[0].trim() === '') lines.shift();
    while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
    if (!lines.length) return DEFAULT_ASCII.split('\n');
    let minIndent = Infinity;
    for (const l of lines) {
      if (l.trim() === '') continue;
      const m = l.match(/^ */);
      if (m && m[0].length < minIndent) minIndent = m[0].length;
    }
    if (!Number.isFinite(minIndent)) minIndent = 0;
    return lines.map((l) => l.slice(minIndent));
  }

  class AsciiQrElement extends HTMLElement {
    static get observedAttributes() {
      return ['value', 'size', 'theme', 'src', 'accent', 'bg', 'qr-fg', 'qr-bg', 'label'];
    }

    constructor() {
      super();
      this._shadow = this.attachShadow({ mode: 'open' });
      this._target = 0;
      this._pinned = false;
      this._rafId = 0;
      this._lastTime = 0;
      this._elapsed = 0;
      this._useWave = true;
      this._state = 'ascii';
      this._avgP = 0;
      this._count = 0;
      this._qrData = null;
      this._imgData = null;
      this._buf32 = null;
      this._qrTargets = [];
      this._reducedMotion = false;
      this._loadToken = 0;
      this._loadedSrc = null;
      this._loadedImg = null;
      this._fontSpec = '700 14px ui-monospace, "SF Mono", Menlo, Consolas, monospace';

      this._shadow.innerHTML = `
        <style>
          :host {
            display: inline-block;
            position: relative;
            line-height: 0;
            border-radius: var(--aq-radius, 22px);
            outline: none;
            cursor: pointer;
            user-select: none;
            -webkit-tap-highlight-color: transparent;
            box-shadow:
              0 0 0 1px var(--aq-border, rgba(244, 203, 90, 0.18)),
              0 18px 44px -14px rgba(0, 0, 0, 0.72);
            transition: box-shadow 0.45s cubic-bezier(0.32, 0.72, 0, 1),
                        transform 0.35s cubic-bezier(0.32, 0.72, 0, 1);
          }
          :host(:hover),
          :host([data-state="qr"]) {
            box-shadow:
              0 0 0 1px var(--aq-hover-border, rgba(244, 203, 90, 0.34)),
              0 24px 52px -14px rgba(0, 0, 0, 0.8);
          }
          :host(:focus-visible) {
            box-shadow:
              0 0 0 2.5px var(--aq-focus, #f4cb5a),
              0 22px 48px -14px rgba(0, 0, 0, 0.78);
          }
          :host(:active) {
            transform: scale(0.992);
          }
          .frame {
            position: relative;
            border-radius: var(--aq-radius, 22px);
            overflow: hidden;
            display: block;
          }
          canvas {
            display: block;
            border-radius: var(--aq-radius, 22px);
          }
          slot {
            display: none;
          }
        </style>
        <div class="frame">
          <canvas aria-hidden="true"></canvas>
          <slot></slot>
        </div>
      `;

      this._canvas = this._shadow.querySelector('canvas');
      this._ctx = this._canvas.getContext('2d', { alpha: false });
      this._slot = this._shadow.querySelector('slot');

      this._onPointerEnter = () => this._setTarget(1);
      this._onPointerLeave = () => {
        if (!this._pinned) this._setTarget(0);
      };
      this._onFocus = () => this._setTarget(1);
      this._onBlur = () => {
        this._pinned = false;
        this.removeAttribute('data-pinned');
        this.setAttribute('aria-pressed', 'false');
        this._setTarget(0);
      };
      this._onClick = (e) => {
        if (e.pointerType === 'mouse' && this._avgP > 0.85 && !this._pinned) {
          this._pinned = true;
        } else {
          this._pinned = !this._pinned;
        }
        this.toggleAttribute('data-pinned', this._pinned);
        this.setAttribute('aria-pressed', String(this._pinned));
        this._setTarget(this._pinned ? 1 : 0);
      };
      this._onKeyDown = (e) => {
        if (e.key === 'Escape') {
          this._pinned = false;
          this.removeAttribute('data-pinned');
          this.setAttribute('aria-pressed', 'false');
          this._setTarget(0);
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this._pinned = !this._pinned;
          this.toggleAttribute('data-pinned', this._pinned);
          this.setAttribute('aria-pressed', String(this._pinned));
          this._setTarget(this._pinned ? 1 : 0);
        }
      };
      this._onSlotChange = () => {
        if (!this.getAttribute('src')) this._rebuild();
      };
    }

    connectedCallback() {
      if (!this.hasAttribute('tabindex')) this.setAttribute('tabindex', '0');
      if (!this.hasAttribute('role')) this.setAttribute('role', 'button');
      this.setAttribute('aria-pressed', String(this._pinned));
      this._updateAriaLabel();

      this._mql = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
      this._reducedMotion = Boolean(this._mql && this._mql.matches);
      this._onMotionChange = (ev) => {
        this._reducedMotion = ev.matches;
      };
      if (this._mql && this._mql.addEventListener) {
        this._mql.addEventListener('change', this._onMotionChange);
      }

      this.addEventListener('pointerenter', this._onPointerEnter);
      this.addEventListener('pointerleave', this._onPointerLeave);
      this.addEventListener('focus', this._onFocus);
      this.addEventListener('blur', this._onBlur);
      this.addEventListener('click', this._onClick);
      this.addEventListener('keydown', this._onKeyDown);
      this._slot.addEventListener('slotchange', this._onSlotChange);

      this._rebuild();
    }

    disconnectedCallback() {
      if (this._rafId) cancelAnimationFrame(this._rafId);
      this._rafId = 0;
      if (this._mql && this._mql.removeEventListener) {
        this._mql.removeEventListener('change', this._onMotionChange);
      }
      this.removeEventListener('pointerenter', this._onPointerEnter);
      this.removeEventListener('pointerleave', this._onPointerLeave);
      this.removeEventListener('focus', this._onFocus);
      this.removeEventListener('blur', this._onBlur);
      this.removeEventListener('click', this._onClick);
      this.removeEventListener('keydown', this._onKeyDown);
      this._slot.removeEventListener('slotchange', this._onSlotChange);
    }

    attributeChangedCallback() {
      if (!this.isConnected) return;
      this._updateAriaLabel();
      this._rebuild();
    }

    _updateAriaLabel() {
      const custom = this.getAttribute('label');
      const val = this.getAttribute('value') || 'https://github.com/alperenkaraoglu';
      this.setAttribute('aria-label', custom || `ASCII art, üzerine gelindiğinde QR koda dönüşür: ${val}`);
    }

    _readAsciiText() {
      const pre = this.querySelector('pre');
      if (pre && pre.textContent.trim()) return pre.textContent;
      const tpl = this.querySelector('template');
      if (tpl && tpl.content && tpl.content.textContent.trim()) return tpl.content.textContent;
      const raw = this.textContent;
      if (raw && raw.trim()) return raw;
      return DEFAULT_ASCII;
    }

    _getSize() {
      const parsed = parseInt(this.getAttribute('size') || '360', 10);
      return Number.isFinite(parsed) && parsed >= 160 ? Math.min(parsed, 1024) : 360;
    }

    _applyThemeColors(themeKey, detectedBgRgb, detectedFgRgb, detectedQrBgRgb) {
      const theme = THEMES[themeKey] || THEMES['dark-gold'];
      const bgAttr = this.getAttribute('bg');
      const accentAttr = this.getAttribute('accent');
      const qrBgAttr = this.getAttribute('qr-bg');
      const qrFgAttr = this.getAttribute('qr-fg');

      const qrBgBase = detectedQrBgRgb || detectedBgRgb;
      this._bgRgb = bgAttr ? parseHex(bgAttr, [0, 0, 0]) : (detectedBgRgb ? detectedBgRgb.slice() : parseHex(theme.bg, [0, 0, 0]));
      this._accentRgb = accentAttr ? parseHex(accentAttr, [244, 203, 90]) : (detectedFgRgb ? detectedFgRgb.slice() : parseHex(theme.accent, [244, 203, 90]));
      this._qrBgRgb = qrBgAttr ? parseHex(qrBgAttr, [0, 0, 0]) : (qrBgBase ? qrBgBase.slice() : parseHex(theme.qrBg, [0, 0, 0]));
      this._qrFgRgb = qrFgAttr ? parseHex(qrFgAttr, [244, 203, 90]) : (detectedFgRgb ? detectedFgRgb.slice() : parseHex(theme.qrFg, [244, 203, 90]));

      this._sameBg = sameRgb(this._bgRgb, this._qrBgRgb);
      this._bgCss = rgbStr(this._bgRgb);
      this._accentCss = rgbStr(this._accentRgb);
      this._bg32 = pack32(this._bgRgb[0], this._bgRgb[1], this._bgRgb[2]);
      this._qrBg32 = pack32(this._qrBgRgb[0], this._qrBgRgb[1], this._qrBgRgb[2]);
      this._qrFg32 = pack32(this._qrFgRgb[0], this._qrFgRgb[1], this._qrFgRgb[2]);

      const fg = this._qrFgRgb;
      if (detectedFgRgb) {
        this.style.setProperty('--aq-border', `rgba(${fg[0]}, ${fg[1]}, ${fg[2]}, 0.24)`);
        this.style.setProperty('--aq-hover-border', `rgba(${fg[0]}, ${fg[1]}, ${fg[2]}, 0.52)`);
        this.style.setProperty('--aq-focus', rgbStr(fg));
      } else {
        this.style.setProperty('--aq-border', theme.border);
        this.style.setProperty('--aq-hover-border', theme.hoverBorder);
        this.style.setProperty('--aq-focus', theme.focusRing);
      }

      this.setAttribute('data-detected-bg', rgbToHex(this._qrBgRgb));
      this.setAttribute('data-detected-fg', rgbToHex(this._qrFgRgb));
    }

    _collectFromImageData(data, W, bgRgb, minNeeded) {
      const bgR = bgRgb[0];
      const bgG = bgRgb[1];
      const bgB = bgRgb[2];

      const collect = (step) => {
        const list = [];
        for (let py = 0; py < W; py += step) {
          for (let px = 0; px < W; px += step) {
            if (step === 1) {
              const idx = (py * W + px) * 4;
              const r = data[idx];
              const g = data[idx + 1];
              const b = data[idx + 2];
              const diff = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
              if (diff > 26) {
                list.push({ x: px, y: py, w: 1, h: 1, r, g, b });
              }
            } else {
              let bestDiff = 0;
              let br = bgR;
              let bg = bgG;
              let bb = bgB;
              const yLim = py + step > W ? W : py + step;
              const xLim = px + step > W ? W : px + step;
              for (let sy = py; sy < yLim; sy++) {
                const rowOff = sy * W * 4;
                for (let sx = px; sx < xLim; sx++) {
                  const idx = rowOff + sx * 4;
                  const r = data[idx];
                  const g = data[idx + 1];
                  const b = data[idx + 2];
                  const diff = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
                  if (diff > bestDiff) {
                    bestDiff = diff;
                    br = r;
                    bg = g;
                    bb = b;
                  }
                }
              }
              if (bestDiff > 26) {
                list.push({ x: px, y: py, w: step, h: step, r: br, g: bg, b: bb });
              }
            }
          }
        }
        return list;
      };

      let pixels = collect(1);
      if (pixels.length > MAX_RAW_PIXELS) {
        pixels = collect(2);
      }
      if (pixels.length > MAX_RAW_PIXELS) {
        pixels = collect(3);
      }

      if (pixels.length === 0) {
        const cx = (W * 0.5) | 0;
        const cy = (W * 0.5) | 0;
        for (let i = 0; i < minNeeded; i++) {
          pixels.push({
            x: cx,
            y: cy,
            w: 2,
            h: 2,
            r: this._accentRgb[0],
            g: this._accentRgb[1],
            b: this._accentRgb[2]
          });
        }
        return pixels;
      }

      while (pixels.length < minNeeded) {
        const baseLen = pixels.length;
        for (let i = 0; i < baseLen && pixels.length < minNeeded; i++) {
          const src = pixels[i];
          pixels.push({ x: src.x, y: src.y, w: src.w, h: src.h, r: src.r, g: src.g, b: src.b });
        }
      }

      return pixels;
    }

    _extractTextPixels(size, dpr, W, glyphs, minNeeded) {
      const off = document.createElement('canvas');
      off.width = W;
      off.height = W;
      const octx = off.getContext('2d', { alpha: false });
      octx.scale(dpr, dpr);
      octx.fillStyle = this._bgCss;
      octx.fillRect(0, 0, size, size);
      octx.font = this._fontSpec;
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.fillStyle = this._accentCss;
      for (let i = 0; i < glyphs.length; i++) {
        octx.fillText(glyphs[i].ch, glyphs[i].x, glyphs[i].y);
      }

      const data = octx.getImageData(0, 0, W, W).data;
      return this._collectFromImageData(data, W, this._bgRgb, minNeeded);
    }

    _extractImagePixels(img, W, minNeeded) {
      const natW = img.naturalWidth || img.width || W;
      const natH = img.naturalHeight || img.height || W;
      const maxDim = Math.max(natW, natH);
      const scale = maxDim > 720 ? 720 / maxDim : 1;
      const sw = Math.max(1, Math.round(natW * scale));
      const sh = Math.max(1, Math.round(natH * scale));

      const probe = document.createElement('canvas');
      probe.width = sw;
      probe.height = sh;
      const pctx = probe.getContext('2d');
      pctx.drawImage(img, 0, 0, sw, sh);
      const pData = pctx.getImageData(0, 0, sw, sh).data;

      // Sample 4 corners (3x3 patches) for transparency & background color
      const rs = [];
      const gs = [];
      const bs = [];
      let cornerSamples = 0;
      let transparentCorners = 0;

      const corners = [
        [0, 0],
        [Math.max(0, sw - 3), 0],
        [0, Math.max(0, sh - 3)],
        [Math.max(0, sw - 3), Math.max(0, sh - 3)]
      ];
      for (let c = 0; c < corners.length; c++) {
        const cx = corners[c][0];
        const cy = corners[c][1];
        for (let dy = 0; dy < 3 && cy + dy < sh; dy++) {
          for (let dx = 0; dx < 3 && cx + dx < sw; dx++) {
            const idx = ((cy + dy) * sw + (cx + dx)) * 4;
            cornerSamples++;
            if (pData[idx + 3] < 25) {
              transparentCorners++;
            } else {
              rs.push(pData[idx]);
              gs.push(pData[idx + 1]);
              bs.push(pData[idx + 2]);
            }
          }
        }
      }

      let detBg;
      const mostlyTransparent = cornerSamples > 0 && (transparentCorners / cornerSamples) >= 0.6;
      if (mostlyTransparent) {
        let sumLum = 0;
        let opaqueCount = 0;
        for (let i = 0; i < pData.length; i += 4) {
          if (pData[i + 3] >= 40) {
            sumLum += 0.299 * pData[i] + 0.587 * pData[i + 1] + 0.114 * pData[i + 2];
            opaqueCount++;
          }
        }
        const avgOpaqueLum = opaqueCount > 0 ? sumLum / opaqueCount : 0;
        detBg = avgOpaqueLum < 128 ? [255, 255, 255] : [0, 0, 0];
      } else {
        detBg = [medianByte(rs), medianByte(gs), medianByte(bs)];
        if (detBg[0] > 242 && detBg[1] > 242 && detBg[2] > 242) {
          detBg = [255, 255, 255];
        } else if (detBg[0] < 14 && detBg[1] < 14 && detBg[2] < 14) {
          detBg = [0, 0, 0];
        }
      }

      const themeAttr = this.getAttribute('theme');
      const autoTheme = !themeAttr || themeAttr === 'auto';

      // Check edge variance along image borders to distinguish gradient/photo scenes from flat-bg art
      let edgeSamples = 0;
      let edgeVarying = 0;
      if (!mostlyTransparent) {
        const edgeCount = 15;
        for (let k = 0; k < edgeCount; k++) {
          const tx = Math.min(sw - 1, Math.round((k / (edgeCount - 1)) * (sw - 1)));
          const ly = Math.min(sh - 1, Math.round((k / (edgeCount - 1)) * (sh - 1)));
          const pts = [
            [tx, 0],
            [tx, sh - 1],
            [0, ly],
            [sw - 1, ly]
          ];
          for (let p = 0; p < pts.length; p++) {
            const idx = (pts[p][1] * sw + pts[p][0]) * 4;
            edgeSamples++;
            const diff = Math.abs(pData[idx] - detBg[0]) + Math.abs(pData[idx + 1] - detBg[1]) + Math.abs(pData[idx + 2] - detBg[2]);
            if (diff > 32) edgeVarying++;
          }
        }
      }
      const isScene = !mostlyTransparent && edgeSamples > 0 && (edgeVarying / edgeSamples) > 0.25;

      if (isScene) {
        const off = document.createElement('canvas');
        off.width = W;
        off.height = W;
        const octx = off.getContext('2d', { alpha: false });
        octx.imageSmoothingEnabled = true;
        octx.imageSmoothingQuality = 'high';

        if (natW > natH * 1.08) {
          // Landscape scene: contain vertically and edge-clamp top/bottom rows
          const destW = W;
          const destH = Math.max(1, Math.round(W * (natH / natW)));
          const destY = Math.round((W - destH) * 0.5);
          if (destY > 0) {
            octx.drawImage(img, 0, 0, natW, 1, 0, 0, W, destY);
          }
          octx.drawImage(img, 0, 0, natW, natH, 0, destY, destW, destH);
          const bottomStart = destY + destH;
          if (bottomStart < W) {
            octx.drawImage(img, 0, natH - 1, natW, 1, 0, bottomStart, W, W - bottomStart);
          }
        } else if (natH > natW * 1.08) {
          // Portrait scene: center cover crop
          const srcSide = natW;
          const srcY = Math.max(0, Math.round((natH - natW) * 0.5));
          octx.drawImage(img, 0, srcY, srcSide, srcSide, 0, 0, W, W);
        } else {
          octx.drawImage(img, 0, 0, natW, natH, 0, 0, W, W);
        }

        const offData = octx.getImageData(0, 0, W, W).data;
        const { qrBg, qrFg } = extractScenePalette(offData, W, detBg);

        if (autoTheme) {
          this._applyThemeColors(relativeLuminance(qrBg) > 0.5 ? 'light' : 'dark-mono', detBg, qrFg, qrBg);
        } else {
          this._applyThemeColors(themeAttr, null, null, null);
        }

        // Lossless full-frame block sampling so t=0 shows 100% of the scene
        const step = Math.max(2, Math.ceil(W / 130));
        const pixels = [];
        for (let py = 0; py < W; py += step) {
          const yLim = py + step > W ? W : py + step;
          const bh = yLim - py;
          for (let px = 0; px < W; px += step) {
            const xLim = px + step > W ? W : px + step;
            const bw = xLim - px;
            let sr = 0;
            let sg = 0;
            let sb = 0;
            let cnt = 0;
            for (let sy = py; sy < yLim; sy++) {
              const rowOff = sy * W * 4;
              for (let sx = px; sx < xLim; sx++) {
                const idx = rowOff + sx * 4;
                sr += offData[idx];
                sg += offData[idx + 1];
                sb += offData[idx + 2];
                cnt++;
              }
            }
            pixels.push({
              x: px,
              y: py,
              w: bw,
              h: bh,
              r: Math.round(sr / cnt),
              g: Math.round(sg / cnt),
              b: Math.round(sb / cnt)
            });
          }
        }
        return pixels;
      }

      const bgLum = relativeLuminance(detBg);
      let qrBgFlat = detBg.slice();
      let dominantFg = detectDominantFg(pData, sw, sh, qrBgFlat);
      if (bgLum > 0.06 && bgLum < 0.60 && contrastRatio(dominantFg, qrBgFlat) < 5.0) {
        qrBgFlat = bgLum < 0.32 ? tintSurface(detBg, 0.11, 0.60) : tintSurface(detBg, 0.94, 0.32);
        dominantFg = ensureContrastKeepHue(dominantFg, qrBgFlat, 5.2);
      }
      const isLight = relativeLuminance(qrBgFlat) > 0.5;

      if (autoTheme) {
        this._applyThemeColors(isLight ? 'light' : 'dark-mono', detBg, dominantFg, qrBgFlat);
      } else {
        this._applyThemeColors(themeAttr, null, null, null);
      }

      // Bounding box crop around foreground content
      let minX = sw;
      let minY = sh;
      let maxX = -1;
      let maxY = -1;
      for (let py = 0; py < sh; py++) {
        const rowOff = py * sw * 4;
        for (let px = 0; px < sw; px++) {
          const idx = rowOff + px * 4;
          if (pData[idx + 3] < 25) continue;
          const diff = Math.abs(pData[idx] - detBg[0]) + Math.abs(pData[idx + 1] - detBg[1]) + Math.abs(pData[idx + 2] - detBg[2]);
          if (diff > 26) {
            if (px < minX) minX = px;
            if (px > maxX) maxX = px;
            if (py < minY) minY = py;
            if (py > maxY) maxY = py;
          }
        }
      }

      if (maxX < minX || maxY < minY) {
        minX = 0;
        minY = 0;
        maxX = sw - 1;
        maxY = sh - 1;
      }

      const cropX = Math.floor((minX / sw) * natW);
      const cropY = Math.floor((minY / sh) * natH);
      const cropW = Math.max(1, Math.ceil(((maxX - minX + 1) / sw) * natW));
      const cropH = Math.max(1, Math.ceil(((maxY - minY + 1) / sh) * natH));

      const pad = Math.round(W * 0.09);
      const avail = W - pad * 2;
      const fitScale = Math.min(avail / cropW, avail / cropH);
      const destW = Math.max(1, Math.round(cropW * fitScale));
      const destH = Math.max(1, Math.round(cropH * fitScale));
      const destX = Math.round((W - destW) * 0.5);
      const destY = Math.round((W - destH) * 0.5);

      const off = document.createElement('canvas');
      off.width = W;
      off.height = W;
      const octx = off.getContext('2d', { alpha: false });
      octx.fillStyle = this._bgCss;
      octx.fillRect(0, 0, W, W);

      if (cropW < destW || cropH < destH) {
        octx.imageSmoothingEnabled = false;
      } else {
        octx.imageSmoothingEnabled = true;
        octx.imageSmoothingQuality = 'high';
      }

      octx.drawImage(img, cropX, cropY, cropW, cropH, destX, destY, destW, destH);
      const data = octx.getImageData(0, 0, W, W).data;
      return this._collectFromImageData(data, W, this._bgRgb, minNeeded);
    }

    _rebuild() {
      const token = ++this._loadToken;
      this.setAttribute('data-ready', 'false');

      const wasSettledQr = this._target === 1 && this._state === 'qr';
      const size = this._getSize();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = Math.round(size * dpr);

      this._size = size;
      this._dpr = dpr;
      this._W = W;

      this._canvas.style.width = `${size}px`;
      this._canvas.style.height = `${size}px`;
      this._canvas.width = W;
      this._canvas.height = W;

      this._imgData = this._ctx.createImageData(W, W);
      this._buf32 = new Uint32Array(this._imgData.data.buffer);

      const value = this.getAttribute('value') || 'https://github.com/alperenkaraoglu';
      this._qrData = buildQrMatrix(value);

      // Compute pixel-snapped QR module rectangles directly in physical W x W coordinates
      const outerPadPx = Math.round(W * 0.055);
      const innerSizePx = W - outerPadPx * 2;
      const qCount = this._qrData.count;
      const totalMods = qCount + QUIET_MODULES * 2;
      const modSizePx = innerSizePx / totalMods;
      const qrOriginPx = outerPadPx + QUIET_MODULES * modSizePx;

      const qrTargets = [];
      const matrix = this._qrData.matrix;
      for (let r = 0; r < qCount; r++) {
        const py0 = Math.floor(qrOriginPx + r * modSizePx);
        const py1 = Math.floor(qrOriginPx + (r + 1) * modSizePx);
        const ph = Math.max(1, py1 - py0);
        for (let c = 0; c < qCount; c++) {
          if (!matrix[r][c]) continue;
          const px0 = Math.floor(qrOriginPx + c * modSizePx);
          const px1 = Math.floor(qrOriginPx + (c + 1) * modSizePx);
          const pw = Math.max(1, px1 - px0);
          qrTargets.push({
            cx: px0 + pw * 0.5,
            cy: py0 + ph * 0.5,
            tx: px0,
            ty: py0,
            tw: pw,
            th: ph
          });
        }
      }
      this._qrTargets = qrTargets;

      const src = this.getAttribute('src');
      if (src) {
        if (this._loadedSrc === src && this._loadedImg) {
          const pixels = this._extractImagePixels(this._loadedImg, W, qrTargets.length);
          this._finishBuild(pixels, qrTargets, W, dpr, wasSettledQr);
          return;
        }
        const img = new Image();
        if (!src.startsWith('data:')) {
          img.crossOrigin = 'anonymous';
        }
        img.onload = () => {
          if (token !== this._loadToken || !this.isConnected) return;
          this._loadedSrc = src;
          this._loadedImg = img;
          const pixels = this._extractImagePixels(img, W, qrTargets.length);
          this._finishBuild(pixels, qrTargets, W, dpr, wasSettledQr);
        };
        img.onerror = () => {
          if (token !== this._loadToken || !this.isConnected) return;
          this._buildFromText(size, dpr, W, qrTargets, wasSettledQr);
        };
        img.src = src;
        return;
      }

      this._buildFromText(size, dpr, W, qrTargets, wasSettledQr);
    }

    _buildFromText(size, dpr, W, qrTargets, wasSettledQr) {
      const themeAttr = this.getAttribute('theme');
      this._applyThemeColors(!themeAttr || themeAttr === 'auto' ? 'dark-gold' : themeAttr, null, null);

      const lines = normalizeAsciiLines(this._readAsciiText());
      const rows = lines.length;
      const cols = Math.max(1, ...lines.map((l) => l.length));
      const availW = size * 0.78;
      const availH = size * 0.76;
      const charAspect = 0.6;
      const stepByW = availW / cols;
      const stepByH = (availH / rows) * charAspect;
      const charW = Math.min(stepByW, stepByH);
      const lineH = charW / charAspect;
      const fontSize = Math.max(8, Math.round(lineH * 0.92 * 10) / 10);
      this._fontSpec = `700 ${fontSize}px ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, monospace`;

      const blockW = cols * charW;
      const blockH = rows * lineH;
      const startX = (size - blockW) * 0.5;
      const startY = (size - blockH) * 0.5;

      const glyphs = [];
      for (let ry = 0; ry < rows; ry++) {
        const line = lines[ry];
        for (let cx = 0; cx < line.length; cx++) {
          const ch = line[cx];
          if (ch === ' ' || ch === '\t') continue;
          glyphs.push({
            ch,
            x: startX + (cx + 0.5) * charW,
            y: startY + (ry + 0.5) * lineH
          });
        }
      }

      const pixels = this._extractTextPixels(size, dpr, W, glyphs, qrTargets.length);
      this._finishBuild(pixels, qrTargets, W, dpr, wasSettledQr);
    }

    _finishBuild(pixels, qrTargets, W, dpr, wasSettledQr) {
      const n = pixels.length;
      const m = qrTargets.length;
      const cx0 = W * 0.5;
      const cy0 = W * 0.5;
      const maxDist = Math.hypot(cx0, cy0) || 1;

      const pxArr = new Float32Array(n);
      const pyArr = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        pxArr[i] = pixels[i].x;
        pyArr[i] = pixels[i].y;
      }

      const qcxArr = new Float32Array(m);
      const qcyArr = new Float32Array(m);
      for (let i = 0; i < m; i++) {
        qcxArr[i] = qrTargets[i].cx;
        qcyArr[i] = qrTargets[i].cy;
      }

      const usedPixel = new Uint8Array(n);
      const primaryOrder = new Array(m);
      let primaryLen = 0;
      const secondaryPairs = [];

      const targetOrder = new Int32Array(m);
      const targetDists = new Float32Array(m);
      for (let i = 0; i < m; i++) {
        targetOrder[i] = i;
        targetDists[i] = (qcxArr[i] - cx0) * (qcxArr[i] - cx0) + (qcyArr[i] - cy0) * (qcyArr[i] - cy0);
      }
      targetOrder.sort((ia, ib) => targetDists[ib] - targetDists[ia]);

      for (let k = 0; k < m; k++) {
        const ti = targetOrder[k];
        const qx = qcxArr[ti];
        const qy = qcyArr[ti];
        let bestPi = -1;
        let bestD = Infinity;
        for (let pi = 0; pi < n; pi++) {
          if (usedPixel[pi]) continue;
          const dx = pxArr[pi] - qx;
          const dy = pyArr[pi] - qy;
          const d = dx * dx + dy * dy;
          if (d < bestD) {
            bestD = d;
            bestPi = pi;
          }
        }
        if (bestPi >= 0) {
          usedPixel[bestPi] = 1;
          primaryOrder[primaryLen++] = { pi: bestPi, ti };
        }
      }

      for (let pi = 0; pi < n; pi++) {
        if (usedPixel[pi]) continue;
        const px = pxArr[pi];
        const py = pyArr[pi];
        let bestTi = 0;
        let bestD = Infinity;
        for (let ti = 0; ti < m; ti++) {
          const dx = px - qcxArr[ti];
          const dy = py - qcyArr[ti];
          const d = dx * dx + dy * dy;
          if (d < bestD) {
            bestD = d;
            bestTi = ti;
          }
        }
        secondaryPairs.push({ pi, ti: bestTi });
      }

      const secCount = secondaryPairs.length;
      const total = secCount + primaryLen;

      this._count = total;
      this._x0 = new Float32Array(total);
      this._y0 = new Float32Array(total);
      this._cx = new Float32Array(total);
      this._cy = new Float32Array(total);
      this._tx = new Float32Array(total);
      this._ty = new Float32Array(total);
      this._w0 = new Float32Array(total);
      this._h0 = new Float32Array(total);
      this._tw = new Float32Array(total);
      this._th = new Float32Array(total);
      this._r0 = new Uint8Array(total);
      this._g0 = new Uint8Array(total);
      this._b0 = new Uint8Array(total);
      this._delayFwd = new Float32Array(total);
      this._delayRev = new Float32Array(total);
      this._p = new Float32Array(total);
      this._v = new Float32Array(total);

      for (let i = 0; i < total; i++) {
        const pair = i < secCount ? secondaryPairs[i] : primaryOrder[i - secCount];
        const px = pixels[pair.pi];
        const q = qrTargets[pair.ti];
        const isPrimary = i >= secCount;

        let targetX = q.tx;
        let targetY = q.ty;
        let targetW = q.tw;
        let targetH = q.th;

        if (!isPrimary) {
          const sw = Math.min(q.tw, Math.max(px.w, Math.round(q.tw * 0.45)));
          const sh = Math.min(q.th, Math.max(px.h, Math.round(q.th * 0.45)));
          const spanX = Math.max(1, q.tw - sw + 1);
          const spanY = Math.max(1, q.th - sh + 1);
          targetX = q.tx + ((i * 7) % spanX);
          targetY = q.ty + ((i * 11) % spanY);
          targetW = sw;
          targetH = sh;
        }

        const dx = targetX - px.x;
        const dy = targetY - px.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const mx = (px.x + targetX) * 0.5;
        const my = (px.y + targetY) * 0.5;
        const nx = -dy / dist;
        const ny = dx / dist;
        const sign = (nx * (mx - cx0) + ny * (my - cy0)) >= 0 ? 1 : -1;
        const arc = Math.min(14 * dpr, dist * 0.12) * sign;

        const radial = Math.hypot(q.cx - cx0, q.cy - cy0) / maxDist;
        const sweep = (q.cx + q.cy) / (W * 2);

        this._x0[i] = px.x;
        this._y0[i] = px.y;
        this._cx[i] = mx + nx * arc;
        this._cy[i] = my + ny * arc;
        this._tx[i] = targetX;
        this._ty[i] = targetY;
        this._w0[i] = px.w;
        this._h0[i] = px.h;
        this._tw[i] = targetW;
        this._th[i] = targetH;
        this._r0[i] = px.r;
        this._g0[i] = px.g;
        this._b0[i] = px.b;
        this._delayFwd[i] = clamp01(radial * 0.08 + sweep * 0.03);
        this._delayRev[i] = clamp01((1 - radial) * 0.06 + (1 - sweep) * 0.02);
      }

      if (wasSettledQr) {
        this._p.fill(1);
        this._avgP = 1;
        this._setState('qr');
      } else {
        this._avgP = 0;
        this._setState('ascii');
      }
      this._draw();
      this.setAttribute('data-ready', 'true');
    }

    _setState(next) {
      if (this._state !== next) {
        this._state = next;
        this.setAttribute('data-state', next);
      } else if (this.getAttribute('data-state') !== next) {
        this.setAttribute('data-state', next);
      }
    }

    _setTarget(val) {
      if (this._target === val && ((val === 1 && this._state === 'qr') || (val === 0 && this._state === 'ascii'))) {
        return;
      }
      if (this._target !== val) {
        this._useWave = (this._state === 'ascii' || this._state === 'qr');
        this._target = val;
        this._elapsed = 0;
      }
      if (this._reducedMotion) {
        this._p.fill(val);
        this._v.fill(0);
        this._avgP = val;
        this._setState(val === 1 ? 'qr' : 'ascii');
        this._draw();
        return;
      }
      if (!this._rafId) {
        this._lastTime = performance.now();
        this._rafId = requestAnimationFrame((now) => this._tick(now));
      }
    }

    _tick(now) {
      const dtTotal = Math.min(0.05, Math.max(0.001, (now - this._lastTime) / 1000));
      this._lastTime = now;

      const n = this._count;
      const p = this._p;
      const v = this._v;
      const delays = this._target === 1 ? this._delayFwd : this._delayRev;
      const target = this._target;
      const useWave = this._useWave;

      let remaining = dtTotal;
      while (remaining > 0) {
        const dt = Math.min(SUBSTEP, remaining);
        this._elapsed += dt;
        const elapsed = this._elapsed;

        if (!useWave) {
          for (let i = 0; i < n; i++) {
            const force = (target - p[i]) * SPRING_STIFFNESS;
            const accel = force - v[i] * SPRING_DAMPING;
            let nv = v[i] + accel * dt;
            let np = p[i] + nv * dt;
            if (np < 0) {
              np = 0;
              if (nv < 0) nv = 0;
            } else if (np > 1) {
              np = 1;
              if (nv > 0) nv = 0;
            }
            p[i] = np;
            v[i] = nv;
          }
        } else {
          const rest = 1 - target;
          for (let i = 0; i < n; i++) {
            const goal = elapsed >= delays[i] ? target : rest;
            const force = (goal - p[i]) * SPRING_STIFFNESS;
            const accel = force - v[i] * SPRING_DAMPING;
            let nv = v[i] + accel * dt;
            let np = p[i] + nv * dt;
            if (np < 0) {
              np = 0;
              if (nv < 0) nv = 0;
            } else if (np > 1) {
              np = 1;
              if (nv > 0) nv = 0;
            }
            p[i] = np;
            v[i] = nv;
          }
        }

        remaining -= dt;
      }

      let minP = 1;
      let maxP = 0;
      let sumP = 0;
      let maxAbsV = 0;
      for (let i = 0; i < n; i++) {
        const pi = p[i];
        const av = Math.abs(v[i]);
        if (pi < minP) minP = pi;
        if (pi > maxP) maxP = pi;
        if (av > maxAbsV) maxAbsV = av;
        sumP += pi;
      }
      this._avgP = n > 0 ? sumP / n : target;

      const settledHigh = target === 1 && minP >= 0.996 && maxAbsV < 0.025;
      const settledLow = target === 0 && maxP <= 0.004 && maxAbsV < 0.025;

      if (settledHigh) {
        p.fill(1);
        v.fill(0);
        this._avgP = 1;
        this._setState('qr');
      } else if (settledLow) {
        p.fill(0);
        v.fill(0);
        this._avgP = 0;
        this._setState('ascii');
      } else {
        this._setState('transitioning');
      }

      this._draw();

      if (settledHigh || settledLow) {
        this._rafId = 0;
      } else {
        this._rafId = requestAnimationFrame((t) => this._tick(t));
      }
    }

    _drawExactQrBuffer() {
      const buf32 = this._buf32;
      const W = this._W;
      const fg32 = this._qrFg32;
      buf32.fill(this._qrBg32);

      const targets = this._qrTargets;
      for (let i = 0; i < targets.length; i++) {
        const q = targets[i];
        const xEnd = Math.min(W, q.tx + q.tw);
        const yEnd = Math.min(W, q.ty + q.th);
        for (let py = q.ty; py < yEnd; py++) {
          const rowOff = py * W;
          for (let px = q.tx; px < xEnd; px++) {
            buf32[rowOff + px] = fg32;
          }
        }
      }
    }

    _draw() {
      const ctx = this._ctx;
      const W = this._W;
      const buf32 = this._buf32;
      if (!ctx || !W || !buf32) return;

      if (this._state === 'qr') {
        this._drawExactQrBuffer();
        ctx.putImageData(this._imgData, 0, 0);
        return;
      }

      let bg32;
      if (this._sameBg || this._avgP <= 0.0001) {
        bg32 = this._bg32;
      } else if (this._avgP >= 0.9999) {
        bg32 = this._qrBg32;
      } else {
        const tBg = this._avgP;
        const r = (this._bgRgb[0] + (this._qrBgRgb[0] - this._bgRgb[0]) * tBg + 0.5) | 0;
        const g = (this._bgRgb[1] + (this._qrBgRgb[1] - this._bgRgb[1]) * tBg + 0.5) | 0;
        const b = (this._bgRgb[2] + (this._qrBgRgb[2] - this._bgRgb[2]) * tBg + 0.5) | 0;
        bg32 = pack32(r, g, b);
      }
      buf32.fill(bg32);

      const n = this._count;
      const x0 = this._x0;
      const y0 = this._y0;
      const cx = this._cx;
      const cy = this._cy;
      const tx = this._tx;
      const ty = this._ty;
      const w0 = this._w0;
      const h0 = this._h0;
      const tw = this._tw;
      const th = this._th;
      const r0 = this._r0;
      const g0 = this._g0;
      const b0 = this._b0;
      const p = this._p;
      const qrR = this._qrFgRgb[0];
      const qrG = this._qrFgRgb[1];
      const qrB = this._qrFgRgb[2];

      if (this._state === 'ascii') {
        for (let i = 0; i < n; i++) {
          const sx = x0[i] | 0;
          const sy = y0[i] | 0;
          const sw = w0[i] | 0;
          const sh = h0[i] | 0;
          const c32 = pack32(r0[i], g0[i], b0[i]);
          const xEnd = sx + sw > W ? W : sx + sw;
          const yEnd = sy + sh > W ? W : sy + sh;
          for (let py = sy < 0 ? 0 : sy; py < yEnd; py++) {
            const rowOff = py * W;
            for (let px = sx < 0 ? 0 : sx; px < xEnd; px++) {
              buf32[rowOff + px] = c32;
            }
          }
        }
        ctx.putImageData(this._imgData, 0, 0);
        return;
      }

      for (let i = 0; i < n; i++) {
        const t = p[i];
        const inv = 1 - t;
        const inv2 = inv * inv;
        const t2 = t * t;
        const twoInvT = 2 * inv * t;

        const fx = inv2 * x0[i] + twoInvT * cx[i] + t2 * tx[i];
        const fy = inv2 * y0[i] + twoInvT * cy[i] + t2 * ty[i];
        const fw = w0[i] + (tw[i] - w0[i]) * t;
        const fh = h0[i] + (th[i] - h0[i]) * t;

        const sx = (fx + 0.5) | 0;
        const sy = (fy + 0.5) | 0;
        const sw = Math.max(1, (fw + 0.5) | 0);
        const sh = Math.max(1, (fh + 0.5) | 0);

        const cr = (r0[i] + (qrR - r0[i]) * t + 0.5) | 0;
        const cg = (g0[i] + (qrG - g0[i]) * t + 0.5) | 0;
        const cb = (b0[i] + (qrB - b0[i]) * t + 0.5) | 0;
        const c32 = pack32(cr, cg, cb);

        const xStart = sx < 0 ? 0 : sx;
        const yStart = sy < 0 ? 0 : sy;
        const xEnd = sx + sw > W ? W : sx + sw;
        const yEnd = sy + sh > W ? W : sy + sh;

        for (let py = yStart; py < yEnd; py++) {
          const rowOff = py * W;
          for (let px = xStart; px < xEnd; px++) {
            buf32[rowOff + px] = c32;
          }
        }
      }

      ctx.putImageData(this._imgData, 0, 0);
    }
  }

  if (!customElements.get('ascii-qr')) {
    customElements.define('ascii-qr', AsciiQrElement);
  }
})();
