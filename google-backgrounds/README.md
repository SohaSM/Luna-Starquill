# Cute Backgrounds

A free gallery of cute backgrounds: pick your device, choose a background, save it.
Live at <https://cute-backgrounds.onrender.com>. It is separate from the Luna Starquill website.

## Files

- `gallery/`: the website. Render publishes this folder (`render.yaml`).
  - `images/`: full-size files, loaded only when someone opens a background.
  - `previews/`: small files for the gallery, to save data.
- `scenes.js`: the drawings.
- `make-images.js`, `make-gifs.js`: turn the drawings into the files above.
- `manifest.json`, `content.*`, `popup.*`: a Chrome extension that shows the moving versions on `www.google.com`.

## Add a background

1. Write a draw function in `scenes.js` and add it to `list`.
2. Give it a `google` spot: where the character goes, and how big, so its face shows beside Google's boxes.
3. Run `node make-images.js`, then `node make-gifs.js` with `computer`, `phone` and `tablet`, and again with `google` after each one.
4. Add a line to `backgrounds` in `gallery/gallery.js`.

## Built so far

Steps 2 to 5 of the PRD build plan. Testing on real devices comes next, then Step 6: moving the pictures to Supabase.
