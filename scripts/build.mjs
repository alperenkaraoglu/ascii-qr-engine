import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const templatePath = path.join(root, 'src', 'ascii-qr.template.js');
const vendorPath = path.join(root, 'node_modules', 'qrcode-generator', 'qrcode.js');
const outPath = path.join(root, 'ascii-qr.js');

const template = fs.readFileSync(templatePath, 'utf8');
const vendor = fs.readFileSync(vendorPath, 'utf8');

if (!template.includes('/*__QRCODE_VENDOR__*/')) {
  throw new Error('Placeholder /*__QRCODE_VENDOR__*/ not found in src/ascii-qr.template.js');
}

const output = template.replace('/*__QRCODE_VENDOR__*/', () => vendor);
fs.writeFileSync(outPath, output, 'utf8');
console.log(`Built ${outPath} (${(Buffer.byteLength(output, 'utf8') / 1024).toFixed(1)} KB)`);

const assetsDir = path.join(root, 'assets');
const inlineOutPath = path.join(root, 'assets-inline.js');
const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif'
};

if (fs.existsSync(assetsDir)) {
  const entries = {};
  for (const name of fs.readdirSync(assetsDir).sort()) {
    const ext = path.extname(name).toLowerCase();
    const mime = MIME[ext];
    if (!mime) continue;
    const b64 = fs.readFileSync(path.join(assetsDir, name)).toString('base64');
    entries[name] = `data:${mime};base64,${b64}`;
  }
  const inlineJs = `window.ASCII_QR_ASSETS = ${JSON.stringify(entries)};\n`;
  fs.writeFileSync(inlineOutPath, inlineJs, 'utf8');
  console.log(`Built ${inlineOutPath} (${Object.keys(entries).length} assets, ${(Buffer.byteLength(inlineJs, 'utf8') / 1024).toFixed(1)} KB)`);
}
