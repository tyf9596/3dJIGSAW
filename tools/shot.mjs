// A browser of one's own for looking at the game: opens a page of the dev server in a headless
// Chrome, runs a piece of JavaScript in it, prints what that returns, and closes. The page itself
// saves the stills (viewer.html with &save=NAME, or shots.snap in the game), into captures/.
//
//   node tools/shot.mjs "viewer.html?file=fine/garden.js&kind=topiary&save=view-topiary"
//   node tools/shot.mjs "index.html?dev&level=1" "await shots.pump(8); shots.solve(); await shots.pump(2); return await shots.snap('x')"
//   node tools/shot.mjs "index.html?dev&level=1" --file path/to/script.js
//
// The script is the body of an async function: use `await`, and `return` what you want printed
// (as JSON). Without a script the page is given `--wait` seconds (default 6) and left.
// Options: --wait S (seconds after load before the script runs, default 6 for the game, 4 for the
// viewer), --size WxH (default 840x1490, the game's upright shape; the viewer takes 1400x1500),
// --timeout S (default 180). Console errors of the page are printed after the result.
// Needs Node 22 or later (its own WebSocket) and Chrome or Edge installed. No packages.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// 2026-12-08: do not run this. Every run starts Chrome with a new profile, and a Chrome that has
// no saved answer checks whether the Windows account has an empty password by trying to log on
// with one: a failed logon in the Security log (event 4625, caller chrome.exe) for each run.
// Hundreds of stills on 2026-12-04 and 2026-12-07 locked the user's Windows account several
// times. Take stills in the app's own Browser pane instead (docs/modelling.md). The switch below
// is for a single checked trial of a fix, with the user's word, never for routine use.
if (process.env.JIGSAW_ALLOW_CHROME !== 'yes-the-user-agreed') {
  console.error('tools/shot.mjs is switched off: starting Chrome this way locked the Windows account (see the note at the top of the file). Use the Browser pane.');
  process.exit(3);
}

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  if (i < 0) return fallback;
  const value = args[i + 1];
  args.splice(i, 2);
  return value;
};
const file = opt('--file', null);
const waitArg = opt('--wait', null);
const sizeArg = opt('--size', null);
const timeout = Number(opt('--timeout', 180)) * 1000;
const base = opt('--base', 'http://localhost:5210/');
const [page, inline] = args;
if (!page) {
  console.error('usage: node tools/shot.mjs "<page and query>" ["<script>"] [--file script.js] [--wait S] [--size WxH]');
  process.exit(2);
}
const script = file ? readFileSync(file, 'utf8') : inline || '';
const isViewer = page.startsWith('viewer');
const wait = Number(waitArg ?? (isViewer ? 4 : 6)) * 1000;
const [width, height] = (sizeArg || (isViewer ? '1400x1500' : '840x1490')).split('x').map(Number);

const browsers = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const exe = browsers.find((p) => existsSync(p));
if (!exe) {
  console.error('no Chrome or Edge found; set CHROME_PATH');
  process.exit(2);
}

