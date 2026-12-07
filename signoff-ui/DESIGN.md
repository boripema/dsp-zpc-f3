# Countersign: design

Read `PRODUCT.md` first. This file says how the interface looks and behaves, and why. Tokens are in
`src/theme/tokens.css`; change a value there and nowhere else.

## The idea

An agent proposes. A person countersigns. Everything on the screen is one of three things, and each has its own
voice:

| What | Voice | Where you see it |
| --- | --- | --- |
| What the agent did | plain text in graphite | proposals, scores, reasons |
| What a person does or must look at | **ink** (blue) and weight | the signer's name, the review band, the one main action, where you are |
| What moved in a policy | **the mark** (yellow, flat, behind the words) | `v2 → v3`, the new value of a rule |

Nothing else is coloured. If something is blue, a person is involved. If something is marked, a version changed.

The name is the act: to countersign is to add your signature to something another has already signed. The mark is
the product's own picture: a score on its line, inside the band where a person reviews. The wordmark says the same
in type: "Counter" light, "sign" heavy and in ink (`src/brand/Mark.tsx`, `public/mark.svg`). No other decoration
carries the brand; the yellow mark and the shared scale do.

## Colour

White paper tinted a little towards the ink; no cream, no beige, no orange. Light and dark are one declaration each,
with `light-dark()`.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--cs-ground` | `#f9fafd` | `#0b0e17` | the page |
| `--cs-surface-1` | `#ffffff` | `#121722` | lists, the top bar |
| `--cs-surface-2` | `#f1f3fa` | `#1b202e` | the band behind the key figure; the row under the pointer |
| `--cs-surface-3` | `#e5e9f3` | `#262c3c` | skeletons, pressed |
| `--cs-line` / `-strong` / `-control` | `#dce0e8` / `#b8becb` / `#7a8090` | `#282e3b` / `#464d5e` / `#7a808e` | hairlines / rails / the edge of an input (3:1) |
| `--cs-text` / `-2` / `-3` | `#111828` / `#50586c` / `#7a8090` | `#eceef4` / `#a8aebc` / `#7a808e` | text / quieter text / placeholders only |
| `--cs-ink` | `#243ac6` | `#98b5ff` | a person |
| `--cs-on-ink` | `#ffffff` | `#0b0e17` | text on an ink button |
| `--cs-ink-soft` / `-line` | `#e8f0ff` / `#bdd0ff` | `#1b274d` / `#364b8c` | the review band |
| `--cs-mark` | `#f9f382` | `#433f03` | ground behind words that changed |
| `--cs-mark-strong` | `#dbc70d` | `#e3d53a` | the narrow stripe on a row whose version moved, and on a warning in the checks |
| `--cs-mark-text` | `#594d00` | `#ede361` | marked words on the page itself |
| `--cs-pos` / `--cs-neg` (+ `-soft`) | `#216b3c` / `#ae2d2f` | `#7fd497` / `#fb9890` | checks in the record: muted, always with a word |

Rules:

- **Ink is not decoration.** Do not use it for links in running text, icons, charts or emphasis. Links are
  underlined text in the text colour.
- **The mark is a marker.** It sits flat behind the words that changed and nowhere else: no marked panels, no
  yellow backgrounds, no gradient. A notice about a change is a white surface; the mark is on its words, not on its edge.
- **Invite and reject have no colour.** Green for invite and red for reject would tell the reviewer what to think.
- Measured on the rendered queue: every text pair is 6.2:1 or better in light and dark (AA asks 4.5:1). In dark an
  ink button is light with dark text; white on a blue light enough to read on the ground does not reach 4.5:1.

## Type

One family in two widths, both self-hosted (Fontsource, OFL): **Geist** and **Geist Mono**.

- **Sans** is what the interface says. **Mono** (`.cs-mono`) is what the record says, to the letter: case numbers,
  versions, sections, policy-set ids, file names. If it could be quoted in a dispute, it is mono.
- Figures that are compared down a column use `.cs-num` (tabular). They are sans: a slashed zero in a score is noise.
- Sizes: 12 px labels and notes, 13 px second lines, 14 px body, 15 px lede, 17 px a policy's title in a notice,
  24 px a page sentence, 56 px the one figure. Weights 400, 500, 600; a person's name 620.
- One figure per screen, said as a sentence: "7 proposals wait for your signature". Other headings are plain labels.
- No display faces, no italics, no uppercase labels.
- A moment is shown in the offset it was written in ("5 Nov 2026, 10:52 UTC", "1 Nov 2026, 00:00 UTC+1"): a policy
  that starts at midnight local time reads as that day.

## Shape and space

