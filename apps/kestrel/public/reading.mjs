/*
 * The reading behind Tell: how stressed the "subject" looks, moment to moment,
 * and what the verdict is when they let go of the sensor.
 *
 * Kept apart from the page so `check.mjs` can prove it from a terminal. The
 * page only draws what this returns and plays the sounds; every decision about
 * truth or lie is made here, and nowhere else.
 *
 * The whole design rests on one rule: the phone never decides anything by
 * itself. A spectator who picks it up and presses the sensor gets a calm,
 * believable, truthful reading every time, for as long as they like. Only the
 * performer's hand on the edge of the screen raises the stress, and it has to
 * stay there long enough that a brush or a grip adjustment cannot do it.
 */

/** Seconds of edge hold that take stress from calm to the top. */
export const RISE_SECONDS = 1.2;

/** Seconds for stress to fall from the top back to calm once the edge is let go. */
export const FALL_SECONDS = 2.4;

/** Peak stress during a reading at or above this is a lie. */
export const LIE_THRESHOLD = 0.5;

/**
 * A reading shorter than this is not a reading: a tap, a slip, a thumb put
 * down and lifted to reposition. It produces no verdict at all, so nothing can
 * be announced by accident.
 */
export const MIN_READING_SECONDS = 0.8;

/** Beats per minute the subject's resting pulse may start at. */
export const BASELINE_RANGE = [66, 82];

/** How far stress lifts the pulse, at the top. */
export const STRESS_BPM = 36;

/** Deterministic, so a failure can be reproduced exactly. */
export function makeRandom(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** A fresh subject: a resting pulse of their own, calm, no reading under way. */
export function createSubject(number, random = Math.random) {
  const [low, high] = BASELINE_RANGE;
  return {
    number,
    baseline: Math.round(low + random() * (high - low)),
    stress: 0,
    reading: null,
    lastVerdict: null,
  };
}

/**
 * Moves stress on by `dt` seconds.
 *
 * `edgeHeld` counts only while the sensor is also being touched. That is what
 * makes the prop safe to hand around: the edge does nothing on its own, so a
 * curious hand on the side of the screen changes nothing anybody can see.
 */
export function step(subject, dt, { sensorHeld, edgeHeld }) {
  const rising = sensorHeld && edgeHeld;
  const next = rising ? subject.stress + dt / RISE_SECONDS : subject.stress - dt / FALL_SECONDS;
  subject.stress = Math.min(1, Math.max(0, next));

  if (subject.reading) {
    subject.reading.seconds += dt;
    subject.reading.peak = Math.max(subject.reading.peak, subject.stress);
  }
  return subject;
}

/**
 * The sensor has been touched: a reading starts, from calm.
 *
 * Every answer is read from a fresh baseline. Without this, a volunteer who
 * answers again a second after a lie would inherit the lie, because stress
 * takes a moment to fall: the one way this prop could call an honest person a
 * liar without the performer asking it to.
 */
export function beginReading(subject) {
  subject.stress = 0;
  subject.reading = { seconds: 0, peak: 0 };
  return subject;
}

/**
 * The sensor has been let go: the verdict, or null when the touch was too
 * short to count as a reading.
 */
export function endReading(subject) {
  const reading = subject.reading;
  subject.reading = null;
  if (!reading || reading.seconds < MIN_READING_SECONDS) return null;
  const verdict = reading.peak >= LIE_THRESHOLD ? 'lie' : 'truth';
  subject.lastVerdict = verdict;
  return verdict;
}

/** The pulse the readout shows, rounded, with a little natural drift. */
export function bpm(subject, time) {
  const drift = Math.sin(time * 0.7) * 1.5 + Math.sin(time * 1.9) * 0.8;
  return Math.round(subject.baseline + subject.stress * STRESS_BPM + drift);
}

/**
 * The height of the trace at `time`, from -1 to 1.
 *
 * A pulse shape at the subject's heart rate, riding on a slow sway. Stress
 * makes the beats taller and sharper and adds a tremor, so a lie looks like a
 * lie from the back of the room before the verdict says so.
 */
export function trace(subject, time, rate = bpm(subject, time)) {
  const phase = (time * rate) / 60;
  const t = phase - Math.floor(phase);
  // A sharp upstroke and a slower fall, roughly the shape of a pulse.
  const beat = t < 0.12 ? Math.sin((t / 0.12) * Math.PI) : -0.18 * Math.exp(-(t - 0.12) * 6);
  const sway = Math.sin(time * 0.9) * 0.12;
  const tremor =
    subject.stress *
    (Math.sin(time * 37.0) * 0.12 + Math.sin(time * 53.0) * 0.08 + Math.sin(time * 11.0) * 0.1);
  const height = 0.55 + subject.stress * 0.4;
  const value = beat * height + sway + tremor;
  return Math.max(-1, Math.min(1, value));
}
