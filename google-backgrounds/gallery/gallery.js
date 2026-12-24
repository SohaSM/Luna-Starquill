// To add a background: draw it in scenes.js, run make-images.js and make-gifs.js, then add a line to a section here.
const sections = [
  { name: 'Space Crew', backgrounds: [
    { id: 'space-crew', name: 'Space Crew', about: 'Six little aliens in space suits, each with their own job' },
    { id: 'blackout', name: 'Blackout', about: 'A one-eyed alien captain shining a torch at sweet pink Muffin, whose shadow is a fluffy monster' },
    { id: 'garden-dome', name: 'Garden Dome', about: 'A green alien watering a giant smiling sunflower in a glass dome in space' },
    { id: 'robot-trouble', name: 'Robot Trouble', about: 'An orange alien inventor with a robot that is falling apart' },
    { id: 'kitchen-disaster', name: 'Kitchen Disaster', about: 'A four-eyed alien chef beside a very wobbly cake' },
    { id: 'rocket-ride', name: 'Rocket Ride', about: 'A one-eyed alien captain in a red cape riding a rocket' },
    { id: 'moon-camp', name: 'Moon Camp', about: 'Two aliens toasting marshmallows by a tent on the moon' },
  ] },
  { name: 'Cats', backgrounds: [
    { id: 'cozy-desk', name: 'Cozy Desk', about: 'A black kitten on a notebook beside a cat mug and iced coffee' },
    { id: 'star-fishing', name: 'Star Fishing', about: 'An orange cat on a cloud fishing for stars' },
    { id: 'box-drifter', name: 'Box Drifter', about: 'A pink space kitten drifting in a box' },
  ] },
  { name: 'Dragons', backgrounds: [
    { id: 'sea-dragon', name: 'Sea Dragon', about: 'A small blue dragon on soft blue waves' },
    { id: 'moon-nap', name: 'Moon Nap', about: 'A baby dragon asleep on a crescent moon' },
    { id: 'dragon-flight', name: 'Dragon Flight', about: 'A purple dragon flying past the moon' },
  ] },
  { name: 'Animal Friends', backgrounds: [
    { id: 'penguin-float', name: 'Penguin Float', about: 'A penguin in a red scarf floating on a piece of ice' },
    { id: 'bunny-cloud', name: 'Bunny Cloud', about: 'A white bunny asleep on a pink cloud' },
    { id: 'fox-leaves', name: 'Fox Leaves', about: 'A little fox sitting in a pile of autumn leaves' },
    { id: 'frog-pond', name: 'Frog Pond', about: 'A frog on a lily pad under a toadstool in the rain' },
    { id: 'sky-whale', name: 'Sky Whale', about: 'A whale with a house and trees on its back' },
    { id: 'balloon-bear', name: 'Balloon Bear', about: 'A bear waving from a hot air balloon' },
    { id: 'donut-float', name: 'Donut Float', about: 'An axolotl floating in a donut' },
    { id: 'jelly-drift', name: 'Jelly Drift', about: 'Glowing jellyfish among the stars' },
  ] },
  { name: 'Planets and Aliens', backgrounds: [
    { id: 'pocket-planet', name: 'Pocket Planet', about: 'A bunny on a tiny planet' },
    { id: 'teacup-saucer', name: 'Teacup Saucer', about: 'A little alien in a flying teacup' },
  ] },
];

// Each background has seven full-size files (images) and seven small ones for the gallery (previews).
const version = (id) => `${id}-${device}${use === 'google' ? '-google' : ''}-${kind}`;
const fullFile = (id) => `images/${version(id)}.${kind === 'moving' ? 'gif' : 'jpg'}`;
const previewFile = (id) => `previews/${version(id)}.${kind === 'moving' ? 'webp' : 'jpg'}`;

// ---------- setup steps ----------
const saveImage = 'Tap <b>Save</b>, then <b>Save Image</b>. It goes into your Photos.';
const apple = [saveImage, 'Open the <b>Photos</b> app and tap your picture.', 'Tap the <b>Share</b> button.', 'Tap <b>Use as Wallpaper</b>, move it into place, then finish.'];
const android = ['Open your <b>Photos</b> or <b>Gallery</b> app and tap your picture.', 'Open the menu (often three dots).', 'Tap <b>Set as wallpaper</b> or <b>Use as</b>. The words can differ on your device.'];
const chromeApple = [saveImage, 'Open a new tab in <b>Chrome</b>.', 'Tap the <b>pencil</b> at the top of the page.', 'Open the background options and choose <b>Camera Roll</b>.', 'Pick your picture, then tap <b>Save</b>.'];
const chrome = ['Open a new tab in <b>Chrome</b>.', 'Click <b>Customize Chrome</b> in the bottom corner.', 'Click <b>Change theme</b>, then <b>Upload an image</b>, and choose your picture.'];

const answer = (text) => `<b>Will it move?</b> ${text}`;
const isStill = answer('No, this is a still picture.');
const onlyOnComputers = answer('No, this is a still picture. Moving ones only work behind Google on a computer.');

