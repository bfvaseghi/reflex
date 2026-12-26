# Reflex

A piano trainer that listens through the microphone. It teaches the notes of the staff and the chords, by name and on the page, until they are known by heart, and beside them scales, inversions, sharps and flats, intervals and key signatures. It starts by finding out what you know. Then a short lesson each day brings back what is due, teaches three chords and a set of notes, asks for them on the staff, plays them in songs, and ends with music you haven’t seen.

- **Today** is the lesson. It says what the lesson holds before you start, part by part, and which chords are new and what they bring.
- **Memorize** is for choosing. At the top are the chords to work on now; under them each topic, where you can learn the next few things, be tested on what you have, play notes or chords in a row, or tap exactly the ones you want. “The program” shows every chord and note in the order they come, how far you are and when you will have met them all. “Songs with your chords” is every song you can play four chords of. “Read something new” gives one line of music after another. It all goes on the same record as the lesson.
- **Stats** answers seven questions: how much is memorized, how much stays, how fast you are, what you mix up, what is coming, how long you have played, and how your reading is going. Each has one picture and the study behind it.

Live at https://bfvaseghi.github.io/reflex/

## What is here

| | |
|---|---|
| `index.html`, `sw.js`, `manifest.webmanifest`, fonts, icons, libraries, `piano.bin` | the live page: version 10 with everything on the lesson page standing still and rhythm out of the lessons. Its source is the branch `live10-still` |
| `new/` | version 11, to try before it goes live |
| `src/`, `build.py` | version 11’s parts (version 9’s are at commit 8dbe3f6) |
| `licenses/` | the licenses of the type, the icons, the piano and the lead sheets |

## How it looks

Everything is drawn as music. Today’s lesson is a line of what is due and what is new, a week is an octave whose keys go down as the days are played, a topic is a line of its own notes, and a chart is notes on five lines. Purple is being learned, blue has held a week, green is memorized, pale is still to come, and red is only ever a wrong answer. The pictures come from `src/draw.js` and take their colours by name from `src/styles.css`, where day and night each give the same names their own values. The page follows the device unless Settings says otherwise.

## What counts as memorized

An item is memorized once it has been right and fast on three later days: the next day, a week after that, and after four weeks. The 24 notes on the two staves also have to come in about a second, a typical sight-reader's 0.7 s and an estimated 0.3 to reach the key. After that each item is asked every eight weeks. A miss sends it back to learning. A right answer that comes slowly doesn’t: the item keeps its place, moves no further, and is asked every few days until it is quick (`rxSlow`). New tracks open once the items they need have held a week, or were known before Reflex asked.

You can test yourself whenever you like, so the last gap is measured from the last time the item was asked: asking for it early starts its four weeks again. "Test me" therefore goes round the ones that are waiting, and a track's exam opens once everything in it is memorized. Meeting a note in a piece or in a line you read doesn't count as being asked.

The spacing follows Rawson and Dunlosky (2011), Bahrick and Phelps (1987) and Bahrick and others (1993), and the speed Waters, Townsend and Underwood (1998). The Piano page of the Anki dashboard uses the same rule, so change both together. The numbers are `RX_NEXT_DUE_H`, `RX_REST_D`, `RX_GAP_H` and `RX_SIGHT` in `src/app.js`.

## What you know already

Before the first lesson there is a check of about two minutes (`src/quiz.js`). Each kind of thing is a ladder, from what nearly everyone knows to what fewer do, and the ladders take turns: notes on each staff, major, minor and seventh chords, key signatures, scales. Two misses end a ladder. Nothing is asked twice, and a question left alone for a few seconds counts as not known and moves on. What was right and quick is never taught; it counts as held overnight and is asked again in a week to ten days. A ladder climbed to the top without a miss says the rest of its kind is known too, and lessons ask those a few at a time to be sure.

## The day’s lesson

It is worked out from the record before it starts, so what Today says is what it holds (`rxWorkOut` in `src/lesson.js`). It has the same five steps every day, in the same order. Each opens with a card that says what it is, what is in it and why, and each is over when its list is done:

