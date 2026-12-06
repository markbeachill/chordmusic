# ChordMusic AI helper: lessons from the Don't Fear the Reaper review

## Purpose

This is feedback for the AI or developer maintaining the ChordMusic helper prompt. It reviews an actual interaction in which the helper produced a playable-looking ukulele chord sheet, but the user repeatedly had to ask for evidence of the musical timing before the assistant investigated appropriate sources.

The main issue is **musical accuracy and evidence, not insufficient simplification**. The objective should be a musically coherent arrangement whose playback, vocal phrasing and chord changes make sense. The helper should not assume that a beginner wants a radically simplified, unusually slow or substantially different arrangement. Difficulty, accompaniment style, tempo, harmony and arrangement fidelity are separate decisions.

## 1. What the existing helper already does well

The supplied prompt is quite comprehensive. It defines ChordMusic's syntax, chord durations, repeats, instrumental bars, strum behaviour, section naming, file handling and reporting requirements. It protects the user's lyrics, key, capo and arrangement, distinguishes full review from fill-only mode, and asks the AI to disclose guesses and give before/after bar counts.

In particular, the existing prompt already says that the sheet itself is not proof that a chord or duration is correct, that timing should follow the recording, and that the AI must not describe an estimate as recording-accurate. Those safeguards should be retained. The problem is partly a gap in the prompt's methodology and partly the responding AI's failure to apply the instructions rigorously.

## 2. What happened in this case

The user supplied a shortened arrangement of Blue Öyster Cult's song in A minor for GCEA ukulele, with no explicit tempo, meter or strum. Most chords had no duration annotation. The user selected options 1–7 directly, rather than the separate approval-first `A` mode. The player was identified as a beginner, but no particular accompaniment style or deliberate simplification had initially been requested.

The AI initially assigned 142 BPM and shortened the principal Am–G–F–G progression to two beats per chord, while leaving most other chords at a full bar. This was a plausible musical hypothesis, but no reproducible measure-by-measure source analysis supported the complete result.

The user then asked whether four beats per chord would be easier. The assistant produced a new arrangement at 100 BPM with almost all chords lasting four beats. The user tried the phrasing and noticed that the transition from “reaper” into “Nor do the” did not leave enough time to sing naturally. The assistant initially proposed extra holds and a slower tempo based on perceived phrasing.

Only after the user explicitly asked for existing ukulele arrangements, original bar lengths and eventually a score containing lyrics did the assistant report consulting rhythmic notation and a vocal score. It then identified a purported longer Am relative to the surrounding chords, and reported that the original uses overlapping lead and answering vocals. A further revision used doubled written durations, a gentler strum, changed harmonies and an added outro.

The key failure is the order of operations: the helper generated several arrangements and repeatedly revised its assumptions before establishing the evidence needed for timing.

## 3. Where the helper fell down

### 3.1 Timing was treated as a guess about chords rather than a musical measurement

An ordinary chord sheet commonly indicates chord sequence and approximate lyrical placement but does not specify how many beats or bars each chord lasts. In ChordMusic, the absence of a duration annotation has a concrete playback consequence: the chord fills the bar (or its remainder). That software default is not evidence of the intended musical duration.

The original helper asks for accurate timing but does not explicitly require a search for sources containing rhythmic notation, measure numbers or timed chord changes. Its phrase “what you know of the song” leaves too much room for plausible but unverified reconstructions.

**Required improvement:** make a timing-evidence search the normal first step whenever timing is requested and the AI has access to suitable sources. Where it cannot obtain the evidence, preserve existing values or identify an explicitly proposed timing rather than inventing precision.

### 3.2 Relative durations were lost when making the arrangement easier

The first version mixed shortened riff chords with unexamined full-bar chords. The next version made every ordinary chord last a full bar. This changed relative phrase lengths and could distort the melody and vocal entries.

A beginner may benefit from more time to change chords, but that does not justify flattening the musical rhythm. A sustained chord that is twice as long as adjacent chords should normally remain twice as long in a slowed arrangement.

For example, the assistant later reported that a source supported the following relationship in the problem passage:

```text
Reference beats:    F:2  G:2  Am:4  F:2  E:2
Doubled durations:  F:4  G:4  Am:8  F:4  E:4
```

This illustrates the right principle, but the actual values still require independent verification from the cited score. It is not sufficient to make the Am longer because the words appear difficult to sing.

### 3.3 The helper conflated chord timing with vocal timing

The chord before a word is not necessarily the harmony on the first syllable of that word. A singer may anticipate a chord change, sustain a note across it, leave a rest, or sing a pickup into the following bar. A line break does not necessarily mark a musical boundary.

