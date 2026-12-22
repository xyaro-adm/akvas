// Снимает HTML-листы в JPEG (качество 90). Вход: JSON [{html, out, w, h}] в argv[2].
const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const jobs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const browser = await chromium.launch();
  for (const j of jobs) {
    const page = await browser.newPage({ viewport: { width: j.w, height: j.h }, deviceScaleFactor: 1 });
    await page.goto('file://' + j.html, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => Array.from(document.images).every((i) => i.complete && i.naturalWidth > 0));
    await page.screenshot({ path: j.out, type: 'jpeg', quality: 90, clip: { x: 0, y: 0, width: j.w, height: j.h } });
    await page.close();
    console.log(j.out);
  }
  await browser.close();
})();