1. **Warm up.** What is due, a line at a time: five or six notes, or four chords. A miss comes back a few lines later.
2. **Learn.** Three chords and a set of notes, in the order of the program, and from the third day one other kind of thing beside them. The three chords stand side by side with the letter beside every note, for the right hand and then the left, and are then asked for without help.
3. **On the page.** The same chords and notes where they stand on the staff, mixed with older ones.
4. **In songs.** Four chords from each of up to eighteen hit songs, as many as a fifth of the lesson has room for, moved to a key where you know them all, on the staff and by name in turn. A song doesn’t come back for a month (`src/hits.js`).
5. **Read.** Music you haven’t seen, for the time that is left.

**Everything that can stand in a line is asked in one** (`rxAskRows` in `src/rows.js`), so a lesson has at most a few questions that come alone. A line is made around what is due, with things you know well in the places left over, and where four of the chords go round in a real song, that is the line. After a school year of lessons, beginners who had met new notes in short patterns read better at sight than those taught one note at a time, 39 points to 26 (MacKnight 1975). Every place in a line is marked by itself, right or wrong and with its own time, just as if it had been asked alone (`rxRowDone`); what only fills a place is practice and changes nothing. “Misheard” takes back the one place in doubt and leaves the rest of the line.

Names and pages are kept together. A chord asked for by name has its name over the staff, as on a lead sheet, and is written under it as it is played; in a row read from the staff, each chord gets its name as it is played.

A new chord is asked for twice on its first day, once from its name and once from the page, and after that it is met in songs. Time left over goes to reading and never to repeats. The reasons:

- Of seven tests, the one that best told how well pianists read at sight was remembering chords seen for a moment (Waters, Townsend and Underwood 1998), so a chord is learned as a shape on the page on the day it is learned from its name.
- Beginners who drilled patterns before they read improved in pitch, rhythm and flow; those who only read improved in pitch alone (Pike and Carter 2010).
- Once a thing has been right a time or two, more of it the same day does next to nothing for a month from now (Rohrer and others 2005; Vaughn, Dunlosky and Rawson 2016). Right once in each of three sessions beat right three times in one, 68% to 26% a week later (Rawson and Dunlosky 2022).
- Doing a thing again in a new setting carries further than doing it again in the same one (Butler and others 2017), so what follows the first two tries is a different song each time.
- Pianists played melodies faster two days later when they had practised them in mixed order, though one at a time felt better to them (Abushanab and Bishara 2013).

**Rhythm** is out of the lessons, the check, Memorize, the program and Stats, and reading listens to the notes alone. A switch in Settings, off to begin with, brings all of it back (`rxRhythmSync`). What was learned of it stays on the record either way.

## Nothing moves

You look up from the keys and down again, so nothing on the lesson page changes its place from the first question to the last: one staff at one size (`rxSteady`, `RX_ROOM`), one keyboard of four octaves (`rxKeySpan`), a line of its own for each kind of words, and three buttons that are always there. Notes appear and change colour without fading, and a right answer is followed by the next question after about half a second.

Inside a line nothing moves either. The four chords of a line have four places that are the same on every page (`rxLineUp`), each with its name in the middle. A chord asked by name keeps the room for its sharps and flats from the start, and the places are even whether or not there are any, so they give nothing away. The band under the place you are at has one height for the whole line. The keys at the bottom stay at rest while a line goes right, since the page itself turns green; at the end of a line with a slip in it, the band and the keys go to the place that was missed. A row too wide to read well on a phone is asked by name there (`rxRowFits`).

## Reading at the end of a lesson

A lesson ends with real music that hasn’t been seen before: tunes, four bars at a time, from folk songs and carols to Berlin and Gershwin, the 65 piano pieces, and the chords of songs with the bottom note in the left hand. It is set in rows at close to the size of printed music. The first staff begins at the same height on every page, the rows are the same distance apart, and the notes have one size unless a line holds more than the page has room for (`rxReadPlaces`). A line is over with its last note: its notes take their colours, it says how it went and what the tune was, and the next one takes its place by itself, sooner when all of it was right and later when there is something to look at. “Again” starts it from the top, “Listen” plays it, and “Next” goes on. Afterwards “Keep reading” goes on for as long as you like: a tune is taken to its end before the next one comes, and there are about 6,000 of them, enough for some seventy hours before anything comes round again within four months.

