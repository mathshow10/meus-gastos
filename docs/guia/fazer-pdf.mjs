/* Gera docs/guia/guia-rapido.pdf a partir do guia-rapido.html (A4).
   Uso (de dentro da pasta do app): node docs/guia/fazer-pdf.mjs */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const scMod = require('@sparticuz/chromium');
const sc = scMod.default || scMod;
const browser = await chromium.launch({ executablePath: await sc.executablePath(), args: sc.args, headless: true });
const page = await (await browser.newContext()).newPage();
await page.goto(pathToFileURL(path.join(AQUI, 'guia-rapido.html')).href, { waitUntil: 'load' });
await page.emulateMedia({ media: 'print' });
await page.pdf({ path: path.join(AQUI, 'guia-rapido.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true });
await browser.close();
console.log('ok: guia-rapido.pdf');
