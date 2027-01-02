import { chromium, devices } from 'playwright';
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Drives the vault in a real browser, at phone size, with real taps.
 *
 * `check.mjs` proves the lock; this proves it is wired to the screen: that the
 * keypad sets and confirms a combination, the glimpse shows only under a held
 * handle on a locked door, a wrong attempt is refused and the right one opens
 * it.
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
const pageUrl = `http://127.0.0.1:${PORT}/wren/`;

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
await page.waitForSelector('#pad');

const title = () => page.textContent('#status b');
const tapCode = async (code) => {
  for (const d of code) await page.tap(`#pad button[data-digit="${d}"]`);
};
const glimpse = () =>
  page.evaluate(() => {
    const el = document.getElementById('glimpse');
    return { text: el.textContent, shown: el.classList.contains('show') };
  });
async function holdHandle(ms) {
  const box = await page.locator('#handle').boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.evaluate(
    ({ x, y }) => {
      const t = new Touch({
        identifier: 9,
        target: document.getElementById('handle'),
        clientX: x,
        clientY: y,
      });
      document
        .getElementById('handle')
        .dispatchEvent(
          new TouchEvent('touchstart', { touches: [t], changedTouches: [t], bubbles: true }),
        );
    },
    { x, y },
  );
  await page.waitForTimeout(ms);
}
async function releaseHandle() {
  await page.evaluate(() => {
    const t = new Touch({
      identifier: 9,
      target: document.getElementById('handle'),
      clientX: 0,
      clientY: 0,
    });
    document
      .getElementById('handle')
      .dispatchEvent(
        new TouchEvent('touchend', { touches: [], changedTouches: [t], bubbles: true }),
      );
  });
}

check('it opens asking for a combination', (await title()) === 'SET A COMBINATION');
check(
  'and says not to use a real PIN',
  ((await page.textContent('#status small')) ?? '').includes('Not a real PIN'),
);

await holdHandle(800);
check('the handle shows nothing before the door is locked', (await glimpse()).text === '');
await releaseHandle();

await tapCode('7319');
check('four digits ask for confirmation', (await title()) === 'TYPE IT AGAIN');
await tapCode('7391');
check('a mismatch starts again', (await title()) === "THOSE DIDN'T MATCH");
await tapCode('7319');
await tapCode('7319');
check('a matching confirmation locks the door', (await title()) === 'LOCKED');
check(
  'and the keypad is put away',
  await page.evaluate(() => document.getElementById('pad').classList.contains('hidden')),
);

await holdHandle(150);
check('a quick touch on the handle shows nothing', (await glimpse()).shown === false);
await releaseHandle();
await holdHandle(800);
const seen = await glimpse();
check(
  'a held handle shows the combination',
  seen.shown && seen.text.replace(/ /g, '') === '7319',
  seen.text,
);
await releaseHandle();
check('and letting go hides it', (await glimpse()).text === '');

await page.tap('#open');
await tapCode('1111');
check('a wrong attempt is refused', (await title()) === 'ACCESS DENIED');
check(
  'and the door stays locked',
  await page.evaluate(() => !document.getElementById('open').classList.contains('hidden')),
);

await page.tap('#open');
await tapCode('7319');
check('the right combination opens it', (await title()) === 'OPENED');
await holdHandle(800);
check('nothing shows once it is open', (await glimpse()).text === '');
await releaseHandle();

await page.tap('#again');
check('NEW VAULT starts over', (await title()) === 'SET A COMBINATION');

check('no page errors', errors.length === 0, errors[0]);

await browser.close();
server.kill();
console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
