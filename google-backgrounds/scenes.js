// Every background lives here. The gallery pictures and the Chrome extension both use this file.
// To add one: write a draw function and add it to `list` at the bottom.
var LunaScenes = (() => {
  let INK = '#17122b'; // outline colour; a scene may change it while it draws
  const TAU = Math.PI * 2;

  // ---------- drawing helpers ----------
  // Fill a shape, paint flat shadows/highlights clipped inside it, then ink the outline.
  function shape(c, d, fill, { inside = [], line = 6, ink = INK } = {}) {
    const p = d instanceof Path2D ? d : new Path2D(d);
    c.fillStyle = fill;
    c.fill(p);
    if (inside.length) {
      c.save();
      c.clip(p);
      for (const [path, color] of inside) {
        c.fillStyle = color;
        c.fill(path instanceof Path2D ? path : new Path2D(path));
      }
      c.restore();
    }
    if (line) stroke(c, p, line, ink);
  }
  function stroke(c, d, width = 6, color = INK) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineJoin = c.lineCap = 'round';
    c.stroke(d instanceof Path2D ? d : new Path2D(d));
  }
  function oval(x, y, rx, ry = rx, turn = 0) {
    const p = new Path2D();
    p.ellipse(x, y, rx, ry, turn, 0, TAU);
    return p;
  }
  function at(c, x, y, turn, size, draw) {
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.scale(size, size);
    draw();
    c.restore();
  }
  function starPath(r, inner = 0.5) {
    const p = new Path2D();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const q = i % 2 ? r * inner : r;
      p.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    }
    p.closePath();
    return p;
  }
  // 0 = open, 1 = shut. A quick blink every few seconds.
  const blink = (t, every = 4.3) => Math.max(0, 1 - Math.abs((t % every) - 0.15) / 0.12);

  // ---------- star field ----------
  function makeStars(count) {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    return Array.from({ length: count }, () => {
      const depth = rnd();
      return {
        x: rnd(), y: rnd(),
        r: 0.4 + depth * depth * 1.3,
        speed: 0.0006 + depth * 0.0018,
        phase: rnd() * TAU,
        twinkle: rnd() < 0.3 ? 0.5 : 0.08,
        color: ['#ffffff', '#ffffff', '#cfe3ff', '#ffe6c9', '#f4ccff'][Math.floor(rnd() * 5)],
      };
    });
  }
  const STARS = makeStars(700);

  function sky(c, w, h, t, inner, outer) {
    const g = c.createRadialGradient(w * 0.7, h * 0.6, 0, w * 0.7, h * 0.6, Math.hypot(w, h) * 0.75);
    g.addColorStop(0, inner);
    g.addColorStop(1, outer);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const n = Math.min(STARS.length, Math.round((w * h) / 2200));
    for (let i = 0; i < n; i++) {
      const s = STARS[i];
      c.globalAlpha = 0.75 - s.twinkle * (0.5 + 0.5 * Math.sin(t * 1.6 + s.phase));
      c.fillStyle = s.color;
      c.beginPath();
      c.arc(((s.x + t * s.speed) % 1) * w, s.y * h, s.r, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
    shootingStar(c, w, h, t);
  }
  function shootingStar(c, w, h, t) {
    const every = 9, k = (t % every) / 1.1;
    if (k > 1) return;
    const n = Math.floor(t / every);
    const x = w * (0.15 + ((n * 0.37) % 0.6)) + k * w * 0.22;
    const y = h * (0.06 + ((n * 0.23) % 0.3)) + k * w * 0.08;
    const g = c.createLinearGradient(x, y, x - 120, y - 44);
    g.addColorStop(0, `rgba(255,255,255,${Math.sin(k * Math.PI)})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    stroke(c, `M${x} ${y}L${x - 120} ${y - 44}`, 2.5, g);
  }

  // Where the main character goes: the middle of the picture.
  // On a phone behind Google it sits lower, because the boxes fill the whole width.
  const isSquare = (w, h) => w / h > 0.8 && w / h < 1.25;
  let spot = null; // set while drawing a For Google picture, where characters are bigger
  function stage(w, h) {
    if (spot && w < h * 0.8) return { x: w * 0.5, y: h * 0.77, s: w / 760 };
    if (spot && isSquare(w, h)) return { x: w * spot.x, y: h * spot.y, s: (w / 1250) * spot.zoom };
    if (spot) return { x: w * spot.x, y: h * spot.y, s: (h / 1250) * spot.zoom * 1.12 };
    if (isSquare(w, h)) return { x: w * 0.5, y: h * 0.53, s: w / 1100 };
    if (w < h) return { x: w * 0.5, y: h * 0.56, s: w / 860 };
    return { x: w * 0.5, y: h * 0.54, s: h / 880 };
  }

  // Where the small far-away planet goes: upper left, or under the search box on a phone.
  const far = (w, h) => (spot && w > h * 0.8 ? { x: w * (isSquare(w, h) ? 0.84 : 0.88), y: h * 0.2 } : isSquare(w, h) ? { x: w * 0.2, y: h * 0.18 } : w < h ? { x: w * 0.24, y: h * (spot ? 0.45 : 0.27) } : { x: w * 0.16, y: h * 0.3 });

  // ---------- 1. Box Drifter ----------
  function smallPlanet(c, t) {
    const p = oval(0, 0, 80, 74);
    c.save();
    shape(c, p, '#9ccc5a', { line: 0 });
    c.clip(p);
    const slide = Math.sin(t * 0.12) * 14;
    c.translate(slide, 0);
    shape(c, 'M-130 -34C-60 -44 0 -26 62 -22L48 -12L64 -4L46 0L54 10C0 4 -60 -6 -130 2Z', '#8fd0d8', { line: 5 });
    stroke(c, 'M-120 50C-60 10 0 10 120 -6M-20 -34C20 -40 60 -60 90 -80', 5);
    c.restore();
    c.save();
    c.clip(p);
    c.fillStyle = 'rgba(38,50,40,.38)';
    c.fill(new Path2D('M-90 34C-30 60 50 40 90 -10V90H-90Z'));
    c.restore();
    stroke(c, p, 6);
  }

  function boxDrifter(c, w, h, t) {
    sky(c, w, h, t, '#120d24', '#030207');
    const { x, y, s } = stage(w, h);
    at(c, far(w, h).x, far(w, h).y + Math.sin(t * 0.4) * 6, -0.15, s * 1.25, () => smallPlanet(c, t));
    at(c, x - 70 * s, y + Math.sin(t * 0.7) * 16 * s, -0.12 + Math.sin(t * 0.45) * 0.045, s * 0.9, () => {
      // open lid
      shape(c, 'M236 20L268 -70L500 -232L548 -196L392 34L250 66Z', '#a9c4c4');
      shape(c, 'M268 -40L490 -200L372 6L256 34Z', '#6f8f95', { line: 5, inside: [['M268 -40L490 -200L455 -140L300 -30L262 34H240Z', '#587780']] });
      kitten(c, t);
      // box
      shape(c, 'M-250 0L-318 44L-280 288L-206 270Z', '#93afb1', { inside: [['M-330 190L-190 160V300H-330Z', '#7f9b9f']] });
      shape(c, 'M-250 0H262V270H-206Z', '#cfe7e6', { inside: [['M-260 214C-60 236 120 220 280 150V290H-260Z', '#b2cfd0']] });
      stroke(c, 'M-150 60l22 -20M-128 66l10 -10M130 54l24 -20M160 56l8 -8M176 58l6 -6M-120 190l8 -18M-100 194l4 -10M40 170l12 16M34 192l4 6M-284 90l8 26M-262 170l-8 16', 5, '#2f4448');
      at(c, 26, 130, 0.08, 1, () => shape(c, starPath(40, 0.52), '#f4a9cf', { line: 5 }));
      // paws over the edge
      const tap = Math.max(0, Math.sin(t * 2.4)) * (Math.sin(t * 0.5) > 0.3 ? 9 : 0);
      for (const [px, lift] of [[148, 0], [-150, tap]]) {
        shape(c, `M${px - 44} ${-4 - lift}C${px - 46} -52 ${px + 46} -52 ${px + 44} ${-4 - lift}C${px + 44} 38 ${px - 44} 38 ${px - 44} ${-4 - lift}Z`, '#ef9fce', {
          inside: [[`M${px - 50} 8C${px - 10} 26 ${px + 20} 18 ${px + 50} -8V50H${px - 50}Z`, '#cf74ae']],
        });
        stroke(c, `M${px - 14} 8v14M${px + 14} 8v14`, 5);
      }
    });
  }

  function kitten(c, t) {
    const look = Math.sin(t * 0.5) * 9;
    // suit
    shape(c, 'M-128 40C-136 -40 -96 -86 0 -86C96 -86 136 -40 128 40Z', '#f4f1ff', { inside: [['M60 -90C96 -40 90 0 70 50H150V-90Z', '#c9c2e6']] });
    at(c, look * 0.5, -168 + Math.sin(t * 1.4) * 3, Math.sin(t * 0.6) * 0.05, 1, () => {
      catHead(c, t, look, { fur: '#ef9fce', shade: '#cf74ae', stripe: '#cf74ae', muzzle: '#ffe3ef', inner: '#ffd3e4' });
    });
    // bubble helmet and collar
    const glass = oval(0, -186, 176, 168);
    c.fillStyle = 'rgba(160,215,255,.13)';
    c.fill(glass);
    stroke(c, glass, 6, '#bfe4f5');
    stroke(c, 'M-138 -216C-130 -262 -100 -298 -58 -316', 15, 'rgba(255,255,255,.85)');
    stroke(c, 'M-142 -184v4', 15, 'rgba(255,255,255,.85)');
    shape(c, 'M-112 -52C-60 -30 60 -30 112 -52C126 -54 128 -26 114 -20C60 2 -60 2 -114 -20C-128 -26 -126 -54 -112 -52Z', '#8fd0d8', { inside: [['M30 -60H140V10H30Z', '#6aabb8']] });
  }

  function catHead(c, t, look, { fur, shade, stripe, muzzle, inner }) {
    // ears, one of them flicks
    const flick = Math.max(0, Math.sin(t * 9)) * ((t % 6) < 0.7 ? 0.16 : 0);
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      c.rotate(side > 0 ? flick : 0);
      shape(c, 'M38 -70C58 -112 88 -134 102 -128C116 -120 118 -70 108 -26Z', fur);
      shape(c, 'M66 -76C78 -96 90 -106 96 -102C102 -96 102 -74 98 -52Z', inner, { line: 0 });
      c.restore();
    }
    shape(c, 'M0 -88C80 -88 126 -48 126 8C126 62 78 90 0 90C-78 90 -126 62 -126 8C-126 -48 -80 -88 0 -88Z', fur, {
      inside: [['M-140 40C-60 84 70 78 116 -30L150 100H-140Z', shade], [oval(look, 44, 44, 30), muzzle]],
    });
    stroke(c, 'M-16 -84v26M0 -86v34M16 -84v26', 6, stripe);
    // face
    const shut = blink(t);
    for (const side of [-1, 1]) {
      const ex = side * 54 + look;
      if (shut > 0.6) stroke(c, `M${ex - 20} 8q20 14 40 0`, 6);
      else {
        c.fillStyle = INK;
        c.fill(oval(ex, 6, 21, 27 * (1 - shut)));
        c.fillStyle = '#fff';
        c.fill(oval(ex - 6, -4, 8, 9 * (1 - shut)));
        c.fill(oval(ex + 7, 14, 4, 4 * (1 - shut)));
      }
      c.fillStyle = 'rgba(255,92,140,.5)';
      c.fill(oval(side * 88 + look * 0.8, 38, 17, 10));
    }
    shape(c, `M${look - 9} 28h18l-9 10Z`, '#c4487f', { line: 4 });
    stroke(c, `M${look - 20} 44q10 12 20 -4q10 16 20 4`, 5);
  }

  // ---------- 2. Moon Nap ----------
  function moonNap(c, w, h, t) {
    sky(c, w, h, t, '#1c2056', '#070a22');
    const { x, y, s } = stage(w, h);
    for (let i = 0; i < 3; i++) {
      const cx = (((i * 0.41 + t * 0.004) % 1.3) - 0.15) * w;
      cloud(c, cx, h * [0.2, 0.82, 0.66][i], s * [0.8, 1.2, 0.7][i]);
    }
    at(c, x, y + Math.sin(t * 0.6) * 10 * s, Math.sin(t * 0.55) * 0.06, s * 1.3, () => {
      at(c, 0, -14, 0, 1, () => dragon(c, t));
      const moon = 'M-212.6 -88A230 230 0 1 0 212.6 -88A215 215 0 0 1 -212.6 -88Z';
      shape(c, moon, '#ffe9a8', {
        inside: [['M-240 60C-120 240 130 230 240 -20V260H-240Z', '#f2c873'], [oval(-120, 128, 20, 15), '#e3b05c'], [oval(-20, 170, 28, 17), '#dba552'], [oval(98, 142, 16, 12), '#dba552']],
      });
      // sleepy z's
      for (let i = 0; i < 3; i++) {
        const k = (t * 0.22 + i / 3) % 1;
        c.globalAlpha = Math.sin(k * Math.PI);
        at(c, -118 - k * 46 + Math.sin(k * 7) * 9, -110 - k * 130, -0.15, 0.5 + k * 0.8, () => stroke(c, 'M-14 -14H14L-14 14H14', 7, '#eef0ff'));
        c.globalAlpha = 1;
      }
    });
  }
  function cloud(c, x, y, s, color = '#7f86d6', alpha = 0.3) {
    at(c, x, y, 0, s, () => {
      c.globalAlpha = alpha;
      shape(c, 'M-130 30C-170 30 -170 -20 -124 -18C-116 -66 -44 -72 -24 -36C6 -74 78 -60 82 -14C130 -22 140 30 100 30Z', color, { line: 0 });
      c.globalAlpha = 1;
    });
  }
  function dragonHead(c, t, { skin, dark, horn, fin, awake }) {
    shape(c, 'M20 -46C34 -78 62 -88 74 -82C74 -62 60 -40 42 -28Z', horn, { line: 5 });
    shape(c, 'M-24 -50C-26 -82 -8 -104 6 -104C14 -86 10 -62 4 -46Z', horn, { line: 5 });
    shape(c, 'M-4 -58C46 -58 74 -26 70 14C66 50 30 62 -14 62C-66 62 -94 44 -92 14C-90 -10 -66 -16 -54 -32C-42 -50 -24 -58 -4 -58Z', skin, {
      inside: [['M-100 40C-30 56 40 40 64 -20L90 80H-100Z', dark]],
    });
    shape(c, 'M56 -8C78 -26 102 -26 112 -16C106 4 86 20 62 18Z', fin, { line: 5 });
    const shut = awake ? blink(t, 4.9) : 1;
    if (shut > 0.6) stroke(c, 'M-10 2q18 16 36 0M-60 -2q8 9 17 3', 6);
    else {
      c.fillStyle = INK; c.fill(oval(8, -4, 15, 20 * (1 - shut))); c.fill(oval(-52, -4, 9, 15 * (1 - shut)));
      c.fillStyle = '#fff'; c.fill(oval(3, -11, 6, 7 * (1 - shut))); c.fill(oval(-55, -9, 3.5, 5 * (1 - shut)));
    }
    stroke(c, 'M-82 30q18 14 42 6', 5);
    c.fillStyle = INK;
    c.fill(oval(-76, 10, 4, 5));
    c.fillStyle = 'rgba(255,110,140,.5)';
    c.fill(oval(8, 26, 17, 10));
  }
  function dragon(c, t) {
    const skin = '#8fe3cf', dark = '#5cb9ac', horn = '#ffe3b8';
    const breath = Math.sin(t * 1.3);
    // tail, with a lazy flick at the end
    c.save();
    c.translate(96, 40);
    c.rotate(Math.sin(t * 0.9) * 0.06);
    shape(c, 'M-20 -10C40 -10 78 -34 74 -78C72 -98 90 -104 98 -86C116 -30 72 50 -20 54Z', skin, { inside: [['M-20 30C50 20 92 -20 90 -90H130V60H-20Z', dark]] });
    shape(c, 'M78 -84C58 -100 62 -126 88 -140C110 -124 114 -100 98 -82Z', '#ffb9c6', { line: 5 });
    c.restore();
    // body rises and falls as it breathes
    c.save();
    c.translate(0, 90);
    c.scale(1 + breath * 0.008, 1 + breath * 0.03);
    c.translate(0, -90);
    for (const [bx, by, r] of [[-20, -48, -0.3], [30, -56, 0], [78, -36, 0.4]])
      at(c, bx, by, r, 1, () => shape(c, 'M-18 14L0 -24L18 14Z', '#ffb9c6', { line: 5 }));
    shape(c, 'M-84 126C-100 0 -30 -46 34 -44C108 -42 140 20 118 126Z', skin, { inside: [['M-100 70C0 90 90 50 116 -30L150 140H-100Z', dark]] });
    shape(c, 'M10 40C-6 -10 34 -44 88 -30C78 -18 86 -8 98 -2C84 4 84 18 90 28C70 22 62 32 58 48C44 34 26 32 10 40Z', '#c3b3ff', { line: 5 });
    stroke(c, 'M18 28C34 -2 56 -18 78 -24M34 28C50 12 66 4 82 0', 4, '#8f7ddb');
    c.restore();
    // head resting on the moon
    at(c, -78, 6 - breath * 2, 0.04, 1, () => {
      dragonHead(c, t, { skin, dark, horn, fin: '#ffb9c6' });
      // snooze bubble
      const r = 13 + breath * 9;
      const b = oval(-82 - r, 8 - r * 0.4, r);
      c.fillStyle = 'rgba(200,235,255,.4)';
      c.fill(b);
      stroke(c, b, 3, '#dff3ff');
    });
  }

  // ---------- 3. Pocket Planet ----------
  function pocketPlanet(c, w, h, t) {
    sky(c, w, h, t, '#2b1440', '#0b0616');
    const { x, y, s } = stage(w, h);
    const R = 190, spin = -t * 0.16;
    at(c, far(w, h).x, far(w, h).y + Math.sin(t * 0.4) * 6, -0.3, s, () => ringed(c));
    at(c, x, y + 40 * s + Math.sin(t * 0.6) * 9 * s, 0, s * 1.15, () => {
      const orbit = t * 0.35, front = Math.sin(orbit) > 0;
      const moon = () => at(c, Math.cos(orbit) * 330, Math.sin(orbit) * 70 - 20, 0, 1 + Math.sin(orbit) * 0.2, () =>
        shape(c, oval(0, 0, 30), '#ffe9a8', { line: 5, inside: [[oval(16, 14, 28), '#f2c873'], [oval(-10, -6, 6), '#e3b05c']] }));
      if (!front) moon();
      const things = [house, tree, mushroom, pine, flower, tree, mushroom, flower, pine, flower];
      things.forEach((thing, i) => {
        c.save();
        c.rotate(spin + (i / things.length) * TAU);
        c.translate(0, -R + 8);
        thing(c, t);
        c.restore();
      });
      const ball = oval(0, 0, R);
      shape(c, ball, '#9fdc7c', { line: 0 });
      c.save();
      c.clip(ball);
      c.save();
      c.rotate(spin);
      shape(c, 'M-200 -40C-130 -90 -70 -40 -80 10C-90 60 -150 50 -210 60Z', '#79cde0', { line: 5 });
      shape(c, 'M40 60C90 20 140 60 130 110C120 150 60 160 36 120C24 100 24 74 40 60Z', '#79cde0', { line: 5 });
      shape(c, 'M20 -120C60 -140 90 -110 74 -84C54 -60 10 -70 6 -94C4 -106 10 -114 20 -120Z', '#c9f0a0', { line: 0 });
      shape(c, oval(-40, 110, 34, 22), '#c9f0a0', { line: 0 });
      c.restore();
      c.fillStyle = 'rgba(46,24,84,.34)';
      const night = new Path2D('M-200 90C-60 150 130 70 150 -130L240 -100V220H-200Z');
      c.fill(night);
      c.restore();
      stroke(c, ball, 6);
      // the bunny hops on the spot while the planet turns underneath
      const hop = Math.abs(Math.sin(t * 2.6));
      at(c, 0, -R + 4 - hop * 30, 0, 1, () => bunny(c, t, hop));
      if (front) moon();
    });
  }
  function ringed(c) {
    const ring = (half) => { const p = new Path2D(); p.ellipse(0, 0, 128, 30, 0, half, half + Math.PI); return p; };
    stroke(c, ring(Math.PI), 26); stroke(c, ring(Math.PI), 14, '#ffd9b8');
    shape(c, oval(0, 0, 72), '#ff9fae', { inside: [['M-80 -26C-30 -12 30 -14 80 -34V-8C30 10 -30 10 -80 0Z', '#ffc4c4'], ['M-80 44C0 60 50 20 60 -60H100V90H-80Z', 'rgba(70,20,80,.3)']] });
    stroke(c, ring(0), 26); stroke(c, ring(0), 14, '#ffd9b8');
  }
  function house(c, t) {
    shape(c, 'M22 -92V-128H40V-76Z', '#c9c2e6', { line: 5 });
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.3 + i / 3) % 1;
      c.globalAlpha = 0.7 * (1 - k);
      c.fillStyle = '#fff';
      c.fill(oval(31 + Math.sin(k * 6) * 6, -136 - k * 54, 6 + k * 10));
    }
    c.globalAlpha = 1;
    shape(c, 'M-42 4V-66H42V4Z', '#fff0dc', { line: 5, inside: [['M18 -70H50V10H18Z', '#e8cdb8']] });
    shape(c, 'M-60 -60L0 -116L60 -60Z', '#ff8fa8', { line: 5, inside: [['M0 -116L60 -60H20Z', '#d9637f']] });
    shape(c, 'M-14 4V-28C-14 -46 14 -46 14 -28V4Z', '#8a6bd1', { line: 5 });
  }
  function tree(c, t) {
    shape(c, 'M-8 4V-40H8V4Z', '#a8704f', { line: 5 });
    at(c, 0, -36, Math.sin(t * 1.2) * 0.05, 1, () =>
      shape(c, 'M-26 0C-54 -2 -52 -42 -28 -44C-24 -76 26 -76 28 -44C54 -40 54 -2 26 0Z', '#4fc09a', { line: 5, inside: [['M-50 -6C0 -4 30 -30 30 -80H70V10H-50Z', '#35957f']] }));
  }
  function pine(c) {
    shape(c, 'M-7 4V-20H7V4Z', '#a8704f', { line: 5 });
    shape(c, 'M-32 -14L0 -62L32 -14Z', '#3fae9b', { line: 5 });
    shape(c, 'M-24 -46L0 -90L24 -46Z', '#5fcdb0', { line: 5 });
  }
  function mushroom(c) {
    shape(c, 'M-10 4C-6 -10 -8 -20 -8 -26H8C8 -20 6 -10 10 4Z', '#fff0dc', { line: 5 });
    shape(c, 'M-32 -20C-30 -60 30 -60 32 -20Z', '#ff7f8f', { line: 5, inside: [[oval(-12, -34, 6), '#fff'], [oval(12, -40, 5), '#fff'], [oval(16, -24, 4), '#fff']] });
  }
  function flower(c, t) {
    at(c, 0, 4, Math.sin(t * 1.5) * 0.12, 1, () => {
      stroke(c, 'M0 0V-28', 5);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; shape(c, oval(Math.cos(a) * 9, -34 + Math.sin(a) * 9, 8), '#ffd3e4', { line: 3 }); }
      shape(c, oval(0, -34, 6), '#ffd97a', { line: 0 });
    });
  }
  function bunny(c, t, hop) {
    const fur = '#fff6fb', shade = '#d9c9ea';
    shape(c, oval(-42, -26, 13), fur, { line: 5 });
    shape(c, 'M-40 -6C-48 -56 34 -60 36 -14C36 2 -38 6 -40 -6Z', fur, { line: 5, inside: [['M-50 -14C0 -4 20 -14 34 -50L60 10H-50Z', shade]] });
    for (const [ex, lag] of [[8, 0], [26, 0.12]])
      at(c, ex, -78, -0.15 - hop * 0.3 + lag, 1, () => {
        shape(c, 'M-10 4C-18 -40 -8 -62 0 -62C10 -62 16 -40 10 4Z', fur, { line: 5 });
        shape(c, 'M-4 -6C-8 -34 -4 -48 0 -48C5 -48 8 -34 4 -6Z', '#ffb9c6', { line: 0 });
      });
    shape(c, oval(22, -62, 32, 28), fur, { line: 5, inside: [['M-14 -46C16 -38 44 -48 54 -76V-20H-14Z', shade]] });
    const shut = blink(t, 3.7);
    if (shut > 0.6) stroke(c, 'M20 -64q6 5 12 0', 4);
    else { c.fillStyle = INK; c.fill(oval(27, -65, 5.5, 8 * (1 - shut))); c.fillStyle = '#fff'; c.fill(oval(25, -68, 2.2)); }
    c.fillStyle = 'rgba(255,110,140,.55)';
    c.fill(oval(18, -52, 7, 4));
    shape(c, oval(50, -58, 4, 3), '#ff8fa8', { line: 2 });
    shape(c, oval(-14, 0, 17, 7), fur, { line: 5 });
    shape(c, oval(24, 0, 12, 6), fur, { line: 5 });
  }

  // ---------- 4. Dragon Flight ----------
  function dragonFlight(c, w, h, t) {
    sky(c, w, h, t, '#3a2467', '#0c0a2a');
    const { x, y, s } = stage(w, h);
    at(c, x + 20 * s, y - 60 * s, 0, s, () => {
      shape(c, oval(0, 0, 250), '#ffd9c2', { line: 0, inside: [[oval(-90, -70, 44), '#f7bfae'], [oval(90, 80, 60), '#f7bfae'], [oval(110, -110, 26), '#f7bfae']] });
    });
    const flap = Math.sin(t * 2.6);
    const colors = { skin: '#8f8cf0', dark: '#6660c9', horn: '#ffe3b8', fin: '#ff9fc4', awake: true };
    const wing = (color, dark) => {
      c.save();
      c.rotate(-0.1 + flap * 0.16);
      c.scale(1, 0.72 + flap * 0.3);
      shape(c, 'M-30 16C-50 -90 -10 -190 50 -226C84 -186 150 -166 214 -170C180 -136 168 -104 172 -70C134 -78 104 -56 96 -20C70 -28 48 -10 44 22Z', color, { inside: [['M172 -70C120 -100 40 -60 -20 20H60L190 -40Z', dark]] });
      stroke(c, 'M50 -226C30 -150 20 -60 20 10M50 -220C100 -150 140 -100 170 -72M46 -200C70 -120 86 -70 96 -22', 5);
      c.restore();
    };
    at(c, x + 20 * s, y - flap * 14 * s, -0.06 + Math.sin(t * 0.7) * 0.03, s * 0.92, () => {
      at(c, 26, -34, 0.18, 0.9, () => wing('#d98ab8', '#b86a9c'));
      // tail and body in one long shape
      const sway = Math.sin(t * 1.7) * 14;
      at(c, 296, -40 + sway, 0.5, 1, () => shape(c, 'M-10 10C-10 -20 20 -44 50 -46C50 -14 34 14 4 24Z', '#ff9fc4'));
      for (const [bx, by, r] of [[70, -44, 0.2], [124, -14, 0.5], [178, 8, 0.2]]) at(c, bx, by, r, 1, () => shape(c, 'M-18 14L0 -24L18 14Z', '#ff9fc4', { line: 5 }));
      shape(c, `M-130 -30C-60 -64 50 -60 110 -16C170 26 236 20 ${298} ${-48 + sway}C296 40 210 90 120 62C40 96 -80 86 -130 40Z`, colors.skin, {
        inside: [['M-150 26C-40 70 60 40 130 34C200 60 260 40 310 -20V110H-150Z', '#ffe3b8'], ['M-150 60C-40 96 60 72 130 56L300 60V120H-150Z', '#e8bd96']],
      });
      for (const [lx, k] of [[-66, 0], [70, 1]]) at(c, lx, 62, 0.5 + Math.sin(t * 1.7 + k) * 0.12, 1, () => shape(c, 'M-20 -16C-22 20 -14 48 4 50C26 50 28 20 22 -16Z', colors.skin, { inside: [['M8 -20H40V60H4Z', colors.dark]] }));
      shape(c, 'M-60 -46C-110 -56 -120 -96 -150 -120L-206 -70C-200 -20 -160 46 -86 60Z', colors.skin, { line: 0 });
      stroke(c, 'M-66 -47C-100 -56 -116 -84 -132 -104M-200 -50C-190 -10 -160 40 -100 62');
      at(c, -180, -112, 0.02 + Math.sin(t * 1.3) * 0.05, 1.1, () => dragonHead(c, t, colors));
      at(c, 0, -26, 0, 1, () => wing('#ffb3d1', '#e889b4'));
    });
    // clouds rushing past underneath
    for (let i = 0; i < 6; i++) {
      const cx = (((i / 6 + t * (0.02 + (i % 2) * 0.012)) % 1.3) - 0.15) * w;
      cloud(c, cx, h * (0.9 + (i % 3) * 0.05), s * (1.6 + (i % 3) * 0.5), i % 2 ? '#b99be8' : '#8f86de', 0.55);
    }
  }

  // ---------- 5. Star Fishing ----------
  function starFishing(c, w, h, t) {
    sky(c, w, h, t, '#123c5c', '#04101f');
    const { x, y, s } = stage(w, h);
    at(c, x + 60 * s, y + Math.sin(t * 0.6) * 10 * s, 0, s * 0.95, () => {
      const tug = Math.sin(t * 1.5), pull = (t % 7) < 1 ? Math.sin((t % 7) * Math.PI) * 60 : 0;
      // rod, line and catch
      const tipY = -170 + tug * 5 + pull * 0.2;
      stroke(c, `M-20 -10Q-150 -170 -250 ${tipY}`, 13);
      stroke(c, `M-20 -10Q-150 -170 -250 ${tipY}`, 5, '#d79a6b');
      const catchY = 120 + tug * 12 - pull;
      stroke(c, `M-250 ${tipY}Q${-262 + tug * 6} 0 -250 ${catchY - 40}`, 3, '#dff3ff');
      at(c, -250, catchY, tug * 0.16, 1, () => {
        c.fillStyle = 'rgba(255,217,122,.18)';
        c.fill(oval(0, 0, 78 + tug * 5));
        shape(c, starPath(48, 0.55), '#ffd97a');
        c.fillStyle = INK; c.fill(oval(-10, -2, 4, 6)); c.fill(oval(10, -2, 4, 6));
        stroke(c, 'M-6 9q6 6 12 0', 4);
      });
      // cat
      const fur = { fur: '#ffb46b', shade: '#e58d45', stripe: '#d9772f', muzzle: '#fff0dc', inner: '#ffd3c4' };
      at(c, 118, 60, Math.sin(t * 1.1) * 0.14, 1, () => shape(c, 'M-20 10C50 20 100 -20 86 -80C82 -104 112 -112 120 -86C142 -10 90 60 -20 50Z', fur.fur, { inside: [['M84 -110H130V-66H80Z', fur.muzzle]] }));
      shape(c, 'M-60 90C-80 -10 -30 -70 40 -70C110 -70 150 -10 130 90Z', fur.fur, { inside: [['M80 -80C110 -20 90 50 60 100H160V-80Z', fur.shade], [oval(20, 40, 44, 56), fur.muzzle]] });
      at(c, 34, -112, -0.06 + Math.sin(t * 0.8) * 0.05, 0.92, () => catHead(c, t, -12 + Math.sin(t * 0.5) * 6, fur));
      shape(c, 'M-50 0C-60 -30 -20 -44 0 -22C14 -4 0 18 -20 18C-36 18 -46 12 -50 0Z', fur.fur);
      // the cloud it sits on
      shape(c, 'M-150 160C-216 160 -210 78 -146 84C-130 34 -50 40 -30 76C10 40 90 40 110 80C150 44 230 70 214 118C250 150 210 176 176 166Z', '#e9f3ff', { inside: [['M-220 130C-100 150 100 150 250 100V200H-220Z', '#b9cdea']] });
    });
  }

  // ---------- 6. Teacup Saucer ----------
  function teacupSaucer(c, w, h, t) {
    sky(c, w, h, t, '#0f4a4a', '#03151a');
    const { x, y, s } = stage(w, h);
    at(c, far(w, h).x, far(w, h).y + Math.sin(t * 0.4) * 6, -0.3, s, () => ringed(c));
    at(c, x + Math.sin(t * 0.5) * 18 * s, y - 20 * s + Math.sin(t * 1.1) * 12 * s, Math.sin(t * 0.8) * 0.07, s, () => {
      // light beam with a cookie floating up it
      const g = c.createLinearGradient(0, 80, 0, 330);
      g.addColorStop(0, 'rgba(255,240,160,.6)');
      g.addColorStop(1, 'rgba(255,240,160,0)');
      c.fillStyle = g;
      c.fill(new Path2D('M-90 90H90L170 330H-170Z'));
      const k = (t * 0.16) % 1;
      c.globalAlpha = Math.min(1, k * 5, (1 - k) * 5);
      at(c, Math.sin(t) * 14, 290 - k * 170, t * 0.7, 1 - k * 0.3, () => shape(c, oval(0, 0, 36), '#e0a566', { line: 5, inside: [[oval(-12, -10, 6), '#6b3f2a'], [oval(12, -4, 7), '#6b3f2a'], [oval(-2, 16, 6), '#6b3f2a']] }));
      c.globalAlpha = 1;
      // steam
      for (let i = 0; i < 3; i++) {
        const q = (t * 0.25 + i / 3) % 1;
        c.globalAlpha = Math.sin(q * Math.PI) * 0.8;
        at(c, 96 + Math.sin(q * 6 + i) * 14, -110 - q * 130, 0, 0.5 + q * 0.6, () => shape(c, 'M0 18C-40 -8 -22 -36 0 -16C22 -36 40 -8 0 18Z', '#ffd3e4', { line: 0 }));
        c.globalAlpha = 1;
      }
      // little alien
      const bob = Math.sin(t * 1.6) * 5;
      at(c, -14, -120 + bob, Math.sin(t * 0.9) * 0.05, 1, () => {
        for (const side of [-1, 1]) {
          const tip = side * 58 + Math.sin(t * 2 + side) * 6;
          stroke(c, `M${side * 30} -70Q${side * 34} -110 ${tip} -118`, 7);
          shape(c, oval(tip, -120, 14), '#ffd97a', { line: 5 });
        }
        shape(c, 'M0 -88C70 -88 108 -44 104 10C102 70 60 110 0 110C-60 110 -102 70 -104 10C-108 -44 -70 -88 0 -88Z', '#b5e86f', { inside: [['M-120 60C-20 70 60 30 80 -80H130V130H-120Z', '#8ec64e']] });
        const shut = blink(t, 3.9);
        for (const side of [-1, 1]) {
          if (shut > 0.6) stroke(c, `M${side * 44 - 20} 0q20 14 40 0`);
          else {
            c.fillStyle = INK; c.fill(oval(side * 44, -4, 25, 31 * (1 - shut)));
            c.fillStyle = '#fff'; c.fill(oval(side * 44 - 8, -15, 9, 10 * (1 - shut))); c.fill(oval(side * 44 + 8, 7, 4));
          }
          c.fillStyle = 'rgba(255,110,140,.5)'; c.fill(oval(side * 78, 26, 14, 9));
        }
        shape(c, 'M-14 26Q0 34 14 26Q12 48 0 48Q-12 48 -14 26Z', '#d9586f', { line: 5 });
      });
      // cup and saucer
      stroke(c, 'M146 -44C230 -60 226 50 118 44', 34);
      stroke(c, 'M146 -44C230 -60 226 50 118 44', 21, '#ffb9c6');
      shape(c, 'M-250 74C-250 50 250 50 250 74C230 122 100 128 0 128C-100 128 -230 122 -250 74Z', '#fff0f5', { inside: [['M-250 94C-100 116 100 116 250 88V140H-250Z', '#d8b7d8']] });
      for (let i = 0; i < 5; i++) shape(c, oval(-160 + i * 80, 92 + Math.sin((i / 4) * Math.PI) * 12, 13, 9), (i + Math.floor(t * 2)) % 2 ? '#ffd97a' : '#8fe3cf', { line: 5 });
      shape(c, 'M-160 -64H160C160 30 110 80 60 80H-60C-110 80 -160 30 -160 -64Z', '#ffb9c6', { inside: [['M90 -70C90 10 40 60 -60 90H170V-70Z', '#e58fa8'], ['M-170 -70H170V-44H-170Z', '#fff0f5']] });
      for (const [sx, sy] of [[-90, 0], [-10, 24], [74, -4]]) at(c, sx, sy, 0.2, 1, () => shape(c, starPath(20, 0.52), '#fff0f5', { line: 0 }));
    });
  }

  // ---------- 7. Jelly Drift ----------
  function jellyDrift(c, w, h, t) {
    sky(c, w, h, t, '#2a1a66', '#070318');
    const { x, y, s } = stage(w, h);
    const p = far(w, h);
    jelly(c, p.x, p.y, s * 0.5, t + 2, '#8fd0ff', '#5b9be0');
    if (w >= 760) jelly(c, w * 0.3, h * 0.78, s * 0.36, t + 4, '#ffd08a', '#e8a052');
    jelly(c, x, y - 60 * s, s * 1.15, t, '#ff9fd8', '#cf6bc0');
  }
  function jelly(c, x, y, s, t, color, dark) {
    const pulse = Math.sin(t * 1.8);
    at(c, x + Math.sin(t * 0.4) * 16 * s, y - pulse * 14 * s, Math.sin(t * 0.5) * 0.12, s, () => {
      // soft rings of light (flat colours keep the GIF small)
      c.fillStyle = color + '16';
      for (const r of [270, 235, 200]) c.fill(oval(0, -20, r));
      for (let i = 0; i < 6; i++) {
        const tx = -100 + i * 40, long = i % 2 ? 230 : 170;
        const p = new Path2D();
        p.moveTo(tx, 20);
        for (let d = 10; d <= long; d += 10) p.lineTo(tx * (1 - d / 700) + Math.sin(d * 0.035 - t * 2.2 + i) * (d * 0.1), 20 + d);
        stroke(c, p, i % 2 ? 14 : 20);
        stroke(c, p, i % 2 ? 5 : 10, i % 2 ? '#fff0fb' : color);
      }
      c.save();
      c.scale(1 + pulse * 0.05, 1 - pulse * 0.06);
      shape(c, 'M-140 30C-160 -80 -90 -150 0 -150C90 -150 160 -80 140 30Q116 54 93 30Q70 54 46 30Q23 54 0 30Q-23 54 -46 30Q-70 54 -93 30Q-116 54 -140 30Z', color, {
        inside: [['M-160 10C-40 40 90 0 110 -130L190 -100V80H-160Z', dark], [oval(-70, -96, 26, 15, -0.6), '#ffffffcc'], [oval(-104, -62, 8), '#ffffffcc'], [oval(40, -110, 12), '#ffffff55'], [oval(78, -76, 9), '#ffffff55']],
      });
      const shut = blink(t, 4.7);
      for (const side of [-1, 1]) {
        if (shut > 0.6) stroke(c, `M${side * 42 - 13} -34q13 9 26 0`);
        else { c.fillStyle = INK; c.fill(oval(side * 42, -36, 13, 17 * (1 - shut))); c.fillStyle = '#fff'; c.fill(oval(side * 42 - 4, -42, 5)); }
        c.fillStyle = 'rgba(255,70,120,.45)'; c.fill(oval(side * 70, -16, 14, 8));
      }
      stroke(c, 'M-11 -22q11 12 22 0', 5);
      c.restore();
    });
  }

  // ---------- 8. Sky Whale ----------
  function skyWhale(c, w, h, t) {
    sky(c, w, h, t, '#173a7a', '#050c26');
    const { x, y, s } = stage(w, h);
    for (let i = 0; i < 3; i++) cloud(c, (((i * 0.44 + t * 0.008) % 1.3) - 0.15) * w, h * [0.25, 0.86, 0.7][i], s * [0.9, 1.5, 0.8][i]);
    at(c, x - 10 * s, y + 30 * s + Math.sin(t * 0.7) * 16 * s, Math.sin(t * 0.7 + 1) * 0.05, s * 0.95, () => {
      // spout of stars
      for (let i = 0; i < 5; i++) {
        const k = (t * 0.35 + i / 5) % 1, side = i % 2 ? 1 : -1;
        c.globalAlpha = 1 - k;
        at(c, -150 + side * k * 60, -120 - Math.sin(k * 2.4) * 130, t + i, 1, () => shape(c, starPath(15, 0.52), '#ffd97a', { line: 4 }));
        c.globalAlpha = 1;
      }
      // tail
      at(c, 216, 10, Math.sin(t * 1.3) * 0.13, 1, () => {
        shape(c, 'M66 -66C40 -120 60 -160 100 -170C110 -140 112 -110 98 -84C130 -110 164 -110 186 -90C166 -50 120 -36 84 -46Z', '#7db4f0', { inside: [['M90 -80C120 -70 160 -90 190 -100V-20H70Z', '#5689cf']] });
        shape(c, 'M-60 -50C10 -30 50 -40 62 -80L98 -50C90 20 30 70 -60 80Z', '#7db4f0', { line: 0, inside: [['M-60 40C20 40 70 0 90 -60L120 90H-60Z', '#5689cf']] });
        stroke(c, 'M-40 -44C10 -30 50 -40 64 -74M94 -52C88 20 30 68 -50 80');
      });
      // garden on its back
      at(c, 60, -112, 0.06, 0.95, () => house(c, t));
      at(c, -38, -122, -0.08, 0.85, () => tree(c, t));
      at(c, 138, -88, 0.2, 0.9, () => pine(c));
      at(c, 184, -60, 0.35, 0.8, () => mushroom(c));
      at(c, -84, -118, -0.12, 1, () => flower(c, t));
      const body = 'M-290 10C-290 -90 -180 -128 -40 -128C100 -128 210 -70 226 0C230 70 120 136 -50 136C-200 136 -290 90 -290 10Z';
      shape(c, body, '#7db4f0', {
        inside: [['M-300 40C-180 70 40 70 230 10V150H-300Z', '#eef6ff'], ['M-300 100C-140 116 60 110 230 40V150H-300Z', '#bcd2ee'], ['M-110 -140C-100 -100 -60 -112 -30 -100C10 -86 40 -108 80 -92C120 -76 160 -72 176 -40L230 -60V-150H-110Z', '#9fdc7c']],
      });
      stroke(c, 'M-240 92C-170 116 -110 118 -60 112M-226 72C-160 94 -100 96 -50 90', 4, '#8fa9cc');
      // face
      const shut = blink(t, 5.1);
      if (shut > 0.6) stroke(c, 'M-206 6q18 13 36 0');
      else { c.fillStyle = INK; c.fill(oval(-188, 2, 17, 23 * (1 - shut))); c.fillStyle = '#fff'; c.fill(oval(-194, -6, 7, 8 * (1 - shut))); c.fill(oval(-182, 10, 3.5)); }
      stroke(c, 'M-284 34C-250 60 -210 58 -186 44');
      c.fillStyle = 'rgba(255,110,140,.5)'; c.fill(oval(-150, 30, 19, 11));
      at(c, -40, 74, 0.3 + Math.sin(t * 1.3) * 0.22, 1, () => shape(c, 'M-34 -14C-30 40 10 92 60 96C74 60 50 10 28 -18Z', '#7db4f0', { inside: [['M10 -20C20 30 40 60 70 100L90 -20Z', '#5689cf']] }));
    });
  }

  // ---------- 9. Balloon Bear ----------
  function balloonBear(c, w, h, t) {
    sky(c, w, h, t, '#5b2a5e', '#150a26');
    const { x, y, s } = stage(w, h);
    for (let i = 0; i < 4; i++) cloud(c, (((i * 0.33 + t * 0.006) % 1.3) - 0.15) * w, h * [0.3, 0.9, 0.72, 0.84][i], s * [0.8, 1.7, 0.9, 1.2][i], '#e29ac0', 0.35);
    at(c, x, y - 70 * s + Math.sin(t * 0.7) * 18 * s, Math.sin(t * 0.6) * 0.05, s * 0.86, () => {
      stroke(c, 'M-96 60L-66 190M96 60L66 190M-34 90L-30 190M34 90L30 190', 6, '#e8c9a8');
      const balloon = 'M0 -260C130 -260 196 -170 190 -80C184 10 100 60 62 110H-62C-100 60 -184 10 -190 -80C-196 -170 -130 -260 0 -260Z';
      shape(c, balloon, '#ff8fa8', {
        inside: [['M-60 -270C-130 -150 -110 0 -50 120H-10C-40 0 -50 -150 -20 -270Z', '#fff0dc'], ['M60 -270C130 -150 110 0 50 120H10C40 0 50 -150 20 -270Z', '#fff0dc'], ['M110 -270C150 -110 90 20 20 120H200V-270Z', 'rgba(120,30,100,.28)'], [oval(-120, -160, 18, 40, 0.5), 'rgba(255,255,255,.7)']],
      });
      shape(c, 'M-66 104H66L58 128H-58Z', '#8a6bd1');
      const flame = 1 + Math.sin(t * 11) * 0.12;
      at(c, 0, 172, 0, flame, () => shape(c, 'M-15 0C-20 -18 -4 -24 0 -40C6 -24 20 -18 15 0Z', '#ffd97a', { line: 4 }));
      // bear
      at(c, 0, 196, Math.sin(t * 1.1) * 0.05, 0.86, () => {
        for (const side of [-1, 1]) shape(c, oval(side * 54, -48, 24), '#b98058', { inside: [[oval(side * 54, -46, 12), '#f0c7a0']] });
        shape(c, 'M0 -72C54 -72 82 -40 82 0C82 44 50 66 0 66C-50 66 -82 44 -82 0C-82 -40 -54 -72 0 -72Z', '#b98058', { inside: [['M-90 40C0 50 60 10 70 -60H100V80H-90Z', '#966241'], [oval(0, 24, 34, 26), '#f0c7a0']] });
        const shut = blink(t, 4.1);
        for (const side of [-1, 1]) {
          if (shut > 0.6) stroke(c, `M${side * 36 - 11} -6q11 8 22 0`, 5);
          else { c.fillStyle = INK; c.fill(oval(side * 36, -6, 10, 13 * (1 - shut))); c.fillStyle = '#fff'; c.fill(oval(side * 36 - 3, -10, 4)); }
          c.fillStyle = 'rgba(255,110,120,.5)'; c.fill(oval(side * 58, 14, 12, 7));
        }
        shape(c, oval(0, 12, 11, 8), INK, { line: 0 });
        stroke(c, 'M-12 28q6 8 12 0q6 8 12 0', 5);
      });
      // waving paw
      at(c, 70, 262, 0.5 + Math.sin(t * 4) * 0.28, 1, () => shape(c, 'M-18 10C-22 -40 -20 -78 2 -80C26 -78 24 -40 18 10Z', '#b98058', { inside: [[oval(2, -58, 11), '#f0c7a0']] }));
      shape(c, 'M-86 250H86L70 344H-70Z', '#d79a6b', { inside: [['M30 240L10 350H100V240Z', '#b57a4d']] });
      stroke(c, 'M-78 284H78M-74 314H74M-40 262V340M0 262V340M40 262V340', 4, '#8f5a36');
      shape(c, 'M-96 240H96V264H-96Z', '#f0c08f');
    });
  }

  // ---------- 10. Donut Float ----------
  function donutFloat(c, w, h, t) {
    sky(c, w, h, t, '#1b2f6b', '#080a24');
    const { x, y, s } = stage(w, h);
    // sweets drifting by
    const p = far(w, h);
    [['#ffb9c6', p.x, p.y, 1.1], ['#8fe3cf', w * 0.34, h * 0.8, 0.7], ['#ffd97a', w * 0.08, h * 0.72, 0.8]].forEach(([color, cx, cy, k], i) => {
      if (i && w < 760) return;
      at(c, cx, cy + Math.sin(t * 0.6 + i * 2) * 10, Math.sin(t * 0.4 + i) * 0.5, s * k, () => {
        shape(c, 'M-44 0L-88 -30V30Z', color); shape(c, 'M44 0L88 -30V30Z', color);
        shape(c, oval(0, 0, 50), color, { inside: [['M-60 -30Q0 10 60 -30V-6Q0 34 -60 -6Z', '#fff'], [oval(20, 34, 60, 26), 'rgba(60,20,90,.22)']] });
      });
    });
    at(c, x, y + 20 * s + Math.sin(t * 0.8) * 14 * s, Math.sin(t * 0.6) * 0.07, s * 1.05, () => {
      const ring = () => {
        shape(c, oval(0, 56, 250, 116), '#e8b377', { inside: [['M-260 90C-120 170 120 170 260 70V200H-260Z', '#c98d52']] });
        shape(c, 'M-236 40C-230 -30 -120 -58 0 -58C120 -58 230 -30 236 40C234 84 200 70 184 92C164 118 136 96 110 116C84 138 50 110 20 128C-10 142 -40 112 -70 122C-104 132 -124 100 -156 104C-190 106 -232 86 -236 40Z', '#ff9fd0', { inside: [['M-240 70C-100 110 100 110 240 40V160H-240Z', '#e57bb5']] });
        const colors = ['#fff0dc', '#ffd97a', '#8fe3cf', '#a9b8ff'];
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * TAU, far2 = i % 2 ? 0.88 : 0.66;
          at(c, Math.cos(a) * 224 * far2, 30 + Math.sin(a) * 84 * far2, i * 1.7, 1, () => { stroke(c, 'M-7 0H7', 8, colors[i % 4]); });
        }
        shape(c, oval(0, 18, 118, 40), '#8a4f6e');
      };
      ring();
      // axolotl sitting in the hole
      const skin = '#ffd0dc', dark = '#eda3ba';
      shape(c, 'M-84 60C-92 -10 -60 -60 0 -60C60 -60 92 -10 84 60Z', skin, { inside: [['M40 -70C70 -10 50 40 20 70H100V-70Z', dark]] });
      at(c, 0, -112 + Math.sin(t * 1.6) * 3, Math.sin(t * 0.7) * 0.06, 1, () => {
        for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
          c.save();
          c.scale(side, 1);
          at(c, 104, -34 + i * 30, -0.6 + i * 0.5 + Math.sin(t * 1.8 + i * 0.8) * 0.12, 1, () => shape(c, 'M-14 -12C20 -26 56 -26 78 -8C60 -2 60 2 70 12C40 16 10 18 -14 12Z', '#ff7fa8', { line: 5 }));
          c.restore();
        }
        shape(c, 'M0 -82C84 -82 130 -44 130 4C130 52 82 78 0 78C-82 78 -130 52 -130 4C-130 -44 -84 -82 0 -82Z', skin, { inside: [['M-140 40C-40 70 80 50 116 -40L150 90H-140Z', dark]] });
        const shut = blink(t, 4.5);
        for (const side of [-1, 1]) {
          if (shut > 0.6) stroke(c, `M${side * 70 - 14} -4q14 10 28 0`);
          else { c.fillStyle = INK; c.fill(oval(side * 70, -4, 14, 18 * (1 - shut))); c.fillStyle = '#fff'; c.fill(oval(side * 70 - 4, -10, 5.5)); }
          c.fillStyle = 'rgba(255,80,130,.45)'; c.fill(oval(side * 88, 26, 16, 9));
        }
        stroke(c, 'M-30 18Q0 44 30 18');
      });
      // front of the donut goes over its tummy
      c.save();
      const front = new Path2D('M-300 18H-118');
      front.ellipse(0, 18, 118, 40, 0, Math.PI, 0, true);
      front.lineTo(300, 18); front.lineTo(300, 220); front.lineTo(-300, 220); front.closePath();
      c.clip(front);
      ring();
      c.restore();
      stroke(c, 'M-118 18A118 40 0 0 0 118 18');
      for (const side of [-1, 1]) at(c, side * 104, 22, side * -0.5, 1, () => shape(c, oval(0, 0, 25, 34), skin, { inside: [[oval(6, 24, 30, 18), dark]] }));
    });
  }

  // ---------- 11. Cozy Desk ----------
  function cozyDesk(c, w, h, t) {
    const space = INK;
    INK = '#54382c';
    const { x, y, s } = stage(w, h);
    const edge = y - 40 * s;
    c.fillStyle = '#f8e6d2';
    c.fillRect(0, 0, w, h);
    // sunshine from the window, with dust drifting through it
    c.fillStyle = 'rgba(255,250,236,.6)';
    c.fill(new Path2D(`M${w * 0.3} 0H${w * 0.5}L${w * 0.32} ${edge}H${w * 0.06}Z`));
    c.fill(new Path2D(`M${w * 0.54} 0H${w * 0.62}L${w * 0.46} ${edge}H${w * 0.36}Z`));
    c.fillStyle = '#fff';
    for (let i = 0; i < 40; i++) {
      const d = STARS[i];
      c.globalAlpha = 0.35 + 0.35 * Math.sin(t + d.phase);
      c.fill(oval(((d.x + t * d.speed * 3) % 1) * w, (((d.y - t * d.speed * 2) % 1) + 1) % 1 * edge, 1.5 + d.r * 1.6));
    }
    c.globalAlpha = 1;
    // shelf with plants
    const p = far(w, h);
    at(c, p.x, p.y + 40 * s, 0, s, () => {
      shape(c, 'M-190 0H190V24H-190Z', '#dcae87', { inside: [['M-190 14H190V30H-190Z', '#c39069']] });
      for (const [px, k] of [[-104, 0], [96, 1.5]]) {
        for (let i = -2; i <= 2; i++) at(c, px, -66, i * 0.42 + Math.sin(t * 0.9 + i + k) * 0.05, 1, () => shape(c, 'M0 0C-22 -26 -16 -62 0 -78C16 -62 22 -26 0 0Z', i % 2 ? '#a9bf8b' : '#8fa873', { line: 5 }));
        shape(c, `M${px - 44} -72H${px + 44}L${px + 32} -3H${px - 32}Z`, '#f3cdb2', { inside: [[`M${px + 14} -80L${px} 0H${px + 60}V-80Z`, '#dda98a']] });
        c.fillStyle = INK; c.fill(oval(px - 12, -40, 3.5)); c.fill(oval(px + 12, -40, 3.5));
        stroke(c, `M${px - 5} -34q5 5 10 0`, 3.5);
      }
      // a sleepy bun friend
      const puff = 1 + Math.sin(t * 1.4) * 0.03;
      at(c, -4, -2, 0, 1, () => { c.scale(1 / puff, puff); shape(c, 'M-46 0C-62 -50 -26 -70 0 -66C26 -70 62 -50 46 0Z', '#fffaf2', { line: 5, inside: [['M-60 -10C0 6 30 -10 50 -50L70 10H-60Z', '#eddccb']] }); stroke(c, 'M-22 -30q6 5 12 0M10 -30q6 5 12 0M-6 -22q3 4 6 0q3 4 6 0', 4); });
    });
    // desk
    c.fillStyle = '#e8bd97';
    c.fillRect(0, edge, w, h - edge);
    c.fillStyle = '#f2cfae';
    c.fillRect(0, edge, w, 12 * s);
    stroke(c, `M-10 ${edge}H${w + 10}`, 5 * s);
    for (let i = 0; i < 4; i++) stroke(c, `M${w * (0.05 + i * 0.27)} ${edge + (60 + (i % 2) * 90) * s}h${w * 0.12}`, 3, '#d9a67d');

    at(c, x, y, 0, s, () => {
      // cat mug full of pens
      at(c, -150, -40, 0, 1, () => {
        [['#c98f86', -0.34, -30], ['#a99bc4', -0.12, -12], ['#f0c97d', 0.06, 8], ['#9db58c', 0.24, 26], ['#d6b59b', 0.42, 40]].forEach(([color, r, px]) =>
          at(c, px, -80, r, 1, () => { shape(c, 'M-10 20V-86L0 -106L10 -86V20Z', color, { line: 5 }); stroke(c, 'M-10 -70H10', 4); }));
        stroke(c, 'M70 -64C120 -76 124 6 66 0', 27); stroke(c, 'M70 -64C120 -76 124 6 66 0', 15, '#fffaf2');
        shape(c, 'M-80 -100H80C88 -10 66 44 0 44C-66 44 -88 -10 -80 -100Z', '#fffaf2', { inside: [['M50 -110C50 -20 20 20 -60 40V60H100V-110Z', '#ecd9c6']] });
        c.fillStyle = '#e6b48f'; c.fill(new Path2D('M-70 -92C-66 -62 -38 -66 -34 -96ZM70 -92C66 -62 38 -66 34 -96Z'));
        c.fillStyle = INK; c.fill(oval(-30, -30, 7)); c.fill(oval(30, -30, 7));
        stroke(c, 'M-10 -18q5 8 10 0q5 8 10 0', 5);
        c.fillStyle = 'rgba(240,130,120,.45)'; c.fill(oval(-50, -12, 13, 8)); c.fill(oval(50, -12, 13, 8));
      });
      // iced coffee
      at(c, 236, 0, 0, 1, () => {
        stroke(c, 'M10 -110L34 -220', 19); stroke(c, 'M10 -110L34 -220', 9, '#9db58c');
        shape(c, 'M-66 -130H66L48 76H-48Z', '#fff6ea', { inside: [['M-70 -84Q-34 -96 0 -84T70 -84V80H-70Z', '#cf9a70'], ['M-70 -20Q-30 0 10 -20T70 -16V80H-70Z', '#a86f4a'], ['M34 -140L14 90H80V-140Z', 'rgba(90,40,20,.16)']] });
        const bob = Math.sin(t * 1.2) * 4;
        at(c, -20, -66 + bob, 0.3, 1, () => shape(c, 'M-17 -17H17V17H-17Z', 'rgba(255,255,255,.55)', { line: 4 }));
        at(c, 22, -56 - bob, -0.4, 1, () => shape(c, 'M-15 -15H15V15H-15Z', 'rgba(255,255,255,.55)', { line: 4 }));
        shape(c, 'M-78 -146H78V-126H-78Z', '#fffaf2');
      });
      // open notebook
      shape(c, 'M-300 236L-230 96Q-110 70 0 100Q110 70 214 96L290 236Q140 206 0 240Q-150 206 -300 236Z', '#fffaf0', { inside: [['M0 90L0 250H60L30 90Z', '#ecdcc6'], ['M-310 224Q-150 190 0 226Q140 190 300 224V260H-310Z', '#ecdcc6']] });
      stroke(c, 'M0 100V238');
      stroke(c, 'M-200 124Q-110 106 -40 122M-214 150Q-120 130 -40 146M-228 178Q-130 156 -40 172M60 206Q140 186 244 204', 4, '#dcbfa3');
      at(c, -120, 200, -0.1, 1, () => { stroke(c, 'M-60 0L50 0', 22); stroke(c, 'M-60 0L50 0', 11, '#c98f86'); });
      inkyCat(c, t);
    });
    INK = space;
  }
  // A stretchy black kitten, bottom in the air
  function inkyCat(c, t) {
    const fur = '#3b2f33', light = '#544548';
    const wag = Math.sin(t * 1.7);
    const p = new Path2D(`M168 84C214 60 ${196 + wag * 22} 14 ${222 + wag * 30} -16`);
    stroke(c, p, 34, '#241a1d'); stroke(c, p, 24, fur);
    const line = { line: 5, ink: '#241a1d' };
    shape(c, 'M140 90C176 100 188 150 184 176C180 192 140 192 138 174Z', fur, line);
    shape(c, 'M-60 178C-70 110 0 104 60 78C120 50 184 60 186 110C188 158 150 184 90 186Z', fur, { ...line, inside: [['M-20 120C50 100 100 60 160 76L150 50L-20 90Z', light]] });
    const knead = Math.sin(t * 2.2) * 5;
    shape(c, oval(-116, 182 + knead, 32, 17), fur, line);
    shape(c, oval(-34, 188 - knead, 32, 17), fur, line);
    at(c, -72, 124 + Math.sin(t * 1.4) * 2, -0.08 + Math.sin(t * 0.6) * 0.05, 1, () => {
      const flick = (t % 5) < 0.5 ? Math.sin(t * 25) * 0.1 : 0;
      for (const side of [-1, 1]) { c.save(); c.scale(side, 1); c.rotate(side > 0 ? flick : 0); shape(c, 'M22 -48L62 -90L74 -22Z', fur, line); shape(c, 'M42 -54L58 -72L62 -40Z', '#c98f86', { line: 0 }); c.restore(); }
      shape(c, 'M0 -60C52 -60 82 -32 82 4C82 42 50 58 0 58C-50 58 -82 42 -82 4C-82 -32 -52 -60 0 -60Z', fur, { ...line, inside: [[oval(-20, -52, 44, 18), light]] });
      const shut = blink(t, 3.8), look = Math.sin(t * 0.7) * 5;
      for (const side of [-1, 1]) {
        if (shut > 0.6) stroke(c, `M${side * 36 - 14} 4q14 10 28 0`, 5, '#fff6ea');
        else { c.fillStyle = '#fff6ea'; c.fill(oval(side * 36, 2, 21, 22 * (1 - shut))); c.fillStyle = '#241a1d'; c.fill(oval(side * 36 + look, 4, 13, 15 * (1 - shut))); c.fillStyle = '#fff'; c.fill(oval(side * 36 + look - 4, -3, 4.5)); }
        c.fillStyle = 'rgba(240,120,120,.4)'; c.fill(oval(side * 58, 26, 11, 7));
      }
      shape(c, 'M-6 22H6L0 29Z', '#e39a94', { line: 0 });
      stroke(c, 'M-10 34q5 6 10 -2q5 8 10 2', 4, '#fff6ea');
    });
  }

  // ---------- 12. Sea Dragon ----------
  function seaDragon(c, w, h, t) {
    c.fillStyle = '#e2f1fd';
    c.fillRect(0, 0, w, h);
    // slow ribbons of colour
    const ribbon = (base, size, phase, color, line) => {
      const p = new Path2D();
      const edge = (i) => h * base + Math.sin((i / 12) * 5.2 + phase + t * 0.14) * h * size;
      p.moveTo(-20, line ? edge(0) : h + 20);
      for (let i = 0; i <= 40; i++) p.lineTo((i / 40) * (w + 40) - 20, edge(i * 0.6));
      if (line) return stroke(c, p, 3, color);
      p.lineTo(w + 20, h + 20);
      c.fillStyle = color;
      c.fill(p);
    };
    ribbon(0.34, 0.16, 0.4, '#cfe7fb'); ribbon(0.36, 0.17, 0.8, '#ffffffcc', true);
    ribbon(0.6, 0.13, 2.1, '#b3d8f6'); ribbon(0.58, 0.14, 2.5, '#ffffffcc', true);
    ribbon(0.86, 0.07, 4, '#94c5ee');
    for (let i = 0; i < 16; i++) {
      const d = STARS[i], k = (d.y + t * (0.015 + d.speed * 5)) % 1.1;
      const b = oval(d.x * w + Math.sin(t + d.phase) * 10, h * (1.05 - k), 5 + d.r * 7);
      c.fillStyle = 'rgba(255,255,255,.4)'; c.fill(b); stroke(c, b, 2.5, '#ffffff');
    }
    const { x, y, s } = stage(w, h);
    at(c, x + 20 * s, y + 10 * s, 0, s * 0.95, () => {
      const skin = '#3f9fe8', dark = '#2873c4', glow = '#9df2f7', coral = '#ff9a86';
      const breath = Math.sin(t * 1.4);
      // coral and a shell on the sea floor
      at(c, 250, 236, Math.sin(t * 0.8) * 0.03, 1, () => { const p = 'M0 0V-90M0 -30Q-44 -40 -44 -84M0 -50Q40 -56 42 -110M42 -84Q66 -90 70 -116'; stroke(c, p, 32); stroke(c, p, 20, coral); });
      shape(c, oval(20, 238, 290, 34), '#fbe9cf', { inside: [['M-300 250C-100 274 140 274 320 240V290H-300Z', '#e6cba6']] });
      at(c, -236, 226, -0.2, 1, () => { shape(c, 'M0 14C-60 10 -72 -40 -44 -62C-30 -82 30 -82 44 -62C72 -40 60 10 0 14Z', '#b8a6ea'); stroke(c, 'M0 10V-70M-6 10L-40 -56M6 10L40 -56M-10 10L-60 -24M10 10L60 -24', 4); });
      // curled tail
      const curl = Math.sin(t * 1.1) * 0.08;
      at(c, 130, 80, curl, 1, () => {
        const tail = 'M-30 40C60 70 130 30 116 -50C106 -110 40 -100 50 -52C56 -30 80 -36 78 -52';
        stroke(c, tail, 60); stroke(c, tail, 48, skin);
        for (const [gx, gy, r] of [[20, 50, 0.1], [66, 36, -0.5], [98, 4, -1.1], [106, -40, -1.7], [84, -76, -2.6]]) at(c, gx, gy, r, 1, () => stroke(c, 'M-7 -10Q4 0 -7 10', 6, glow));
      });
      const leg = (lx, color) => {
        const p = `M${lx - 32} 104C${lx - 30} 150 ${lx - 30} 180 ${lx - 46} 208C${lx - 56} 234 ${lx + 26} 236 ${lx + 28} 210C${lx + 26} 170 ${lx + 40} 140 ${lx + 38} 104`;
        shape(c, `${p}C${lx + 20} 80 ${lx - 20} 80 ${lx - 32} 104Z`, color, { line: 0 });
        stroke(c, p);
      };
      leg(-30, dark); leg(140, dark);
      // body, neck and chest in one shape
      c.save();
      c.translate(0, breath * 2);
      for (const [bx, by, r] of [[40, 10, -0.05], [92, 14, 0.2], [140, 34, 0.6]]) at(c, bx, by, r, 1, () => shape(c, 'M-20 16C-14 -14 0 -34 16 -38C22 -16 22 2 18 16Z', coral, { line: 5 }));
      shape(c, 'M-150 -110C-170 -20 -170 60 -120 110C-70 150 90 146 150 130C196 110 190 40 140 24C80 4 10 26 -30 6C-66 -14 -70 -70 -62 -120Z', skin, {
        inside: [['M-180 -90C-150 -40 -140 60 -90 90C-20 130 90 110 190 90V170H-190Z', dark], ['M-180 -110C-140 -60 -150 40 -104 92L-120 140H-190Z', glow]],
      });
      stroke(c, 'M-150 -50q22 8 30 2M-156 -10q24 8 34 2M-150 34q26 6 38 -2', 5, '#5cc3d8');
      stroke(c, 'M-40 50C-60 20 -10 0 0 34C6 58 -30 64 -28 42', 7, glow);
      stroke(c, 'M124 60q14 10 10 28M144 50q20 14 14 40', 7, glow);
      c.restore();
      leg(-86, skin); leg(100, skin);
      stroke(c, 'M-100 150q14 8 28 0M-102 170q14 8 28 0M88 150q14 8 28 0M86 170q14 8 28 0', 6, glow);
      // wing half open
      at(c, 0, 20, -0.12 + Math.sin(t * 1.2) * 0.08, 1, () => {
        const lift = breath * 6;
        shape(c, `M-24 30C-40 -40 0 -130 70 ${-160 - lift}C120 -150 180 -160 214 ${-140 - lift}C186 -112 176 -88 178 -60C146 -62 124 -44 116 -16C88 -22 60 -6 50 26Z`, '#6fdcf2', { inside: [[`M-24 30C-40 -40 0 -130 70 ${-160 - lift}C120 -150 180 -160 214 -146L210 -124C150 -140 110 -130 76 -132C30 -100 0 -40 4 30Z`, dark]] });
        stroke(c, `M74 -132C70 -80 60 -20 40 22M84 -132C110 -90 116 -50 116 -18M100 -132C140 -110 166 -90 178 -62`, 4, '#2f86c4');
      });
      at(c, -132, -128 + breath * 3, 0.04 + Math.sin(t * 0.8) * 0.06, 1.12, () => {
        dragonHead(c, t, { skin, dark, horn: '#2b57a8', fin: '#ffa9b8', awake: true });
        stroke(c, 'M34 -30q12 8 14 20M20 -40q8 4 12 8', 6, glow);
      });
    });
  }

  // ---------- 13. Frog Pond ----------
  function frogPond(c, w, h, t) {
    const before = INK;
    INK = '#2f4a45';
    const { x, y, s } = stage(w, h);
    const shore = y - 10 * s;
    c.fillStyle = '#dff3ea';
    c.fillRect(0, 0, w, h);
    // hills and soft clouds
    const p = far(w, h);
    for (let i = 0; i < 3; i++) cloud(c, (((i * 0.42 + 0.12 + t * 0.004) % 1.3) - 0.15) * w, h * [0.16, 0.3, 0.1][i], s * [1.3, 0.9, 1][i], '#ffffff', 0.85);
    c.fillStyle = '#c3e6cf';
    c.fill(oval(w * 0.2, shore + h * 0.12, w * 0.42, h * 0.3));
    c.fillStyle = '#aedbbd';
    c.fill(oval(w * 0.85, shore + h * 0.14, w * 0.5, h * 0.27));
    c.fillStyle = '#9fd8de';
    c.fillRect(0, shore, w, h - shore);
    c.fillStyle = '#86c8d2';
    c.fillRect(0, shore + (h - shore) * 0.55, w, h);
    // rain and the rings it makes
    for (let i = 0; i < 46; i++) {
      const d = STARS[i], fall = (d.y + t * (0.35 + d.speed * 40)) % 1;
      stroke(c, `M${d.x * w} ${fall * shore}l-3 ${16 * s + 6}`, 2.5, 'rgba(120,180,200,.55)');
    }
    for (let i = 0; i < 9; i++) {
      const d = STARS[i + 60], k = (t * 0.5 + d.phase) % 1;
      c.globalAlpha = 1 - k;
      stroke(c, oval(d.x * w, shore + (0.12 + d.y * 0.8) * (h - shore), (8 + k * 46) * s, (3 + k * 14) * s), 3, '#ffffff');
      c.globalAlpha = 1;
    }
    const pad = (px, py, size, flower) => at(c, px, py + Math.sin(t * 0.9 + px) * 3, 0, size, () => {
      shape(c, 'M20 0L150 -34C190 20 110 60 0 60C-120 60 -170 30 -170 0C-170 -34 -100 -60 0 -60C60 -60 100 -54 126 -44Z', '#8fcf7e', { inside: [['M-180 14C-80 60 80 50 170 0V80H-180Z', '#6db56a']] });
      if (flower) at(c, -60, -20, 0, 1, () => {
        for (const r of [-1.1, 1.1, -0.55, 0.55, 0]) at(c, 0, 0, r, 1, () => shape(c, 'M0 8C-26 -14 -18 -48 0 -62C18 -48 26 -14 0 8Z', r ? '#ffc4d6' : '#ffdfe9', { line: 5 }));
      });
    });
    pad(p.x, shore + (h - shore) * 0.4, s * 0.8, true);
    if (w >= 760) pad(w * 0.42, shore + (h - shore) * 0.72, s * 0.55, false);
    at(c, x, y, 0, s, () => {
      at(c, 0, 170, 0, 1.45, () => pad(0, 0, 1, false));
      // toadstool umbrella
      const sway = Math.sin(t * 0.9) * 0.05;
      at(c, 120, 150, sway + 0.08, 1, () => {
        shape(c, 'M-15 0C-10 -120 -12 -240 -14 -330H14C14 -240 12 -120 17 0Z', '#fff4e2', { inside: [['M4 -340H30V10H4Z', '#ead4bb']] });
        shape(c, 'M-226 -300C-214 -440 -110 -500 0 -500C110 -500 214 -440 226 -300C150 -270 -150 -270 -226 -300Z', '#ff8f8f', {
          inside: [['M-240 -320C-60 -276 130 -310 180 -470L260 -260H-240Z', '#e06f78'], [oval(-104, -400, 36, 28, -0.4), '#fff4e2'], [oval(10, -446, 32, 22), '#fff4e2'], [oval(8, -346, 28, 21), '#fff4e2'], [oval(122, -386, 28, 32, 0.5), '#fff4e2'], [oval(-176, -318, 20, 15), '#fff4e2']],
        });
        for (let i = 0; i < 4; i++) { const k = (t * 0.7 + i * 0.27) % 1; c.fillStyle = `rgba(110,180,205,${1 - k})`; c.fill(oval([-222, -120, 130, 224][i], -276 + k * k * 210, 6, 9)); }
      });
      // frog
      const puff = Math.sin(t * 1.8);
      const green = '#a8dc7a', dark = '#7fbd5c';
      for (const side of [-1, 1]) {
        shape(c, oval(-30 + side * 96, 116, 48, 40, side * 0.3), green, { inside: [[oval(-30 + side * 96, 146, 60, 28), dark]] });
        shape(c, oval(-30 + side * 92, 156, 52, 16), green);
      }
      shape(c, 'M-120 150C-134 50 -90 10 -30 10C30 10 74 50 60 150C30 172 -90 172 -120 150Z', green, { inside: [['M20 0C50 60 40 120 0 170H90V0Z', dark], [oval(-34, 120, 56, 54 + puff * 2), '#f3fbdc']] });
      at(c, -30, -36 + puff * 2, Math.sin(t * 0.7) * 0.04, 1, () => {
        for (const side of [-1, 1]) shape(c, oval(side * 66, -62, 42), green);
        shape(c, 'M0 -72C84 -72 134 -36 134 12C134 62 80 86 0 86C-80 86 -134 62 -134 12C-134 -36 -84 -72 0 -72Z', green, { inside: [['M-150 46C-40 78 90 56 118 -40L160 100H-150Z', dark]] });
        c.fillStyle = green;
        for (const side of [-1, 1]) c.fill(oval(side * 62, -50, 34, 30));
        const shut = blink(t, 4.4);
        for (const side of [-1, 1]) {
          if (shut > 0.6) stroke(c, `M${side * 66 - 18} -62q18 12 36 0`);
          else { c.fillStyle = '#23342f'; c.fill(oval(side * 66, -64, 23, 25 * (1 - shut))); c.fillStyle = '#fff'; c.fill(oval(side * 66 - 7, -73, 8)); c.fill(oval(side * 66 + 7, -54, 4)); }
          c.fillStyle = 'rgba(255,120,130,.5)'; c.fill(oval(side * 92, 14, 19, 11));
        }
        stroke(c, 'M-46 10Q-22 34 0 16Q22 34 46 10');
      });
      for (const side of [-1, 1]) shape(c, oval(-32 + side * 40, 154, 24, 15), green);
    });
    INK = before;
  }

  // ---------- running a scene on a canvas ----------
  // light: true means the page needs dark text on top.
  // ---------- 14 to 20. Space Crew ----------
  const SUITS = { coral: ['#ff8a7a', '#d9604f'], mint: ['#7fdcc0', '#4fb098'], sunny: ['#ffd66b', '#e0a83c'], grape: ['#b79bff', '#8a6ad6'], sky: ['#7cc4ff', '#4c93d9'], bubblegum: ['#ff9fd0', '#db6fa8'] };
  // What each alien looks like inside its helmet: skin, shadow, spots, and eyes as [x, y, size].
  const ALIENS = {
    captain: ['#7fe3c4', '#54bd9f', '#4aa98e', [[0, -14, 37]]],
    doctor: ['#d3f27a', '#a9cf4c', '#93b93c', [[-52, -6, 21], [0, -30, 21], [52, -6, 21]]],
    chef: ['#c9a2ff', '#a07bdc', '#8d66cc', [[-34, -30, 18], [34, -30, 18], [-60, 6, 11], [60, 6, 11]]],
    gardener: ['#8fdc84', '#62b35e', '#509f4d', [[-52, -12, 28], [52, -12, 28]]],
    inventor: ['#ffb566', '#e08d3f', '#cf7a30', [[-40, -10, 32], [44, -10, 20]]],
    muffin: ['#ffd0ec', '#ec9fcb', '#e38abf', [[-40, -6, 26], [40, -6, 26]]],
  };

  // A tentacle that hangs from 0, 0, gets thinner, and curls at the tip.
  function tentacle(c, t, phase, long, color, shade) {
    const q = Math.sin(t * 1.8 + phase) * 9;
    shape(c, `M-27 0C-27 ${long * 0.5} ${-22 + q} ${long * 0.8} ${-4 + q} ${long}C${10 + q} ${long + 14} ${32 + q} ${long + 6} ${28 + q} ${long - 12}C${16 + q} ${long - 8} ${14 + q} ${long * 0.75} 27 0C27 -30 -27 -30 -27 0Z`, color, { inside: [[`M8 -40C16 ${long * 0.4} ${4 + q} ${long * 0.8} ${2 + q} ${long + 30}H70V-40Z`, shade]] });
    c.fillStyle = 'rgba(255,255,255,.55)';
    for (const [k, r] of [[0.3, 7], [0.54, 5.5], [0.76, 4]]) c.fill(oval(-8 + q * k, long * k, r));
  }

  // A little alien in a space suit. The middle of its helmet is at 0, 0. Its arms are tentacles: angle 0 hangs down, 3 points up.
  function buddy(c, t, suit, { job, left = 0.5, right = 0.5, look = 0, mouth = 'smile', blinkEvery = 4.3, legs = true }) {
    const [color, shade] = SUITS[suit];
    const [skin, skinDark, spots, eyes] = ALIENS[job];
    const arm = (side, angle) => at(c, side * 82, 78, -side * angle, 1, () => { c.scale(-side, 1); tentacle(c, t, side * 1.4, 100, skin, skinDark); });
    if (job === 'captain') shape(c, `M-60 50C-130 90 -150 150 ${-146 + Math.sin(t * 1.4) * 8} 186C-60 172 60 172 ${146 + Math.sin(t * 1.4) * 8} 186C150 150 130 90 60 50Z`, '#ff6b75', { inside: [['M40 50C90 110 100 160 90 220H170V50Z', '#c93f4f']] });
    if (legs) for (const [i, x] of [-66, 62, -24, 22].entries()) at(c, x, 146, 0, 0.82, () => { if (i % 2) c.scale(-1, 1); tentacle(c, t, i * 1.6, 76, skin, skinDark); });
    // antenna with a star on top, unless there is a hat or a flower in the way
    const wag = Math.sin(t * 1.8) * 8;
    if (!['captain', 'chef', 'gardener'].includes(job)) {
      stroke(c, `M0 -110Q4 -140 ${wag} -158`, 8);
      at(c, wag, -172, wag * 0.03, 1, () => shape(c, starPath(24, 0.55), '#ffe07a', { line: 5 }));
    }
    // jelly-bell body
    shape(c, 'M-80 50C-124 104 -126 160 -96 166C-80 180 -60 180 -48 166C-34 182 -14 182 0 166C14 182 34 182 48 166C60 180 80 180 96 166C126 160 124 104 80 50Z', color, { inside: [['M50 40C76 100 50 150 -10 200H140V40Z', shade]] });
    at(c, 0, 136, 0, 1, () => shape(c, starPath(18, 0.55), '#fff4e6', { line: 0 }));
    arm(-1, left);
    arm(1, right);
    // helmet, then the face behind its glass
    shape(c, oval(0, 0, 126, 116), color, { inside: [['M-140 50C-40 110 90 70 118 -50L150 130H-140Z', shade]] });
    const glass = oval(0, 2, 104, 88);
    shape(c, glass, skin, { inside: [['M-120 56C-20 100 76 70 108 -16V110H-120Z', skinDark], [oval(-86, -34, 13, 17), spots], [oval(88, -36, 11, 15), spots], [oval(-92, 26, 8, 11), spots], [oval(-20, 80, 15, 9), spots], [oval(34, 74, 9, 7), spots]] });
    const shut = blink(t, blinkEvery);
    for (const [ex, ey, r] of eyes) {
      if (shut > 0.6) { stroke(c, `M${ex - r * 0.8} ${ey}q${r * 0.8} ${r * 0.6} ${r * 1.6} 0`); continue; }
      const e = oval(ex, ey, r, r * (1 - shut));
      shape(c, e, '#fff', { line: 5 });
      c.save();
      c.clip(e);
      c.fillStyle = INK; c.fill(oval(ex + look * r * 0.022, ey + 2, r * 0.66, r * 0.72));
      c.fillStyle = '#fff'; c.fill(oval(ex + look * r * 0.022 - r * 0.2, ey - r * 0.24, r * 0.25));
      c.restore();
    }
    const mx = look * 0.5;
    if (mouth === 'smile') { shape(c, `M${mx - 19} 34Q${mx} 44 ${mx + 19} 34Q${mx + 14} 62 ${mx} 62Q${mx - 14} 62 ${mx - 19} 34Z`, '#7a2f55', { line: 5, inside: [[oval(mx + 2, 60, 11, 8), '#ff8fb0']] }); shape(c, `M${mx - 9} 39h10l-5 9Z`, '#fff', { line: 0 }); }
    if (mouth === 'oh') shape(c, oval(mx, 50, 11, 13), '#7a2f55', { line: 5 });
    if (mouth === 'worry') stroke(c, `M${mx - 24} 50q8 -12 16 0t16 0t16 0`, 5);
    stroke(c, 'M-84 -30C-76 -50 -62 -64 -44 -70', 10, 'rgba(255,255,255,.85)');
    outfit(c, t, job);
  }

  // Inside the spaceship: a wall with a round window, and a floor.
  function cabin(c, w, h, t, floor, [wall, wallDark, ground, groundDark]) {
    const { s } = stage(w, h), p = far(w, h);
    if (spot && w > h * 0.8) p.x = w * 0.91; // clear of the bigger characters
    p.y = Math.min(p.y, floor - 190 * s);
    c.fillStyle = wall;
    c.fillRect(0, 0, w, h);
    c.fillStyle = wallDark;
    for (let i = -8; i < 9; i++) c.fillRect(w / 2 + i * 330 * s - 5 * s, 0, 10 * s, h);
    c.fillRect(0, floor - 46 * s, w, 46 * s);
    at(c, p.x, p.y, 0, s, () => {
      shape(c, oval(0, 0, 122), '#dfe6f5', { inside: [['M-130 40C-20 110 90 60 110 -40L140 140H-130Z', '#b3bfdc']] });
      shape(c, oval(0, 0, 92), '#1b1f4d');
      for (const [i, sx, sy, r] of [[0, -44, -34, 5], [1, 30, -50, 4], [2, 48, 10, 5], [3, -20, 50, 4], [4, -58, 20, 3]]) {
        c.globalAlpha = 0.65 + 0.35 * Math.sin(t * 1.6 + i);
        c.fillStyle = '#fff'; c.fill(oval(sx, sy, r));
      }
      c.globalAlpha = 1;
      at(c, 6, 10, -0.3, 0.42, () => ringed(c));
    });
    c.fillStyle = ground;
    c.fillRect(0, floor, w, h - floor);
    c.fillStyle = groundDark;
    c.fillRect(0, floor + 130 * s, w, 9 * s);
    c.fillRect(0, floor + 330 * s, w, 9 * s);
    stroke(c, `M0 ${floor}H${w}`, 6 * s);
  }

  // The crew. Each one is a different alien with a job, a suit colour and an outfit.
  const captain = (c, t, o) => buddy(c, t, 'sky', { ...o, job: 'captain' });
  const doctor = (c, t, o) => buddy(c, t, 'mint', { ...o, job: 'doctor' });
  const chef = (c, t, o) => buddy(c, t, 'coral', { ...o, job: 'chef' });
  const gardener = (c, t, o) => buddy(c, t, 'sunny', { ...o, job: 'gardener' });
  const inventor = (c, t, o) => buddy(c, t, 'grape', { ...o, job: 'inventor' });
  const muffin = (c, t, o) => buddy(c, t, 'bubblegum', { ...o, job: 'muffin' });

  function outfit(c, t, job) {
    if (job === 'captain') {
      shape(c, 'M-128 -62C-150 -96 150 -96 128 -62C60 -88 -60 -88 -128 -62Z', '#2f3f86');
      shape(c, 'M-92 -84C-130 -150 -90 -196 -44 -178C-20 -206 24 -206 44 -178C92 -196 130 -150 92 -84C40 -102 -40 -102 -92 -84Z', '#3f55b0', { inside: [['M30 -210C70 -150 60 -110 40 -80H140V-210Z', '#2f3f86']] });
      at(c, 0, -138, 0, 1, () => shape(c, starPath(27, 0.55), '#ffd97a', { line: 5 }));
      at(c, 84, -150, 0.3 + Math.sin(t * 1.6) * 0.08, 1, () => shape(c, 'M0 0C-14 -50 20 -92 66 -84C76 -50 50 -8 0 0Z', '#ff9fd0', { inside: [['M0 0L60 -78L76 -84L60 0Z', '#db6fa8']] }));
    }
    if (job === 'doctor') {
      shape(c, 'M-128 -34C-60 -96 60 -110 118 -56L108 -82C60 -132 -70 -124 -122 -62Z', '#fff');
      at(c, 82, -84, 0.6, 1, () => { shape(c, 'M-34 -13H34C46 -13 46 13 34 13H-34C-46 13 -46 -13 -34 -13Z', '#ffd9b0', { line: 5 }); stroke(c, 'M-10 -6v12M0 -6v12M10 -6v12', 3.5, '#c98d52'); });
      shape(c, 'M0 162C-38 138 -24 110 0 126C24 110 38 138 0 162Z', '#ff7f9f', { line: 5 });
    }
    if (job === 'chef') {
      const puff = Math.sin(t * 1.6) * 4;
      shape(c, `M-70 -92C-140 -120 -112 -196 -58 -180C-40 ${-226 - puff} 40 ${-226 - puff} 58 -180C112 -196 140 -120 70 -92Z`, '#fff', { inside: [['M50 -230C70 -160 60 -120 40 -80H140V-230Z', '#dcdff0']] });
      shape(c, 'M-76 -118C-30 -132 30 -132 76 -118V-82C30 -98 -30 -98 -76 -82Z', '#fff');
      shape(c, 'M-50 100H50L58 160C30 176 -30 176 -58 160Z', '#fff', { line: 5 });
      stroke(c, 'M-20 128H20V148H-20Z', 5, '#dcdff0');
      c.fillStyle = 'rgba(255,255,255,.9)'; c.fill(oval(-66, 44, 15, 10)); c.fill(oval(76, -40, 12, 9)); c.fill(oval(58, 54, 9, 7));
    }
    if (job === 'gardener') at(c, 0, -112, Math.sin(t * 1.4) * 0.08, 1, () => {
      stroke(c, 'M0 0Q-8 -34 0 -60', 10, INK); stroke(c, 'M0 0Q-8 -34 0 -60', 4, '#5fb878');
      shape(c, 'M-3 -18C-30 -52 -64 -42 -70 -28C-52 -8 -24 -4 -3 -18Z', '#8edc9a', { line: 5 });
      for (let i = 0; i < 6; i++) shape(c, oval(Math.cos(i * TAU / 6) * 30, -84 + Math.sin(i * TAU / 6) * 30, 21), '#ff9fd0', { line: 5 });
      shape(c, oval(0, -84, 19), '#fff4e6', { line: 5 });
    });
    if (job === 'inventor') {
      stroke(c, 'M-116 -48C-80 -106 80 -106 116 -48', 24); stroke(c, 'M-116 -48C-80 -106 80 -106 116 -48', 13, '#8a5a44');
      for (const side of [-1, 1]) { shape(c, oval(side * 40, -96, 34, 28), '#e0a83c'); shape(c, oval(side * 40, -96, 21, 16), '#a8ecff', { line: 5 }); stroke(c, `M${side * 40 - 9} -100l9 -6`, 5, '#fff'); }
      shape(c, 'M-94 116C-40 132 40 132 94 116V142C40 158 -40 158 -94 142Z', '#8a5a44', { line: 5 });
      shape(c, oval(0, 142, 15, 13), '#ffd97a', { line: 4 });
    }
    if (job === 'muffin') at(c, -74, -92, -0.45 + Math.sin(t * 1.6) * 0.05, 1, () => {
      shape(c, 'M0 0C-30 -44 -74 -36 -70 0C-74 36 -30 44 0 0Z', '#fff4e6'); shape(c, 'M0 0C30 -44 74 -36 70 0C74 36 30 44 0 0Z', '#fff4e6');
      shape(c, oval(0, 0, 17, 19), '#ffd97a', { line: 5 });
    });
  }

  function smoke(c, t, x, y, color) {
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.25 + i / 3) % 1;
      c.globalAlpha = Math.sin(k * Math.PI) * 0.75;
      c.fillStyle = color;
      c.fill(oval(x + Math.sin(i * 2.4) * 16 + k * 14, y - k * 110, 12 + k * 22));
    }
    c.globalAlpha = 1;
  }

  function spaceCrew(c, w, h, t) {
    sky(c, w, h, t, '#2b2a6b', '#0a0922');
    const { x, y, s } = stage(w, h);
    const p = far(w, h);
    if (spot && w > h * 0.8) p.x = w * 0.92;
    at(c, p.x, p.y + Math.sin(t * 0.4) * 6, -0.3, s, () => ringed(c));
    at(c, x, y - 80 * s, 0, s, () => {
      const drift = (i) => Math.sin(t * 0.8 + i) * 12;
      at(c, -308, 80 + drift(4), -0.16, 0.6, () => inventor(c, t, { look: 8, left: 2.2, right: 0.6, blinkEvery: 3.9 }));
      at(c, 308, 80 + drift(5), 0.16, 0.6, () => gardener(c, t, { look: -8, left: 0.6, right: 2.3 + Math.sin(t * 2.4) * 0.2 }));
      at(c, -180, 50 + drift(1), -0.08, 0.78, () => doctor(c, t, { left: 2.4 + Math.sin(t * 2.4 + 1) * 0.2, right: 0.5, look: 6, blinkEvery: 4.5 }));
      at(c, 180, 50 + drift(3), 0.08, 0.78, () => chef(c, t, { left: 0.5, right: 1.4, look: -6 }));
      at(c, 0, drift(0), Math.sin(t * 0.5) * 0.03, 1, () => captain(c, t, { left: 1.0, right: 1.0, blinkEvery: 3.9 }));
      at(c, 104, 206 + drift(2), 0.1, 0.5, () => muffin(c, t, { left: 0.8, right: 2.5, look: 6 }));
    });
  }

  // Muffin looks sweet, but the torch shows a very different shadow.
  function blackout(c, w, h, t) {
    const { x, y, s } = stage(w, h);
    const floor = y + 90 * s;
    cabin(c, w, h, t, floor, ['#1e2350', '#181c42', '#2a2f62', '#222754']);
    at(c, x, y - 70 * s, 0, s, () => {
      c.fillStyle = '#f7e3a0';
      c.fill(oval(130, -40, 285, 270));
      c.fillStyle = '#fff0c2';
      c.fill(oval(130, -40, 236, 222));
      // fluffy shadow monster
      const grow = 1 + Math.sin(t * 0.9) * 0.03;
      at(c, 146, -4, Math.sin(t * 0.6) * 0.03, grow, () => {
        c.fillStyle = '#3a2768';
        for (const side of [-1, 1]) { c.fill(oval(side * 112, -208, 44, 62, side * 0.5)); c.fill(oval(side * 176, 20, 58, 40, side * -0.7)); }
        for (let i = 0; i < 18; i++) c.fill(oval(Math.cos(i * TAU / 18) * 138, -60 + Math.sin(i * TAU / 18) * 142, 42));
        c.fill(oval(0, -60, 150, 156)); c.fill(oval(0, 90, 130, 80));
        const shut = blink(t, 3.9);
        for (const [ex, ey, r] of [[-74, -150, 27], [74, -150, 27], [0, -186, 16]]) {
          c.fillStyle = '#b6ff8a'; c.fill(oval(ex, ey, r, r * (1 - shut * 0.9)));
          c.fillStyle = '#3a2768'; c.fill(oval(ex, ey, r * 0.32, r * 0.7 * (1 - shut)));
        }
      });
      // the torch beam
      c.fillStyle = 'rgba(255,240,180,.22)';
      c.fill(new Path2D('M-112 96L110 -290C330 -250 420 -60 330 150Z'));
      c.fillStyle = 'rgba(8,8,30,.45)'; c.fill(oval(-210, 212, 120, 20)); c.fill(oval(140, 212, 120, 20));
      at(c, 140, 26, Math.sin(t * 1.1) * 0.03, 0.88, () => {
        muffin(c, t, { look: -10, left: 1.5, right: 0.4 });
        at(c, -176, 74, -0.1, 1, () => { stroke(c, 'M0 0V70', 9); shape(c, oval(0, -26, 34), '#ff8a7a'); stroke(c, 'M0 -26C-14 -40 18 -46 18 -24C18 0 -24 0 -22 -28', 5, '#fff'); });
      });
      at(c, -210 + Math.sin(t * 12) * 1.5, 16, -0.05, 0.88, () => {
        captain(c, t, { look: 18, mouth: 'worry', left: 0.8, right: 1.6, blinkEvery: 4.5 });
        at(c, 150, 82, -0.35, 1, () => { shape(c, 'M-34 -15H24V15H-34Z', '#7d8fb3', { line: 5 }); shape(c, 'M24 -26H48V26H24Z', '#ffd97a', { line: 5 }); });
      });
    });
  }

  function gardenDome(c, w, h, t) {
    sky(c, w, h, t, '#2a3f7d', '#0a1030');
    const { x, y, s } = stage(w, h);
    const p = far(w, h);
    if (spot && w > h * 0.8) p.x = w * 0.92;
    at(c, p.x, p.y + Math.sin(t * 0.4) * 6, -0.15, s, () => smallPlanet(c, t));
    at(c, x, y - 60 * s + Math.sin(t * 0.7) * 8 * s, 0, s, () => {
      const dome = new Path2D('M-340 200C-370 -110 -200 -290 0 -290C200 -290 370 -110 340 200Z');
      c.fillStyle = '#5fb7a3'; c.fill(dome);
      c.save(); c.clip(dome);
      c.fillStyle = '#7fd0b6'; c.fill(oval(-60, -120, 300, 230));
      c.restore();
      // giant happy plant
      const lean = Math.sin(t * 0.9) * 10;
      const stem = `M150 190C130 90 190 20 ${150 + lean} -70`;
      stroke(c, stem, 34); stroke(c, stem, 21, '#5fb878');
      shape(c, 'M150 120C190 60 270 70 290 106C250 146 190 150 150 120Z', '#8edc9a');
      shape(c, 'M158 70C110 30 62 50 54 76C84 104 130 104 158 70Z', '#8edc9a');
      at(c, 150 + lean, -112, lean * 0.012, 1, () => {
        for (let i = 0; i < 10; i++) at(c, 0, 0, i * TAU / 10, 1, () => shape(c, oval(0, -82, 28, 44), i % 2 ? '#ffb86b' : '#ffd66b'));
        shape(c, oval(0, 0, 66), '#a8684a', { inside: [['M-70 24C-10 50 40 30 60 -30V80H-70Z', '#8a5038']] });
        const shut = blink(t, 3.9);
        for (const side of [-1, 1]) { c.fillStyle = INK; c.fill(oval(side * 24, -8, 9, 13 * (1 - shut) + 1)); c.fillStyle = 'rgba(255,130,130,.6)'; c.fill(oval(side * 40, 12, 10, 7)); }
        stroke(c, 'M-14 14q14 16 28 0', 5);
      });
      shape(c, 'M-344 180C-200 150 200 150 344 180V232C200 262 -200 262 -344 232Z', '#8a5a44', { inside: [['M-350 214C-150 250 150 250 350 214V270H-350Z', '#6b4334']] });
      for (const [fx, color] of [[-290, '#ff9fd0'], [-40, '#ff8a7a'], [40, '#b79bff'], [286, '#ff9fd0']]) { stroke(c, `M${fx} 176v-26`, 7); shape(c, oval(fx, 138, 16), color, { line: 5 }); c.fillStyle = '#fff4e6'; c.fill(oval(fx, 138, 5)); }
      at(c, -150, 0, 0.03, 0.88, () => {
        gardener(c, t, { look: 18, left: 0.4, right: 1.5 + Math.sin(t * 1.4) * 0.08 });
        at(c, 178, 62, 0.35 + Math.sin(t * 1.4) * 0.08, 1, () => {
          stroke(c, 'M-34 -20C-80 -40 -80 44 -34 30', 12);
          shape(c, 'M32 10L92 -30L102 -14L36 40Z', '#4c93d9'); shape(c, 'M-40 -34H40V44H-40Z', '#7cc4ff', { inside: [['M14 -40H50V50H14Z', '#4c93d9']] });
        });
      });
      for (let i = 0; i < 5; i++) {
        const k = (t * 0.75 + i / 5) % 1;
        c.globalAlpha = 1 - k * 0.6; c.fillStyle = '#a8ecff';
        c.fill(oval(92 + k * 28 + (i % 3) * 9, 58 + k * 96, 6, 9));
      }
      c.globalAlpha = 1;
      stroke(c, dome, 7, '#d8f6ff');
      stroke(c, 'M-282 -20C-268 -120 -210 -200 -140 -236', 16, 'rgba(255,255,255,.7)');
      shape(c, 'M-364 196H364C380 196 380 236 364 236H-364C-380 236 -380 196 -364 196Z', '#dfe6f5', { inside: [['M-380 218H380V250H-380Z', '#b3bfdc']] });
    });
  }

  function robotTrouble(c, w, h, t) {
    const { x, y, s } = stage(w, h);
    const floor = y + 90 * s;
    cabin(c, w, h, t, floor, ['#7a4f86', '#6a4376', '#d3a6cf', '#bd8fba']);
    at(c, x, y - 70 * s, 0, s, () => {
      c.fillStyle = 'rgba(50,20,60,.28)'; c.fill(oval(-140, 214, 125, 22)); c.fill(oval(160, 214, 150, 24));
      const shake = Math.sin(t * 12) * 2, boing = Math.sin(t * 2.4) * 12;
      at(c, 160 + shake, 0, 0, 1, () => {
        for (const side of [-1, 1]) shape(c, `M${side * 50 - 30} 168H${side * 50 + 30}V210H${side * 50 - 30}Z`, '#64769b');
        shape(c, 'M-96 56C-96 40 -84 34 -70 34H70C84 34 96 40 96 56V160C96 176 84 182 70 182H-70C-84 182 -96 176 -96 160Z', '#8fd0d8', { inside: [['M50 20H120V200H-100V150C-20 160 50 140 50 20Z', '#6aabb8']] });
        shape(c, 'M-46 70H46V140H-46Z', '#2a2f55', { line: 5 });
        stroke(c, 'M-34 106H-14L-4 84L10 128L20 106H34', 6, '#b6ff8a');
        // the head has popped up on a spring
        stroke(c, `M0 34L-24 ${20 + boing * 0.2}L24 ${4 + boing * 0.4}L-24 ${-12 + boing * 0.6}L24 ${-28 + boing * 0.8}L0 ${-44 + boing}`, 9);
        at(c, 0, -104 + boing, 0.16 + boing * 0.006, 1, () => {
          stroke(c, 'M0 -60V-88', 8); shape(c, oval(0, -98, 14), '#ff8a7a', { line: 5 });
          shape(c, 'M-86 -40C-86 -56 -76 -62 -64 -62H64C76 -62 86 -56 86 -40V40C86 56 76 62 64 62H-64C-76 62 -86 56 -86 40Z', '#dfe6f5', { inside: [['M50 -70H100V70H-90V44C0 50 50 20 50 -70Z', '#b3bfdc']] });
          shape(c, oval(-36, -8, 25), '#fff', { line: 5 }); c.fillStyle = INK; c.fill(oval(-36 + Math.sin(t * 2.4) * 8, -8, 10));
          stroke(c, 'M20 -24L52 8M52 -24L20 8', 8);
          stroke(c, 'M-28 36l12 -8l14 10l14 -10l14 8', 6);
        });
        stroke(c, 'M-94 72C-130 80 -128 118 -118 134', 22); stroke(c, 'M-94 72C-130 80 -128 118 -118 134', 11, '#64769b');
        stroke(c, 'M94 78C108 74 112 86 122 82', 9, '#ff8a7a');
      });
      // one arm fell off
      stroke(c, 'M262 204L310 186', 24); stroke(c, 'M262 204L310 186', 12, '#64769b');
      shape(c, 'M306 170C330 160 346 176 338 190L322 184L326 204C308 208 298 188 306 170Z', '#dfe6f5', { line: 5 });
      for (const [bx, by] of [[30, 226], [70, 204], [236, 232]]) { shape(c, oval(bx, by, 12, 9), '#ffd97a', { line: 4 }); c.fillStyle = INK; c.fill(oval(bx, by, 4, 3)); }
      smoke(c, t, 206, -170, '#e9dcf2');
      at(c, -140, 0, 0.02, 1, () => {
        inventor(c, t, { look: 18, mouth: 'oh', left: 2.5 + Math.sin(t * 2.4) * 0.15, right: 0.9 });
        at(c, 156, 128, 0.6, 1, () => shape(c, 'M-12 -6V-52C-34 -66 -34 -92 -16 -102V-78H16V-102C34 -92 34 -66 12 -52V-6Z', '#dfe6f5', { line: 5 }));
      });
    });
  }

  function kitchenDisaster(c, w, h, t) {
    const { x, y, s } = stage(w, h);
    const floor = y + 90 * s;
    cabin(c, w, h, t, floor, ['#ffcf9e', '#f5bb84', '#e39a7c', '#d18668']);
    at(c, x, y - 70 * s, 0, s, () => {
      c.fillStyle = 'rgba(120,50,40,.25)'; c.fill(oval(-150, 214, 125, 22)); c.fill(oval(150, 214, 170, 22));
      c.fillStyle = '#fff'; // spilled flour
      for (const [fx, fy, r] of [[-20, 214, 52], [30, 226, 34], [-66, 230, 26], [-292, 226, 30]]) c.fill(oval(fx, fy, r, r * 0.34));
      // table with a very wobbly cake
      for (const lx of [40, 256]) shape(c, `M${lx - 14} 118H${lx + 14}V208H${lx - 14}Z`, '#a8684a');
      shape(c, 'M4 96H296C308 96 308 126 296 126H4C-8 126 -8 96 4 96Z', '#c98560');
      const lean = 0.07 + Math.sin(t * 1.6) * 0.06;
      at(c, 150, 96, 0, 1, () => {
        const tier = (rw, rh, cake, cakeDark, icing) => {
          shape(c, `M${-rw} ${-rh}H${rw}V0C${rw * 0.5} 12 ${-rw * 0.5} 12 ${-rw} 0Z`, cake, { inside: [[`M${rw * 0.45} ${-rh - 10}H${rw + 10}V20H${rw * 0.45}Z`, cakeDark]] });
          shape(c, `M${-rw - 6} ${-rh}C${-rw - 6} ${-rh - 22} ${rw + 6} ${-rh - 22} ${rw + 6} ${-rh}C${rw + 6} ${-rh + 30} ${rw * 0.6} ${-rh + 30} ${rw * 0.55} ${-rh + 12}C${rw * 0.5} ${-rh + 40} ${rw * 0.1} ${-rh + 40} ${rw * 0.05} ${-rh + 14}C0 ${-rh + 34} ${-rw * 0.4} ${-rh + 34} ${-rw * 0.45} ${-rh + 12}C${-rw * 0.5} ${-rh + 42} ${-rw - 6} ${-rh + 36} ${-rw - 6} ${-rh}Z`, icing);
        };
        at(c, 0, 0, lean * 0.3, 1, () => {
          tier(112, 74, '#e8b377', '#c98d52', '#ff9fd0');
          at(c, 4, -80, lean, 1, () => {
            tier(82, 66, '#fff4e6', '#e3c9c4', '#8fe3cf');
            at(c, 6, -72, lean * 1.6, 1, () => {
              tier(54, 56, '#e8b377', '#c98d52', '#ffe07a');
              at(c, 4, -76, lean * 2, 1, () => { shape(c, 'M0 22C-34 2 -28 -28 0 -22C28 -28 34 2 0 22Z', '#ff6b75'); shape(c, 'M-16 -22L0 -38L16 -22Z', '#5fb878', { line: 5 }); });
            });
          });
        });
      });
      at(c, -150, 0, -0.03 + Math.sin(t * 1.6) * 0.03, 1, () => {
        chef(c, t, { look: 18, mouth: 'oh', left: 2.4 + Math.sin(t * 3.1) * 0.15, right: 1.5 });
        at(c, -178, -44, -0.5, 1, () => { stroke(c, 'M0 40V-14', 10); shape(c, oval(0, -36, 24, 32), '#c98560', { line: 5 }); });
      });
      for (let i = 0; i < 6; i++) {
        c.globalAlpha = 0.5 + 0.4 * Math.sin(t * 1.2 + i * 1.7);
        c.fillStyle = '#fff';
        c.fill(oval(-280 + i * 74, -130 + ((i * 53) % 120) + Math.sin(t * 0.8 + i) * 14, 7 + (i % 3) * 3));
      }
      c.globalAlpha = 1;
    });
  }

  function rocketRide(c, w, h, t) {
    sky(c, w, h, t, '#6b2a55', '#1c0a22');
    const { x, y, s } = stage(w, h);
    const p = far(w, h);
    at(c, p.x, p.y + Math.sin(t * 0.4) * 6, -0.15, s * 1.1, () => smallPlanet(c, t));
    at(c, x, y + Math.sin(t * 1.1) * 12 * s, -0.12 + Math.sin(t * 0.7) * 0.04, s, () => {
      for (let i = 0; i < 4; i++) {
        const k = (t * 0.5 + i / 4) % 1;
        c.globalAlpha = (1 - k) * 0.8;
        shape(c, oval(-300 - k * 160, 90 + Math.sin(i * 2) * 18, 22 + k * 34), '#ffe3ef', { line: 0 });
      }
      c.globalAlpha = 1;
      const flame = Math.sin(t * 9) * 16;
      shape(c, `M-220 44C-280 40 -300 70 ${-350 - flame} 92C-300 112 -280 142 -220 138Z`, '#ff9a4d');
      shape(c, `M-220 66C-256 66 -270 80 ${-292 - flame * 0.6} 92C-270 104 -256 118 -220 116Z`, '#ffe07a', { line: 0 });
      shape(c, 'M-150 30L-236 -50C-250 -60 -262 -40 -254 -20L-214 60Z', '#ff8a7a');
      const flap = Math.sin(t * 3.1) * 14;
      shape(c, `M-20 -40C-110 -60 -160 ${-20 + flap} -236 ${-60 + flap}C-226 ${0 + flap} -190 ${40 + flap} -60 40Z`, '#ff6b75', { inside: [[`M-240 ${-20 + flap}C-150 ${30 + flap} -100 0 -10 0V60H-240Z`, '#c93f4f']] });
      at(c, -10, -100, 0.1 + Math.sin(t * 1.1) * 0.03, 0.95, () => captain(c, t, { left: 1.0, right: 2.1 + Math.sin(t * 2.4) * 0.15, look: 14, legs: false }));
      shape(c, 'M-226 30C-120 4 110 -2 200 34C260 56 300 78 316 92C300 108 260 130 200 150C110 184 -120 180 -226 154Z', '#fff4e6', {
        inside: [['M-240 120C-60 150 180 130 330 80V200H-240Z', '#e3c9c4'], ['M190 0H340V200H190C216 130 216 70 190 0Z', '#ff8a7a']],
      });
      shape(c, oval(110, 92, 36), '#7cc4ff', { inside: [['M60 104C100 130 140 110 150 70V150H60Z', '#4c93d9']] });
      shape(c, 'M-190 110L-256 196C-262 212 -240 220 -222 214L-90 150Z', '#ff8a7a');
    });
  }

  function moonCamp(c, w, h, t) {
    sky(c, w, h, t, '#26356e', '#080c22');
    const { x, y, s } = stage(w, h);
    const p = far(w, h);
    if (spot && w > h * 0.8) p.x = w * 0.92;
    at(c, p.x, p.y + Math.sin(t * 0.4) * 6, -0.3, s, () => ringed(c));
    const ground = y + 60 * s;
    const hill = new Path2D(`M0 ${ground + 30 * s}Q${x} ${ground - 60 * s} ${w} ${ground + 30 * s}V${h}H0Z`);
    c.fillStyle = '#c9cfe8'; c.fill(hill); stroke(c, `M0 ${ground + 30 * s}Q${x} ${ground - 60 * s} ${w} ${ground + 30 * s}`, 6 * s);
    c.fillStyle = '#aab2d4';
    for (const [dx, dy, r] of [[-420, 150, 60], [330, 190, 74], [-150, 250, 50], [120, 330, 90], [-520, 330, 80], [560, 120, 46]]) c.fill(oval(x + dx * s, y + dy * s, r * s, r * 0.32 * s));
    at(c, x, y - 60 * s, 0, s, () => {
      shape(c, 'M-20 -170L-236 178H196Z', '#ff9a7a', { inside: [['M-20 -170L196 178H90Z', '#d9705a'], ['M-20 -170L-150 178H-184L-30 -170Z', '#ffd6a8']] });
      shape(c, 'M-20 -80L-84 178H44Z', '#4a2a4a');
      stroke(c, 'M-20 -170V-206', 7); shape(c, 'M-20 -206L34 -190L-20 -172Z', '#ffe07a', { line: 5 });
      c.fillStyle = 'rgba(255,200,110,.28)'; c.fill(oval(0, 160, 210, 110));
      at(c, -190, 36, -0.02, 0.86, () => doctor(c, t, { look: 16, left: 0.4, right: 1.35, blinkEvery: 3.9 }));
      at(c, 196, 36, 0.02, 0.86, () => muffin(c, t, { look: -16, left: 1.35, right: 0.4 }));
      // campfire and marshmallows
      stroke(c, 'M-52 208L52 186M-52 186L52 208', 26); stroke(c, 'M-52 208L52 186M-52 186L52 208', 15, '#a8684a');
      const f = Math.sin(t * 7) * 8;
      shape(c, `M0 194C-62 190 -50 130 -22 116C-20 134 -8 130 ${f * 0.5} ${74 + f}C10 106 26 118 28 104C58 136 60 190 0 194Z`, '#ff9a4d');
      shape(c, `M0 190C-32 188 -26 154 -8 ${142 - f}C2 152 28 160 0 190Z`, '#ffe07a', { line: 0 });
      const turn = Math.sin(t * 1.4) * 5;
      for (const side of [-1, 1]) {
        stroke(c, `M${side * 104} 104L${side * 34} ${76 + turn * side}`, 7);
        at(c, side * 34, 76 + turn * side, side * 0.4, 1, () => shape(c, 'M-20 -17H20C26 -17 26 17 20 17H-20C-26 17 -26 -17 -20 -17Z', '#fff', { line: 5, inside: [['M-30 6H30V20H-30Z', '#e8b377']] }));
      }
      // Muffin's shadow is still a little suspicious
      at(c, 300, 214, 0, 1, () => {
        c.fillStyle = '#6a659c';
        for (const [sx, sy, rx, ry] of [[0, 0, 86, 24], [-60, -12, 24, 14], [-26, -18, 26, 14], [14, -20, 26, 14], [54, -14, 26, 14], [-34, -34, 11, 14], [34, -36, 11, 14]]) c.fill(oval(sx, sy, rx, ry));
        c.fillStyle = '#b6ff8a'; const shut = blink(t, 3.9);
        for (const side of [-1, 1]) c.fill(oval(side * 20, -10, 8, 8 * (1 - shut) + 0.5));
      });
    });
  }

  // ---------- 21 to 23. More animal friends ----------
  // A round sitting animal. The middle of its face is at 0, 0.
  function critter(c, t, { fur, shade, light, ears, beak, asleep, every = 4.3 }) {
    shape(c, 'M-84 60C-130 120 -120 210 0 210C120 210 130 120 84 60Z', fur, { inside: [['M50 40C90 120 60 190 -30 220H140V40Z', shade], [oval(0, 150, 62, 62), light]] });
    for (const side of [-1, 1]) {
      shape(c, oval(side * 48, 206, 36, 20), beak ? '#ffb14d' : fur);
      if (ears) at(c, side * 60, -74, side * (0.16 + Math.sin(t * 1.6) * 0.05), 1, () => { shape(c, ears, fur); at(c, 0, -6, 0, 0.56, () => shape(c, ears, light, { line: 0 })); });
      at(c, side * 92, 92, -side * (0.35 + Math.sin(t * 1.6) * 0.1), 1, () => shape(c, oval(0, 34, 24, 46), fur));
    }
    shape(c, oval(0, 0, 122, 106), fur, { inside: [['M-140 46C-40 100 90 60 114 -44L150 120H-140Z', shade], [oval(-42, 22, 54, 58), light], [oval(42, 22, 54, 58), light]] });
    const shut = asleep ? 1 : blink(t, every);
    for (const side of [-1, 1]) {
      if (shut > 0.6) stroke(c, `M${side * 46 - 17} 4q17 13 34 0`);
      else { c.fillStyle = INK; c.fill(oval(side * 46, 2, 16, 21 * (1 - shut))); c.fillStyle = '#fff'; c.fill(oval(side * 46 - 5, -6, 6, 7 * (1 - shut))); }
      c.fillStyle = 'rgba(255,100,130,.5)'; c.fill(oval(side * 74, 32, 15, 9));
    }
    if (beak) shape(c, 'M-20 20Q0 8 20 20Q12 42 0 44Q-12 42 -20 20Z', '#ffb14d', { line: 5 });
    else { shape(c, oval(0, 22, 10, 7), INK, { line: 0 }); stroke(c, 'M-16 36Q-8 46 0 36Q8 46 16 36', 5); }
  }

  function penguinFloat(c, w, h, t) {
    sky(c, w, h, t, '#2a5f8f', '#0b1d3f');
    const { x, y, s } = stage(w, h);
    const sea = y + 130 * s;
    c.fillStyle = '#2f86b8'; c.fillRect(0, sea, w, h - sea);
    c.fillStyle = '#2674a3'; c.fillRect(0, sea + 130 * s, w, h);
    at(c, x, y - 60 * s + Math.sin(t * 0.8) * 8 * s, Math.sin(t * 0.8) * 0.03, s, () => {
      shape(c, 'M-250 190L-200 164H190L256 196L210 266L60 290L-170 272Z', '#f2fbff', { inside: [['M-260 222H270V300H-260Z', '#b9dff0']] });
      critter(c, t, { fur: '#4a5b8f', shade: '#364575', light: '#fdfaf2', beak: true });
      shape(c, 'M-92 70C-40 104 40 104 92 70V104C40 138 -40 138 -92 104Z', '#ff7a8a');
      shape(c, 'M44 104L84 98L96 182L54 188Z', '#ff7a8a', { inside: [['M40 160H110V174H40Z', '#fff']] });
    });
  }

  function bunnyCloud(c, w, h, t) {
    sky(c, w, h, t, '#6a4a9c', '#1b1440');
    const { x, y, s } = stage(w, h);
    at(c, x, y - 30 * s + Math.sin(t * 0.8) * 12 * s, 0, s, () => {
      critter(c, t, { fur: '#fff', shade: '#d9d3f0', light: '#ffe3ef', ears: 'M-26 20C-46 -60 -34 -140 0 -140C34 -140 46 -60 26 20Z', asleep: true });
      shape(c, 'M-250 230C-300 230 -310 160 -250 150C-244 100 -170 90 -140 126C-110 84 -30 90 -10 132C20 92 110 92 130 134C170 100 240 118 240 158C300 164 300 230 250 230Z', '#ffd9ec', { inside: [['M-310 196H310V240H-310Z', '#eab4d6']] });
    });
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.25 + i / 3) % 1;
      c.globalAlpha = Math.sin(k * Math.PI);
      at(c, x + (130 + k * 60) * s, y - (110 + k * 150) * s, 0.1, s * (0.6 + k * 0.6), () => stroke(c, 'M-18 -18H18L-18 18H18', 9, '#fff'));
      c.globalAlpha = 1;
    }
  }

  function foxLeaves(c, w, h, t) {
    const { x, y, s } = stage(w, h);
    c.fillStyle = '#ffe2b0'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffcf8c'; for (let i = -4; i < 5; i++) c.fill(oval(x + i * 300 * s, y + 150 * s, 220 * s, 260 * s));
    c.fillStyle = '#e59a5c'; c.fillRect(0, y + 130 * s, w, h);
    const leaf = 'M0 -34C30 -20 30 14 0 34C-30 14 -30 -20 0 -34Z', colors = ['#e8604c', '#ffb14d', '#c9483f', '#f7d154'];
    at(c, x, y - 60 * s, 0, s, () => {
      at(c, 100, 150, Math.sin(t * 1.4) * 0.08, 1, () => shape(c, 'M0 40C90 60 190 0 170 -100C120 -110 70 -60 0 0Z', '#ff9a4d', { inside: [['M110 -120H200V-40L120 -50Z', '#fff4e6']] }));
      critter(c, t, { fur: '#ff9a4d', shade: '#dd7433', light: '#fff4e6', ears: 'M-44 30L-16 -74Q0 -84 14 -66L44 30Z', every: 3.9 });
      for (let i = 0; i < 15; i++) at(c, -250 + i * 36, 214 + (i % 3) * 14, i * 1.3, 1, () => shape(c, leaf, colors[i % 4], { line: 5 }));
    });
    for (let i = 0; i < 9; i++) {
      const k = (t * 0.13 + i * 0.37) % 1;
      at(c, w * ((i * 0.23 + 0.06) % 1) + Math.sin(t * 0.8 + i) * 22, k * (h + 100) - 50, i + Math.sin(t * 1.2 + i) * 0.6, s * 0.8, () => shape(c, leaf, colors[i % 4], { line: 5 }));
    }
  }

  const list = [
    { id: 'box-drifter', name: 'Box Drifter', draw: boxDrifter, google: { x: 0.50, y: 0.53, zoom: 1.5 } },
    { id: 'moon-nap', name: 'Moon Nap', draw: moonNap, google: { x: 0.50, y: 0.53, zoom: 1.9 } },
    { id: 'pocket-planet', name: 'Pocket Planet', draw: pocketPlanet, google: { x: 0.50, y: 0.53, zoom: 1.9 } },
    { id: 'dragon-flight', name: 'Dragon Flight', draw: dragonFlight, google: { x: 0.50, y: 0.53, zoom: 1.9 } },
    { id: 'star-fishing', name: 'Star Fishing', draw: starFishing, google: { x: 0.45, y: 0.53, zoom: 1.6 } },
    { id: 'teacup-saucer', name: 'Teacup Saucer', draw: teacupSaucer, google: { x: 0.50, y: 0.53, zoom: 1.8 } },
    { id: 'jelly-drift', name: 'Jelly Drift', draw: jellyDrift, google: { x: 0.50, y: 0.53, zoom: 1.6 } },
    { id: 'sky-whale', name: 'Sky Whale', draw: skyWhale, google: { x: 0.50, y: 0.53, zoom: 1.75 } },
    { id: 'balloon-bear', name: 'Balloon Bear', draw: balloonBear, google: { x: 0.50, y: 0.53, zoom: 1.9 } },
    { id: 'donut-float', name: 'Donut Float', draw: donutFloat, google: { x: 0.50, y: 0.53, zoom: 1.6 } },
    { id: 'cozy-desk', name: 'Cozy Desk', draw: cozyDesk, light: true, google: { x: 0.50, y: 0.53, zoom: 1.9 } },
    { id: 'sea-dragon', name: 'Sea Dragon', draw: seaDragon, light: true, google: { x: 0.50, y: 0.53, zoom: 1.9 } },
    { id: 'frog-pond', name: 'Frog Pond', draw: frogPond, light: true, google: { x: 0.50, y: 0.53, zoom: 1.6 } },
    { id: 'space-crew', name: 'Space Crew', draw: spaceCrew, google: { x: 0.50, y: 0.53, zoom: 1.35 } },
    { id: 'blackout', name: 'Blackout', draw: blackout, google: { x: 0.50, y: 0.53, zoom: 1.45 } },
    { id: 'garden-dome', name: 'Garden Dome', draw: gardenDome, google: { x: 0.50, y: 0.53, zoom: 1.45 } },
    { id: 'robot-trouble', name: 'Robot Trouble', draw: robotTrouble, google: { x: 0.50, y: 0.53, zoom: 1.5 } },
    { id: 'kitchen-disaster', name: 'Kitchen Disaster', draw: kitchenDisaster, google: { x: 0.50, y: 0.53, zoom: 1.45 } },
    { id: 'rocket-ride', name: 'Rocket Ride', draw: rocketRide, google: { x: 0.50, y: 0.53, zoom: 1.6 } },
    { id: 'moon-camp', name: 'Moon Camp', draw: moonCamp, google: { x: 0.50, y: 0.53, zoom: 1.5 } },
    { id: 'penguin-float', name: 'Penguin Float', draw: penguinFloat, google: { x: 0.50, y: 0.53, zoom: 1.7 } },
    { id: 'bunny-cloud', name: 'Bunny Cloud', draw: bunnyCloud, google: { x: 0.50, y: 0.53, zoom: 1.7 } },
    { id: 'fox-leaves', name: 'Fox Leaves', draw: foxLeaves, light: true, google: { x: 0.50, y: 0.53, zoom: 1.7 } },
  ];

  function draw(id, c, w, h, t) {
    list.find((s) => s.id === id).draw(c, w, h, t);
  }
  function drawForGoogle(id, c, w, h, t) {
    spot = list.find((s) => s.id === id).google;
    draw(id, c, w, h, t);
    spot = null;
  }

  function play(canvas, id) {
    const c = canvas.getContext('2d');
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    let scene, frame = 0;
    const setScene = (next) => { scene = list.find((s) => s.id === next) || list[0]; };
    setScene(id);

    function paint(now) {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (w && h) {
        const ratio = Math.min(devicePixelRatio || 1, 2);
        const pw = Math.round(w * ratio), ph = Math.round(h * ratio);
        if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
        c.setTransform(ratio, 0, 0, ratio, 0, 0);
        // People who ask their device for less motion get a still picture.
        scene.draw(c, w, h, calm.matches ? 2 : now / 1000 + 2);
      }
      frame = requestAnimationFrame(paint);
    }
    frame = requestAnimationFrame(paint);
    return { setScene, stop: () => cancelAnimationFrame(frame) };
  }

  const isLight = (id) => !!list.find((s) => s.id === id)?.light;

  return { list, draw, drawForGoogle, play, isLight };
})();