- Radius 4 (inside) / 6 (controls) / 10 (boxes). Inner radius = outer radius minus padding, never under 4.
- One depth cue per surface: a hairline. No shadows on the page; Astryx popovers keep theirs.
- 4px step (`--cs-1` … `--cs-8`); the gap grows with the level of the group. Space before boxes.
- One page measure for every screen (`--cs-page`, 1400px), so nothing shifts between routes.

## The parts

**Frame** (`src/frame/`). Top to bottom: the synthetic line (sticks to the top at every width), the top bar (brand,
vacancy, three sections with their counts, find a case, light/dark, and "Signing as" with the signer in ink), the
page, the foot (on the queue: where the data comes from; on every screen: "About the data" and "Keys"). Under 860px the bar becomes three
short rows and scrolls away; the synthetic line stays.

**Head of a screen.** A tinted band with the one figure and its sentence, a line under it, and at most three facts.

**The score scale** (`ScoreTrack` in `src/queue/QueuePage.tsx`). Every row shares one scale. The band in ink-soft is
where a person reviews, between the two thresholds of the escalation policy the case started on; it runs through
all rows as one column, so you see who is in it without reading. A filled dot is a score; an open dot is a score
with low confidence; no dot is "not scored", in words. The number always stands next to it. If cases are on
different thresholds, the header stops labelling the scale and every row carries its own two figures.

**A policy that moved** (`PolicyNotice` in the queue, `MovedNote` and `Newer` in a case). Three rules:

- *The version that applies comes first.* "All 7 cases keep v2 of …", "This case keeps v2: …". The newer version
  comes after it.
- *The mark is on what changed*: the newer version ("v3 in effect since …") and the new value of a rule. The value
  that holds is said first and is never struck: "Days to object: these cases 28, v3 gives 21". Never mark the
  version that applies, and at most twice on a screen for the same fact.
- *What holds for every row is said once*, above the list, together with the policy set (its id, and when it was
  fixed). A row only carries what makes it differ from the rest.

A version stands next to the number it governs: "Thresholds v1" over the scale, "v1" under "Score", the knock-out
policy with a knock-out reason, the policy of a section in its heading.

**A sealed name.** Said in words ("Sealed", with the non-bias policy and its version). No placeholder bar: it reads
as something still loading. In a letter the slot is shown as the export wrote it.

**Your signature.** In the queue the column only offers "Review", and says "Opened", "Chosen, not signed" or "More
asked" when this session has something to say; "not opened" is not worth a word. The signature line itself
(`SignatureLine`) belongs to the sign screen and the decision record: empty with the printed name under it until
someone signs, then the name stands on the line in ink with the time.

**The head of a case** (`CaseHead`). The queue row grown large: the same parts in the same order (waiting, proposal,
score, why, policy set), the case number, and the trail Review → Sign → Record. A step that is not open yet says why.

**Evidence** (`Evidence`, `Sheet`). A section has a heading and, next to it, the policy and version it comes from.
`Sheet` is a table for a screen reader (ARIA table roles) that becomes a stack of labelled lines under 760px.
Where the CV and screening differ, the row gets a soft red tint and a narrow stripe, and says in words what
differs ("In the CV and on the policy's list, but not counted: Python"). That is the only use of red on a
review screen. The notice above the evidence says the same in red words and has no stripe of its own: one means
for one job. Where a box does carry a stripe (a queue that did not load, a record that fails a check), the stripe
sits on a straight edge.

**Where a person acts** (`.dc`, `.sn-sign`). The choice and the signature sit on an ink-soft ground, the same tint
as the review band: this is the person's part of the screen. Each lists the evidence that has and has not been in
view, and the control says why it is closed.

**The policy library** (`PoliciesPage`). One section per policy. Its versions stand next to each other in one
sheet: a row per rule, a column per version, and the mark on a value in the version where it changed. Above the
sheet: since when, what happens to a running case, the waiting cases still on an older version, where it is kept,
the steps it governs. At the end all steps of the process; a step that follows no policy has a quiet tint and says
"No policy" (the tone `none`: a gap, not an error).

**When something is wrong.** A box with a red stripe on a straight edge, a heading that says what is wrong, what was
not affected, and one action. A list that did not load never shows a figure. An example is labelled as an example
in the head, above the record, in its list and in the navigation it sits under.

**A notice is counting, not judging, and it is not red.** When a criterion got nothing counted while the CV names
something for it, the screen says so with the two numbers ("Skills: the CV names 3, screening counted 0"): above
the evidence, right above the choice, in the queue row, with the reasons on the sign screen, and in the record.
Anything else that was not counted is a plain line in its row. Whether two words mean the same is for the
reviewer. Red is for missing evidence and for a check that fails, nothing else.

