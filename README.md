# Reflex

A piano trainer that listens through the microphone. It teaches the notes of the staff and the chords, by name and on the page, until they are known by heart, and beside them scales, inversions, sharps and flats, intervals and key signatures. It starts by finding out what you know. Then a short lesson each day brings back what is due, teaches three chords and a set of notes, asks for them on the staff, plays them in songs, and ends with music you haven’t seen.

- **Today** is the lesson. It says what the lesson holds before you start, part by part, and which chords are new and what they bring.
- **Memorize** is for choosing. At the top are the chords to work on now; under them each topic, where you can learn the next few things, be tested on what you have, play notes or chords in a row, or tap exactly the ones you want. “The program” shows every chord and note in the order they come, how far you are and when you will have met them all. “Songs with your chords” is every song you can play four chords of. “Read something new” gives one line of music after another. It all goes on the same record as the lesson.
- **Stats** answers seven questions: how much is memorized, how much stays, how fast you are, what you mix up, what is coming, how long you have played, and how your reading is going. Each has one picture and the study behind it.

Live at https://bfvaseghi.github.io/reflex/

## What is here

| | |
|---|---|
| `index.html`, `sw.js`, `manifest.webmanifest`, fonts, icons, libraries, `piano.bin` | the live page: version 10.10, with everything on the lesson page standing still, rhythm out of the lessons, FSRS choosing the days, a new ear since December 30, 2026, and a “Misheard” that keeps the sound since December 31. Its source is the branch `live10-still` |
| `new/` | version 12.1, to try before it goes live |
| `src/`, `build.py` | version 11’s parts (version 9’s are at commit 8dbe3f6) |
| `MISHEARD.md`, `tools/` | what to do with a sound that was misheard, and what it takes to do it |
| `licenses/` | the licenses of the type, the icons, the piano and the lead sheets |

## How it looks

Everything is drawn as music. Today’s lesson is a line of what is due and what is new, a week is an octave whose keys go down as the days are played, a topic is a line of its own notes, and a chart is notes on five lines. Purple is being learned, blue has held a week, green is memorized, pale is still to come, and red is only ever a wrong answer. The pictures come from `src/draw.js` and take their colours by name from `src/styles.css`, where day and night each give the same names their own values. The page follows the device unless Settings says otherwise.

## When a thing comes back

FSRS decides. It is the memory model in Anki (version 6), and it runs in `src/fsrs.js`. For each thing it keeps a stability, which is the days until the chance of getting it right has slipped to 90%, and a difficulty. Both are worked out from the record itself: how it went on the day it was learned, and every cold answer since, with the days in between. The thing is asked again on the day its chance is down to 90%. A miss counts as Again, a right answer that was slow as Hard, a right and quick one as Good, and what was known before it was taught as Easy. Something that always goes right and quick comes back after 1, 7 and 28 days, then after about three and a half months, and then after a year.

The wait FSRS gives is cut short in three cases:

- What is new or was just missed comes back the next day.
- What was right but slow comes back every few days until it is quick, since FSRS is about remembering and this is about speed.
- Until a thing is memorized it waits a week at most and then four weeks, so that the tests below come as soon as they can count. This is also the one place where a wait may grow: what FSRS would ask after three weeks is given the whole four.

When more is due than a lesson has room for, what is still likeliest to be remembered comes first. If that happens in three of the last four lessons, the aim comes down from 90% two points at a time, to 80% at the least, so that new things still get their turn, and it goes back up when there is room.

Once there are 200 answers, the model’s settings are fitted to them, as Optimize does in Anki, and again whenever there are 40% more. The new settings have to earn their place: fitted to the older four fifths of the answers, they must foretell the newest fifth better than the standard ones do. The work is done in the browser between lessons and takes a second or two.

