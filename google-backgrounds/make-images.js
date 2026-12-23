// Draws every scene in scenes.js as a picture for the gallery. Run: node make-images.js (needs Playwright)
const { chromium } = require('playwright');
const path = require('node:path');
const sizes = { wide: [1280, 720, 2], tall: [430, 932, 3] }; // width, height, sharpness

(async () => {
  const browser = await chromium.launch();
  await Promise.all(Object.entries(sizes).map(async ([shape, [width, height, deviceScaleFactor]]) => {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
    await page.setContent('<body style="margin:0"><canvas style="display:block;width:100vw;height:100vh"></canvas>');
    await page.addScriptTag({ path: path.join(__dirname, 'scenes.js') });
    for (const id of await page.evaluate(() => LunaScenes.list.map((s) => s.id))) {
      await page.evaluate(({ id, k }) => {
        const canvas = document.querySelector('canvas');
        canvas.width = innerWidth * k;
        canvas.height = innerHeight * k;
        const c = canvas.getContext('2d');
        c.scale(k, k);
        LunaScenes.list.find((s) => s.id === id).draw(c, innerWidth, innerHeight, 3.4);
      }, { id, k: deviceScaleFactor });
      await page.screenshot({ path: path.join(__dirname, `gallery/images/${id}-${shape}.jpg`), type: 'jpeg', quality: 93 });
    }
  }));
  await browser.close();
})();