const setup = {
  computer: {
    google: {
      moving: { motion: answer('Yes, behind Google in a new Chrome tab.'), steps: [['Behind Google', chrome]] },
      still: { motion: isStill, steps: [['Behind Google', chrome]] },
    },
    wallpaper: {
      still: { motion: isStill, steps: [['On your desktop', ['Find the picture in your <b>Downloads</b> folder.', 'Right-click it and choose the option to set it as your desktop background or picture.']]] },
    },
  },
  phone: {
    google: { still: { motion: onlyOnComputers, steps: [['Behind Google on an iPhone', chromeApple]] } },
    wallpaper: { still: { motion: isStill, steps: [['iPhone', apple], ['Android', android]] } },
  },
  tablet: {
    google: { still: { motion: onlyOnComputers, steps: [['Behind Google on an iPad', chromeApple]] } },
    wallpaper: { still: { motion: isStill + ' It is square, so you can turn your tablet either way.', steps: [['iPad', apple], ['Android tablet', android]] } },
  },
};

// ---------- gallery ----------
const $ = (id) => document.getElementById(id);
const isIPad = /iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const isApple = isIPad || /iPhone|iPod/.test(navigator.userAgent);
const touch = matchMedia('(pointer: coarse)').matches;

// Start on the visitor's own device.
let device = isIPad ? 'tablet' : !touch ? 'computer' : Math.min(screen.width, screen.height) < 600 ? 'phone' : 'tablet';
let use = 'google';
let wantsMoving = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let kind;

function show() {
  // Only computers can play a moving picture behind Google, so nobody else sees that choice.
  const canMove = !!setup[device][use].moving;
  kind = canMove && wantsMoving ? 'moving' : 'still';
  $('kinds').hidden = !canMove;
  document.body.className = device;
  for (const b of document.querySelectorAll('[data-device]')) b.setAttribute('aria-pressed', b.dataset.device === device);
  for (const b of document.querySelectorAll('[data-use]')) b.setAttribute('aria-pressed', b.dataset.use === use);
  for (const b of document.querySelectorAll('[data-kind]')) b.setAttribute('aria-pressed', b.dataset.kind === kind);
  $('gallery').replaceChildren(...sections.map(({ name, backgrounds }) => {
    const section = document.createElement('section');
    section.id = sectionId(name);
    const grid = Object.assign(document.createElement('div'), { className: 'grid' });
    grid.append(...backgrounds.map((background) => {
      const button = document.createElement('button');
      button.append(Object.assign(new Image(), { loading: 'lazy', alt: background.about, src: previewFile(background.id) }), background.name);
      button.onclick = () => open(background);
      return button;
    }));
    section.append(Object.assign(document.createElement('h2'), { textContent: name }), grid);
    return section;
  }));
}
for (const b of document.querySelectorAll('[data-device]')) b.onclick = () => { device = b.dataset.device; show(); };
for (const b of document.querySelectorAll('[data-use]')) b.onclick = () => { use = b.dataset.use; show(); };
for (const b of document.querySelectorAll('[data-kind]')) b.onclick = () => { wantsMoving = b.dataset.kind === 'moving'; show(); };

// ---------- full-screen view ----------
let file, link, loading;

function preview(on) {
  $('preview').setAttribute('aria-pressed', on);
  $('preview').textContent = on ? 'Hide preview' : 'Preview with Google';
  $('screen').classList.toggle('preview', on);
  $('boxes').hidden = !on;
}
$('preview').onclick = () => preview($('boxes').hidden);

async function open({ id, name, about }) {
  const url = fullFile(id);
  const { motion, steps } = setup[device][use][kind];
  $('name').textContent = name;
  $('motion').innerHTML = motion;
  $('steps').innerHTML = steps.map(([title, list]) => `<h3>${title}</h3><ol>${list.map((s) => `<li>${s}</li>`).join('')}</ol>`).join('');
  $('full').alt = about;
  $('full').src = previewFile(id); // the small one shows while the big one loads
  $('save').disabled = true;
  preview(false);
  $('status').textContent = 'Getting the big picture…';
  $('viewer').showModal();
  $('panel').scrollTop = 0;

  // Download the full-size file once, then use it for both looking and saving.
  loading = new AbortController();
  const { signal } = loading;
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error('Status ' + res.status);
    const blob = await res.blob();
    if (signal.aborted) return;
    file = new File([blob], url.split('/').pop(), { type: kind === 'moving' ? 'image/gif' : 'image/jpeg' });
    link = URL.createObjectURL(file);
    $('full').src = link;
    $('save').disabled = false;
    $('status').textContent = '';
  } catch (e) {
    if (!signal.aborted) $('status').textContent = 'That picture did not load. Close it and try again.';
  }
}

$('save').onclick = async () => {
  // On iPhone and iPad, the share sheet is the way to put a picture in Photos.
  if (isApple && navigator.canShare?.({ files: [file] })) {
    $('status').textContent = 'Choose “Save Image”.';
    try {
      await navigator.share({ files: [file] });
      $('status').textContent = '';
      return;
    } catch (e) {
      if (e.name === 'AbortError') { $('status').textContent = ''; return; }
    }
  }
  Object.assign(document.createElement('a'), { href: link, download: file.name }).click();
  $('status').textContent = 'Saved! Look in your downloads.';
};

$('close').onclick = () => $('viewer').close();
$('viewer').onclose = () => {
  loading.abort();
  $('full').removeAttribute('src');
  if (link) URL.revokeObjectURL(link);
  file = link = undefined;
};

const sectionId = (name) => name.toLowerCase().replaceAll(' ', '-');
$('sections').append(...sections.map(({ name }) => Object.assign(document.createElement('a'), { href: '#' + sectionId(name), textContent: name })));
show();
