import { chromium, devices } from 'playwright';
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Drives Tell in a real browser, at phone size, with real multi-touch.
 *
 * `check.mjs` proves the verdict logic; this proves it is wired to fingers:
 * that a thumb on the sensor starts a reading, that the performer's edge
 * touch is the only thing that turns it into a lie, and that the verdict
 * actually reaches the screen.
 */

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..');

/*
 * Served by the real host, not opened off the disk.
 *
 * A `file://` page has no usable local storage — Chromium refuses it — so the
 * app correctly fell back to its setup screen and nothing could be tested.
 * Going through the host is more honest anyway: it exercises the mount, the
 * slug and the content types the app actually arrives through.
 */
// A port picked per run, and a server that cannot outlive the run.
//
// A fixed port plus a test that only stops the host on success is a test that
// leaks a listener the first time a check throws — and every run after that
// fails to bind, for a reason that has nothing to do with the app.
const PORT = 8200 + Math.floor(Math.random() * 600);
const server = spawn(process.execPath, [path.join(repoRoot, 'host', 'server.mjs')], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'inherit'],
});
process.on('exit', () => server.kill());
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(1));

await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('host did not start')), 10000);
  server.stdout.on('data', (chunk) => {
    if (String(chunk).includes('magic apps on')) {
      clearTimeout(timer);
      resolve();
    }
  });
});
const pageUrl = `http://127.0.0.1:${PORT}/kestrel/`;

function launchOptions() {
  if (process.env.CHROMIUM_PATH) return { executablePath: process.env.CHROMIUM_PATH };
  const root = '/opt/pw-browsers';
  if (!existsSync(root)) return {};
  for (const entry of readdirSync(root)) {
    if (!entry.startsWith('chromium')) continue;
    for (const inner of ['chrome-linux64', 'chrome-linux']) {
      const candidate = path.join(root, entry, inner, 'chrome');
      if (existsSync(candidate)) return { executablePath: candidate };
    }
  }
  return {};
}

let failures = 0;
const check = (label, ok, detail = '') => {
  if (!ok) failures += 1;
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${label}${detail ? ` — ${detail}` : ''}`);
};

const browser = await chromium.launch(launchOptions());
const context = await browser.newContext({ ...devices['iPhone 13 Pro'], hasTouch: true });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(String(error)));
page.on('console', (message) => {
  if (message.type() !== 'error') return;
  // The browser asks for /favicon.ico unprompted and the host refuses it, as it
  // refuses everything outside an app. That is the host working, not the page
  // failing.
  if ((message.location()?.url ?? '').includes('/favicon.ico')) return;
  errors.push(message.text());
});

await page.goto(pageUrl);
await page.waitForSelector('#sensor');

/** Puts fingers down or lifts them, as one TouchEvent, like a phone does. */
async function touch(type, points) {
  await page.evaluate(
    ({ type, points }) => {
      const make = ([x, y, id]) =>
        new Touch({ identifier: id, target: document.body, clientX: x, clientY: y });
      const changed = points.map(make);
      document.body.dispatchEvent(
        new TouchEvent(type, {
          touches: type === 'touchstart' ? changed : [],
          changedTouches: changed,
          bubbles: true,
          cancelable: true,
        }),
      );
    },
    { type, points },
  );
}

const sensor = await page.evaluate(() => {
  const r = document.getElementById('sensor').getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
});
const viewport = page.viewportSize();
const edge = [6, sensor.y, 2];
const thumb = [sensor.x, sensor.y, 1];
const verdict = () => page.evaluate(() => document.getElementById('verdict').className);

check(
  'it opens ready for a thumb',
  (await page.textContent('#status')) === 'PLACE THUMB ON SENSOR',
);

// A truthful answer: the sensor alone.
await touch('touchstart', [thumb]);
await page.waitForTimeout(400);
check('a thumb on the sensor starts a reading', (await page.textContent('#status')) === 'READING');
check('and the pulse shows', /^\d+$/.test(await page.textContent('#bpm')));
await page.waitForTimeout(1400);
await touch('touchend', [thumb]);
check('lifting it gives the truth', (await verdict()) === 'show truth', await verdict());

// A lie: the performer's edge touch while the sensor is held.
await page.waitForTimeout(300);
await touch('touchstart', [thumb]);
await touch('touchstart', [edge]);
await page.waitForTimeout(1200);
await touch('touchend', [edge]);
await page.waitForTimeout(600);
await touch('touchend', [thumb]);
check(
  'an edge hold during the reading gives a lie',
  (await verdict()) === 'show lie',
  await verdict(),
);

// The edge on its own does nothing.
await page.waitForTimeout(300);
await touch('touchstart', [edge]);
await page.waitForTimeout(1500);
await touch('touchend', [edge]);
await touch('touchstart', [thumb]);
await page.waitForTimeout(1400);
await touch('touchend', [thumb]);
check(
  'an edge hold with no sensor is ignored',
  (await verdict()) === 'show truth',
  await verdict(),
);

// A tap is not a reading.
await page.evaluate(() => (document.getElementById('verdict').className = ''));
await touch('touchstart', [thumb]);
await page.waitForTimeout(200);
await touch('touchend', [thumb]);
check('a quick tap gives no verdict', (await verdict()) === '', await verdict());

// The middle of the screen is not an edge.
await touch('touchstart', [thumb]);
await touch('touchstart', [[viewport.width / 2, 80, 3]]);
await page.waitForTimeout(1200);
await touch('touchend', [[viewport.width / 2, 80, 3]]);
await page.waitForTimeout(400);
await touch('touchend', [thumb]);
check(
  'a second touch away from the edges stays truthful',
  (await verdict()) === 'show truth',
  await verdict(),
);

check('no page errors', errors.length === 0, errors[0]);

await browser.close();
server.kill();
console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
