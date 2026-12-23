// The pictures that come with the site. Used when Supabase is not set up or can't be reached.
const starters = [
  ['cozy-desk', 'Cozy Desk', 'A black kitten on a notebook beside a cat mug and iced coffee'],
  ['frog-pond', 'Frog Pond', 'A frog on a lily pad under a toadstool in the rain'],
  ['sea-dragon', 'Sea Dragon', 'A small blue dragon on soft blue waves'],
  ['box-drifter', 'Box Drifter', 'A pink space kitten drifting in a box'],
  ['moon-nap', 'Moon Nap', 'A baby dragon asleep on a crescent moon'],
  ['pocket-planet', 'Pocket Planet', 'A bunny on a tiny planet'],
  ['dragon-flight', 'Dragon Flight', 'A purple dragon flying past the moon'],
  ['star-fishing', 'Star Fishing', 'An orange cat on a cloud fishing for stars'],
  ['teacup-saucer', 'Teacup Saucer', 'A little alien in a flying teacup'],
  ['jelly-drift', 'Jelly Drift', 'Glowing jellyfish among the stars'],
  ['sky-whale', 'Sky Whale', 'A whale with a house and trees on its back'],
  ['balloon-bear', 'Balloon Bear', 'A bear waving from a hot air balloon'],
  ['donut-float', 'Donut Float', 'An axolotl floating in a donut'],
].map(([id, name, description]) => ({
  name, description, moving: `images/${id}-moving.gif`, wide: `images/${id}-wide.jpg`, tall: `images/${id}-tall.jpg`,
}));

async function loadPictures() {
  if (!SUPABASE_URL || !SUPABASE_KEY) return starters;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/backgrounds?select=name,description,moving,wide,tall&order=position,id`, {
      headers: { apikey: SUPABASE_KEY },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error('Supabase answered ' + res.status);
    const rows = await res.json();
    if (!rows.length) return starters;
    const file = (name) => name && `${SUPABASE_URL}/storage/v1/object/public/backgrounds/${encodeURIComponent(name)}`;
    return rows.map((r) => ({ ...r, moving: file(r.moving), wide: file(r.wide), tall: file(r.tall) }));
  } catch (e) {
    console.warn('Showing the built-in pictures.', e);
    return starters;
  }
}

const main = document.querySelector('main');
const sizeButtons = [...document.querySelectorAll('#sizes button')];

function show(pictures, size) {
  document.body.classList.toggle('tall', size === 'tall');
  for (const b of sizeButtons) b.setAttribute('aria-pressed', b.id === size);
  const figures = pictures.filter((p) => p[size]).map((p) => {
    const figure = document.createElement('figure');
    const link = Object.assign(document.createElement('a'), { href: p[size], target: '_blank', rel: 'noopener' });
    link.append(Object.assign(new Image(), { loading: 'lazy', alt: `${p.description || p.name} (opens in a new tab)`, src: p[size] }));
    const caption = document.createElement('figcaption');
    caption.textContent = p.name;
    figure.append(link, caption);
    return figure;
  });
  main.replaceChildren(...figures);
  if (!figures.length) main.innerHTML = '<p id="note">No pictures in this size yet.</p>';
}

loadPictures().then((pictures) => {
  for (const b of sizeButtons) b.onclick = () => show(pictures, b.id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  show(pictures, matchMedia('(max-width: 600px)').matches ? 'tall' : calm ? 'wide' : 'moving');
});