// On Windows chrome.exe hands over to a second browser process and exits, so killing the child we
// spawned ends nothing: every run used to leave a whole headless browser behind, and hundreds of
// them once ate the machine. So a run closes its browser over DevTools (Browser.close), then ends
// whatever still names its profile folder; and each run first sweeps the browsers of runs that
// died (their owner file names a node process that no longer exists).
const PS = (script, ms = 30_000) => {
  try {
    execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { stdio: 'ignore', timeout: ms });
  } catch { /* best effort */ }
};
const killProfile = (dir) => {
  if (process.platform !== 'win32') return;
  const needle = dir.split(/[\/]/).pop();
  PS(`Get-CimInstance Win32_Process -Filter "Name='chrome.exe' OR Name='msedge.exe'" | ? { $_.CommandLine -like '*${needle}*' } | % { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`);
};
const alive = (pid) => {
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
};
function sweepOrphans() {
  if (process.platform !== 'win32') return;
  const stamp = join(tmpdir(), 'jigsaw-shot-sweep.stamp');
  try {
    if (existsSync(stamp) && Date.now() - statSync(stamp).mtimeMs < 60_000) return;
    writeFileSync(stamp, String(Date.now()));
    const dead = [];
    for (const name of readdirSync(tmpdir())) {
      if (!/^jigsaw-shot-\w+$/.test(name)) continue;
      const dir = join(tmpdir(), name);
      const owner = `${dir}.owner`;
      let gone;
      if (existsSync(owner)) {
        const [nodePid, ...browserPids] = readFileSync(owner, 'utf8').split(/\s+/).filter(Boolean).map(Number);
        if (alive(nodePid)) continue;
        if (browserPids.length) {
          for (const pid of browserPids) { try { process.kill(pid); } catch { /* ended */ } }
          try { rmSync(dir, { recursive: true, force: true }); } catch { /* held */ }
          try { rmSync(owner, { force: true }); } catch { /* gone */ }
          continue;
        }
        gone = true;
      } else gone = Date.now() - statSync(dir).mtimeMs > 30 * 60_000;     // from before owner files
      if (gone) dead.push(name);
    }
    if (!dead.length) return;
    const list = dead.map((n) => `'${n}'`).join(',');
    PS(`$d=@(${list}); Get-CimInstance Win32_Process -Filter "Name='chrome.exe' OR Name='msedge.exe'" | ? { $c=$_.CommandLine; $d | ? { $c -like "*$_*" } } | % { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`, 60_000);
    for (const n of dead) {
      try { rmSync(join(tmpdir(), n), { recursive: true, force: true }); } catch { /* held */ }
      try { rmSync(join(tmpdir(), `${n}.owner`), { force: true }); } catch { /* gone */ }
    }
  } catch { /* best effort */ }
}
sweepOrphans();

// The machine renders WebGL in software, so a few browsers at once is all it can carry: with thirty
// workers' stills running together, each took many minutes and many timed out. So runs queue for one
// of a few slots, shared by every run on the machine (lock files in the temp folder naming their owner).
const SLOTS = Number(process.env.SHOT_SLOTS || 4);
let slotFile = null;
const freeSlot = () => { if (slotFile) { try { rmSync(slotFile, { force: true }); } catch { /* gone */ } slotFile = null; } };
{
  const t0 = Date.now();
  let told = false;
  while (!slotFile) {
    for (let i = 0; i < SLOTS && !slotFile; i++) {
      const f = join(tmpdir(), `jigsaw-shot-slot-${i}.lock`);
      try {
        writeFileSync(f, String(process.pid), { flag: 'wx' });
        slotFile = f;
      } catch {
        try {
          const owner = Number(readFileSync(f, 'utf8'));
          const stale = Date.now() - statSync(f).mtimeMs > 15 * 60_000;
          if (!alive(owner) || stale) rmSync(f, { force: true });
        } catch { /* raced */ }
      }
    }
    if (slotFile) break;
    if (!told) { console.error(`waiting for one of ${SLOTS} browser slots (other stills are running)`); told = true; }
    if (Date.now() - t0 > 20 * 60_000) { console.error('gave up waiting for a browser slot'); process.exit(4); }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  if (told) console.error(`got a slot after ${Math.round((Date.now() - t0) / 1000)} s`);
}
process.on('exit', freeSlot);
for (const sig of ['SIGINT', 'SIGTERM', 'SIGBREAK', 'SIGHUP']) {
  try { process.on(sig, () => { freeSlot(); process.exit(130); }); } catch { /* not on this platform */ }
}

const profile = mkdtempSync(join(tmpdir(), 'jigsaw-shot-'));
writeFileSync(`${profile}.owner`, String(process.pid));
const chrome = spawn(exe, [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, `--window-size=${width},${height}`,
  '--hide-scrollbars', '--mute-audio', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
  '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--force-device-scale-factor=1',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
  'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });

let done = false;
let browser = null;       // a DevTools connection to the browser itself, once it is up
let pids = [];            // every process of this run's browser
const finish = async (code) => {
  if (done) return;
  done = true;
  if (browser && browser.readyState === 1) {
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, 3000);
      browser.addEventListener('close', () => { clearTimeout(timer); resolve(); });
      try { browser.send(JSON.stringify({ id: 1, method: 'Browser.close' })); } catch { clearTimeout(timer); resolve(); }
    });
  }
  for (const pid of pids) { try { process.kill(pid); } catch { /* ended */ } }
  try { chrome.kill(); } catch { /* gone already */ }
  await new Promise((resolve) => setTimeout(resolve, 300));
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* still held; the sweep clears it */ }
  try { rmSync(`${profile}.owner`, { force: true }); } catch { /* gone */ }
  process.exit(code);
};
setTimeout(() => { console.error(`timed out after ${timeout / 1000} s`); finish(3); }, timeout);