The user's complaint about the transition between two lyric lines is precisely the kind of issue that requires a vocal score or other reliable timing evidence. Guitar tablature may establish the underlying harmony but cannot necessarily establish the precise entry of each vocal syllable.

The assistant eventually reported that the score showed a held vocal note, a rest and a pickup, but its final ChordMusic placement still approximated the relationship between the chord change and the sung syllable. That limitation needs to be identified at the point of conversion, not only in a general disclaimer.

### 3.4 Beginner level was over-interpreted

The prompt asks for a strum suited to the user's level and practice advice. It does not automatically authorise rewriting the harmony, stretching the entire song, changing the form or imposing an acoustic ballad style.

In this case the user subsequently did express interest in longer chord durations and a more melancholic feel. That is useful authorisation for a separate practice arrangement, but it should not be projected backwards onto the initial request. Nor does it make arbitrary timing musically correct.

Default to faithful musical timing; offer practice tempo, easier strums and optional chord alternatives separately. Only alter the arrangement itself when requested or appropriately approved. A beginner can learn an accurate arrangement slowly.

### 3.5 Evidence labels became stronger than the available verification

Later responses named a seven-page piano/vocal/guitar score and a guitar transcription, claimed to have visually inspected the notation and labelled many changes as VERIFIED. However, the supplied interaction does not contain auditable source retrieval or page inspection results establishing those claims. The source URLs and page references in the conversation and notes are not themselves proof that the musical readings are correct.

The review therefore cannot independently certify the reported tempo, bars, vocal entries, chord substitutions or coda. This is not a finding that the scores are wrong; it is a finding that the evidence trail is insufficient to establish the claims. A future AI should actually retrieve and inspect the relevant material before relying on it.

A published piano arrangement may also differ from the recording. Verification must state **what** was verified and **against which version**. “Verified in a piano arrangement” is not interchangeable with “verified against the original audio.” Cross-check conflicting sources rather than merging their bar counts and harmonies into an undocumented hybrid.

### 3.6 Changes to the user's arrangement need clearer boundaries

The final version altered several harmonies and cues, changed interlude lengths, stretched vocal responses, and added a 17-bar outro. The user ultimately asked the assistant to proceed with a wider revision, so these are not necessarily unauthorised changes. However, source evidence for an outro does not establish that it belongs in the user's deliberately shortened arrangement.

Keep the distinction between correcting a transcription error, selecting a playable chord substitute, and changing the arrangement. The existing approval-first `A` mode is useful for this. Options 1–7 selected directly should still honour the instruction to preserve the arrangement unless changes are certain or requested.

### 3.7 Final output was not fully validated

I inspected the actual supplied text and final generated files for this review. The final song has 209 nominal bars under the documented full-bar/repeat interpretation, and the original has 177 nominal bars. Those totals agree with the final change log. The 33 vocal lines also match after removing chord notation and whitespace; this is a useful positive result, though it is not a strict whitespace-preservation or karaoke-alignment test.

There is a concrete inconsistency: the earlier review states that the first written sung note is D5, while the final `notes.txt` states C5. Neither value should be treated as established without checking the source, pitch and octave. The final file also uses 144 BPM rather than the initial 142 BPM, a difference that should be tied to the particular reference instead of described as a universal recording tempo.

The assistant did not test actual ChordMusic playback. The reported runtime is a nominal calculation, not a measured result. The generated ZIP was created from pasted files, so the app's exact import layout was not established either.

These are examples of checks that should be performed systematically before delivery, rather than left to the user to discover.

## 4. Recommended workflow

1. **Determine the target version and mode.** Use the nominated recording where available. If none is nominated, use a clearly identified reference (for example, the original studio version) while retaining the user's submitted arrangement as the editing target. Follow the selected F, A or numbered options; do not silently switch modes.
2. **Read the input without changing it.** Record its current tempo/defaults, meter, chord sequence, line boundaries, section order, explicit durations, repeats and existing notes.
3. **Acquire timing evidence before editing.** Prefer a vocal score with lyrics, notes and barlines for vocal alignment; use a reliable rhythmic transcription or measure-based chord chart for the accompaniment. Cross-check against the intended recording where audio analysis is actually available. Ordinary uke sheets are valuable for harmony and playable shapes, but are not duration evidence unless they explicitly encode rhythm.
4. **Construct a reference timeline.** Count measures, expand repeats, identify pickups, rests, holds, instrumental sections and section boundaries. Record the start and duration of each chord and identify relevant vocal entries. Keep source-specific measure numbering separate from the expanded playback measure numbers.
5. **Map the user's existing text onto the timeline.** Use only the supplied words, never fetch missing lyrics or replace the user's lyric text. A vocal score may be inspected for alignment of those existing words. Identify overlaps between vocal parts and any places that cannot be represented exactly in the available syntax.
6. **Adapt only within scope.** Preserve relative chord lengths by default. Separate original/reference tempo from playback/practice tempo. Offer easier accompaniment patterns or alternative shapes without automatically changing the song's harmony or structure.
7. **Encode in ChordMusic syntax.** Use partial-bar chords, multi-bar holds, continuations, instrumental bars and repeat markings as documented. If a line or syllable cannot be aligned without a compromise, mark it as approximate. Do not invent syntax.
8. **Validate the generated output.** Expand all repeats and sum beats, compare source and output section lengths, verify lyric preservation and chord-change approval, check strum behaviour and confirm consistency between song, settings and notes.
9. **Report uncertainty locally.** Each material change should have a source, confidence, location and before/after duration. Avoid describing the entire arrangement as verified simply because some portions were checked.

