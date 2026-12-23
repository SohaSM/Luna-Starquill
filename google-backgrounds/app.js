const $ = (id) => document.getElementById(id);
const { list, play, isLight } = LunaScenes;

// The chosen background is remembered on this device.
let current = list[0].id;
try { current = localStorage.getItem('luna-scene') || current; } catch {}
if (!list.some((s) => s.id === current)) current = list[0].id;
const player = play($('sky'), current);

function choose(id) {
  current = id;
  player.setScene(id);
  document.body.classList.toggle('light', isLight(id));
  for (const b of $('scenes').children) b.setAttribute('aria-pressed', b.dataset.id === id);
  try { localStorage.setItem('luna-scene', id); } catch {}
}

for (const { id, name } of list) {
  const button = document.createElement('button');
  button.dataset.id = id;
  button.append(document.createElement('canvas'), name);
  button.onclick = () => choose(id);
  $('scenes').append(button);
}
choose(current);

// The small previews only move while the picker is open.
let previews = [];
$('open').onclick = () => {
  $('picker').showModal();
  previews = [...$('scenes').children].map((b) => play(b.firstChild, b.dataset.id));
};
$('close').onclick = () => $('picker').close();
$('picker').onclick = (e) => { if (e.target === $('picker')) $('picker').close(); };
$('picker').onclose = () => { previews.forEach((p) => p.stop()); previews = []; };

let timer;
function tick() {
  clearTimeout(timer);
  const now = new Date();
  $('clock').textContent = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  $('day').textContent = now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
  timer = setTimeout(tick, 60000 - (now % 60000));
}
tick();
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });

// Inside another page (such as a preview) Google can't open in place, so use a new tab.
document.querySelector('form').onsubmit = (e) => {
  if (window.top === window) return;
  e.preventDefault();
  const a = document.createElement('a');
  a.href = 'https://www.google.com/search?q=' + encodeURIComponent($('q').value);
  a.target = '_blank';
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
};
