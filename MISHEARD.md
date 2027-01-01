# When Reflex mishears

“Misheard” in a lesson throws out the question and keeps the last 30 seconds of sound. The page that ends the lesson, and Settings under Microphone, hand all of them over as one file, `reflex-misheard-DATE.zip`. It is made for Claude, and this page is for the Claude that gets one: how to hear what went wrong, how to put it right without breaking something else, and how to put it online.

**The sounds stay out of this repository.** It is public, and each sound is half a minute of somebody’s home. The same goes for `record.json`. Unpack them in a folder of their own, and don’t commit, upload or quote from them.

## What is in the file

| | |
|---|---|
| `1.wav`, `2.wav`, … | up to 30 seconds before each tap, one channel, 16 bits, at the rate the phone recorded in |
| `1.json`, `2.json`, … | what was going on, with every time in seconds from the start of the sound |
| `record.json` | the practice record, the same as Settings, Backup file, Save (from the trial, add `--trial` when reading a backup file) |

In each `.json`:

- `why` is what the tap was taken to mean. “a wrong note”: a wrong note was on the page. “not heard”: part of the question had been played, or a key was struck, and nothing came of it. “the answer before”: nothing had been played since the question came up, so the answer before it was taken back.
- `happened` lists what was asked (`keys` are MIDI numbers, one list for each step), what was heard and by which listener, what was told wrong, and how each answer was marked. An `asked` with a time below zero was already up when the sound begins.
- `closer` is the closer listener’s last look at the question on the page, and `quick` is every frame in which the quick listener weighed something, with the reason it held back (`why`).
- `mic`, `settings`, `tune`, `room` and `usual` say how it was set, how far the piano and each of its keys stand from 440, how loud the room is and how loud the playing is as a rule. `copy` says whether it was the live page or the trial.

## Play it back

    python3 tools/heard.py reflex-misheard-2026-12-31.zip

It plays each sound into the page as it is built in this folder, with the same questions up at the same moments, and prints what Reflex made of it then and what it makes of it now. The same build gives the same answer, within a few hundredths of a second. `--page` takes another build, `--only 2` one sound, and `--all` adds everything the quick listener thought. It needs Playwright for Python and Chrome or Chromium.

## Find out why

1. **What was really played?** Look at the sound itself first: where the attacks are, which pitches start there. A wrong key that really was struck is not a mishearing. Say so, and kindly.
2. **Is it the sound?** `mic` should show the phone’s voice processing off. A level near silence, clipping, or a tuning far from 0 in `tune` explains a lot.
3. **Which listener said it?** `by: "mic"` is the quick one: `rxmListenFrame` and `rxmClosely` in `src/app.js`. `by: "row"` or `"closer look"` is the second look: `row` in `rxLineListener`, and the rules in `src/follow.js` that decide what is told (`rxRowTake`, `rxSoloTake`, `rxWrongSure`). In `closer`, `low` is how surely the asked key was struck, `key` how surely it was a key at all, and `clear` how surely the wrong one was; all three are odds, and 0 is even.
4. **Is it one sound, or a kind?** The README’s part on how it listens says what each listener is for and what it is known to be weak at.

## Put it right

Two versions are kept up side by side, with the same listening: the live page, whose source is the branch `live10-still`, and the trial in `new/`, whose source is `src/` here on `main`. `src/follow.js` and `src/misheard.js` are the same file in both, and so is `rxLineListener` inside `src/app.js`. A fix goes into both.

Never tune to one sound. A rule or a threshold that puts this one right has to hold on all the sounds in the file and on the tests below, and a change that trades one mistake for another isn’t a fix.

### The tests

`tools/ear` holds a made-up pianist who plays the page at recorded pianos, in made-up rooms, with knocks and words and slips among the notes. What was really played is known, so mistakes can be counted.

    bash tools/ear/fetch.sh few                                   three pianos and the noises, two minutes
    bash tools/ear/fetch.sh                                       all twenty and more, 5 GB
    cd tools/ear
    python3 lessons.py now.jsonl ../../index.html 6 300           six whole lessons, played right
    python3 lessons_sum.py -20 ~/reflex-ear/out/now.jsonl         what went wrong in them, and where
    python3 evenings.py now.jsonl ../../index.html 6 notes,daily,noisy,slips
    python3 score.py ~/reflex-ear/out/now.jsonl
    WORN=any python3 evenings.py now.jsonl ../../index.html 12 clean       notes and chords, all of them right: is any not heard?
    python3 practice.py ../../index.html 4                        the practice pages
    python3 reading.py ../../index.html stuck,twolearner,noisy 8  song lines, by somebody who stops, slips and starts a bar again
    python3 real.py ../../index.html "Ode to Joy" 2               a song in real time: when each note turned green, and whether the page held up
    python3 opening.py ../../index.html                           “Play middle C to begin”, at pianos in and out of tune
    node lines.mjs ../../src/app.js 0 60                          lines and rows straight into the closer listener

Everything they fetch and write goes to `~/reflex-ear` (or `REFLEX_EAR`), outside this folder. `PIANOS=iowa,tonejs` keeps an evening to those pianos. `WORN=-35,8,3` makes every piano one that nobody has tuned for years: how far off it stands, how far its keys stand from each other, and the strings of a key from each other, all in cents. With `WORN=any` it is another one every evening. Run the same numbers before the change and after it.

