// Short, optional help for the selected exercise; no full manual in the playing flow.
const { exercise } = require('./practice-catalog');
const { name: APP_NAME } = require('./project');
const MODES = {
  spider: { steps: ['Press Start. With Hear it once, then you, the app plays a Listen bar first (it isn’t counted); after it, every round is yours.', 'The red dot is the current note; blue is next. The number is your fretting finger. The arrow names the string to pluck.', 'Keep each note clear and your hand relaxed. Stop if anything hurts.'], goal: 'Play one relaxed round with every note clear and in time.' },
  change: { steps: ['Choose the chord you are coming from and the chord to learn.', 'Start slowly. Follow Now and Next, changing on the beat without stopping the strum.', 'Check that every string rings before increasing the tempo.'], goal: 'Make each change cleanly without a gap in the beat.' },
  oneminute: { steps: ['Choose two chords and press Start. Three beeps give you time to put your hand on the first chord; the fourth, higher beep is go.', 'Change between them for one minute, strumming once on each chord. Each change counts once: C to F is one; back to C is another. A beep says ten seconds to go, and three beeps say stop.', 'Your hands are busy, so don’t press anything. Use the microphone to count clean changes, untick it to count them yourself, or ask a friend to tap +1. Test the chord listener checks what it hears.'], goal: 'Count only changes where every intended string rings clearly.' },
  drill: { steps: ['Choose your chord sequence and In turn or Mixed up.', 'In the Form it now bar, put down the chord. In the next bar, strum once and check every string.', 'Lift off, then prepare the next shape. Slow down if a string buzzes.'], goal: 'Form every shape and strum it cleanly on the next bar.' },
  strum: { steps: ['Start with one chord if changing chords makes the rhythm difficult.', 'Follow the arrows: down, up, a dot for a miss, and X for a muted stroke. Keep the hand moving through misses.', 'Start slowly. It counts in two bars, then strums one bar for you to hear. With 🎤 Use the microphone ticked, it then clicks and marks each stroke: ✓ in time, ms early (−) or late (+), – missed, + extra. On beat 1 it checks the chord.'], goal: 'Keep the pattern steady for four bars without losing the beat.' },
  blues: { steps: ['Choose the key and a comfortable tempo.', 'Follow the chords as they fill up along the strip; the band says the bar (Bar 5 of 12) and the round.', 'Try the optional quick change, turnaround or shuffle after the basic changes feel steady.'], goal: 'Play one complete 12-bar round without stopping at a chord change.' },
  notes: { steps: ['With Hear it once, then you, the app plays a Listen bar first (it isn’t counted); after it, every round is yours.', 'Follow the red dot and string arrow. A hollow dot is an open string; finger numbers belong to the fretting hand. The tab beside it says when: the note you’re on is lit, and the next chord lights up on the bar’s last beat.', 'With 🎤 Use the microphone ticked, the app plays only the click and marks each note in the heard row under the tab: ✓ in time, ms early (−) or late (+), the string it heard instead, or – missed.'], goal: 'Play a complete round with even timing and clear notes.' },
  noodle: { steps: ['Press Start: the app plays a backing track and you jam over it. Begin with one note, slow and long, and let it ring.', 'Then make a phrase: three or four notes, then a gap, like a breath. Play it again, or change one note. Orange dots belong to the chord playing now.', 'End a phrase on the ringed key note and it sounds finished; end on another note and it sounds like a question.'], goal: 'Make a short phrase you can repeat deliberately, with a clear ending.' },
  quiz: { steps: ['Tap each answer to hear an example. Then press Start: the app plays something and asks what it was.', 'Tap your answer. The right one turns green, the picture shows where it is on the instrument, and you hear it again. ↻ Hear it again is always there, and isn’t counted.', 'Ten questions make a round, and your score is kept in History. After two rounds of 8 or more, the next level or exercise is offered. Some have levels, in Settings.'], goal: 'Hear what it is before you look: 8 of 10 or better, twice running.' },
  metronome: { steps: ['Choose the tempo and beats per bar, then press Start.', 'Play along with the click. The larger beat is the start of the bar.', 'Tap tempo several times to match a song; change subdivisions for extra timing cues.'], goal: 'Keep a steady pulse for a minute without speeding up or slowing down.' }
};
const EXTRA = {
  // 5.55.0: these three start Step by step
  'spider-1234': 'It starts Step by step (under Sound): no click and no clock. The next note lights up when you play this one, or press Next note. Then Now try it in time.',
  'single-string': 'It starts Step by step (under Sound): no click and no clock. The next note lights up when you play this one, or press Next note. Then Now try it in time.',
  'alternating': 'It starts Step by step (under Sound): no click and no clock. The next note lights up when you play this one, or press Next note. Then Now try it in time.',
  'spider-4321': 'It starts Step by step (under Sound): no click and no clock. The next note lights up when you play this one, or press Next note. Then Now try it in time.',
  'c-major': 'It starts Step by step (under Sound): no click and no clock, and the band names each note. The next one lights up when you play it, or press Next note. Then Now try it in time.',
  'change-beat': 'With 🎤 Use the microphone ticked, the boxes show each chord and its timing. F +90 means F was 90 ms late. The first run checks your mic timing. Set Speed up to When it’s clean to go faster after five clean strums.',
  'island': 'Say “down, down-up, up-down-up”. Keep moving through the two missed strokes. It starts on one chord: add C Am F G under Chords when the strum feels steady.',
  'learn-strum': 'Choose a Pattern. The steps are Listen, Muted, On one chord and With the changes. In Muted, rest your fretting hand on the strings.',
  'strum-switch': 'Two bars of each strum in turn. Look at the next strum before the change, and keep the hand moving down-up through it.',
  'chucking': 'X means a muted, percussive stroke. Practise dampening the strings before adding chord changes.',
  'ladder': 'Each rhythm lasts two bars. Keep the beat at the same speed when the number of strokes changes.',
  'dynamics': 'Alternate two soft bars and two louder bars. Change the touch rather than gripping harder.',
  'barre': 'Use only enough pressure to sound the strings. Release and reset if the hand becomes tense.',
  'ear': 'It starts with two notes; three phrases in a row right first time make the next one longer. In Settings, Your turn: In time plays it back to the click instead.',
  'ear-home': 'In Settings, level 2 asks which of four bars was home. Hum the note that feels like rest, and listen for the chord it belongs to.',
  'ear-number': 'It plays 1, 4, 5, 1 first, so you know where home is. In the key of C, 1 is C, 4 is F, 5 is G and 6m is Am. In G they are G, C, D and Em.',
  'ear-progression': 'Listen for the bar that sounds like home (1) and the one that pulls back to it (5), then fill in the rest. Levels 2 and 3 leave more gaps, and level 4 adds 2m and ♭7.',
  'ear-pattern': 'Start with the songs: tap one, sing along, then hear just its chords, then the same chords in another key. Your own songs can stand in for the little ones, in Settings.',
  'ear-variation': 'Count the bars as the pattern plays the first time, then count again and wait for the one that surprises you. Level 2 tells you which bar; level 3 is four versions of the blues.',
  'ear-song': 'Open a song and choose Practise this song: this step uses its chords. Or type any chords in Settings. Level 1 is when, level 2 is to what, level 3 is a whole line, and levels 4 and 5 are by number.',
  'ear-strum': 'Count with the quiet click. The misses tell you more than the hits: the island strum skips beat 3.',
  'ear-sing': 'Sing it, press Hear it again to compare, then say how it went. Do is home in every key: C in C, G in G. In Settings you can have numbers or letters instead.',
  'four-string': 'Hold the whole chord while picking. Follow the picking-finger labels: p thumb, i index, m middle, a ring.',
  'pick-patterns': 'Hold the whole chord while picking; use the named picking fingers and keep the notes evenly spaced.',
  'arpeggios': 'Keep the chord shape held down so its notes can ring together.',
  'flowing': 'Aim for an even stream of notes across the chord changes.',
  'noodle-three': 'Only the three notes shown (C, D and E in C), over a backing track. Start with C alone, then add D and E. A phrase is a short musical sentence: a few notes, then a rest.',
  'noodle-qa': 'Listen to the two-bar question, then play your own answer in the following two bars.',
  'noodle-rhythm': 'Try the suggested rhythm with just one note before adding more pitches.',
  'noodle-create': 'Create song template makes backing chords and an empty tab block for you to write in. It does not record your playing.'
};
// 5.38.0: an exercise whose aim isn't its mode's (ear training is about the notes, not even timing)
const GOAL = { 'ear-sing': 'Sing each tune back so it matches when you hear it again.', ear: 'Play the phrase back note for note, then check it against the answer.' };
// 5.49.0: an exercise whose steps aren't its mode's (ear training has no Listen bar or Show me: it plays in three parts)
const OWN_STEPS = {
  'ear-pattern': ['Tap a song to hear it, with its words. Then press Just its chords, then In another key: the tune is gone, and the pattern is the same.', 'Press Start: four bars play (twelve for the blues), in any key. Tap the song they go like, then see the chords by number and hear them again.', 'Ten questions make a round. Settings has four levels, and a place for songs of your own.'],
  'ear-sing': ['Tap an answer to hear an example. Then press Start: a chord gives you the key, and a short tune plays. Its notes light up as they come.', 'Sing or hum it back, in any octave. Press ↻ Hear it again to check, then say how it went: I had it, or Not yet.', 'Ten tunes make a round. You are the judge, and the microphone isn’t used. Settings has three levels and the note names.'],
  ear: ['Press Start. The band says Listen: the phrase (hidden), and the app plays it once. ↻ Again plays it as often as you like.', 'Then it waits for you. With 🎤 Use the microphone ticked, each right note fills its place; any other note says try higher or try lower. Without it, play it back and press Answer.', 'The answer: the app plays the phrase and shows it, with what you played under it. Then the next phrase comes.']
};
const stepsFor = (id, mode) => OWN_STEPS[id] || MODES[mode].steps;
function forExercise(id) {
  const e = exercise(id);
  if (!e) return { title: 'My Practice', steps: ['Tick what to play in My routine (Today), then press Play my routine. Or try any exercise from Exercises.', 'Getting started suggests an order for a beginner. How it works is always optional.'], goal: 'Practise slowly enough to stay relaxed and in time.' };
  const base = MODES[e.mode];
  return { title: e.title, aim: e.aim, steps: [...stepsFor(id, e.mode), ...(EXTRA[id] ? [EXTRA[id]] : [])], goal: GOAL[id] || base.goal };
}
// ── 4.87: the same instructions as slides with pictures, a first-visit tour, and a guide to print ──
const pictures = require('./practice-pictures');
const plan = require('./practice-plan');
const { EXERCISES, CATEGORIES, exerciseFor, instrumentFamily } = require('./practice-catalog');
// a heading and a picture for each of a mode's three steps, and a picture for its goal
const SLIDES = {
  spider: { name: 'Finger exercises', steps: [['Listen once, then it’s yours', 'hear'], ['Read the dots', 'legend'], ['Stay relaxed', 'relaxed']], goal: 'clean' },
  change: { name: 'Chord switching', steps: [['Choose two chords', 'change'], ['Follow Now and Next', 'nownext'], ['Let every string ring', 'ring']], goal: 'clean' },
  oneminute: { name: 'One-minute changes', steps: [['Choose two chords', 'change'], ['Change for one minute', 'oneminute'], ['Count the clean ones', 'ring']], goal: 'oneminute' },
  drill: { name: 'Chord shapes drill', steps: [['Choose your chords', 'drill'], ['Form it, then strum it', 'form'], ['Lift off and go again', 'relaxed']], goal: 'clean' },
  strum: { name: 'Strumming', steps: [['One chord first', 'nownext'], ['Follow the arrows', 'strum'], ['Slowly, with a count-in', 'countin']], goal: 'clean' },
  blues: { name: '12-bar blues', steps: [['Choose a key and a speed', 'tempo'], ['Follow the strip', 'blues'], ['Extras when you’re ready', 'options']], goal: 'clean' },
  notes: { name: 'Picking, scales and tunes', steps: [['Listen once, then it’s yours', 'hear'], ['Read the dots', 'legend'], ['What it heard', 'clean']], goal: 'clean' },
  noodle: { name: 'Noodling', steps: [['Start the backing', 'backing'], ['Short phrases, with gaps', 'noodle'], ['Finish on the key note', 'keynote']], goal: 'qa' },
  quiz: { name: 'Listening', steps: [['Hear each one first', 'ear'], ['Tap what you heard', 'quiz'], ['Ten to a round', 'weekpic']], goal: 'quiz' },
  metronome: { name: 'Metronome', steps: [['Set the speed', 'tempo'], ['Play with the click', 'metronome'], ['Tap to match a song', 'tap']], goal: 'weekpic' }
};
const TOUR = [
  { title: 'Welcome to My Practice', text: 'Fifty-eight short exercises for the things songs need: clean chords, steady strumming, picking, scales, a good ear and making things up. A few minutes most days beats an hour on Sunday.', pic: 'kinds' },
  { title: 'Your routine', text: 'Four tabs: Today, Exercises, Songs and History. Pick your instrument at the top. In Today, tick what to play, then press Play my routine. Use + Add in Exercises to add one.', pic: 'today' },
  { title: 'Getting started', text: 'New to the instrument? Exercises starts with Getting started: a suggested order, one new thing at a time, from your first strum to your first tune. Nothing is locked: play whatever you like.', pic: 'path' },
  { title: 'In an exercise', text: 'Press Start for a count-in. The band at the top shows whose turn it is and which bar you’re on. Open Settings to choose what to play and how it sounds. Use − and + to change the speed.', pic: 'buttons' },
  { title: 'It listens, or you judge', text: 'Tick Use the microphone for feedback. Strumming checks timing and on beat 1 of each bar which chord you play. Or press That was clean. For noodling and the metronome, a minute of either ticks its step.', pic: 'clean' },
  { title: 'A little, most days', text: 'History shows your week, how a score or tempo has gone, and every day you practised. Your progress is kept on this device and goes with your songs through Dropbox; Keep your practice safe makes a backup.', pic: 'weekpic' }
];
// which finger is which, where the screen is about to use the numbers or the letters
function handSlides(e) {
  const kind = e.set?.prNotesKind;
  const fretting = { title: 'Which finger is which', text: 'The numbers on the dots are the fingers of your fretting hand: 1 is the index finger, 2 the middle, 3 the ring and 4 the little finger. The thumb rests behind the neck.', picture: pictures.named('fretting') };
  const picking = { title: 'The picking hand', text: 'The letters are the fingers of your picking hand: p is the thumb, i the index, m the middle and a the ring finger. Rest the little finger lightly on the body if it helps.', picture: pictures.named('picking') };
  const strumming = { title: 'The strumming hand', text: 'Strum from the wrist, over where the neck joins the body: down with the nail of the index finger, up with its pad. Keep the hand loose and moving, even when it misses the strings.', picture: pictures.named('thumbstrum') };
  if (e.mode === 'spider') return [fretting];
  if (e.mode === 'notes') return ['picking', 'single', 'alternate', 'updown'].includes(kind) ? [picking] : [fretting];
  if (e.mode === 'strum' && e.level === 'Beginner') return [strumming];
  return [];
}
/** Slides for an exercise as it is on an instrument (or the tour, with no id): [{ title, text, picture (SVG text) }] */
function slides(id, instrumentId = 'soprano') {
  const e = exerciseFor(exercise(id), instrumentId);
  if (!e) return TOUR.map((t) => ({ title: t.title, text: t.text, picture: pictures.named(t.pic) }));
  const base = MODES[e.mode];
  const look = SLIDES[e.mode];
  const timingSlide = id === 'change-beat';
  return [
    { title: e.title, text: e.aim + (EXTRA[id] && !timingSlide ? ' ' + EXTRA[id] : ''), picture: pictures.forExercise(e, instrumentFamily(instrumentId)) },
    ...handSlides(e),
    ...stepsFor(id, e.mode).map((text, i) => ({ title: look.steps[i][0], text, picture: pictures.named(look.steps[i][1], ...(look.steps[i][1] === 'strum' && e.set?.prStrum && e.set.prStrum !== 'ladder' ? [e.set.prStrum] : look.steps[i][1] === 'drill' ? [instrumentFamily(instrumentId)] : [])) })),   // 5.53.0: the drill's chords for the instrument
    ...(timingSlide ? [{ title: 'Check your timing', text: EXTRA[id], picture: pictures.named('tempo') }] : []),
    { title: 'The goal', text: GOAL[id] || base.goal, picture: pictures.named(look.goal) }
  ];
}
const escape = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** The My Practice guide, to print: the tour, each kind of exercise, the first steps and the whole catalogue */
function guideHtml({ made = '' } = {}) {
  const colour = plan.COLOURS;
  const panel = (s, tint) => `<div class="slide" style="color:${tint}"><div class="pic">${s.picture}</div><div class="words"><h3>${escape(s.title)}</h3><p>${escape(s.text)}</p></div></div>`;
  const first = (mode) => EXERCISES.find((e) => e.mode === mode);
  const kinds = Object.keys(SLIDES).map((mode) => {
    const e = first(mode);
    const tint = colour[e.cat];
    const all = slides(e.id).slice(1);
    return `<section class="kind"><h2 style="color:${tint}">${escape(SLIDES[mode].name)}</h2><div class="row">${all.map((s) => panel(s, tint)).join('')}</div></section>`;
  }).join('');
  const path = plan.PATH.map((s, i) => `<li><strong>${i + 1}. ${escape(s.name)}</strong> <span>${escape(exercise(s.id).title)}: ${escape(s.why)}</span></li>`).join('');
  const cats = CATEGORIES.filter((c) => EXERCISES.some((e) => e.cat === c.id)).map((c) => `<section class="cat"><h3 style="color:${colour[c.id]}">${escape(c.name)}</h3><p class="aim">${escape(c.aim)}</p><table>${EXERCISES.filter((e) => e.cat === c.id).map((e) => `<tr><td class="thumb" style="color:${colour[c.id]}">${pictures.forExercise(e)}</td><td><strong>${escape(e.title)}</strong> <em>${escape(e.level)}</em><br>${escape(e.aim)}</td></tr>`).join('')}</table></section>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>My Practice guide</title><style>
@page { size: A4; margin: 14mm; }
* { box-sizing: border-box; }
body { font: 11pt/1.45 system-ui, "Segoe UI", Arial, sans-serif; color: #1f2937; margin: 0; }
h1 { font-size: 24pt; margin: 0 0 2mm; } h2 { font-size: 15pt; margin: 7mm 0 2mm; } h3 { font-size: 11.5pt; margin: 0 0 1mm; }
.lead { color: #4b5563; margin: 0 0 5mm; }
.row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3mm; }
.tour { grid-template-columns: repeat(3, 1fr); }
.slide { border: 0.3mm solid #d1d5db; border-radius: 3mm; padding: 2.5mm; break-inside: avoid; }
.slide .pic svg { width: 100%; height: auto; display: block; }
.slide .words { color: #1f2937; } .slide p { margin: 0; font-size: 9.5pt; line-height: 1.35; }
.kind, .cat { break-inside: avoid; }
ol.path { list-style: none; padding: 0; margin: 0; columns: 2; column-gap: 8mm; } ol.path li { margin: 0 0 2mm; break-inside: avoid; } ol.path span { color: #4b5563; display: block; font-size: 10pt; }
table { border-collapse: collapse; width: 100%; } td { padding: 1.2mm 2mm 1.2mm 0; vertical-align: middle; font-size: 10pt; border-top: 0.2mm solid #e5e7eb; }
td.thumb { width: 24mm; } td.thumb svg { width: 22mm; height: auto; display: block; } em { color: #6b7280; font-style: normal; font-size: 9pt; text-transform: uppercase; letter-spacing: 0.04em; }
.aim { color: #4b5563; margin: 0 0 1mm; } .cats { columns: 2; column-gap: 8mm; } .foot { color: #6b7280; font-size: 9pt; margin-top: 6mm; }
.newpage { break-before: page; }
</style></head><body>
<h1>My Practice guide</h1>
<p class="lead">How ${APP_NAME}’s practice exercises work, what each kind looks like, and all ${EXERCISES.length} of them.</p>
<div class="row tour">${TOUR.map((t) => panel({ ...t, picture: pictures.named(t.pic) }, '#0f766e')).join('')}</div>
<h2>Your hands</h2>
<div class="row tour">${['spider-1234', 'single-string', 'downs'].map((id) => panel(handSlides(exercise(id))[0], '#0f766e')).join('')}</div>
<h2>Getting started: a suggested order</h2>
<p class="lead">Eleven steps for a beginner, one new thing at a time. It’s a suggestion: every exercise is open from the start. Each step is an exercise in the list at the end.</p>
<ol class="path">${path}</ol>
<h1 style="margin-top:8mm">The kinds of exercise</h1>
<p class="lead">Each exercise is one of these ten. The same slides are in the app: press “How it works” in any exercise.</p>
${kinds}
<h1 class="newpage">All ${EXERCISES.length} exercises</h1>
<div class="cats">${cats}</div>
<p class="foot">${APP_NAME} My Practice${made ? ' · ' + escape(made) : ''}</p>
</body></html>`;
}
/** The pieces of the guide for the website's page (web/pages.js): the same words and pictures */
function guideParts() {
  const first = (mode) => EXERCISES.find((e) => e.mode === mode);
  return {
    tour: TOUR.map((t) => ({ title: t.title, text: t.text, picture: pictures.named(t.pic) })),
    hands: ['spider-1234', 'single-string', 'downs'].map((id) => handSlides(exercise(id))[0]),
    kinds: Object.keys(SLIDES).map((mode) => ({ name: SLIDES[mode].name, colour: plan.COLOURS[first(mode).cat], count: EXERCISES.filter((e) => e.mode === mode).length, slides: slides(first(mode).id).filter((s, i) => i > 0 && !/hand|finger is which/i.test(s.title)) })),
    path: plan.PATH.map((s, i) => ({ number: i + 1, name: s.name, why: s.why, title: exercise(s.id).title, colour: plan.COLOURS[exercise(s.id).cat], picture: pictures.forExercise(exercise(s.id)) }))
  };
}
module.exports = { forExercise, slides, guideHtml, guideParts, TOUR, SLIDES };
