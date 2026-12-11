// The counter card, the reading card, the door prompt and a person's card on a phone and an iPad: every button is 44 px or more, no key
// hint shows, and the card stays on the screen. The real ui.js over world.html's styles, without the game, so it is light.
//   node tests/touch-cards.mjs
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { build } from 'esbuild';
import { CHROME } from './lib/harness.mjs';

const root = path.resolve(import.meta.dirname, '..');
const css = fs.readFileSync(path.join(root, 'world.html'), 'utf8').match(/<style>[\s\S]*?<\/style>/g).join('');
const js = (await build({ stdin: { contents: "import { makeUI } from './src/open/ui.js'; window.makeUI = makeUI;", resolveDir: root }, bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
let fail = 0;
for (const [name, width, height] of [['phone', 390, 844], ['iPad', 1180, 820]]) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, hasTouch: true, isMobile: true });
  await page.setContent(`<!doctype html><meta name="viewport" content="width=device-width">${css}<body class="touch"></body>`);
  await page.addScriptTag({ content: js });
  const out = await page.evaluate(() => {
    const ui = window.makeUI({ onBuy() {}, onClose() {}, mapDraw() {}, touch: () => true });
    const look = sel => {
      const card = document.querySelector(sel), seen = e => e.getClientRects().length > 0, box = card.getBoundingClientRect();
      return { buttons: [...card.querySelectorAll('button')].filter(seen).map(b => Math.round(b.getBoundingClientRect().height)),
        keys: [...card.querySelectorAll('kbd')].filter(seen).length,
        on: box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight };
    };
    ui.shop({ name: 'post office', who: 'the clerk', kind: 'post office', speaker: 'clerk', line: 'Next.', purse: '12 tha',
      about: 'The town runs it. If it shut, 9 people lose their work and the next post office is 130 m further on.',
      items: ['a stamp', 'an envelope', 'post a letter', 'a money order'].map(label => ({ label, price: '1 tha' })) });
    const shop = look('.card.shop:not(.read)'); ui.shop(null);
    ui.read({ note: 'the paper', lines: [['', 'The Weekly'], ['', 'The council sits on Monday.'], ['', 'Rain by the weekend.']] });
    const read = look('.card.read'); ui.read(null);
    ui.prompt([['E', 'go in'], ['E', 'ask at the counter'], ['F', 'sit']]);
    const prompt = look('.prompt'); ui.prompt([]);
    ui.person({ id: 1, name: 'Tavi Orrel', age: '31', job: 'clerk', col: '#C8203A', home: 'a rented room by the sea', work: 'the post office', family: 'two children', bond: 'married to Senna Orrel, close', means: 'getting by', spend: '4 tha a day', year: 'a quiet one', worry: 'the rent' });
    return { shop, read, prompt, person: look('.card.person') };
  });
  for (const [card, o] of Object.entries(out)) {
    const ok = (card === 'person' || o.buttons.length > 0) && o.buttons.every(h => h >= 44) && o.keys === 0 && o.on;
    if (!ok) fail++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${card}: buttons ${o.buttons.join(',')} px, key hints ${o.keys}, on screen ${o.on}`);
  }
  await page.close();
}
await browser.close();
console.log(fail ? `FAIL ${fail}` : 'PASS'); process.exit(fail ? 1 : 0);