### Evidence hierarchy

| Evidence type | What it can establish | Important limitation |
|---|---|---|
| Analysis of the intended recording | Actual performed timing and form | Requires real audio access and analysis; do not claim it happened if unavailable |
| Vocal score with lyrics and notation | Vocal rhythm, pickups, rests, sustained notes, harmony and measures | May be an arrangement rather than an exact recording transcription |
| Rhythmic guitar/band transcription | Chord durations, riffs, instrumental repeats and form | May omit vocal rhythm or use different section boundaries |
| Ukulele sheet with explicit bar counts | Timing of that particular ukulele arrangement | May simplify or differ from the recording |
| Ordinary chord/lyric sheet | Approximate cues, harmony and playable arrangement | Not proof of durations or bar counts |
| Model knowledge or inference | Leads to investigate and possible practice suggestions | Not sufficient for a VERIFIED label |

## 5. Suggested timing ledger

The AI should maintain a structured timing ledger internally (or expose it when useful). It need not overwhelm the user with a large table unless a full review is selected.

| Field | Purpose |
|---|---|
| Reference/version | Prevent accidental mixing of arrangements |
| Source and page/measure | Provide reproducible evidence |
| Expanded bar/beat | Locate events after repeats have been counted |
| Harmony and duration | Establish the underlying playback timeline |
| Vocal entry/hold/rest | Explain phrasing, even across lyric lines |
| Input notation | Record the user's current timing |
| Proposed output notation | Show the exact ChordMusic conversion |
| Before/after beats and bars | Quantify the change |
| Evidence status | VERIFIED against named source, INFERRED, PROPOSED or UNRESOLVED |
| Arrangement deviation | Identify any intentional differences from reference |

For a hold spanning two lyric lines, evaluate the whole span rather than counting only the words before the line break. Check analogous passages in subsequent verses and repeated choruses, but do not blindly duplicate a change if the vocal rhythm differs.

## 6. Tempo, feel and ease are different variables

For a 4/4 arrangement, the nominal duration of a chord is:

```text
seconds = beats × 60 / tempo_BPM
```

Two beats at 72 BPM and four beats at 144 BPM both last approximately 1.67 seconds. Two beats at 144 BPM last approximately 0.83 seconds. Doubling all written durations while keeping the original tempo therefore doubles the elapsed music time; it is not merely relabelling the pulse of the original recording.

The actual accompaniment also depends on the pattern. For example, `D---D---` in a full 4/4 bar produces downstrokes on beats 1 and 3. At 144 BPM that is 72 strokes per minute. On a two-beat chord, ChordMusic restarts the pattern and plays only the portion that fits, so changing chord durations or re-encoding the tempo can change the accompaniment even when elapsed chord lengths are equivalent.

Do not infer emotional character solely from BPM. A song can have a fast instrumental pulse and relaxed vocal delivery. A gentler strum can retain the original timing. A slower practice tempo can retain the original relative phrasing. A substantially stretched acoustic interpretation is also valid if the user wants one, but it is a distinct arrangement.

## 7. Suggested replacement/addition to the helper prompt

The following is proposed prompt text, intended to be integrated into the existing instructions rather than replacing the useful format, approval and file-handling rules.