A line uses only the notes and keys that have been met, and its rhythms grow with how well you read. It is moved to any key and octave where that holds, and written with sharps and flats when its key hasn’t been met. Right hand, left hand and both take turns, each with a level of its own that rises when a line goes well and falls when it doesn’t. A line doesn’t come back for months, carols come around Christmas, and one too dense for the page is split in two.

How much someone has practised accounts for nearly half of the difference between one sight reader and another (Meinz and Hambrick 2010), which is why a lesson spends time on it. A note missed at least twice in one lesson’s reading, and at least half the times it came, is asked alone the next day. The choosing is in `src/lines.js`. The tunes most people know are in `src/songs-data.js`, where a line looks like `"G4e A4e|B4 D5 D5 E5"`, and the thousands of others, packed small, in `src/tunes-data.js`.

## How it listens

Two listeners share the work. The quick one, in the page itself, waits for the note that is asked and turns it green the moment it is sure. The other is `rxLineListener` in `src/app.js`, which runs beside the page in a worker and goes over a whole recording at once: a line that was read, or a row while it is still being played.

- **Finding the way.** It works out how far the piano stands from 440, which can be nearly a quarter tone, and finds the attacks. A line is followed through them at whatever speed was kept, through stops and fresh starts. A row has no speed to keep, so it is followed by its keys alone.
- **Judging each key.** At every attack it looks at eight overtones of the key that was asked for, and of each key within an octave that could have been struck in its place: how strong they are, how much they rose, how far they stand out, and whether they belong to another key that is sounding. Two small networks weigh that up. One says how likely another key was struck instead, the other how likely this one was struck at all. Each is the average of four, and all of them are in `src/ear.json`.
- **Too close to call.** Between right and wrong there is a narrow band that is marked gray and counts as neither. An octave out inside a chord is still the slip it is least sure of.

The networks were trained on simulated practice whose truth is known: lines, rows, chords and scales from this page, played with slips, rolled chords, held keys and pedal on recordings of ten pianos, some of them out of tune, in made-up rooms, through made-up microphones, with noise. They were measured on pianos left out of the training, and the ones in the page were then trained on all of them. The numbers that decide a verdict are `SURE`, `enough` and `lost`.

`src/follow.js` is what ties a row to the page. After every key the whole row is listened to again, so a wrong key that is played on from, one that is put right, or a note left out doesn’t throw off what comes after it. However long you stop in the middle, what was played before it still counts. The row listener works out the piano’s tuning for itself, because the quick one can be up to a third of a half step out on a bright piano, and a chord that sounds right to it twice in a row passes even when it isn’t certain. A missed note is red, the ones around it stay green, and the last look at the whole of it decides the marks.

A note or chord asked on its own gets the same second look. It turns green as soon as the quick listener is sure, and a quarter of a second later the other one has heard whether every key was right, before the answer counts. The time an answer took is measured to the moment it was played.

## A lesson left partway

After every answer and every line the state of the lesson is written to the browser under the record’s name with `_open` added, so a page the phone has dropped goes on where it was the same day. One blue button starts the lesson or goes on with it, on Today and, until the day’s lesson is over, on every other page as well. Closing the reading ends the lesson, since everything else in it has been done by then. A lesson that is still open at midnight can be finished within three hours of the last answer, and counts for the day it was begun. After twenty minutes away the page opens on Today.

## The order of the chords

It comes from counting every chord in the McGill Billboard set, 739 different songs from the American charts of 1958 to 1991 (890 with the ones that were drawn twice), and in 607 piano pieces from Bach to Debussy (the DCML scores), each weighed equally. The first 9 cover about 46% of the chords in them, 24 cover 73%, and all 52 cover 88%; the best order possible would cover 48%, 73% and 89%. Read on the staff, chords on the white keys come first. The common rows of four come from the same two collections, with four loops of newer pop beside them, since C G Am F is the most used row of four in Hooktheory’s count of 1,300 songs.

What a set of chords brings is counted in songs: how many of the 739 use nothing else, each moved to its easiest key and with sevenths and other extras played as plain chords. C F G is enough for 71, Am Dm Em takes it to 178, and D A E to 393. `src/path.js` works it out for whatever chords you know.

## Building

