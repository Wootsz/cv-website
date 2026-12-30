// Makes the downloadable CVs in public/cv/ by printing the resume page with
// Edge or Chrome, once per language. Skips the work if nothing has changed.
//   npm run pdf             make them if the page changed
//   npm run pdf -- --force  always make them
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const pub = fileURLToPath(new URL('../public/', import.meta.url));
const out = join(pub, 'cv');
const jobs = ['en', 'nl'].map(lang => ({ lang, file: join(out, `Wouter-Brozius-CV-${lang}.pdf`) }));

const sources = ['index.html', 'css/styles.css', 'css/themes.css', 'img/photo.jpg'].map(f => join(pub, f)).filter(existsSync);
const newest = Math.max(...sources.map(f => statSync(f).mtimeMs));
if (!process.argv.includes('--force') && jobs.every(j => existsSync(j.file) && statSync(j.file).mtimeMs > newest)) {
  console.log('CV PDFs are up to date.');
  process.exit(0);
}

const { env } = process;
const browser = [
  env.BROWSER_PATH,
  ...[env['ProgramFiles(x86)'], env.ProgramFiles, env.LOCALAPPDATA].filter(Boolean).flatMap(dir =>
    [join(dir, 'Microsoft/Edge/Application/msedge.exe'), join(dir, 'Google/Chrome/Application/chrome.exe')]),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
].find(p => p && existsSync(p));
if (!browser) {
  console.error('No Edge or Chrome found, so the CV PDFs were not updated. Set BROWSER_PATH to your browser.');
  process.exit(1);
}

const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/[\\/]$/, '/index.html');
  const file = join(pub, path);
  if (!file.startsWith(pub) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));

mkdirSync(out, { recursive: true });
try {
  await Promise.all(jobs.map(async ({ lang, file }) => {
    const profile = mkdtempSync(join(tmpdir(), 'cv-pdf-'));
    try {
      rmSync(file, { force: true });
      await promisify(execFile)(browser, ['--headless', '--disable-gpu', '--no-first-run', `--user-data-dir=${profile}`,
        '--no-pdf-header-footer', '--virtual-time-budget=5000', `--print-to-pdf=${file}`,
        `http://127.0.0.1:${server.address().port}/?lang=${lang}`], { timeout: 60000 });
      if (!existsSync(file)) throw new Error(`The browser did not write ${file}`);
      console.log(`Made ${file}`);
    } finally {
      try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {}
    }
  }));
} finally {
  server.close();
}
