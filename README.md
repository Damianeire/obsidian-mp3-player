# Music Practice Player (Obsidian plugin)

Practise music from audio files inside Obsidian. Loop named A–B sections, slow
a tune down or speed it up without changing its pitch, and shift the pitch
independently to change key or match a slightly off-tuning recording. Works on
audio embedded in notes (`![[tune.mp3]]`) and on audio files opened in their
own tab. Supports mp3, m4a, wav, flac and ogg.

## Controls

- **File name** — shown at the top of the player. A name too long to fit is cut
  short with "…"; hover over it to see it in full.
- **Play / seek / time** — standard transport with a draggable seek bar. Each
  saved section is drawn on the bar as a band (accented when it is part of the loop).
- **Set A / Set B** — mark the start and end of the selected section at the playhead.
  Times can also be typed directly into a section row (`1:05.5` or plain seconds).
- **⏮ / ⏭** — jump to the start (A) or end (B) of the selected section.
  Jumping to B does not immediately loop; the loop only restarts when playback
  crosses B from inside the section, so you can listen to what follows.
- **Loop on/off** — repeat the selected section. The button sits beside
  Play. Turning it on moves the playhead into the section if it is outside.
- **Pause between loops** — tick the box and choose 0.1–5 seconds of silence
  before each repeat. The play button pulses during the gap; pressing it
  cancels the loop and leaves playback paused.
- **Sections** — press **+** to add another section, then Set A / Set B to
  mark it. The first section starts at 0:00, and each new section starts where
  the previous one ends, so you often only need Set B. Both can be overwritten. Click a section's number to select it and jump to its start.
  Sections can be named and deleted, and are saved per audio file so they are
  still there the next time you open it.
- **Looping several sections** — shift+click (or cmd/ctrl+click) section
  numbers to add them to the loop. The loop button shows which ones are in it
  (e.g. "1+3") and playback runs through them **in list order**, top
  to bottom, with the pause between loops applied at every boundary. Set A /
  Set B and the jump buttons act on the last section you clicked (its number
  is ringed).
- **Reordering** — the ↑ / ↓ buttons on a row (shown on the selected row, or when you
  point at one) move it up or down the list,
  which is also the loop order. The ⇅ button in the Sections header sorts the
  list by start time, handy when sections were marked out of order.
- **Speed** — drag to change playback rate from 0.5× to 1.5× (pitch preserved).
  Tick marks show every step; click a label (0.5×, 0.75×, 1×, 1.5×) to jump to it.
  The speed is remembered per audio file.
- **Pitch** — shift the pitch without changing speed: ±½ buttons (a half tone)
  for a key change, ±5¢ buttons for fine tuning to a recording that is slightly off
  concert pitch, or click the readout between them and type any number of cents
  (100¢ = a semitone, up to ±1200¢).
  The pitch is remembered per audio file; the ↺ button resets it to 0. On
  desktop the file is read into memory the first time its pitch is changed.
- **Collapse (chevron, right of the time)** — shrink the player to a mini-player with
  just the file name, play/pause, loop, the seek bar and the time; click again to show every
  control. Remembered per audio file. Section marks and looping keep working
  while collapsed.

## Sections from a note (`loops` code block)

A note can list sections for an audio file, e.g. as written by trad-split
under each embed:

````markdown
![[Sessions/Set 1.m4a]]

```loops
file: Sessions/Set 1.m4a
0:00 - 2:18 | Tune 1
2:18 - 4:34.3 | Tune 2 ?
```
````

- `file:` is the audio file's vault-relative path. Without it, the closest
  audio embed above the block is used.
- Each other line is `start - end | name`. Times count from the start of the
  file and may be `m:ss`, `m:ss.s`, `h:mm:ss` or plain seconds. The name and
  the end are optional. Names are shown exactly as written.
- The block is drawn as a one-line status; the sections appear in the player.
  If any line can't be read, nothing is loaded and the problems are listed.

