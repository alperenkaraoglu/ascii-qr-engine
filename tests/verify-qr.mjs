import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import jsQR from 'jsqr';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const shotsDir = path.join(__dirname, 'screenshots');
fs.mkdirSync(shotsDir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      const rel = reqPath === '/' ? 'index.html' : decodeURIComponent(reqPath.replace(/^\/+/, ''));
      const full = path.resolve(root, rel);
      if (!full.startsWith(root) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.statusCode = 404;
        res.end('Not found');
        return;
      }
      const ext = path.extname(full).toLowerCase();
      res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function decodePngBuffer(buf, inversionAttempts = 'attemptBoth') {
  const png = PNG.sync.read(buf);
  const result = jsQR(new Uint8ClampedArray(png.data), png.width, png.height, {
    inversionAttempts
  });
  return result ? result.data : null;
}

function diffPngPixels(bufA, bufB) {
  const a = PNG.sync.read(bufA);
  const b = PNG.sync.read(bufB);
  if (a.width !== b.width || a.height !== b.height) return Infinity;
  let diffs = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    if (
      a.data[i] !== b.data[i] ||
      a.data[i + 1] !== b.data[i + 1] ||
      a.data[i + 2] !== b.data[i + 2]
    ) {
      diffs++;
    }
  }
  return diffs;
}

function parseHexRgb(hex) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16)
  ];
}

function makeSyntheticPng(filePath, bgRgba, fgRgba) {
  const size = 180;
  const png = new PNG({ width: size, height: size });
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const inDiamond = Math.abs(x - size / 2) + Math.abs(y - size / 2) < 56;
      const inRing = Math.abs(Math.hypot(x - size / 2, y - size / 2) - 66) < 7;
      const c = (inDiamond || inRing) ? fgRgba : bgRgba;
      png.data[idx] = c[0];
      png.data[idx + 1] = c[1];
      png.data[idx + 2] = c[2];
      png.data[idx + 3] = c[3];
    }
  }
  fs.writeFileSync(filePath, PNG.sync.write(png));
  return filePath;
}

const defaultWinChrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const chromePath = process.env.CHROME_PATH || (fs.existsSync(defaultWinChrome) ? defaultWinChrome : undefined);

const { server, baseUrl } = await startServer();
const browser = await chromium.launch({
  ...(chromePath ? { executablePath: chromePath } : {}),
  headless: true
});

const errors = [];