On a phone the two reference parts of a record ("Policy versions, and where each is kept" and "What happened, step
by step") are folded; they open by growing. Which version was used and which is in effect now stands once on a
record, under the first question.

**A record** (`RecordPage`). One sheet with rules, not a pile of boxes. Its head names only the case, the outcome
and the sealed name; everything else stands once, below. It opens with three questions side by side: which
policy and version governed the decision, what evidence was used, who took the final action and when. A check
is named, with what it found next to it. A record signed in this session carries an
ink-soft line above everything that says so. A record that fails a check says so above the three questions.

**The one main action.** One ink button per screen. In the queue it sits on the oldest case nobody has opened.

## Motion

Only to show what moved; nothing plays on its own. All of it stops under `prefers-reduced-motion`.

- **One highlight that travels** (`useGlide`): the line under the navigation goes to the item you point at and back
  to where you are; in a list one highlight goes to the row under the pointer or the focus. 180 ms, transform only.
- **A new screen is seen arriving**: routes change in a view transition (160 ms cross-fade). The queue row grows
  into the head of its case and shrinks back into the row: only that one row is named for the move
  (`view-transition-name: row-<id>`, set by the router), the other rows leave with the rest of the screen; signing writes the signature inside the move to the record, so the record never shows before the screen changes. Going back puts the
  focus on the row you came from.
- The note field under "Change it" and "Ask for more" opens by growing; the keyboard gets a highlight where the
  focus is, at once, and only the pointer makes it travel.
- Menus and popovers open from their control (Astryx).
- No entrance animations, no counters, no skeleton shimmer for data that is already there.

## Astryx

Components come from Astryx (`@astryxdesign/core` 0.7.12, MIT), pinned and installed without scripts; see
`README.md`. Astryx keeps its CSS in the layers `reset`, `astryx-base` and `astryx-theme`. Ours is not in a layer,
so it wins without `!important`.

- `src/theme/astryx-map.css` points Astryx's token names at ours. That file is the theme.
- In use: `Theme`, `AppShell`, `Table` (children mode), `Button`, `IconButton`, `Typeahead`, `Link`, `RadioList`,
  `TextArea`.
- Ours, because the product needs them and Astryx has no equal: the score scale, the policy notice, the stacking
  sheet, the evidence gate, the signature line, the travelling highlight, the top bar.
- Known edges, measured here: Astryx sets a font size on every `p` (give your own `p` a size); table cells have
  `max-width: 0` (set `max-width: none` and widths on the header row when you size columns by hand); `AppShell`'s
  main region is a `div role="main"`, so a `<header>` or `<footer>` inside it counts as a second banner (use `div`).
- Do not load `@astryxdesign/theme-neutral/fonts.css`: it fetches from Google Fonts.

## Accessibility

- WCAG 2.2 AA. axe: 0 violations on the queue, the indexes and a case, light and dark, 1440 and 375.
- A status is never colour alone. The scale has an `aria-label` that says the standing in words.
- Touch targets 44px on coarse pointers, for every link and button of our own; 24px with air between them for
  a pointer. Focus is a 2px ink ring, also on radios and on a block of evidence reached from the keyboard.
- Keys: j and k (or the arrows, inside a list) step through rows or blocks of evidence, Enter opens, / finds a
  case, ? shows the list (also under "Keys" in the foot). Keys do nothing while you type.
- Under 1000px the queue table becomes one case under the other, with the same parts in the same order.
- One lock rule for every window height: a block counts when its first and its last line have both been on
  screen and it has had its reading time (about 50 ms a word, 1.5 to 8 s). Reading time goes to one block at a
  time, so a tall window cannot count three blocks at once, and on a phone the end does not have to be held in
  view. Focus inside a block counts the same way. The screen says what the lock wants.
- Locked choices stay at full reading contrast; only the radio and the button are held back.

## For the usability test

The moderator's panel (`src/study/`) is not part of the product and looks it: plain, bottom right, off by default.
It opens with Shift+M. In participant mode "About the data", the wrong-state switches and "Forget this session"
are gone, and the panel opens only with Ctrl+Alt+Shift+M. Nothing is recorded before a participant code is chosen
and the consent form is ticked; what a participant types is never recorded.

## When you add a screen

1. Which policy version applied, and who signed: where is each on this screen?
2. Is anything blue that is not about a person? Is anything marked that did not change?
3. Does any number, date or version come from somewhere other than `snapshot.json`?
4. What does it look like with 0, 1 and 40 cases, a 48-letter name and a case on other thresholds?
