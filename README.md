# wouterbrozius.nl

A static resume site (EN/NL) with a music page and a small rewriting puzzle.
It's plain HTML, CSS and JS with no build step, hosted on Cloudflare Workers (static assets).

```
public/
  index.html          resume
  music/index.html    music page
  play/index.html     rewriting puzzle
  404.html
  css/ js/            styles, language toggle, themes, game
  img/photo.jpg       ← add your photo here (square, ~600×600). The "WB" monogram shows until you do.
  cv/                 the CV as PDF (EN/NL), made from the resume page
  _redirects          old Google Sites URLs → new pages
  _headers            security and cache headers
wrangler.jsonc        Cloudflare config
```

Editing tips:
- Every text appears twice: `<span lang="en">…</span><span lang="nl">…</span>`. Edit both.
- To add a job, copy an `<article class="entry">` block. `<!-- LINKEDIN -->` comments mark where more content goes.
- The PDFs behind the download button are made from the resume page. `npm run deploy` updates them if the page changed;
  `npm run pdf` does it by hand. This needs Edge or Chrome. If you deploy on git push, run it before you commit.
- Themes (normal, sunny, nature, ocean, dark): colours are in `public/css/themes.css`, the drawn scenery is in `public/js/themes.js`.
  The choice is stored in the browser; first-time visitors get dark if their system is dark, otherwise normal.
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
