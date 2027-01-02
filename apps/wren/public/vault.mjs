/*
 * The vault's rules: setting a combination, locking it, and opening it.
 *
 * Kept apart from the page so `check.mjs` can prove it from a terminal. The
 * page draws what this returns and plays the sounds; whether the door opens is
 * decided here and nowhere else.
 *
 * Two promises the whole routine rests on:
 *
 * 1. The lock is genuine. The door opens for the volunteer's own combination
 *    and for nothing else, so the moment they type the numbers you called out
 *    and it swings open is a real test passed, not a screen that was going to
 *    open anyway.
 * 2. The combination is never kept. It lives in this object while the vault
 *    is locked, is wiped the moment the door opens or the vault is reset, and
 *    is wiped by itself after WIPE_AFTER_MS in case a performance is abandoned.
 *    Nothing is written to storage and nothing is sent anywhere. The screen
 *    tells volunteers not to use a real PIN; this is what makes it harmless if
 *    one does anyway.
 */

export const LENGTH = 4;

/** A locked vault forgets its combination after this long, opened or not. */
export const WIPE_AFTER_MS = 30 * 60 * 1000;

/**
 * States, in the order a routine moves through them.
 *
 * - `set`     the volunteer types a combination
 * - `confirm` they type it again
 * - `locked`  the door is shut; the keypad is put away
 * - `entry`   someone is typing a combination to open it
 * - `opened`  the door is open and the combination is gone
 */
export function createVault(now = 0) {
  return {
    state: 'set',
    typed: '',
    combination: null,
    first: null,
    attempts: 0,
    lockedAt: null,
    now,
  };
}

/** The clock moves on. A vault left locked too long forgets its combination. */
export function tick(vault, now) {
  vault.now = now;
  if (
    vault.combination !== null &&
    vault.lockedAt !== null &&
    now - vault.lockedAt >= WIPE_AFTER_MS
  ) {
    Object.assign(vault, createVault(now));
    vault.expired = true;
  }
  return vault;
}

const accepting = (vault) =>
  vault.state === 'set' || vault.state === 'confirm' || vault.state === 'entry';

/**
 * A digit key. Returns what happened, so the page knows which sound to play:
 * `typed`, `ignored`, `mismatch` (the confirmation did not match), `locked`,
 * `denied` (wrong combination) or `opened`.
 */
export function press(vault, digit) {
  if (!accepting(vault)) return 'ignored';
  if (!/^[0-9]$/.test(String(digit))) return 'ignored';
  if (vault.typed.length >= LENGTH) return 'ignored';
  vault.typed += String(digit);
  if (vault.typed.length < LENGTH) return 'typed';
  return complete(vault);
}

function complete(vault) {
  const code = vault.typed;
  vault.typed = '';
  if (vault.state === 'set') {
    vault.first = code;
    vault.state = 'confirm';
    return 'typed';
  }
  if (vault.state === 'confirm') {
    if (code !== vault.first) {
      vault.first = null;
      vault.state = 'set';
      return 'mismatch';
    }
    vault.combination = code;
    vault.first = null;
    vault.state = 'locked';
    vault.lockedAt = vault.now;
    vault.attempts = 0;
    return 'locked';
  }
  // entry
  vault.attempts += 1;
  if (code === vault.combination) {
    vault.combination = null;
    vault.lockedAt = null;
    vault.state = 'opened';
    return 'opened';
  }
  vault.state = 'locked';
  return 'denied';
}

/** The backspace key. */
export function erase(vault) {
  if (!accepting(vault)) return 'ignored';
  vault.typed = vault.typed.slice(0, -1);
  return 'typed';
}

/** OPEN on the locked door: the keypad comes out for an attempt. */
export function beginEntry(vault) {
  if (vault.state !== 'locked') return 'ignored';
  vault.state = 'entry';
  vault.typed = '';
  return 'entry';
}

/** Put the keypad away again without an attempt. */
export function cancelEntry(vault) {
  if (vault.state !== 'entry') return 'ignored';
  vault.state = 'locked';
  vault.typed = '';
  return 'locked';
}

/**
 * The performer's glimpse: the combination, only while the door is locked.
 * In every other state there is nothing to see, which is also what makes a
 * curious hold by a volunteer harmless.
 */
export function peek(vault) {
  return vault.state === 'locked' ? vault.combination : null;
}

/** Start over from nothing. */
export function reset(vault, now = vault.now) {
  Object.assign(vault, createVault(now));
  return vault;
}
