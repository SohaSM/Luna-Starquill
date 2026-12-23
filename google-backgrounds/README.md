# Luna Starquill Backgrounds

A Chrome extension that puts cute animated space backgrounds on the Google home page.

## Try it

- **Just look:** open `preview.html` in a browser.
- **On Google:** open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and
  choose this `google-backgrounds` folder. Then go to <https://www.google.com>.
  Click the extension's icon to change the background or turn it off.

It runs on the `www.google.com` home page only. It does not change search results or Chrome's own New Tab page.

## Files

- `scenes.js`: the backgrounds. To add one, write a draw function and add it to `list`.
- `content.js`, `content.css`: put the background behind Google's page.
- `popup.html`, `popup.js`: the background picker.
