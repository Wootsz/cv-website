# wouterbrozius.nl

A static resume site (EN/NL) with a music page and a small rewriting puzzle.
It's plain HTML, CSS and JS with no build step, hosted on Cloudflare Workers (static assets).
There is also a private notes app at `/notes/`; see [Notes app](#notes-app).

```
public/
  index.html          resume
  music/index.html    music page
  play/index.html     rewriting puzzle
  setup/index.html    percussion setup planner
  404.html
  css/ js/            styles, language toggle, themes, game
  img/photo.jpg       ← portrait on the resume page (square, at least 272×272)
  cv/                 the CV as PDF (EN/NL), made from the resume page
  _redirects          old Google Sites URLs → new pages
  _headers            security and cache headers
  notes/              the notes app (browser side)
worker/               the notes app (server side) and its sign-in check
migrations/           the notes database
android/              Android app for the notes, with a home screen widget
test/                 tests for the notes app: npm test
wrangler.jsonc        Cloudflare config
```

Editing tips:
- Every text appears twice: `<span lang="en">…</span><span lang="nl">…</span>`. Edit both.
- To add a job, copy an `<article class="entry">` block. `<!-- LINKEDIN -->` comments mark where more content goes.
- The PDFs behind the download button are made from the resume page. `npm run deploy` updates them if the page changed;
  `npm run pdf` does it by hand. This needs Edge or Chrome. If you deploy on git push, run it before you commit.
- Themes (light, sunny, nature, ocean, dark): colours are in `public/css/themes.css`, the drawn scenery is in `public/js/themes.js`.
  The choice is stored in the browser; first-time visitors get dark if their system is dark, otherwise light (stored as `normal`).
- Dragging beside the page: `public/js/toys.js`. In the nature theme that gives you a bow and arrow (mouse or pen, not touch).
- Percussion setup planner: the instruments, their sizes and the templates are in `public/js/instruments.js`, the rest is in `public/js/planner.js`.
  Setups are stored in the visitor's browser; a shared link holds the whole setup. Never rename an instrument's id, or old setups lose it.
- Puzzle levels are at the top of `public/js/game.js`. If you add one, check its `par` (minimum moves).

## Run it locally

You need Node.js 18 or newer.

```
npm install
npm run dev        # opens http://localhost:8787
```

## Host it on Cloudflare

### 1. Create a Cloudflare account
Sign up at https://dash.cloudflare.com/sign-up. The free plan is enough.

### 2. Deploy the site
```
npx wrangler login     # opens your browser to authorise
npm run deploy
```
Wrangler prints a URL like `https://wouterbrozius.<your-subdomain>.workers.dev`. Open it and check the site.
To update the site later, edit the files and run `npm run deploy` again.

*Alternative, deploy on every git push:* put this folder in a Git repo (GitHub or GitLab). In the dashboard,
go to **Workers & Pages → Create → Import a repository**, pick the repo, and leave the build command empty.
Deploy command: `npx wrangler deploy`.

### 3. Move the domain's DNS to Cloudflare
Your domain currently points at Google Sites. To serve it from Cloudflare, Cloudflare has to manage its DNS.

1. In the dashboard: **Add a domain** → enter `wouterbrozius.nl` → choose the **Free** plan.
2. Cloudflare scans your existing DNS records. **Keep any MX/TXT records** (email, Google verification, etc.).
   Delete the `www` CNAME that points to `ghs.googlehosted.com`, plus any A records for the bare domain
   that point to Google (216.239.x.x).
3. Cloudflare shows you two nameservers (e.g. `xxx.ns.cloudflare.com`).
4. Compare Cloudflare's imported records with Squarespace (**Domains → wouterbrozius.nl → DNS → DNS Settings**).
   Add anything that's missing, especially MX/TXT for email. Squarespace stops serving those records once you switch.
5. At Squarespace: **Domains → wouterbrozius.nl → DNS → Domain Nameservers → Use Custom Nameservers**.
   Confirm your password or 2FA. When Squarespace asks to **disable DNSSEC**, click **Continue**.
   Enter Cloudflare's two nameservers exactly as shown and click **Save**.
6. Wait until Cloudflare emails you that the domain is **Active**. That's usually within an hour, sometimes up to 24h.
7. Optional, afterwards: in Cloudflare go to **DNS → Settings → Enable DNSSEC**, and paste the DS record it gives you
   into your registrar.

### 4. Attach the domain to the site
Dashboard: **Workers & Pages → wouterbrozius → Settings → Domains & Routes → Add → Custom domain**.
Add `www.wouterbrozius.nl`, then repeat for `wouterbrozius.nl`. Cloudflare creates the DNS records and
the HTTPS certificate automatically.

Optional: to make the bare domain redirect to `www`, go to **Rules → Redirect Rules → Create rule**.
Use the template "Redirect from root to WWW".

### 5. Turn off the old site
In Google Sites: **Settings → Custom domains** → remove the domain mapping. Keep the Google Site itself
until the new one has been live for a while.

### Check
- https://www.wouterbrozius.nl loads the new site with a padlock.
- https://www.wouterbrozius.nl/muziek/Muziek redirects to /music/.
- A made-up URL shows the 404 page.

## Notes app

Notes are saved in the browser first, so the app works offline, and synced with a Cloudflare D1 database.
If a note was changed on two devices before they synced, both versions are kept; one is marked "(conflict copy)".
Deleted notes stay in the trash for 30 days. Images are shrunk in the browser and stored in the same database.

If you add or rename a file in `public/notes/`, or change a `?v=` number the notes page uses, update the list in `public/notes/sw.js` too.

### Run it locally
Once: create a file `.dev.vars` with the line `NOTES_DEV_OPEN=yes` (no sign-in on localhost), and run
`npx wrangler d1 migrations apply wouter-notes --local`. Then `npm run dev` and open http://localhost:8787/notes/.
Local notes are separate from the real ones.

### Put it online
1. The database `wouter-notes` already exists. For a new one, run `npx wrangler d1 create wouter-notes` and put the `database_id` it prints in `wrangler.jsonc`.
2. Create or update the tables: `npx wrangler d1 migrations apply wouter-notes --remote`.
3. In the Cloudflare dashboard, open **Zero Trust** (choose a team name the first time) and go to **Access controls → Applications**.
   Add a **self-hosted** application:
   - Destinations: `www.wouterbrozius.nl` with path `notes/api`, and `wouterbrozius.nl` with path `notes/api`.
     Not the whole site, and not all of `notes`: the widget and offline use need the rest to be reachable. The rest contains no notes.
   - Policy: action **Allow**, include **Emails** → only your own address.
   - Session duration: 1 month, or you'll have to sign in more often.
4. In `wrangler.jsonc`, set `ACCESS_TEAM` to `https://<team name>.cloudflareaccess.com` and `ACCESS_AUD` to the application's AUD tag.
   While these are empty or wrong, nobody can sign in.
5. `npm run deploy`, then open https://www.wouterbrozius.nl/notes/ and sign in. In Chrome on your phone: menu → **Add to Home screen**.

Always use the `www` address: a browser keeps separate offline notes per address.

### To-do lists and the launcher
A to-do list is stored like a note, with `kind` = `todo` and Markdown as its text: the name on the first line, then `- [ ] item` or `- [x] item` (`public/notes/text.js`).
[Launcher](https://github.com/Wootsz/wouter-launcher), the home screen for Android, shows the lists and the titles of notes. It has its own key, which can read those and change to-do lists, but can't read the text of notes or delete anything. On your phone: **More → Connect launcher**. **Disconnect launcher** makes the key useless.

### Wishlist
A wish is stored like a note, with `kind` = `wish` and JSON as its text (`public/notes/wish.js` says what is in it), so it syncs and goes to the trash the same way.
Opening the list makes the Worker visit each shop link at most once per 6 hours (`worker/product.js`). It says it is an automated visit; shops that refuse the server, like bol and Amazon, are visited by the Android app instead (`Shops.java`), over the phone's own connection. If they refuse that too, they show as "couldn't check".
Shops have no way for other apps to read or change your wishlist there. Import reads a copied wishlist page; export makes text, a spreadsheet, or a list of links to open.
After a change in `migrations/`: `npx wrangler d1 migrations apply wouter-notes --remote`, before deploying.

### Watch
Films and series are stored like notes, with `kind` = `film` and only your own data as JSON: title, year, status, rating, episode and note (`public/notes/film.js`). Posters, descriptions and where something streams in the Netherlands come from [TMDB](https://www.themoviedb.org/) through the Worker (`worker/tmdb.js`). Each device keeps a copy for offline use and refreshes it weekly (watched ones every two months). TMDB's terms allow at most 6 months, so older copies are removed. Nothing from TMDB but the title and year is stored on the server.

Searching needs a free TMDB key. Without one, titles can still be added by hand.
1. Create an account at themoviedb.org, then request a key for personal use under **Settings → API**.
2. Run `npx wrangler secret put TMDB_TOKEN` in this folder and paste the **API Read Access Token** (the long one) when it asks. Never put it in a file that goes to GitHub.
3. To search locally too, add `TMDB_TOKEN=...` to `.dev.vars`, which stays out of Git.

Scores from Rotten Tomatoes (critics only), IMDb and Metacritic come from [OMDb](https://www.omdbapi.com/) and need a second free key: request it at omdbapi.com/apikey.aspx and run `npx wrangler secret put OMDB_KEY`. Rotten Tomatoes' audience score has no source that allows automatic use. Anime means: animation with Japanese as its original language.

**Surprise me** (in the Add window) takes titles rated 4 or 5 stars, gets TMDB's recommendations for them, and picks one at random that isn't on the list. Recommendations that also go with titles rated 1 or 2 stars, or are in genres you rate low, have a smaller chance (`pickOne` in `public/notes/film.js`).

The notice and logo below the list are required by TMDB; the streaming data comes from JustWatch and must be credited as well.

### Android app and widget
One app: it opens the website full screen (a Trusted Web Activity in Chrome) and has the home screen widget.
Needs Android 10 or newer, and Chrome. `npm run android` builds `android/build/notes.apk`; the top of `android/build.mjs` says what it needs.
Raise `VERSION` in that file first. The build also puts the app on the website (`public/notes/notes.apk`, public but without anything secret), and after `npm run deploy` the installed app offers the update. The first time, open the notes on your phone and choose **More → Download the Android app**. For the widget, open the app: **More → Connect widget**.
If the app shows an address bar, `public/.well-known/assetlinks.json` doesn't match the key the app was signed with.
The Android app has its own key, which can only read titles, first lines and refused wishlist links, and store what it found at those links. **Disconnect widget** makes the key useless.
Keep a copy of `android/signing.p12` (not in git); without it you can't install updates over the old version.
