// Снимает HTML-листы в JPEG (качество 90). Вход: JSON [{html, out, w, h, fit}] в argv[2].
// fit — селектор листа: высота кадра берётся по нему (не больше h).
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
    let h = j.h;
    if (j.fit) h = Math.min(j.h, Math.ceil(await page.$eval(j.fit, (e) => e.getBoundingClientRect().height)));
    await page.screenshot({ path: j.out, type: 'jpeg', quality: 90, clip: { x: 0, y: 0, width: j.w, height: h } });
    await page.close();
    console.log(j.out, j.w + '×' + h);
  }
  await browser.close();
})();