The formulas were checked against ts-fsrs on 56,000 random steps, and the fit against fsrs-rs, Anki’s own optimizer, on the answers of simulated players. The whole schedule was then tried on simulated players with two kinds of memory, neither of them the one FSRS assumes. Over five months the ones who remember well ended within 3% of where the old schedule of 1, 7, 28 and 56 days left them. The ones who forget quickly were asked more, ended up knowing a little more, and had about a third as many things half forgotten. FSRS-7 came out in October 2026. Its guide says to stay on version 6 where part of the history is missing, and repeats on the same day were never kept here. The numbers to change are at the top of `src/fsrs.js`, and `RX_KEEP` is the aim.

## What counts as memorized

An item is memorized once it has been right on a later day, right and fast at least six days after that, and right and fast once more four weeks after the last time it was asked. The 24 notes on the two staves also have to come in about a second, a typical sight-reader's 0.7 s and an estimated 0.3 to reach the key. A miss sends it back to learning. A right answer that comes slowly doesn’t: the item keeps its place and moves no further until it is quick. New tracks open once the items they need have held a week, or were known before Reflex asked.

You can test yourself whenever you like. The first answer of a day counts like any other, and FSRS allows for how early it came. The last gap is measured from the last time the item was asked, so asking for it early starts its four weeks again. "Test me" therefore goes round the ones that are waiting, and a track's exam opens once everything in it is memorized. Meeting a note in a piece or in a line you read doesn't count as being asked.

The three tests follow Rawson and Dunlosky (2011) and Bahrick and Phelps (1987), and the speed Waters, Townsend and Underwood (1998). The Piano page of the Anki dashboard counts a note the same way, so change both together. The speeds are `RX_SIGHT` in `src/app.js`.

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

A lesson ends with songs people know, each by its name and from its first note to its last, four bars at a time: “Ode to Joy”, “Für Elise”, the Tetris tune, “Greensleeves”, “When the Saints Go Marching In”. There are 137 of them (`rxAirs` in `src/lines.js`): the 73 songs in `src/songs-data.js` that are there as a whole, and the piano pieces. The tune comes in the right hand or in the left, or both hands play the piece as it is written. A song that isn’t over when the lesson is goes on in the next one, and a lesson runs a line or two longer to finish one. “Read something new” in Memorize has the same songs for as long as you like.

Until January 1, 2027 it was four bars of one tune and then four of another. A tune had to wait until its rhythm had been met, and as rhythm is out of the lessons that left nursery rhymes and a few thousand folk songs hardly anybody has heard of. But how a song goes is known by ear, and the hand follows. So a song asks only for its notes. Its rhythm adds a third of what it did to how hard it is, and a sharp or a flat is printed where it belongs whether or not it has been taught. The songs nearly everybody can hum come up three times as often. Songs still under copyright aren’t here, because the page is public. In the United States that is now everything published after 1931: each January 1 another year of songs is free, and 1931, with “As Time Goes By” and “All of Me”, was on January 1, 2027. Other countries count differently.

**Each note takes its colour as it is played** (`rxTakeHue`). Once a key has sounded for a third of a second, what has been recorded is listened to in the background, and the note turns green or red where it stands, without the page being drawn again. It looks again every half second while something sounds, for a key pressed into the sound of others may not get any louder. Red waits for a second look that says the same. What the line comes to is worked out at its end, as before, from the whole recording.

The song is set in rows at close to the size of printed music. The first staff begins at the same height on every page, the rows are the same distance apart, and the notes have one size unless a line holds more than the page has room for (`rxReadPlaces`). A line is over with its last note: it says how it went, and the next one takes its place by itself, sooner when all of it was right and later when there is something to look at. “Again” starts it from the top, “Listen” plays it, and “Next” goes on to another song.

A song uses only keys that have been met. It is moved to any key and octave where that holds, its own key first. Right hand, left hand and both take turns, each with a level of its own that rises when a line goes well and falls when it doesn’t, and a song is chosen near that level. When less than half of a line goes right, the song is left for another day. A song doesn’t come back for 40 days while there are others, and carols come in December. The old lines from `src/tunes-data.js` are there for when no song fits.

