// Proves the one thing Tell cannot get wrong: the verdict.
// Run with: node apps/kestrel/check.mjs
//
// A polygraph that calls a truthful volunteer a liar by accident is worse than
// no prop at all, because the room laughs at the wrong person. So every way a
// reading can go is simulated here, frame by frame, at the frame rates a phone
// actually runs at, and the verdict has to come out the same every time.

import {
  createSubject,
  step,
  beginReading,
  endReading,
  bpm,
  trace,
  makeRandom,
  RISE_SECONDS,
  LIE_THRESHOLD,
  MIN_READING_SECONDS,
  BASELINE_RANGE,
} from './public/reading.mjs';

const problems = [];
const note = (line) => problems.push(line);
const random = makeRandom(20261228);

/**
 * Runs one reading. `edge` is a list of [from, to] seconds, measured from the
 * start of the reading, during which the performer's thumb is on the edge.
 */
function reading({ seconds, edge = [], fps = 60, startStress = 0 }) {
  const subject = createSubject(1, random);
  subject.stress = startStress;
  beginReading(subject);
  const dt = 1 / fps;
  for (let t = 0; t < seconds; t += dt) {
    const edgeHeld = edge.some(([from, to]) => t >= from && t < to);
    step(subject, dt, { sensorHeld: true, edgeHeld });
  }
  return endReading(subject);
}

const FRAME_RATES = [30, 60, 120];
let runs = 0;

// --- 1. Left alone, it always tells the truth ------------------------------
// The prop has to survive a stranger playing with it. With no edge touch, no
// length of reading may ever come out as a lie.
for (const fps of FRAME_RATES) {
  for (let seconds = MIN_READING_SECONDS; seconds <= 30; seconds += 0.37) {
    runs += 1;
    const verdict = reading({ seconds, fps });
    if (verdict !== 'truth') note(`no edge, ${seconds.toFixed(2)}s at ${fps}fps gave ${verdict}`);
  }
}

// --- 2. A short tap is no reading at all --------------------------------------
for (const fps of FRAME_RATES) {
  for (let seconds = 0.02; seconds < MIN_READING_SECONDS - 0.05; seconds += 0.05) {
    runs += 1;
    const verdict = reading({ seconds, edge: [[0, seconds]], fps });
    if (verdict !== null) note(`a ${seconds.toFixed(2)}s tap gave ${verdict}, expected nothing`);
  }
}

// --- 3. A brush of the edge cannot make a lie ---------------------------------
// Adjusting a grip touches the edge for a moment. Anything under a third of a
// second, anywhere in the reading, must leave it truthful.
for (const fps of FRAME_RATES) {
  for (let at = 0; at < 4; at += 0.25) {
    for (const length of [0.05, 0.15, 0.3]) {
      runs += 1;
      const verdict = reading({ seconds: 5, edge: [[at, at + length]], fps });
      if (verdict !== 'truth') note(`a ${length}s brush at ${at}s gave ${verdict}`);
    }
  }
}

// --- 4. A deliberate hold always makes a lie ----------------------------------
// About a second of thumb on the edge, at any point while the sensor is held,
// even if the performer lets go long before the volunteer lifts their thumb.
const HOLD = RISE_SECONDS * LIE_THRESHOLD + 0.1;
for (const fps of FRAME_RATES) {
  for (let at = 0; at < 6; at += 0.25) {
    runs += 1;
    const verdict = reading({ seconds: at + HOLD + 3, edge: [[at, at + HOLD]], fps });
    if (verdict !== 'lie') note(`a ${HOLD.toFixed(2)}s hold at ${at}s gave ${verdict}`);
  }
}

// --- 5. The next answer starts calm -------------------------------------------
// A lie takes stress to the top. The very next reading, even one that starts
// the instant the last one ended, must be truthful unless the edge is held
// again; otherwise an honest answer could inherit the last lie.
{
  const subject = createSubject(1, random);
  beginReading(subject);
  for (let t = 0; t < 3; t += 1 / 60) step(subject, 1 / 60, { sensorHeld: true, edgeHeld: true });
  runs += 1;
  if (endReading(subject) !== 'lie') note('three seconds of edge did not give a lie');
  for (const gap of [0, 1 / 60, 0.2, 0.5, 1]) {
    for (let t = 0; t < gap; t += 1 / 60)
      step(subject, 1 / 60, { sensorHeld: false, edgeHeld: false });
    beginReading(subject);
    for (let t = 0; t < 2; t += 1 / 60)
      step(subject, 1 / 60, { sensorHeld: true, edgeHeld: false });
    runs += 1;
    const next = endReading(subject);
    if (next !== 'truth') note(`an answer ${gap.toFixed(2)}s after a lie gave ${next}`);
    // Lie again so every gap starts from the top.
    beginReading(subject);
    for (let t = 0; t < 3; t += 1 / 60) step(subject, 1 / 60, { sensorHeld: true, edgeHeld: true });
    endReading(subject);
  }
}

// --- 6. The edge alone does nothing -------------------------------------------
{
  const subject = createSubject(1, random);
  for (let t = 0; t < 10; t += 1 / 60) step(subject, 1 / 60, { sensorHeld: false, edgeHeld: true });
  runs += 1;
  if (subject.stress !== 0) note(`edge without sensor raised stress to ${subject.stress}`);
}

// --- 7. The numbers on screen stay believable ----------------------------------
let lowest = Infinity;
let highest = -Infinity;
let traceOut = 0;
for (let i = 0; i < 2000; i += 1) {
  const subject = createSubject(i, random);
  subject.stress = random();
  const time = random() * 600;
  const rate = bpm(subject, time);
  lowest = Math.min(lowest, rate);
  highest = Math.max(highest, rate);
  const value = trace(subject, time);
  if (!(value >= -1 && value <= 1)) traceOut += 1;
  if (subject.baseline < BASELINE_RANGE[0] || subject.baseline > BASELINE_RANGE[1]) {
    note(`baseline ${subject.baseline} outside ${BASELINE_RANGE}`);
  }
}
runs += 2000;
if (lowest < 55 || highest > 130) note(`pulse ran from ${lowest} to ${highest}`);
if (traceOut) note(`${traceOut} trace values left the scope`);

console.log(`readings simulated ${runs}`);
console.log(`lie needs           ${HOLD.toFixed(2)}s of edge, a brush of 0.3s never counts`);
console.log(`short tap           under ${MIN_READING_SECONDS}s gives no verdict`);
console.log(`pulse on screen     ${lowest} to ${highest} bpm`);

if (problems.length) {
  console.error(`\n${problems.length} problem(s):`);
  for (const line of problems.slice(0, 20)) console.error(`  ${line}`);
  process.exit(1);
}
console.log('\nThe verdict is yours, and only yours.');
