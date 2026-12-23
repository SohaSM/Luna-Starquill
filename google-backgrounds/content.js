// Puts the chosen background behind the Google home page.
(() => {
  const root = document.documentElement;
  let canvas, player;

  function show({ scene, on }) {
    root.classList.toggle('luna-bg', on);
    root.classList.toggle('luna-light', on && LunaScenes.isLight(scene));
    if (!on) {
      player?.stop();
      canvas?.remove();
      canvas = player = undefined;
    } else if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'luna-background';
      canvas.setAttribute('aria-hidden', 'true');
      root.append(canvas);
      player = LunaScenes.play(canvas, scene);
    } else {
      player.setScene(scene);
    }
  }

  const load = () => chrome.storage.sync.get({ scene: 'box-drifter', on: true }).then(show);
  load();
  chrome.storage.onChanged.addListener(load);
})();