How much someone has practised accounts for nearly half of the difference between one sight reader and another (Meinz and Hambrick 2010), which is why a lesson spends time on it. A note missed at least twice in one lesson’s reading, and at least half the times it came, is asked alone the next day. The choosing is in `src/lines.js`. The tunes most people know are in `src/songs-data.js`, where a line looks like `"G4e A4e|B4 D5 D5 E5"` and a 1 at the end says that the song is there as a whole, and the thousands of others, packed small, in `src/tunes-data.js`.

## How it listens

Two listeners share the work. The quick one, in the page itself, waits for the note that is asked and turns it green the moment it is sure. The other is `rxLineListener` in `src/app.js`, which runs beside the page in a worker and goes over a whole recording at once: a line that was read, or a row while it is still being played.

- **Where the piano stands.** A piano nobody has tuned for years is easily a third of a half step flat, and everything below looks for overtones where a key ought to have them, so this comes first. A lesson begins with middle C, the one key whose name is known before it is played. `stand` looks for it from more than a half step flat to as much sharp, and where it sounds most like a key that was struck, there the piano stands (`rxWarmListen` in `src/follow.js`). Both listeners go by that, the rows after it correct it, and it is kept in the browser from one day to the next (`reflex_piano`), apart from the record. What is heard three quarters of a half step or more from where the piano was thought to stand could be the key beside it, so that has to come two or three times.
- **And where each key stands.** No key of a piano stands just where the others do, least of all on one that nobody has tuned for years. Every answer that was surely right shows where its keys stand, and that is kept with the tuning (`rxKeysLearn`), so after a lesson or two both listeners look for each key where this piano has it. A key that hasn’t been heard yet may stand a little off (`lean`). How far off it would have to be counts against it (`cost`), the more so the better the keys of this piano have been found to agree. What is played again and again is given more room each time. And when a single note isn’t heard at all, `rxElsewhere` asks where that key would have to stand for this to have been it. Up to half the way to the next key that will do, for words and knocks hardly ever pass for a key at any pitch, and the key beside it lies twice as far off.
- **Finding the way.** It finds the attacks, and follows a row and a line of a song alike by the keys that go down. Two strikes within a tenth of a second are one and the same, since the keys of a chord never go down quite together. Until December 31, 2026 a line was followed by its tempo (`analyze`), which holds only when it is played straight through. Somebody learning it stops to look for the next note, puts a key right or goes over a bar again. After a stop of four and a half seconds the line was marked as broken off or thrown out, and what was played after that ran into the next one. Now it waits for the next note for up to 40 seconds, or some ten seconds when only the very last one is missing, which may have been played and not heard, keeps what was played before, and works out the speed and the stops afterwards (`line`, and `RX_TAKE_WAIT`). Of the lines of a made-up player who stops for up to seven seconds, about three in ten were lost before, and at most one in forty since.
- **Is it a key at all?** A knock, a word, a chair or a vacuum cleaner makes an attack too. At each one it takes six short looks at how the sound goes on: a string starts at once, stays on its pitch and dies away slowly, and a voice or a knock does not. What is no likely key is left out before anything else is decided (`SURE.none`).
- **Judging each key.** At every attack it looks at eight overtones of the key that was asked for, and of each key within an octave that could have been struck in its place: how strong they are, how much they rose, how far they stand out, and whether they belong to another key that is sounding. Two small networks weigh that up. One says how likely another key was struck instead, the other how likely this one was struck at all, and `held` makes one verdict of the two. One key of a chord may be faint, but where none was surely struck, or most weren’t, it isn’t that chord (`whole`). Each is the average of three, and all of them are in `src/ear.json`.
- **What isn’t heard the first time.** A key pressed into the sound of the last one may hardly show as an attack. Where the quick listener noticed something, or a note seems to have been left out, that moment is listened to once more.
- **Too close to call.** Between right and wrong there is a narrow band that is marked gray and counts as neither. An octave out inside a chord is still the slip it is least sure of.