try {
  const context = await browser.newContext({
    viewport: { width: 1200, height: 920 },
    deviceScaleFactor: 1
  });
  const page = await context.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });
  page.on('pageerror', (err) => {
    errors.push(`pageerror: ${err.message}`);
  });

  // Test A: HTTP 9-card showcase verification (vitrin)
  await page.goto(`${baseUrl}/index.html`, { waitUntil: 'networkidle' });
  await page.waitForFunction(
    () => {
      const els = Array.from(document.querySelectorAll('ascii-qr'));
      return els.length === 9 && els.every((el) => el.getAttribute('data-ready') === 'true' && el.getAttribute('data-state') === 'ascii');
    },
    null,
    { timeout: 15000 }
  );

  const showcaseCards = await page.locator('#gallery .card[data-showcase="true"]').count();
  const initialRemoveBtns = await page.locator('#gallery .remove-card-btn').count();
  assert.equal(showcaseCards, 9, `Expected 9 showcase cards, got ${showcaseCards}`);
  assert.equal(initialRemoveBtns, 0, `Showcase cards must not be removable, found ${initialRemoveBtns} remove buttons`);

  await page.screenshot({ path: path.join(shotsDir, '00-gallery-ascii.png'), fullPage: true });
  console.log('PASS Test A0: All 9 showcase (vitrin) cards ready and non-removable.');

  const CARDS = [
    { id: 'card-0', name: '00-butterfly', polarity: 'attemptBoth', midShot: false },
    { id: 'card-1', name: '06-question', polarity: 'attemptBoth', midShot: false },
    { id: 'card-2', name: '07-headphones-cat', polarity: 'attemptBoth', midShot: false },
    { id: 'card-3', name: '08-ascii-portrait', polarity: 'attemptBoth', midShot: false },
    { id: 'card-4', name: '10-sky-bird', polarity: 'attemptBoth', midShot: true },
    { id: 'card-5', name: '11-ascii-lotus', polarity: 'attemptBoth', midShot: true },
    { id: 'card-6', name: '12-neon-hands', polarity: 'attemptBoth', midShot: false },
    { id: 'card-7', name: '13-pixel-supra', polarity: 'attemptBoth', midShot: false },
    { id: 'card-8', name: '14-holo-banknote', polarity: 'attemptBoth', midShot: false }
  ];

  for (const card of CARDS) {
    const host = page.locator(`#${card.id}`);
    const canvas = page.locator(`#${card.id} canvas`);
    await host.scrollIntoViewIfNeeded();

    const pCount = await page.evaluate((id) => document.getElementById(id)?._count || 0, card.id);
    const palette = await page.evaluate((id) => {
      const el = document.getElementById(id);
      return `${el?.getAttribute('data-detected-bg')}/${el?.getAttribute('data-detected-fg')}`;
    }, card.id);
    assert.ok(pCount >= 200, `${card.name}: expected >= 200 particles, got ${pCount}`);

    const initialBuf = await canvas.screenshot({ path: path.join(shotsDir, `ascii-${card.name}.png`) });
    const initialDecode = decodePngBuffer(initialBuf, 'attemptBoth');
    assert.equal(initialDecode, null, `${card.name}: initial frame decoded unexpectedly as ${initialDecode}`);

    await host.hover();
    if (card.midShot) {
      await page.waitForTimeout(140);
      await canvas.screenshot({ path: path.join(shotsDir, `mid-${card.name}.png`) });
    }

    await page.waitForFunction(
      (id) => document.getElementById(id)?.getAttribute('data-state') === 'qr',
      card.id,
      { timeout: 5000 }
    );

    const qrBuf = await canvas.screenshot({ path: path.join(shotsDir, `qr-${card.name}.png`) });
    const decoded = decodePngBuffer(qrBuf, card.polarity);
    assert.equal(
      decoded,
      'https://github.com/alperenkaraoglu',
      `${card.name} (${card.polarity}, palette=${palette}) QR mismatch: got "${decoded}"`
    );

    const retStart = Date.now();
    await page.mouse.move(5, 5);
    await page.waitForFunction(
      (id) => document.getElementById(id)?.getAttribute('data-state') === 'ascii',
      card.id,
      { timeout: 4000 }
    );
    const retMs = Date.now() - retStart;
    assert.ok(retMs < 1100, `${card.name}: return transition too slow (${retMs}ms)`);

    const retBuf = await canvas.screenshot();
    const diffs = diffPngPixels(initialBuf, retBuf);
    assert.equal(diffs, 0, `${card.name}: returned ASCII differs by ${diffs} pixels`);

    console.log(`PASS Card ${card.name}: particles=${pCount}, palette=${palette}, polarity=${card.polarity}, return=${retMs}ms, diff=0px.`);
  }

  // Test D: Custom colored & transparent image uploads preserve palette
  const customCases = [
    {
      name: 'custom-purple',
      file: makeSyntheticPng(path.join(shotsDir, 'tmp-purple.png'), [9, 6, 18, 255], [216, 180, 254, 255]),
      polarity: 'attemptBoth',
      check(bgHex, fgHex) {
        assert.equal(bgHex, '#090612', `Expected #090612 dark-purple bg, got ${bgHex}`);
        const [r, g, b] = parseHexRgb(fgHex);
        assert.ok(r > g && b > g, `Expected lavender/purple dominant fg, got ${fgHex}`);
      }
    },
    {
      name: 'custom-green',
      file: makeSyntheticPng(path.join(shotsDir, 'tmp-green.png'), [0, 0, 0, 255], [34, 197, 94, 255]),
      polarity: 'attemptBoth',
      check(bgHex, fgHex) {
        assert.equal(bgHex, '#000000', `Expected #000000 bg, got ${bgHex}`);
        const [r, g, b] = parseHexRgb(fgHex);
        assert.ok(g > r + 40 && g > b + 40, `Expected green dominant fg, got ${fgHex}`);
      }
    },
    {
      name: 'custom-transparent',
      file: makeSyntheticPng(path.join(shotsDir, 'tmp-transparent.png'), [0, 0, 0, 0], [153, 27, 27, 255]),
      polarity: 'dontInvert',
      check(bgHex, fgHex) {
        assert.equal(bgHex, '#ffffff', `Expected #ffffff bg for dark transparent PNG, got ${bgHex}`);
        const [r, g, b] = parseHexRgb(fgHex);
        assert.ok(r > g + 40 && r > b + 40, `Expected red dominant fg, got ${fgHex}`);
      }
    }
  ];

  for (let i = 0; i < customCases.length; i++) {
    const tc = customCases[i];
    const expectedCount = 9 + i + 1;
    await page.setInputFiles('#file-input', tc.file);
    await page.waitForFunction(
      (cnt) => {
        const els = document.querySelectorAll('ascii-qr');
        return els.length === cnt && els[0].getAttribute('data-ready') === 'true';
      },
      expectedCount,
      { timeout: 6000 }
    );

    const customHost = page.locator('#gallery ascii-qr').first();
    const customCanvas = page.locator('#gallery ascii-qr').first().locator('canvas');
    await customHost.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);

    const bgHex = await customHost.getAttribute('data-detected-bg');
    const fgHex = await customHost.getAttribute('data-detected-fg');
    tc.check(bgHex, fgHex);

    const initBuf = await customCanvas.screenshot();
    await customHost.hover();
    await page.waitForFunction(
      () => document.querySelector('#gallery ascii-qr')?.getAttribute('data-state') === 'qr',
      null,
      { timeout: 5000 }
    );

    const qrBuf = await customCanvas.screenshot({ path: path.join(shotsDir, `qr-${tc.name}.png`) });
    const decoded = decodePngBuffer(qrBuf, tc.polarity);
    assert.equal(decoded, 'https://github.com/alperenkaraoglu', `${tc.name} QR mismatch: got "${decoded}"`);

    await page.mouse.move(5, 5);
    await page.waitForFunction(
      () => document.querySelector('#gallery ascii-qr')?.getAttribute('data-state') === 'ascii',
      null,
      { timeout: 4000 }
    );
    const retBuf = await customCanvas.screenshot();
    assert.equal(diffPngPixels(initBuf, retBuf), 0, `${tc.name}: non-zero return pixel diff`);

    console.log(`PASS Test D (${tc.name}): palette=${bgHex}/${fgHex}, polarity=${tc.polarity}, QR decoded, diff=0px.`);
  }

  // Test E: Only custom uploaded cards are removable; showcase (vitrin) cards remain locked
  const totalWithCustom = await page.locator('#gallery .card').count();
  const totalRemoveBtns = await page.locator('#gallery .remove-card-btn').count();
  const showcaseRemoveBtns = await page.locator('#gallery .card[data-showcase="true"] .remove-card-btn').count();
  assert.equal(totalWithCustom, 12, `Expected 12 cards (9 showcase + 3 custom), got ${totalWithCustom}`);
  assert.equal(totalRemoveBtns, 3, `Expected 3 remove buttons (custom cards only), got ${totalRemoveBtns}`);
  assert.equal(showcaseRemoveBtns, 0, 'Expected 0 remove buttons inside showcase cards');

  await page.locator('#gallery .card[data-custom="true"]').first().locator('.remove-card-btn').click();
  assert.equal(await page.locator('#gallery .card').count(), 11, 'Expected 11 cards after removing 1 custom card');
  assert.equal(await page.locator('#gallery .remove-card-btn').count(), 2, 'Expected 2 remove buttons left');
  assert.equal(await page.locator('#gallery .card[data-showcase="true"]').count(), 9, 'Expected all 9 showcase cards intact');

  // Verify programmatic removeCard guard cannot remove a showcase card
  await page.evaluate(() => removeCard('00-butterfly'));
  assert.equal(await page.locator('#gallery .card[data-showcase="true"]').count(), 9, 'Showcase guard failed');
  console.log('PASS Test E: Custom cards removable (12 -> 11), all 9 showcase cards protected.');

  // Test C1: Live URL update -> verify on Sayı Lotusu (card-5)
  const newTarget = 'https://example.com/ascii-qr-gallery';
  await page.fill('#qr-input', newTarget);
  await page.waitForFunction(
    () => document.getElementById('card-5')?.getAttribute('data-ready') === 'true',
    null,
    { timeout: 5000 }
  );
  const lotus = page.locator('#card-5');
  const lotusCanvas = page.locator('#card-5 canvas');
  await lotus.scrollIntoViewIfNeeded();
  await lotus.hover();
  await page.waitForFunction(
    () => document.getElementById('card-5')?.getAttribute('data-state') === 'qr',
    null,
    { timeout: 5000 }
  );
  const updatedBuf = await lotusCanvas.screenshot();
  const decodedUpdated = decodePngBuffer(updatedBuf, 'attemptBoth');
  assert.equal(decodedUpdated, newTarget, `Live update mismatch: got "${decodedUpdated}"`);
  console.log(`PASS Test C1: Live target update QR decoded on card-5 -> ${decodedUpdated}`);

  // Test F: Full-URL embed snippets + upload guardrails (fake PNG, SVG, >5MB)
  await page.locator('.embed-select-btn[data-select="01-question"]').click();
  const showcaseEmbed = await page.locator('#embed-code').textContent();
  const showcaseNote = (await page.locator('#embed-note').textContent()) || '';
  assert.ok(showcaseEmbed.includes('https://alperenkaraoglu.github.io/ascii-qr-engine/ascii-qr.js'), `Missing full script URL: ${showcaseEmbed}`);
  assert.ok(showcaseEmbed.includes('https://alperenkaraoglu.github.io/ascii-qr-engine/assets/06-question.png'), `Missing full asset URL: ${showcaseEmbed}`);
  assert.ok(showcaseNote.trim().length > 0, 'Expected non-empty #embed-note for showcase card');

  const countBeforeReject = await page.locator('#gallery .card').count();
  const fakePngPath = path.join(shotsDir, 'tmp-fake.png');
  const svgPath = path.join(shotsDir, 'tmp-bad.svg');
  const bigPngPath = path.join(shotsDir, 'tmp-oversize.png');
  fs.writeFileSync(fakePngPath, 'not a real png');
  fs.writeFileSync(svgPath, '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>');
  const bigBuf = Buffer.alloc(5 * 1024 * 1024 + 16, 0);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(bigBuf, 0);
  fs.writeFileSync(bigPngPath, bigBuf);

  try {
    for (const [label, badPath] of [['fake-png', fakePngPath], ['svg', svgPath], ['oversize', bigPngPath]]) {
      await page.setInputFiles('#file-input', badPath);
      await page.waitForFunction(
        () => document.getElementById('upload-status')?.getAttribute('data-error') === 'true',
        null,
        { timeout: 3000 }
      );
      assert.equal(await page.locator('#gallery .card').count(), countBeforeReject, `Rejected ${label} unexpectedly added a card`);
    }
  } finally {
    for (const p of [fakePngPath, svgPath, bigPngPath]) {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  }

  await page.locator('#gallery .card[data-custom="true"] .embed-select-btn').first().click();
  await page.waitForTimeout(250);
  const modeVisible = await page.locator('#embed-mode-toggle').isVisible();
  assert.ok(modeVisible, 'Expected #embed-mode-toggle to be visible for custom card');
  const customPreview = (await page.locator('#embed-code').textContent()) || '';
  const customFull = await page.locator('#embed-code').getAttribute('data-full-code');
  const customNote = (await page.locator('#embed-note').textContent()) || '';
  assert.ok(customPreview.includes('data:image/'), `Expected compact data:image preview, got: ${customPreview}`);
  assert.ok(customFull && customFull.includes('src="data:image/'), `Expected full inline data:image URI in data-full-code`);
  assert.ok(customFull.includes('https://alperenkaraoglu.github.io/ascii-qr-engine/ascii-qr.js'), `Missing full script URL for custom card`);
  assert.ok(customNote.includes('embedded'), `Expected English inline embed note, got: ${customNote}`);
  await page.locator('#embed-panel').screenshot({ path: path.join(shotsDir, '06-custom-embed-panel.png') });

  // Verify EN/TR language toggle
  assert.equal(await page.locator('#sec-label').textContent(), 'SHOWCASE // FIXED COLLECTION');
  await page.locator('.lang-btn[data-lang="tr"]').click();
  assert.equal(await page.locator('#sec-label').textContent(), 'VİTRİN // SABİT KOLEKSİYON');
  assert.equal(await page.locator('#upload-btn-label').textContent(), 'Kendi Görselini Dene');
  await page.locator('.lang-btn[data-lang="en"]').click();
  assert.equal(await page.locator('#sec-label').textContent(), 'SHOWCASE // FIXED COLLECTION');

  // Verify the exact copied Tek Parça snippet works standalone (using local ascii-qr.js to stay offline)
  const localSnippet = customFull.replace('https://alperenkaraoglu.github.io/ascii-qr-engine/ascii-qr.js', `${baseUrl}/ascii-qr.js`);
  const snippetPage = await context.newPage();
  await snippetPage.setContent(`<!doctype html><html><body>${localSnippet}</body></html>`);
  await snippetPage.waitForFunction(() => document.querySelector('ascii-qr')?.getAttribute('data-ready') === 'true', null, { timeout: 6000 });
  const snippetFg = await snippetPage.locator('ascii-qr').getAttribute('data-detected-fg');
  assert.notEqual(snippetFg, '#f4cb5a', `Standalone inline snippet fell back to butterfly (${snippetFg})`);
  await snippetPage.locator('ascii-qr').hover();
  await snippetPage.waitForFunction(() => document.querySelector('ascii-qr')?.getAttribute('data-state') === 'qr', null, { timeout: 5000 });
  const snippetQr = decodePngBuffer(await snippetPage.locator('ascii-qr canvas').screenshot(), 'attemptBoth');
  assert.equal(snippetQr, newTarget, `Standalone snippet QR mismatch: ${snippetQr}`);
  await snippetPage.close();

  // Switch to Kısa Kod mode
  await page.locator('.mode-btn[data-mode="path"]').click();
  const pathEmbed = (await page.locator('#embed-code').textContent()) || '';
  const pathNote = (await page.locator('#embed-note').textContent()) || '';
  assert.ok(pathEmbed.includes('./assets/'), `Expected ./assets/ path in Kısa Kod mode: ${pathEmbed}`);
  assert.ok(pathNote.includes('src'), `Expected custom src note in Kısa Kod mode, got: ${pathNote}`);

  // Switch back to showcase card -> toggle hides
  await page.locator('.embed-select-btn[data-select="01-question"]').click();
  assert.equal(await page.locator('#embed-mode-toggle').isVisible(), false, 'Expected #embed-mode-toggle hidden for showcase card');
  console.log(`PASS Test F: Full-URL embed, Tek Parça inline (${(customFull.length / 1024).toFixed(1)} KB standalone QR verified), Kısa Kod & upload guardrails verified.`);

  // Test C2: Minimal embed-example.html
  await page.goto(`${baseUrl}/embed-example.html`, { waitUntil: 'networkidle' });
  const embedded = page.locator('ascii-qr');
  const embeddedCanvas = page.locator('ascii-qr canvas');
  await embedded.waitFor({ state: 'visible' });
  await embedded.hover();
  await page.waitForFunction(
    () => document.querySelector('ascii-qr')?.getAttribute('data-state') === 'qr',
    null,
    { timeout: 5000 }
  );
  const embedBuf = await embeddedCanvas.screenshot();
  const decodedEmbed = decodePngBuffer(embedBuf, 'attemptBoth');
  assert.equal(decodedEmbed, 'https://github.com/alperenkaraoglu', `Embed mismatch: got "${decodedEmbed}"`);
  console.log(`PASS Test C2: embed-example.html QR decoded -> ${decodedEmbed}`);

  // Test B: Direct file:// double-click verification (9 showcase cards)
  const fileUrl = pathToFileURL(path.join(root, 'index.html')).href;
  await page.goto(fileUrl, { waitUntil: 'load' });
  await page.waitForFunction(
    () => {
      const els = Array.from(document.querySelectorAll('ascii-qr'));
      return els.length === 9 && els.every((el) => el.getAttribute('data-ready') === 'true');
    },
    null,
    { timeout: 15000 }
  );
  const fileBird = page.locator('#card-4');
  const fileBirdCanvas = page.locator('#card-4 canvas');
  await fileBird.scrollIntoViewIfNeeded();
  await fileBird.hover();
  await page.waitForFunction(
    () => document.getElementById('card-4')?.getAttribute('data-state') === 'qr',
    null,
    { timeout: 5000 }
  );
  const fileQrBuf = await fileBirdCanvas.screenshot();
  const decodedFile = decodePngBuffer(fileQrBuf, 'attemptBoth');
  assert.equal(decodedFile, 'https://github.com/alperenkaraoglu', `file:// QR mismatch: got "${decodedFile}"`);
  console.log('PASS Test B: file:// offline showcase verified (9 ready, 0 errors, QR decoded).');

  assert.equal(errors.length, 0, `Browser errors observed:\n${errors.join('\n')}`);
  console.log('ALL TESTS PASSED (0 console/page errors).');
} finally {
  await browser.close();
  server.close();
}