const endpoint = await new Promise((resolve, reject) => {
  let text = '';
  chrome.stderr.on('data', (chunk) => {
    text += chunk;
    const m = text.match(/DevTools listening on (ws:\/\/\S+)/);
    if (m) resolve(m[1]);
  });
  chrome.on('exit', () => reject(new Error('the browser closed before it was ready')));
}).catch((error) => { console.error(error.message); finish(2); });

// Learn the browser's own process ids and write them beside the profile, so that this run, or the
// sweep of a later run if this one is killed, can end them.
browser = new WebSocket(endpoint);
await new Promise((resolve) => {
  browser.addEventListener('open', () => browser.send(JSON.stringify({ id: 1, method: 'SystemInfo.getProcessInfo' })), { once: true });
  browser.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id !== 1) return;
    pids = (msg.result?.processInfo || []).map((p) => p.id).filter(Boolean);
    resolve();
  }, { once: true });
  browser.addEventListener('error', resolve, { once: true });
  setTimeout(resolve, 10_000);
});
try { writeFileSync(`${profile}.owner`, [process.pid, ...pids].join('\n')); } catch { /* temp gone */ }

const port = new URL(endpoint).port;
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const target = targets.find((t) => t.type === 'page');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));

let seq = 0;
const pending = new Map();
const problems = [];
ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
  } else if (msg.method === 'Runtime.exceptionThrown') {
    const d = msg.params.exceptionDetails;
    problems.push(`exception: ${d.exception?.description || d.text}`.slice(0, 400));
  } else if (msg.method === 'Runtime.consoleAPICalled' && (msg.params.type === 'error' || msg.params.type === 'warning')) {
    problems.push(`${msg.params.type}: ${msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`.slice(0, 400));
  }
});
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++seq;
  pending.set(id, { resolve, reject });
  ws.send(JSON.stringify({ id, method, params }));
});

try {
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  const loaded = new Promise((resolve) => {
    const on = (event) => {
      if (JSON.parse(event.data).method === 'Page.loadEventFired') {
        ws.removeEventListener('message', on);
        resolve();
      }
    };
    ws.addEventListener('message', on);
  });
  await send('Page.navigate', { url: new URL(page, base).href });
  await loaded;
  await new Promise((resolve) => setTimeout(resolve, wait));
  if (script.trim()) {
    const result = await send('Runtime.evaluate', {
      expression: `(async () => { ${script}\n})()`, awaitPromise: true, returnByValue: true, userGesture: true,
    });
    if (result.exceptionDetails) {
      console.log('SCRIPT FAILED:', result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    } else {
      console.log(JSON.stringify(result.result.value ?? null, null, 1));
    }
  } else if (isViewer) {
    // The viewer saves its sheet itself and then says so in its title; on a busy machine that can
    // take far longer than --wait, so wait for the title rather than leaving early with nothing saved.
    const result = await send('Runtime.evaluate', {
      expression: `(async () => { for (;;) { if (/^(saved |not saved|prop viewer: )/.test(document.title)) return document.title; await new Promise((r) => setTimeout(r, 500)); } })()`,
      awaitPromise: true, returnByValue: true,
    });
    console.log(result.result?.value ?? 'loaded', page);
  } else {
    console.log('loaded', page);
  }
  const seen = [...new Set(problems)];
  if (seen.length) console.log(`PAGE PROBLEMS (${seen.length}):\n` + seen.slice(0, 12).join('\n'));
  finish(0);
} catch (error) {
  console.error('failed:', error.message);
  finish(1);
}
