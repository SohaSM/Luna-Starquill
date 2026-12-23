# Luna Starquill Backgrounds

Twelve cute animated backgrounds, usable in two ways.

## The app (any phone, tablet or computer)

A home page with a Google search box, a clock and a background picker. The website serves it at `/backgrounds/`.
On an iPad or iPhone, open it in Safari, tap **Share**, then **Add to Home Screen**.

## The Chrome extension (computers only)

Puts the background on the real `www.google.com` home page. Open `chrome://extensions`, turn on
**Developer mode**, click **Load unpacked** and choose this folder. Click its icon to change the background.

## Files

- `scenes.js`: all the backgrounds. To add one, write a draw function and add it to `list`.
- `app.html`, `app.js`, `app.webmanifest`: the app.
- `manifest.json`, `content.js`, `content.css`, `popup.html`, `popup.js`: the Chrome extension.
