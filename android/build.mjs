// Builds the Android app, with the widget: android/build/notes.apk.  Run: npm run android
// Needs, besides Node:
//   ANDROID_HOME  an Android SDK with platforms/android-36 and build-tools/36.0.0
//   JAVA_HOME     a JDK, version 17 or newer (the one inside IntelliJ or Android Studio is fine)
// The first build makes android/signing.p12. Keep that file: Android only
// installs an update over the old app if it is signed with the same key, and
// public/.well-known/assetlinks.json holds that key's fingerprint.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSION = 6; // raise this for every new version you install

const here = fileURLToPath(new URL('.', import.meta.url));
const { ANDROID_HOME, JAVA_HOME } = process.env;
if (!ANDROID_HOME || !JAVA_HOME) { console.error('Set ANDROID_HOME and JAVA_HOME first; see the top of android/build.mjs.'); process.exit(1); }

const exe = process.platform === 'win32' ? '.exe' : '';
const tools = join(ANDROID_HOME, 'build-tools/36.0.0');
const platform = join(ANDROID_HOME, 'platforms/android-36/android.jar');
const out = join(here, 'build');
const run = (program, ...args) => execFileSync(program, args, { cwd: out, stdio: 'inherit' });
const tool = (name, ...args) => run(join(tools, name + exe), ...args);
const java = (name, ...args) => run(join(JAVA_HOME, 'bin', name + exe), ...args);
const filesIn = (dir, end) => readdirSync(dir, { recursive: true }).filter(f => f.endsWith(end)).map(f => join(dir, f));

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'classes'), { recursive: true });

tool('aapt2', 'compile', '--dir', join(here, 'res'), '-o', 'res.zip');
tool('aapt2', 'link', 'res.zip', '-o', 'app.apk', '-I', platform, '--manifest', join(here, 'AndroidManifest.xml'), '--java', 'gen',
  '--min-sdk-version', '29', '--target-sdk-version', '36', '--version-code', String(VERSION), '--version-name', String(VERSION));
java('javac', '-encoding', 'UTF-8', '-source', '11', '-target', '11', '-Xlint:-options', '-classpath', platform, '-d', 'classes',
  ...filesIn(join(here, 'src'), '.java'), ...filesIn(join(out, 'gen'), '.java'));
java('java', '-cp', join(tools, 'lib/d8.jar'), 'com.android.tools.r8.D8', '--release', '--min-api', '29', '--lib', platform, '--output', '.',
  ...filesIn(join(out, 'classes'), '.class'));
tool('aapt', 'add', 'app.apk', 'classes.dex');
tool('zipalign', '-f', '4', 'app.apk', 'aligned.apk');

const key = join(here, 'signing.p12'), password = 'pass:notes-widget'; // the file itself is what to keep private
if (!existsSync(key)) {
  java('keytool', '-genkeypair', '-keystore', key, '-storetype', 'PKCS12', '-storepass', password.slice(5), '-alias', 'notes',
    '-keyalg', 'RSA', '-keysize', '3072', '-validity', '20000', '-dname', 'CN=Notes widget');
}
java('java', '-jar', join(tools, 'lib/apksigner.jar'), 'sign', '--ks', key, '--ks-pass', password, '--out', 'notes.apk', 'aligned.apk');
// The website offers this version to phones that have an older one, after the next deploy.
const site = join(here, '../public/notes');
copyFileSync(join(out, 'notes.apk'), join(site, 'notes.apk'));
writeFileSync(join(site, 'android.json'), JSON.stringify({ version: VERSION }) + '\n');
console.log(`Made ${join(out, 'notes.apk')}`);
