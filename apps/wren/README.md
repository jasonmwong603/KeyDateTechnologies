# Wren

_An app in [KeyDate Magic](../../README.md), performed as **The Vault**. Served at
`/wren`; only `public/` is published — this file is not._

A PIN divination. A volunteer sets a made-up four-digit combination on a digital
vault, in private, and locks it. You name the four digits. They type what you
said, and the door swings open, because it was their combination and the lock
only opens for that.

## What is real, and what is not

**The lock is real.** The door opens for the volunteer's own combination and for
nothing else — `check.mjs` sets, locks and opens all 10,000 combinations and
tries 399,960 wrong ones against forty of them. So the finish is a genuine test
the room watches being passed, which is the rule this repository lives by: the
prop does not lie about the part that is visible.

**The knowledge is the secret.** While the door is locked, a press and hold on
the gold handle shows the combination faintly under it, for as long as you hold.
Half a second is needed, so a tap shows nothing, and it shows nothing at all in
any other state — a volunteer who holds the handle before locking, while typing
or after opening sees an empty door.

**Nothing is kept.** The screen asks for "any four numbers, not a real PIN", and
the app is built as though someone will ignore that. The combination lives only
in memory while the door is locked. It is wiped the moment the door opens, on
NEW VAULT, on "Start over now", and by itself after 30 minutes. Nothing is
written to storage and nothing is sent anywhere; there is no network code in the
page at all beyond the service worker that caches its own files.

## Installing it on the phone

Open **<https://play.keydate.ca/wren/>** in Safari, then **Share → Add to Home
Screen**, once, on wifi. Check it in aeroplane mode. Silent switch off and volume
up before a show: the lock clunk, the buzzer and the opening chime carry the
routine to the back of the room.

## The handling

1. **Turn away.** The volunteer types any four numbers, then types them again to
   confirm. A mismatch says so and starts again. On a match the door locks with
   a clunk and the keypad is put away.
2. **Take the phone to show the room it's locked.** Press and hold the handle for
   about half a second. Read the digits. Let go.
3. **Reveal them your way**, one at a time, writing each on a pad the room can
   see.
4. **Hand it back.** They press OPEN and type the numbers you called out. The
   door swings open, with the attempt count under it ("First try.").
5. **NEW VAULT** for the next one.

Stray touches are harmless: while the door is locked the keypad is gone, and an
attempt abandoned half way (Cancel) leaves the lock exactly as it was.

The crib card is behind a hold on the lock icon, top left, with "Start over now"
inside it.

## A routine to start from

Five to eight minutes, one volunteer plus a second to hold the pad.

1. **The setup.** "Think of four numbers. Not your bank PIN — I'm a magician, not
   a criminal." Big laugh, and it tells the room the code is made up.
2. **The lock.** They set it with you turned away. The clunk plays.
3. **The read.** You hold the phone up to show it's locked, and then work one
   digit at a time: "Your first number is low... not a zero... a 3." The second
   volunteer writes each digit as you say it.
4. **The test.** The volunteer types your four digits themselves. The door
   swings open.

## Checking it

```bash
node apps/wren/check.mjs       # the lock: every combination, and every wrong guess
node apps/wren/smoke.mjs       # drives a real browser with taps and a held handle
node apps/wren/make-icons.mjs  # redraws the icons, no browser needed
```