The note's sections are loaded when the file has no saved sections, and are
reloaded whenever the note changes as long as the player's sections haven't
been edited since the last load. Once you edit sections in the player, the
note never overwrites them silently: the block says they differ and offers a
**Use the note's sections** button. The plugin never writes sections to the note.

### Starting on one section (`select:`)

When a note is about one tune in a longer file, add a `select:` line so the
player is ready on that tune when you open the note. Nothing plays until you
press play.

````markdown
```loops
file: Sessions/Set 1.m4a
select: 2
0:00 - 2:18 | Tune 1
2:18 - 4:34.3 | Tune 2
4:34.3 - 6:50 | Tune 3
```
````

- `select: 2` selects section 2, moves the playhead to its start, plays it
  **once** and stops at its end, back at its start, so play repeats it.
- `select: 2 loop` turns Loop on, so section 2 repeats.
- `select: 2 continue` starts at section 2 and plays on through the rest of
  the file.

The selection is applied each time you arrive at the note, not while you edit
it, and never while the audio is playing. Clicking another section, turning
Loop on or dragging the playhead out of the section ends the play-once
behaviour. Selection is saved per audio file, so a note without `select:`
shows whatever was last selected. `once` and `loop` need the section to have
an end time. An unreadable `select:` line counts as a problem like any other,
so nothing in the block is loaded until it is fixed.

## Starting point in the embed

An embed can say where to start, in place of an alias:

```markdown
![[Sessions/Set 1.m4a|1:23]]          start at 1:23
![[Sessions/Set 1.m4a|83]]            plain number is seconds
![[Sessions/Set 1.m4a|t=1:23]]        t= is accepted too
![[Sessions/Set 1.m4a|1:23-1:45]]     section 1:23 to 1:45, selected, Loop on
![[Sessions/Set 1.m4a|1:23 to 1:45]]  same (an en dash works as well)
```

Nothing plays until you press play, and nothing happens if the audio is already
playing. A range is added to the file's sections the first time (or matched to an
existing section within a quarter of a second), so opening the note again does not
add another. Any alias that isn't a time, such as a name, is ignored, so existing
embeds are unaffected. Use either this or a `loops` block's `select:` for one embed,
not both.

## Practice log

Turn on **Log practice in notes** in the settings and the plugin records your
practice in the properties of the note the audio is embedded in:

```yaml
last-practised: 2026-12-25
practice-minutes: 134
```

- `practice-minutes` is a running total of time spent playing the audio, including
  the pauses between loops. Both property names can be changed in the settings,
  and leaving one empty stops it being recorded.
- It is written about a minute after you stop playing, never during playback, and
  in whole minutes. Odd seconds count towards the next minute that day.
- Audio opened in its own tab isn't logged, as there is no note to log it in.

## Commands (bind to hotkeys in Settings → Hotkeys)

All commands act on the player you most recently used:
Play / pause · Set loop start (A) · Set loop end (B) · Toggle loop ·
Jump to loop start · Jump to loop end · Skip back / forward 5 seconds ·
Slow down / speed up one step · Reset speed · Add loop section · Sort loop sections by time ·
Select next / previous section · Raise / lower pitch by a half tone ·
Raise / lower pitch by 5 cents · Reset pitch.

## Settings

Default playback speed (for files whose speed you haven't changed), whether to enhance audio at all, whether players
start collapsed as mini-players, the default pause between loops, practice logging, and a button to forget all saved sections.

Sections, speed, pitch and the collapsed state stay with an audio file when you
rename or move it, or its folder, inside Obsidian.

## Development

```
npm install
npm run dev      # rebuild on change
npm run build    # type-check and produce main.js
```

Copy `main.js`, `manifest.json` and `styles.css` into
`<vault>/.obsidian/plugins/audio-loop-player/` and reload Obsidian.

### Releasing

Run `npm version <new version> --no-git-tag-version`, which also updates
`manifest.json` and `versions.json`, and merge the change into `main`. GitHub then
builds the plugin, creates the tag and publishes the release. Merging anything
without a new version number releases nothing.

If that ever fails, **Actions → Release → Run workflow** on `main`, or pushing a tag
that matches the version in `manifest.json`, does the same.