The networks were trained on simulated practice whose truth is known: lines, rows, chords and scales, played with slips, rolled chords, held keys and pedal on recorded pianos, some of them out of tune, in made-up rooms, through made-up microphones, with knocks, spoken words and the noises of a house among them. They were measured on five pianos and on noises left out of the training, and the ones in the page were then trained on all twenty. On two more that none of them had met, a right note in a line or a row was called wrong once in 4,000, against once in 120 with the listening of 10.1. Twelve whole lessons, played right by a made-up pianist with a noise now and then before the first key, had something wrong in 27 of 743 questions with 10.1, 10 of them among the 74 scales; with 10.4 in 1 of 732, and in none of the 66 scales.

The quick listener asks the same network about the last half second before it turns a note green, so a word with the right pitch isn’t enough. A wrong note is told by the second look alone, and only when it is surely a key (`rxWrongSure`).

**The opening step** makes sure that the piano is heard, and it may never keep anyone from a lesson. Three strikes that sounded like a key or had one steady pitch are enough, even if nothing could be made of them, and “Misheard” goes on to the first question at once and keeps the sound.

**The first note of a scale** is on the page only to say where to begin. Finding it is no part of the scale, so nothing heard before it counts against you, and a wrong key there does only if you go on from it. In a scale for both hands the upper one hides in the overtones of the lower, and a step or two where it can’t be heard is let pass; when it goes on like that all through, the page says that it only heard the one hand.

`src/follow.js` is what ties a row to the page. After every key the whole row is listened to again, so a wrong key that is played on from, one that is put right, or a note left out doesn’t throw off what comes after it. However long you stop in the middle, what was played before it still counts. The row listener works out the piano’s tuning for itself, because the quick one can be up to a third of a half step out on a bright piano, and a chord that sounds right to it twice passes even when it isn’t certain. A missed note is red, the ones around it stay green, and the last look at the whole of it decides the marks.

A note or chord asked on its own gets the same second look. It turns green as soon as the quick listener is sure, and a quarter of a second later the other one has heard whether every key was right, before the answer counts. The time an answer took is measured to the moment it was played.

**When it mishears**, “Misheard” throws out the question on the page, if a wrong note was told, part of it has been played, or a key was struck and nothing came of it. Otherwise it takes back the answer before it. Either way it keeps the last 30 seconds of sound, with what was asked and what was made of it (`src/misheard.js`). The sounds stay in the browser, eight at the most and none for longer than a month, until the page that ends the lesson, or Settings, hands them over as one file made for Claude: from the share sheet on a phone, as a download elsewhere. Nothing is sent by itself. `MISHEARD.md` says what to do with such a file, and `tools/heard.py` plays it back through the page.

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
    git checkout 58c078e -- index.html sw.js                                                                         version 10 before FSRS, asking after 1, 7, 28 and 56 days
    git checkout 8dbe3f6 -- index.html sw.js manifest.webmanifest apple-touch-icon.png icon-192.png icon-512.png    version 9
    git checkout 7fd9fe2 -- index.html sw.js manifest.webmanifest apple-touch-icon.png icon-192.png icon-512.png    version 8
    git checkout 351f44b -- index.html sw.js manifest.webmanifest apple-touch-icon.png icon-192.png icon-512.png    version 7

Versions 8 to 11 keep the same record; an older one passes over the chords it doesn’t teach. The fonts and the library that only version 7 used (`cormorant-*.woff2`, `instrument-sans-*.woff2`, `tone-14.8.49.js`) are still in the folder, and the record as version 7 last left it is kept in the browser under `reflex_before_8`. The record as it stood before FSRS planned it is kept there too, under `reflex_before_fsrs`. FSRS changed only the days things come back, so an older version goes on from the same record without it.

## Made with

