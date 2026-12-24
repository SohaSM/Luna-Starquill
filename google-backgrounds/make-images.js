// Draws every scene in scenes.js as still pictures, plus small previews. Run: node make-images.js (needs Playwright)
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
// width, height, sharpness, preview sharpness
// 'tablet-google' is the tablet picture with room for Google's boxes; it has no moving version.
const sizes = { computer: [1280, 720, 2, 0.5], phone: [430, 932, 3, 0.8], tablet: [740, 740, 2.8, 0.65], 'tablet-google': [740, 740, 2.8, 0.65] };

(async () => {
  const browser = await chromium.launch();
  await Promise.all(Object.entries(sizes).map(async ([device, [width, height, full, small]]) => {
    const google = device === 'tablet-google';
    const page = await browser.newPage();
    await page.setContent('<canvas></canvas>');
    await page.addScriptTag({ path: path.join(__dirname, 'scenes.js') });
    for (const id of await page.evaluate(() => LunaScenes.list.map((s) => s.id))) {
      for (const [folder, k, quality] of [['images', full, 0.93], ['previews', small, 0.82]]) {
        const jpg = await page.evaluate(({ id, k, quality, width, height, google }) => {
          const canvas = document.querySelector('canvas');
          canvas.width = Math.round(width * k);
          canvas.height = Math.round(height * k);
          const c = canvas.getContext('2d');
          c.scale(k, k);
          LunaScenes[google ? 'drawForGoogle' : 'draw'](id, c, width, height, 3.4);
          return canvas.toDataURL('image/jpeg', quality).split(',')[1];
        }, { id, k, quality, width, height, google });
        fs.writeFileSync(path.join(__dirname, `gallery/${folder}/${id}-${google ? device : device + '-still'}.jpg`), Buffer.from(jpg, 'base64'));
      }
    }
  }));
  await browser.close();
})();
