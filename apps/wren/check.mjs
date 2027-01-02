// Proves the vault is a real lock, and that it forgets.
// Run with: node apps/wren/check.mjs
//
// The payoff of the routine is the volunteer typing the numbers you called out
// and the door opening. That only means something if the door could not have
// opened for anything else, so every combination is set, locked and opened
// here, and every wrong guess is tried against a spread of them.

import {
  createVault,
  press,
  erase,
  beginEntry,
  cancelEntry,
  peek,
  reset,
  tick,
  LENGTH,
  WIPE_AFTER_MS,
} from './public/vault.mjs';

const problems = [];
const note = (line) => problems.push(line);
const pad = (n) => String(n).padStart(LENGTH, '0');
const type = (vault, code) => [...code].map((d) => press(vault, d)).at(-1);

function lockedWith(code, now = 0) {
  const vault = createVault(now);
  type(vault, code);
  const result = type(vault, code);
  return { vault, result };
}

// --- 1. Every combination sets, locks and opens -------------------------------
let opened = 0;
for (let n = 0; n < 10 ** LENGTH; n += 1) {
  const code = pad(n);
  const { vault, result } = lockedWith(code);
  if (result !== 'locked') note(`${code} did not lock (${result})`);
  if (peek(vault) !== code) note(`${code} glimpsed as ${peek(vault)}`);
  beginEntry(vault);
  if (type(vault, code) === 'opened') opened += 1;
  else note(`${code} did not open with itself`);
  if (vault.combination !== null || peek(vault) !== null) note(`${code} was kept after opening`);
}

// --- 2. Nothing else opens it ---------------------------------------------------
// Forty combinations, including the easy ones people pick, against every
// other four-digit guess: 399,960 wrong attempts.
const sample = ['0000', '1234', '1111', '2580', '0852', '9999', '1004', '4321'];
for (let i = 0; sample.length < 40; i += 1) sample.push(pad((i * 7919 + 13) % 10 ** LENGTH));
let wrong = 0;
for (const code of sample) {
  const { vault } = lockedWith(code);
  for (let n = 0; n < 10 ** LENGTH; n += 1) {
    const guess = pad(n);
    if (guess === code) continue;
    beginEntry(vault);
    const result = type(vault, guess);
    wrong += 1;
    if (result !== 'denied') {
      note(`${code} opened for ${guess}`);
      break;
    }
  }
  if (peek(vault) !== code) note(`${code} changed after wrong guesses`);
}

// --- 3. A mismatched confirmation locks nothing ---------------------------------
{
  const vault = createVault();
  type(vault, '1234');
  const result = type(vault, '1243');
  if (result !== 'mismatch' || vault.state !== 'set' || vault.combination !== null) {
    note(`a mismatch left the vault ${vault.state}`);
  }
}

// --- 4. Stray touches cannot change a locked combination -----------------------
// The volunteer holds the phone afterwards and cannot see what is safe to
// touch. Keys, delete and cancel while locked must all do nothing.
{
  const { vault } = lockedWith('7319');
  for (const d of '0123456789') press(vault, d);
  erase(vault);
  cancelEntry(vault);
  if (peek(vault) !== '7319' || vault.state !== 'locked')
    note('stray presses changed a locked vault');
  // An attempt abandoned half way leaves the lock as it was.
  beginEntry(vault);
  press(vault, '7');
  press(vault, '3');
  cancelEntry(vault);
  beginEntry(vault);
  if (type(vault, '7319') !== 'opened') note('an abandoned attempt spoiled the next one');
}

// --- 5. Delete works while typing -------------------------------------------------
{
  const vault = createVault();
  press(vault, '5');
  press(vault, '6');
  erase(vault);
  type(vault, '789');
  type(vault, '5789');
  if (peek(vault) !== '5789') note(`delete while typing gave ${peek(vault)}`);
}

// --- 6. Nothing is glimpsed outside the locked door ------------------------------
{
  const vault = createVault();
  const seen = [];
  seen.push(peek(vault));
  press(vault, '4');
  seen.push(peek(vault));
  type(vault, '420');
  seen.push(peek(vault)); // confirming
  type(vault, '4420');
  beginEntry(vault);
  seen.push(peek(vault)); // mid-attempt
  cancelEntry(vault);
  beginEntry(vault);
  type(vault, '4420');
  seen.push(peek(vault)); // opened
  if (seen.some((s) => s !== null)) note(`glimpsed outside the locked door: ${seen}`);
}

// --- 7. It forgets by itself ---------------------------------------------------
{
  const { vault } = lockedWith('2468', 1000);
  tick(vault, 1000 + WIPE_AFTER_MS - 1);
  if (peek(vault) !== '2468') note('forgot too early');
  tick(vault, 1000 + WIPE_AFTER_MS);
  if (vault.combination !== null || vault.state !== 'set')
    note('did not forget after the time limit');
  const again = lockedWith('1357').vault;
  reset(again);
  if (again.combination !== null) note('reset kept the combination');
}

console.log(`combinations opened ${opened} of ${10 ** LENGTH}`);
console.log(`wrong guesses       ${wrong}, all denied`);
console.log(`forgets after       ${WIPE_AFTER_MS / 60000} minutes, on opening, and on reset`);

if (problems.length) {
  console.error(`\n${problems.length} problem(s):`);
  for (const line of problems.slice(0, 20)) console.error(`  ${line}`);
  process.exit(1);
}
console.log('\nOnly their combination opens it, and then it is gone.');