| | |
|---|---|
| [VexFlow](https://www.vexflow.com) | the engraving (MIT) |
| [Bravura](https://github.com/steinbergmedia/bravura) | clefs, noteheads, flags, rests, sharps and flats (SIL Open Font License) |
| [Jost](https://github.com/indestructible-type/Jost) | the type (SIL Open Font License) |
| [Edwin](https://github.com/MuseScoreFonts/Edwin) | figures and chord names on the staff, cut down and renamed Reflex Score (SIL Open Font License) |
| [Phosphor](https://phosphoricons.com) | the icons (MIT) |
| [Salamander Grand Piano](https://archive.org/details/SalamanderGrandPianoV3) by Alexander Holm | the piano that Listen plays (CC BY 3.0), and one of those the listener learned from |
| [VCSL](https://github.com/sgossner/VCSL) (a Kawai grand, a Steinway B, a Yamaha and a Knight upright), [Upright Piano KW](https://github.com/freepats/upright-piano-KW), [Splendid Grand Piano](https://github.com/sfzinstruments/SplendidGrandPiano), the [Steinway of the University of Iowa](https://theremin.music.uiowa.edu/MISpiano.html), the piano of [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments), the FluidR3, MusyngKite and FatBoy pianos of [midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts), and seven from [webaudiofontdata](https://github.com/surikov/webaudiofontdata) | the other pianos the listener learned from or was measured on; none of their sound is in the page |
| [ESC-50](https://github.com/karolpiczak/ESC-50) by Karol Piczak and the [Free Spoken Digit Dataset](https://github.com/Jakobovski/free-spoken-digit-dataset) | the noises and the spoken words among the playing; none of their sound is in the page |
| [OpenEWLD](https://github.com/00sapo/OpenEWLD) | the lead sheets that most of the popular songs and carols were cut from (MIT); every song was published in 1931 or before |
| “Georgia on My Mind” (Southern Music, 1930), [scan and MusicXML](https://digitalcommons.usf.edu/sheet_music_collection/47/) of the University of South Florida; “All of Me” (Irving Berlin, Inc., 1931), [scan](https://www.sheetmusicsinger.com/all-of-me/); “As Time Goes By” (Harms, 1931), [scan of a later printing](https://www.sheetmusicsinger.com/as-time-goes-by/) | the tunes of these three, copied note by note from the voice part of the refrain |
| [music21](https://github.com/cuthbertLab/music21) | the lead sheet of Alexander’s Ragtime Band and Bach’s chorales, from its collection (BSD) |
| The Essen Folksong Collection, begun by Helmut Schaffrath and kept by Ewa Dahlig-Turek, in Seymour Shlien’s ABC; Ryan’s Mammoth Collection (1883), O’Neill’s Music of Ireland and Aird’s Airs, typed in by their volunteers | the thousands of folk songs and dance tunes to read (`licenses/tunes.txt`) |
| [The McGill Billboard Project](https://ddmal.music.mcgill.ca/research/The_McGill_Billboard_Project_(Chord_Analysis_Dataset)/) | the chords of 739 songs, for which chords come first and which songs they open, and the four chords the older songs in `src/hits-data.js` go round on (CC0) |
| Wikipedia’s lists of songs built on [I V vi IV](https://en.wikipedia.org/wiki/List_of_songs_containing_the_I%E2%80%93V%E2%80%93vi%E2%80%93IV_progression) and [I vi IV V](https://en.wikipedia.org/wiki/%2750s_progression) | which newer songs go round on which four chords. Only the order of the chords is here, never a melody or a word |
| [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) | the memory model. `src/fsrs.js` has its formulas, checked against it, and the open practice pages use it as it is (MIT) |
| [Pitchy](https://github.com/ianprime0509/pitchy), [Tonal](https://github.com/tonaljs/tonal), [@tonejs/midi](https://github.com/Tonejs/Midi) | pitch from the microphone, note names, MIDI files |
