// Draws every scene as a moving GIF, plus a small moving preview, for one device.
// Run: node make-gifs.js computer (or phone, or tablet). Add the word google for the bigger For Google versions. Needs Playwright and ffmpeg.
// A GIF has to end exactly where it starts, so the scene speeds are rounded to fit the loop.
const { chromium } = require('playwright');
const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const SECONDS = 8, FPS = 12.5;
// width, height, sharpness, preview width
const shapes = { computer: [1280, 720, 1.5, 440], phone: [432, 936, 2.5, 260], tablet: [740, 740, 2.8, 340] };
const [device, ...rest] = process.argv.slice(2);
const google = rest.includes('google');
const only = rest.filter((word) => word !== 'google'); // optional scene ids
const version = device + (google ? '-google' : '');
if (!shapes[device]) throw new Error('Say which device: computer, phone or tablet');
const [WIDTH, HEIGHT, SHARPNESS, PREVIEW] = shapes[device];

function loopScenes(code) {
  const swap = (from, to) => {
    if (typeof from === 'string' ? !code.includes(from) : !from.test(code)) throw new Error('scenes.js changed; update make-gifs.js for: ' + from);
    code = code.replaceAll(from, to);
  };
  const wave = `Math.sin(t * LAP(0.8) + `;
  swap('(t % every) - 0.15', `(t % (${SECONDS} / Math.max(1, Math.round(${SECONDS} / every)))) - 0.15`); // blinking
  swap('const every = 9', `const every = ${SECONDS}`); // shooting star
  swap(/\(t % [567]\)/g, `(t % ${SECONDS})`); // ear flicks and fishing tugs
  swap('t * s.speed', '0');
  swap('t * d.speed * 3', wave + 'd.phase) * 0.012');
  swap('t * d.speed * 2', wave + 'd.phase) * 0.02');
  swap('t * (0.015 + d.speed * 5)', `t * 1.1 / ${SECONDS}`); // bubbles
  swap('t * (0.35 + d.speed * 40)', `t * Math.round((0.35 + d.speed * 40) * ${SECONDS}) / ${SECONDS}`); // rain
  swap('t * (0.02 + (i % 2) * 0.012)', wave + 'i) * 0.02');
  swap(/t \* [\d.]+\) % 1\.3/g, wave + 'i) * 0.01) % 1.3'); // clouds
  swap('+ t * 0.14)', `+ ${wave}0) * 0.3)`); // ribbons
  swap('Math.floor(t * 2)', 'Math.floor(t / 0.5)');
  swap(/\(t \* ([\d.]+)((?: \+ [^()]*)?)\) % 1(?![.\d])/g, (_, k, rest) => `(t * ${Math.max(1, Math.round(k * SECONDS))} / ${SECONDS}${rest}) % 1`);
  swap(/\bt \* (\d[\d.]*)(?![\d.]| \/)/g, 't * LAP($1)');
  swap(/Math\.sin\(t( \+|\))/g, 'Math.sin(t * LAP(1)$1');
  swap('t + i, 1', 't * LAP(1) + i, 1');
  return `const LAP = (k) => Math.max(1, Math.round((k * ${SECONDS}) / (2 * Math.PI))) * (2 * Math.PI) / ${SECONDS};\n${code}`;
}

(async () => {
  const code = loopScenes(fs.readFileSync(path.join(__dirname, 'scenes.js'), 'utf8'));
  const browser = await chromium.launch();
  const open = async () => {
    const page = await browser.newPage();
    await page.setContent(`<canvas width="${Math.round(WIDTH * SHARPNESS)}" height="${Math.round(HEIGHT * SHARPNESS)}"></canvas>`);
    await page.addScriptTag({ content: code });
    await page.evaluate(([w, h, k, google]) => {
      const canvas = document.querySelector('canvas'), c = canvas.getContext('2d');
      window.frame = (id, t, type = 'image/png') => {
        c.setTransform(k, 0, 0, k, 0, 0);
        LunaScenes[google ? 'drawForGoogle' : 'draw'](id, c, w, h, t);
        return canvas.toDataURL(type).split(',')[1];
      };
    }, [WIDTH, HEIGHT, SHARPNESS, google]);
    return page;
  };
  const first = await open();
  const queue = (await first.evaluate(() => LunaScenes.list.map((s) => s.id))).filter((id) => !only.length || only.includes(id));

  const work = async (page) => {
    for (let id; (id = queue.shift());) {
      const drift = await page.evaluate(({ id, end }) => {
        const c = document.querySelector('canvas').getContext('2d');
        const grab = (t) => { frame(id, t); return c.getImageData(0, 0, c.canvas.width, c.canvas.height).data; };
        const a = grab(0), b = grab(end);
        let n = 0;
        for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 24) n++;
        return n;
      }, { id, end: SECONDS });
      const out = path.join(__dirname, `gallery/images/${id}-${version}-moving.gif`);
      const ffmpeg = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'png', '-framerate', FPS, '-i', '-', '-filter_complex',
        'split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', '-loop', '0', out], { stdio: ['pipe', 'inherit', 'inherit'] });
      const done = new Promise((ok, fail) => ffmpeg.on('close', (n) => (n ? fail(new Error('ffmpeg failed on ' + id)) : ok())));
      for (let i = 0; i < SECONDS * FPS; i++) ffmpeg.stdin.write(Buffer.from(await page.evaluate(([id, t]) => frame(id, t), [id, i / FPS]), 'base64'));
      ffmpeg.stdin.end();
      await done;
      const preview = path.join(__dirname, `gallery/previews/${id}-${version}-moving.webp`);
      execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', out, '-vf', `scale=${PREVIEW}:-2:flags=lanczos`, '-c:v', 'libwebp_anim', '-quality', '45', '-compression_level', '5', '-loop', '0', preview]);
      console.log(version, id, (fs.statSync(out).size / 1e6).toFixed(1) + ' MB', Math.round(fs.statSync(preview).size / 1e3) + ' KB preview', drift ? `LOOP JUMPS (${drift})` : 'loops cleanly');
    }
  };
  await Promise.all([work(first), work(await open()), work(await open())]);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