```text
TIMING EVIDENCE AND MUSICAL FIDELITY

When timing is requested (F where durations are missing, 2, or A),
establish the musical timing before changing chord lengths.
The aim is a coherent, correctly timed version of the user's
arrangement, not necessarily the easiest possible version.

If source retrieval is available, actively look for sources
with measures, barlines, note durations, explicit chord lengths,
and repeat markings. Prefer the requested recording or a
transcription of it. For vocal cues and phrasing, prioritise a
vocal score containing the melody aligned with the user's words.
A conventional chord sheet is not proof of duration unless it
explicitly gives timing information.

You may inspect notation containing lyrics to align words that
are already in the user's sheet. Never retrieve or supply missing
lyrics, correct the words without permission, or reproduce words
from another source in place of the user's text.

Read the relevant notation or timed data before claiming that a
source verifies a change. Merely finding a link is not verification.
Do not claim to have listened, inspected, measured or tested anything
unless you actually did so. If the material cannot be accessed,
say what is unavailable and leave the timing unresolved or identify
any suggested change as a proposal.

Identify the reference version, its tempo, meter, measure count,
repeat structure and any differences from the user's arrangement.
Do not combine conflicting arrangements without explaining why.
For each section, establish chord durations, holds, rests, pickups,
repetitions, instrumental bars and the relevant vocal cues.
Count repeated measures in the actual playback order.

Check the relationship between successive chord lengths and vocal
phrases, including across line breaks. A long held note, a vocal
rest or a pickup may require a different duration from neighbouring
chords. Do not assume all chords last one bar, all riff chords last
two beats, or all lyric lines have the same duration.
Do not add bars simply because a phrase looks difficult to sing.
Check similar passages in other verses and choruses individually.

Distinguish:
- reference timing and harmony;
- the user's existing arrangement and its playback defaults;
- corrections supported by the chosen source;
- proposed adaptations for the user's preferred style or practice.

Beginner level alone is not permission to simplify the arrangement.
Offer an easier strum, practice tempo or optional chord shape as
appropriate, but preserve musical phrasing, relative durations,
key, capo, lyrics, harmony and form unless a change is requested,
approved or otherwise allowed by the selected review mode.

If the original includes simultaneous lead and backing vocals,
identify this. Do not silently treat simultaneous parts as a
sequence or add bars to fit them. Explain any solo-singer adaptation
and distinguish it from verified original timing.

Use ChordMusic's duration, continuation, repeat and instrumental
notation to encode the timing. Do not invent unsupported syntax.
If a vocal cue cannot be represented accurately, say where and why;
use the closest valid approximation only within the selected scope.

For each material timing change, give the part and line, reference
source and page/measure (where available), before and after beats
and bars, and one of VERIFIED, INFERRED, PROPOSED or UNRESOLVED.
VERIFIED must specify the version checked, not imply that a score
has been verified against an audio recording when it has not.

Before returning the files, expand repeats and count beats and bars;
check line/section boundaries, strum behaviour on short and held
chords, preservation of words and line breaks, and consistency of
all song details and change counts in the output and notes.
Calculate nominal playback duration from the encoded timing, and
state whether actual playback has been tested.

If evidence is missing, provide the best supported partial result
rather than making up precise timings. Keep existing durations when
appropriate and give the user specific unresolved places to check.
Do not describe approximate karaoke alignment as exact.
```

## 8. Optional application-level improvements

Some problems cannot be solved reliably by prompt wording alone. If ChordMusic does not already provide these features, consider a parser-generated timeline containing chord start times, expanded repeat counts and section durations; a preview or diff showing timing changes before import; and, longer term, independent lyric cue timing rather than tying every syllable cue to a chord onset. Independent vocal cue timing could represent pickups, sustained notes, pauses and overlapping vocal parts more accurately.

These are suggestions for the application, not assumptions about its current capabilities. The supplied format specification does not establish whether they already exist internally.

## 9. Acceptance criteria for the revised helper

- A sheet with missing durations triggers a genuine search for timing-bearing sources when retrieval is available, not just a search for chord/lyric sheets.
- The AI distinguishes a timing source from a harmony source and records version differences.
- A user marked as beginner can receive a faithful arrangement without automatic simplification.
- Slowing the practice version preserves relative musical durations unless an intentional adaptation is requested.
- Holds, pickups and vocal rests are investigated across line and section boundaries.
- Repeats and full or partial bars are counted from actual evidence; unsupported timings are not presented as exact.
- Vocal overlap and syntax limitations are disclosed where they affect playback.
- The selected review and approval rules are followed; a shortened arrangement is not expanded merely because the original has more sections.
- Final file contents, timing tables, source references and notes agree; nominal runtime is distinguished from tested playback.
- The helper returns useful partial work when sources are unavailable and does not claim source inspection or audio analysis it did not perform.

## 10. Scope and evidence for this review

This review is based on the original supplied helper prompt and song sheet, the subsequent conversation, and the generated `song.txt`, `song.ini` and `notes.txt`. I checked the final nominal bar totals and vocal-line preservation as described above. I did not independently re-retrieve the external music scores, verify the claimed musical readings, measure the original recording or test ChordMusic playback. This document is a review of the helper workflow and output reliability, not a certified transcription of the song.

**Primary recommendation:** establish an evidence-led musical timeline before making timing decisions. Treat practice difficulty and stylistic preferences as separate adaptation choices. Preserve the user's arrangement and musical proportions, report unresolved timing honestly, and validate the final representation before returning it.