On December 30, 2026 version 10.4 had something wrong in 1 of 732 questions of whole lessons and in none of 66 scales, and told 1 right note in 4,000 wrong in lines and rows at two pianos it had never met. On December 31, 10.5 and 11.6 had nothing wrong in eight lessons more. Anything clearly worse than that is a step back.

Those pianos were all within some 25 cents of 440, and the sums left the opening step out. So nobody noticed that 10.2 to 10.5 no longer heard middle C on a piano 30 cents flat, and there the lesson never began. Real pianos often stand that far off. So test both: pianos in tune, and `WORN=any`.

On January 1, 2027, version 10.8 had nothing wrong in the 488 questions of eight lessons at pianos in tune (`lessons.py now.jsonl ../../index.html 8 400`). At pianos that nobody has tuned for years (`WORN=any`) it was 1 of 488, a chord that had to be played twice. The page’s own random choices repeat now too (`seed` in `bench.py`), so the same lesson can be played before a change and after it. `sounds` says which noises went into each question.

`lessons.py` leaves out the reading at the end of a lesson. So nobody noticed until December 31, 2026 that a song line was given up on after a stop of four and a half seconds. `reading.py` covers it: with 10.7 and 11.8, of 40 lines of each kind at most one was cut short, and about 1 right note in 400 was called wrong. In the lines for both hands it was the last step that was listened to before it had sounded for long enough. Since 10.8 and 11.9 it was 1 in 2,600.

Since 10.9 and 12.0 a lesson ends with whole songs, and the notes take their colours while they are played. `reading.py` follows those too. Over 291 lines in both versions, by players who stop, slip, start a bar again or have noise around them, 3 lines were cut short and none was left standing. At the end of a line 4 of 3,257 right notes were called wrong, and 5 of 89 wrong keys were let by. While he played, 5 of 2,885 right notes were red for a moment, and 73 of 80 wrong keys turned red. Half of the right notes were green within half a second of the key and nine in ten within 0.63, in the page’s own time. In real time (`real.py`) it is 0.6 to 0.7 seconds for one hand, and about one second for both.

Lines can also be played in real time, with Chrome’s microphone fed from a file (`real.py`). That showed what `reading.py` hadn’t: with both hands at an ordinary speed, a third of the keys went down without getting any louder, so they weren’t counted as strikes. When the last ones were missed, nothing looked again, and the line stood there for 40 seconds with every note played. The listener had heard them all along. So since 10.9 and 12.0 it also looks while something sounds, every half second, and what it finds is counted.

A line that ends on the keys it has just had can look finished one step early. There it waits some ten seconds while a note is missing, and four and a half when one was wrong.

**How long the listening takes** doesn’t show in the tests that run on a clock of their own. Until 10.9 and 12.0 it compared every note of a line with every strike. For the Habanera with both hands, 45 notes, that was 17 seconds of work for the first half of the line, and after six seconds the page did it over by itself and stood still. Since 10.10 and 12.1 it looks only where the whole could still come out better (`through` in `row`), which finds the same way through: 175 lines and rows came out the same to the last figure, and the whole Habanera takes 2.4 seconds. So a change to `row` is also timed, with `real.py` and a dense line: “Habanera from Carmen”, “Musette” or “Moonlight Sonata, first movement”, with both hands.

The first line of each of the 60 songs that both hands play as they are written, played without a slip at a learner’s speed, came to 1,806 right notes of 1,811.

### The networks

When rules won’t do it, the two networks in `src/ear.json` can learn more: `material.mjs` makes practice questions, `train.py` learns from them, `compare.py` holds two trainings against each other, and `export.py` writes the weights the page reads. The ones in the page have 123 numbers into 112, 32 and 1 for “was it a key?” and 214 into 128, 32 and 1 for “was it this one or that one?”, three of each. The first lines of each script say how to call it. Sounds from the owner’s piano can be used to check a training. Learning from them needs a yes first, and the weights would be public.

## Put it online

The owner uses it every day, and his progress lives only in his browsers, so nothing here may touch the record.

1. Raise `APP_BUILD_VERSION` in both versions, and add the one before it to `RX_OPEN_FROM`, or a lesson he left halfway is lost.
2. Build the live page on `live10-still` with `python3 build.py`, and copy `index.html` and `sw.js` to `main`. On `main`, build the trial with `python3 build.py --trial`.
3. Open both pages at a phone’s size and a Mac’s, and go through a lesson.
4. Commit, push both branches, and compare what is online with what is here.

Fixing what is misheard needs no asking. Anything he would see change on the screen is shown to him first, as a picture.

## Tell him

Which sounds there were, what was really played in each and what Reflex took it for, what is different now, and what still goes wrong. A few plain sentences will do. He will also want to know whether the lessons are working, and the record in the file can say:

    python3 tools/heard.py reflex-misheard-2026-12-31.zip --record      or a backup file, reflex-progress-DATE.json

Of the things asked again after a night, a week and four weeks, it counts how many were right. FSRS aims for 90%. Well under that at any wait, over a hundred answers or so, means the schedule or the teaching is off, and a week or two of answers is too little to say.
