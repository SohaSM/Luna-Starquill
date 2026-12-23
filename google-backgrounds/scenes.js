// Every background lives here. The Google page, the popup and preview.html all use this file.
// To add one: write a draw function and add it to `list` at the bottom.
var LunaScenes = (() => {
  const INK = '#17122b';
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

  // Where the main character goes: lower right, clear of Google's search box.
  function stage(w, h) {
    const narrow = w < 760;
    return narrow
      ? { x: w * 0.5, y: h * 0.76, s: Math.min(w / 900, h / 1150) }
      : { x: w * 0.8, y: h * 0.66, s: Math.min(w / 2050, h / 1080) };
  }

  // Where the small far-away planet goes: upper left, or above the logo on a phone.
  const far = (w, h) => (w < 760 ? { x: w * 0.2, y: h * 0.1 } : { x: w * 0.16, y: h * 0.3 });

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
    const pink = '#ef9fce', shade = '#cf74ae';
    const look = Math.sin(t * 0.5) * 9;
    // suit
    shape(c, 'M-128 40C-136 -40 -96 -86 0 -86C96 -86 136 -40 128 40Z', '#f4f1ff', { inside: [['M60 -90C96 -40 90 0 70 50H150V-90Z', '#c9c2e6']] });
    at(c, look * 0.5, -168 + Math.sin(t * 1.4) * 3, Math.sin(t * 0.6) * 0.05, 1, () => {
      // ears, one of them flicks
      const flick = Math.max(0, Math.sin(t * 9)) * ((t % 6) < 0.7 ? 0.16 : 0);
      for (const side of [-1, 1]) {
        c.save();
        c.scale(side, 1);
        c.rotate(side > 0 ? flick : 0);
        shape(c, 'M38 -70C58 -112 88 -134 102 -128C116 -120 118 -70 108 -26Z', pink);
        shape(c, 'M66 -76C78 -96 90 -106 96 -102C102 -96 102 -74 98 -52Z', '#ffd3e4', { line: 0 });
        c.restore();
      }
      shape(c, 'M0 -88C80 -88 126 -48 126 8C126 62 78 90 0 90C-78 90 -126 62 -126 8C-126 -48 -80 -88 0 -88Z', pink, {
        inside: [['M-140 40C-60 84 70 78 116 -30L150 100H-140Z', shade], [oval(look, 44, 44, 30), '#ffe3ef']],
      });
      stroke(c, 'M-16 -84v26M0 -86v34M16 -84v26', 6, shade);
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
  function cloud(c, x, y, s) {
    at(c, x, y, 0, s, () => {
      c.globalAlpha = 0.3;
      shape(c, 'M-130 30C-170 30 -170 -20 -124 -18C-116 -66 -44 -72 -24 -36C6 -74 78 -60 82 -14C130 -22 140 30 100 30Z', '#7f86d6', { line: 0 });
      c.globalAlpha = 1;
    });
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
      shape(c, 'M20 -46C34 -78 62 -88 74 -82C74 -62 60 -40 42 -28Z', horn, { line: 5 });
      shape(c, 'M-24 -50C-26 -82 -8 -104 6 -104C14 -86 10 -62 4 -46Z', horn, { line: 5 });
      shape(c, 'M-4 -58C46 -58 74 -26 70 14C66 50 30 62 -14 62C-66 62 -94 44 -92 14C-90 -10 -66 -16 -54 -32C-42 -50 -24 -58 -4 -58Z', skin, {
        inside: [['M-100 40C-30 56 40 40 64 -20L90 80H-100Z', dark]],
      });
      shape(c, 'M56 -8C78 -26 102 -26 112 -16C106 4 86 20 62 18Z', '#ffb9c6', { line: 5 });
      stroke(c, 'M-10 2q18 16 36 0M-60 -2q8 9 17 3', 6);
      stroke(c, 'M-82 30q18 14 42 6', 5);
      c.fillStyle = INK;
      c.fill(oval(-76, 10, 4, 5));
      c.fillStyle = 'rgba(255,110,140,.5)';
      c.fill(oval(8, 26, 17, 10));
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

  // ---------- running a scene on a canvas ----------
  const list = [
    { id: 'box-drifter', name: 'Box Drifter', draw: boxDrifter },
    { id: 'moon-nap', name: 'Moon Nap', draw: moonNap },
    { id: 'pocket-planet', name: 'Pocket Planet', draw: pocketPlanet },
  ];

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

  return { list, play };
})();
