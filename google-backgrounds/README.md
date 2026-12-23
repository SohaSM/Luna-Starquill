# Cute Backgrounds

A gallery of cute backgrounds that people can save. The website runs on Render, and Supabase stores the pictures.

## Add a picture

1. In Supabase, open **Storage**, then the **backgrounds** bucket, and upload the file.
2. Open **Table Editor**, then **backgrounds**, and insert a row with its name and file name.

It shows up on the website the next time the page loads.

## Set up

1. **Supabase:** run `supabase/setup.sql` in the SQL Editor, then upload everything in `gallery/images` to the **backgrounds** bucket.
2. Put the project URL and the publishable key in `gallery/config.js`.
3. **Render:** choose **New**, then **Blueprint**, and pick this repository.

Until step 2 is done, the website shows the pictures in `gallery/images`.

## Files

- `gallery/`: the website.
- `scenes.js`: the drawings. `make-images.js` and `make-gifs.js` turn them into pictures.
- `manifest.json`, `content.*`, `popup.*`: a Chrome extension that shows the moving versions on `www.google.com`.
