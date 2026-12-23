const on = document.getElementById('on');
const holder = document.getElementById('scenes');

chrome.storage.sync.get({ scene: 'box-drifter', on: true }).then((saved) => {
  on.checked = saved.on;
  on.onchange = () => chrome.storage.sync.set({ on: on.checked });
  for (const { id, name } of LunaScenes.list) {
    const button = document.createElement('button');
    const canvas = document.createElement('canvas');
    button.append(canvas, name);
    button.setAttribute('aria-pressed', id === saved.scene);
    button.onclick = () => {
      for (const b of holder.children) b.setAttribute('aria-pressed', b === button);
      on.checked = true;
      chrome.storage.sync.set({ scene: id, on: true });
    };
    holder.append(button);
    LunaScenes.play(canvas, id);
  }
});
