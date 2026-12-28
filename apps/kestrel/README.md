# Kestrel

_An app in [KeyDate Magic](../../README.md), performed as **Tell**. Served at `/kestrel`; only `public/` is
published — this file is not._

A stage polygraph. A volunteer rests a thumb on the round sensor, the pulse and
the trace react while they answer, and when they lift their thumb the phone
chimes **TRUTH** or buzzes **LIE** for the whole room to hear.

The reading is theatre, and the routine presents it that way: nobody believes a
phone reads a pulse through glass, any more than they believe the box in a comedy
lie-detector sketch. What the room can check, the verdict landing on the person
they suspected, is real in the sense that matters: it is decided by you, live,
and the prop never claims a choice anyone did not make.

It never decides anything by itself. Left alone it reads every answer as the
truth, so a volunteer who grabs it and plays finds a calm, believable toy. A lie
happens only when you ask for one.

## Installing it on the phone

Open **<https://play.keydate.ca/kestrel/>** in Safari, then **Share → Add to Home
Screen**, on wifi, once. Then put the phone in aeroplane mode and open it from
the home screen: if it loads, the service worker has it and it will work in a
basement. Updates arrive the same way as Clockwork's.

Before a show: **silent switch off, volume up.** The chime, the buzzer and the
heartbeat blips are what carry the routine past the front row. iPhones mute web
sounds when the silent switch is on.

## The handling

1. **You hold the phone**, screen towards the volunteer, as the "examiner".
2. **The volunteer rests a thumb on the sensor** and keeps it there while they
   answer. The status reads READING, the pulse shows, and a soft blip sounds on
   each beat.
3. **For a truth, do nothing.** When they lift their thumb: two rising tones and
   a green TRUTH.
4. **For a lie, rest your own thumb on the left or right edge of the screen**
   for about a second while their thumb is still on the sensor. The pulse climbs,
   the trace turns amber then red and starts to shake, and the blips get faster.
   You can let go straight away; the reading remembers. When they lift their
   thumb: a low buzzer and a flashing red LIE.
5. **Double-tap SUBJECT** at the top to move to the next volunteer. Each one
   gets a resting pulse of their own, between 66 and 82.

The crib card is behind a hold on the pulse icon, top left. Tap to close it.

### What makes it safe to hand over

- **The edge does nothing on its own.** It only counts while the sensor is also
  being touched, so a curious hand on the side of the screen changes nothing.
- **A brush is not a hold.** Under a third of a second on the edge, anywhere in a
  reading, never makes a lie. It takes about 0.7 seconds.
- **A tap is not a reading.** A thumb down for less than 0.8 seconds gives no
  verdict at all, only HOLD STEADY, so a slip announces nothing.
- **Every answer starts from calm.** The next reading cannot inherit the last
  lie, however quickly the volunteer puts their thumb back.
- **Where a touch lands first is what it is.** A thumb that slides off the sensor
  towards the edge does not become your edge hold.

`check.mjs` proves all of that over 2,500 simulated readings at 30, 60 and 120
frames a second.

## A routine to start from

Six to ten minutes, four volunteers, family-clean or cheeky depending on the
room.

1. **Calibration** (one volunteer): "Is your name Sam?" Truth. "Are you
   enjoying the party?" You decide. Easy laughs, and the room learns what the
   two sounds mean.
2. **Office questions** (each volunteer): "Have you ever replied all by
   mistake?" "Do you read the whole email before you answer?" The room decides
   what's true; you give them the verdict they're hoping for.
3. **The hidden chip** (all four): one volunteer secretly keeps a JW Magic poker
   chip, the others hold empty fists. Every one says "I don't have it." The
   phone catches the liar. How you know who has it is up to you and is not the
   app's job; any method you already use for a "which hand" piece works.
4. **The twist:** the phone is turned on you. "Is this all just a trick?" Your
   call.

Keep questions light. The laugh is always on the question, never on the
person, and nothing that could embarrass someone in front of their boss.

## Checking it

```bash
node apps/kestrel/check.mjs    # the verdict logic, every way a reading can go
node apps/kestrel/smoke.mjs    # drives a real browser with real multi-touch
node apps/kestrel/make-icons.mjs  # redraws the icons, no browser needed
```