`src/` is joined into a single page, because that is what the offline copy and the Dock and Home Screen apps load. It needs only Python; if Node is installed, the script is checked before anything is written.

    python3 build.py            the live page
    python3 build.py --trial    a copy to try, into new/, leaving the live page alone

Commit and push to `main`. An open copy of the page notices the new build and reloads itself. A trial copy starts from the progress already in the browser and keeps its own record; whatever was practised in it joins the live record the first time the live page opens after the trial ends, except a check of what you know that found nothing, which the live page offers again.

## Going back

Restore the root files from an earlier commit, then commit and push:

    git checkout live10-still -- index.html sw.js                                                                    version 10, standing still
    git checkout 8dbe3f6 -- index.html sw.js manifest.webmanifest apple-touch-icon.png icon-192.png icon-512.png    version 9
    git checkout 7fd9fe2 -- index.html sw.js manifest.webmanifest apple-touch-icon.png icon-192.png icon-512.png    version 8
    git checkout 351f44b -- index.html sw.js manifest.webmanifest apple-touch-icon.png icon-192.png icon-512.png    version 7

Versions 8 to 11 keep the same record; an older one passes over the chords it doesn’t teach. The fonts and the library that only version 7 used (`cormorant-*.woff2`, `instrument-sans-*.woff2`, `tone-14.8.49.js`) are still in the folder, and the record as version 7 last left it is kept in the browser under `reflex_before_8`.

## Made with

| | |
|---|---|
| [VexFlow](https://www.vexflow.com) | the engraving (MIT) |
| [Bravura](https://github.com/steinbergmedia/bravura) | clefs, noteheads, flags, rests, sharps and flats (SIL Open Font License) |
| [Jost](https://github.com/indestructible-type/Jost) | the type (SIL Open Font License) |
| [Edwin](https://github.com/MuseScoreFonts/Edwin) | figures and chord names on the staff, cut down and renamed Reflex Score (SIL Open Font License) |
| [Phosphor](https://phosphoricons.com) | the icons (MIT) |
| [Salamander Grand Piano](https://archive.org/details/SalamanderGrandPianoV3) by Alexander Holm | the piano that Listen plays (CC BY 3.0), and one of those the listener learned from |
| [VCSL](https://github.com/sgossner/VCSL) (a Steinway B, a Yamaha and a Knight upright), [Upright Piano KW](https://github.com/freepats/upright-piano-KW), [old piano FB](https://github.com/freepats/old-piano-FB), [Splendid Grand Piano](https://github.com/sfzinstruments/SplendidGrandPiano), and the FluidR3, MusyngKite and FatBoy pianos of [midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts) | the other nine the listener learned from; none of their sound is in the page |
| [OpenEWLD](https://github.com/00sapo/OpenEWLD) | the lead sheets that most of the popular songs and carols were cut from (MIT); every song was published in 1930 or before |
| [music21](https://github.com/cuthbertLab/music21) | the lead sheet of Alexander’s Ragtime Band and Bach’s chorales, from its collection (BSD) |
| The Essen Folksong Collection, begun by Helmut Schaffrath and kept by Ewa Dahlig-Turek, in Seymour Shlien’s ABC; Ryan’s Mammoth Collection (1883), O’Neill’s Music of Ireland and Aird’s Airs, typed in by their volunteers | the thousands of folk songs and dance tunes to read (`licenses/tunes.txt`) |
| [The McGill Billboard Project](https://ddmal.music.mcgill.ca/research/The_McGill_Billboard_Project_(Chord_Analysis_Dataset)/) | the chords of 739 songs, for which chords come first and which songs they open, and the four chords the older songs in `src/hits-data.js` go round on (CC0) |
| Wikipedia’s lists of songs built on [I V vi IV](https://en.wikipedia.org/wiki/List_of_songs_containing_the_I%E2%80%93V%E2%80%93vi%E2%80%93IV_progression) and [I vi IV V](https://en.wikipedia.org/wiki/%2750s_progression) | which newer songs go round on which four chords. Only the order of the chords is here, never a melody or a word |
| [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) | the memory model behind the stats (MIT) |
| [Pitchy](https://github.com/ianprime0509/pitchy), [Tonal](https://github.com/tonaljs/tonal), [@tonejs/midi](https://github.com/Tonejs/Midi) | pitch from the microphone, note names, MIDI files |
