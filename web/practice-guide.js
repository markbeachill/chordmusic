// The My Practice guide's own words (the website's practice-guide*.html, made by web/pages.js).
// The guide answers "what should I practise for my songs, and why?" (Mark, 2027-01-01): its main page
// has practising a song, what goes wrong and what to try, and where beginners start; then there's a
// page for each kind of exercise (GROUPS), with what each is for (why) and how to use it (steps).
//
// Each step is [spot, words]: the spot is a place on the exercise's screen (SPOTS), and
// tools/practice-pictures.js puts the step's number there in the picture (site/img/practice/<id>.webp).
// Change a step's spot, or the order, and the picture needs taking again:
//   npm run practice-pictures -- guide          all of them (about five minutes)
//   npm run practice-pictures -- guide island   only that one
//
//   why     what it's for, in a song if it can be: it follows "For"
//   at      seconds after Start when the picture is taken
//   next    Step by step: how many times Next note is pressed first
//   answer  Ear training: how many right answers are tapped first
//   when    words the band must show for the picture (else: your turn, late in a bar)
//   press   a button pressed just before the picture (Call and response: Answer)
//   more    one more line under the steps: where to go from there
// test/practice-guide.test.js checks that every exercise is here, with its picture.

const SPOTS = {
  band: '#prPcTurn', now: '#prStripNowBox', coming: '#prStripNextBox', shape: '.pr-now', nextShape: '.pr-next',
  boxes: '#prSteps', heard: '#prStrumHeard', score: '#prRhythm',
  board: '#prFret', tab: '#prPcCells', finger: '#prPcFinger', say: '#prPcSay',
  clock: '#prBigMain', count: '#prHeard',
  ask: '#prQuizAsk', bars: '#prQuizPic', shapes: '#prQuizShapes', picture: '#prQuizPic', answers: '#prQuizAnswers', again: '#prQuizAgain', questions: '#prQuizDots', word: '#prQuizSay',
  turn: '#prSoloTurn', chords: '#prSoloBoxes', strong: '#prSoloStrong', tips: '#prSoloSay > div:nth-child(2)', home: '#prLegend', tempo: '#prSoloBpm', tap: '#prSoloTap'
};

// A page for each kind: practice-guide-<file>.html
const GROUPS = {
  warmup: { file: 'warm-ups', seo: 'Ukulele warm-ups and finger exercises · ChordMusic', blurb: 'Seven finger exercises for ukulele and guitar: what each one is for, how to use it in ChordMusic, and a picture of each. Two or three minutes before you play.',
    text: 'Do one of these for two or three minutes before you play, so your fingers go where you want them in a song. The fretboard shows where to press and which string to pluck; the tab beside it shows the order. Play slowly, and stop if anything hurts.' },
  chords: { file: 'chords', seo: 'Ukulele chord change exercises · ChordMusic guide', blurb: 'Nine chord exercises: learn the shapes, change without stopping, barre chords and the 12-bar blues. What each one is for and how to use it, with pictures.',
    text: 'For songs that stop every time the chord changes. Use the two chords that give you trouble in your own song: you can choose them in Settings. The chord to play now is on the left, with the next one beside it.' },
  rhythm: { file: 'strumming', seo: 'Ukulele strumming exercises · ChordMusic guide', blurb: 'Ten strumming and rhythm exercises, from steady down-strums to the island strum and chucking. What each one is for and how to use it, with pictures.',
    text: 'For a strum that stays steady while you sing and change chords. The arrows are your strumming hand: down, up, a dot for a miss and ✕ for a muted stroke. Keep the hand moving down and up, even through the misses.' },
  picking: { file: 'fingerpicking', seo: 'Ukulele fingerpicking exercises · ChordMusic guide', blurb: 'Six fingerpicking exercises, from one string at a time to flowing patterns through chords. What each one is for and how to use it, with a picture of each.',
    text: 'For songs that sound better picked than strummed. The fretboard shows where, the tab shows when, and the letter shows which finger picks.' },
  melody: { file: 'scales', seo: 'Ukulele scales and melody exercises · ChordMusic guide', blurb: 'Five exercises for scales and tunes on ukulele and guitar: find the notes in the key of your song. What each one is for and how to use it, with pictures.',
    text: 'For playing the tune of a song, or a solo in the middle of it. The tab’s numbers are frets; the numbers under it are your fingers.' },
  ear: { file: 'ear-training', seo: 'Ear training for working out song chords · ChordMusic', blurb: 'Fifteen listening exercises that help you work out a song’s chords by ear. What each one is for and how to use it, with a picture of each. No microphone needed.',
    text: 'For working out a song’s chords yourself. You listen, then tap what you heard. Except in Call and response, you need no instrument and no microphone. Tap the answers before you press Start to hear an example of each.' },
  noodle: { file: 'noodling', seo: 'Noodling: make up tunes on the ukulele · ChordMusic', blurb: 'Six ways to make up your own tunes over a backing on ukulele or guitar: what each one is for and how to use it, with a picture of each. Nothing is marked.',
    text: 'For making up a tune, a solo or a song of your own while the app plays chords. Nothing is marked. Every dot sounds good, so play what you like.' }
};
const fileOf = (group) => `practice-guide-${GROUPS[group].file}.html`;

// What goes wrong in a song, and the exercises for it
const PROBLEMS = [
  ['I stop when the chord changes', ['chord-change', 'change-beat', 'one-minute']],
  ['I can’t remember the chord shapes', ['shape-drill']],
  ['My barre chords buzz', ['barre']],
  ['I can’t get the strum', ['learn-strum', 'down-up']],
  ['I speed up, or lose the beat', ['downs', 'metronome-strum', 'metronome']],
  ['My songs all sound the same', ['strum-switch', 'dynamics', 'chucking']],
  ['I pick the wrong string', ['single-string', 'alternating', 'string-hop']],
  ['My fingers feel slow or stiff', ['spider-1234', 'spider-warmup']],
  ['I can’t play without the sheet', ['progression-memory', 'ear-song']],
  ['I can’t work out a song’s chords', ['ear-home', 'ear-number', 'ear-progression']],
  ['I want to play the tune, or a solo', ['c-major', 'melodies', 'noodle-three']]
];

// Practise this song: its page for The Wild Rover (site/img/practice/a-song.webp), numbered the same way.
// The exercise a step uses, if it has one, is linked after its words.
const SONG = [
  ['#prSongPlayAll', 'Press Practise all to go through the steps in order, or ▶ beside a step to do just that one.'],
  ['#prSongSteps > li:nth-child(1)', 'Learn the shapes. Every chord in the song comes up in turn.', 'shape-drill'],
  ['#prSongSteps > li:nth-child(2)', 'Work on the hardest changes. The app picks the two that are hardest for your fingers, with a minute for each.', 'one-minute'],
  ['#prSongSteps > li:nth-child(4)', 'Hear the changes. Put your instrument down, and listen for when the chord moves.', 'ear-song'],
  ['#prSongSteps > li:nth-child(5)', 'Learn the strum, on muted strings first and then with chords.', 'learn-strum'],
  ['#prSongSteps > li:nth-child(6)', 'Play the song’s chords in order. If it’s too fast, press Slower.'],
  ['#prSongBackSong', 'Go back to the song and press Play. Slow it down with − until you can keep up, then bring it back up a little each day.']
];

const GUIDE = {
  // Warm-ups
  'spider-1234': { why: 'getting each finger to land on its own fret, so chords and tunes come more easily', next: 6, steps: [['board', 'Press the red dot. The number is the finger to use. Blue is the next note.'], ['finger', 'Pluck the string it names, then press Next note. With the microphone on, it moves on by itself when it hears you.'], ['tab', 'Use one finger for each fret, 1 to 4, then go to the next string.']], more: 'There is no clock at first. At the end of the round, press Now try it in time to play with a click.' },
  'spider-4321': { why: 'lifting fingers cleanly, one at a time, which is half of every chord change', next: 6, steps: [['board', 'Start with your little finger (4) on the red dot.'], ['tab', 'Lift one finger at a time: 4, 3, 2, 1. Then go to the next string.'], ['finger', 'Press Next note after each one, or let the microphone hear it.']], more: 'Putting the whole hand down first makes it easier.' },
  'spider-variations': { why: 'moving each finger on its own, for chords where they don’t all move together', at: 17, steps: [['band', 'Listen to one bar. When it turns green, it’s your turn.'], ['tab', 'Play the fingers in the order shown: 1, 3, 2, 4.'], ['board', 'Keep each finger close to its own fret.']], more: 'Choose 1-4-2-3 in Settings when this one is easy.' },
  'spider-warmup': { why: 'warming up all four fingers before you play a song', at: 17, steps: [['band', 'Listen to one bar, then play when it turns green.'], ['tab', 'Each round uses a different finger order. The tab shows the one to play.'], ['score', 'A green box is a note played in time.']] },
  'string-hop': { why: 'hitting the right string when a picked tune or pattern jumps about', at: 17, steps: [['band', 'Listen to one bar, then play when it turns green.'], ['board', 'The arrow shows the string to pluck. It jumps over a string every time.'], ['tab', 'Look one note ahead in the tab, so the jump isn’t a surprise.']] },
  'stretch': { why: 'reaching chords that are spread over several frets', at: 17, steps: [['board', 'Start high on the neck, where the frets are close together.'], ['tab', 'Use one finger for each fret, and keep the fingers down if you can.'], ['band', 'Each round is one fret lower, so the stretch grows slowly.']], more: 'Stop and shake your hand out if it feels tight.' },
  'fretboard-walk': { why: 'playing higher up the neck without getting lost', at: 28, steps: [['board', 'Play the four-finger walk, starting where the red dot is.'], ['tab', 'Each round starts one fret higher, then comes back down.'], ['band', 'Move your whole hand, thumb too, when the round changes.']] },
  // Chords
  'shape-drill': { why: 'knowing a chord well enough to put it down without thinking', at: 18, when: 'Form it now', steps: [['shape', 'Put your fingers on this chord while the band is yellow. Don’t strum yet.'], ['boxes', 'Strum once on beat 1 of the next bar.'], ['heard', 'A tick means the strum was heard. Check for yourself that every string rings.']], more: 'Choose your own chords, in order or mixed up, in Settings.' },
  'chord-change': { why: 'changing chord without stopping the song', at: 19, steps: [['shape', 'Strum this chord, four downs in a bar.'], ['coming', 'Watch for the next chord. You have two bars on each.'], ['boxes', 'Change in time for beat 1. Keep strumming, even if the chord isn’t perfect.']], more: 'When it’s easy, change every bar. The choice is in Settings.' },
  'change-beat': { why: 'landing each chord exactly on the beat', at: 21, steps: [['boxes', 'Strum once on beat 1.'], ['nextShape', 'Use the rest of the bar to move to the next chord.'], ['heard', 'The box shows the chord it heard. F +110 means F came 110 ms late.']], more: 'Next, change every two beats, then every beat.' },
  'one-minute': { why: 'making one awkward change faster, and seeing it improve', at: 24, steps: [['shape', 'Put your hand on the first chord. Three beeps, then a higher one: go.'], ['nextShape', 'Strum once on each chord, back and forth, for a minute.'], ['count', 'The microphone counts your changes. Without it, count them yourself.'], ['clock', 'A beep tells you when ten seconds are left.']], more: 'Your score is kept in History. Try to beat it tomorrow.' },
  'progressions': { why: 'playing the chord patterns that hundreds of songs share', at: 21, steps: [['now', 'Strum the chord that’s filling up. It changes when the bar is full.'], ['coming', 'Look at the next chord before you get there.'], ['boxes', 'Follow the arrows, and keep your hand moving.']], more: 'Choose the progression and the key in Settings.' },
  'progression-memory': { why: 'playing without the sheet, and in any key', at: 12, when: 'Bar [34] of', steps: [['shape', 'The key and the numbers show, but not the chords. Work out the chord and play it.'], ['coming', 'The next number tells you where you’re going.'], ['boxes', 'Keep strumming on the beat.']], more: 'The chords show the second time round, so you can check.' },
  'barre': { why: 'getting barre chords such as Bb to ring, and getting in and out of them', at: 12, when: 'changes: [13]$', steps: [['shape', 'Lay your first finger flat across the strings with the thick line.'], ['nextShape', 'Change to the easy chord, and let your hand relax.'], ['boxes', 'Be ready on beat 1 of the next bar.']], more: 'Press only as hard as you need to. Rest if your hand aches.' },
  'blues': { why: 'playing the blues, and keeping your place in a long pattern', at: 22, steps: [['band', 'The blues is 12 bars long. This shows which bar you’re in.'], ['now', 'Stay on this chord until the box is full.'], ['boxes', 'Strum the shuffle: a long stroke, then a short one.']], more: 'Choose the key, a quick change or a turnaround in Settings.' },
  'arpeggios': { why: 'a gentler way to play a song than strumming', at: 24, steps: [['board', 'Hold the whole chord down, and pick the red dot.'], ['tab', 'Follow the notes across the strings and back.'], ['coming', 'In a get-ready bar, move to this chord and don’t play.']] },
  // Rhythm
  'downs': { why: 'keeping a steady beat, which every strum is built on', at: 21, steps: [['shape', 'Hold one chord.'], ['boxes', 'Strum down on every beat: 1, 2, 3, 4.'], ['heard', 'A tick is in time. A dash is a strum it didn’t hear.']], more: 'Add more chords in Settings when it feels steady.' },
  'down-up': { why: 'adding up-strums, so a song starts to flow', at: 21, steps: [['boxes', 'Strum down on the numbers, and up on the “&”s.'], ['heard', 'See which strums were early (−) or late (+).'], ['shape', 'Stay on one chord, so you only think about your strumming hand.']] },
  'island': { why: 'learning the strum that suits most ukulele songs', at: 21, steps: [['boxes', 'Say “down, down-up, up-down-up”, and strum the arrows.'], ['heard', 'Each strum gets a mark: a tick, early, late or missed.'], ['shape', 'Stay on one chord until the strum is steady.']], more: 'Then add C Am F G under Chords in Settings.' },
  'learn-strum': { why: 'learning the strum a song needs, one part at a time', at: 21, steps: [['band', 'There are four parts: listen, muted strings, one chord, then changing chords.'], ['boxes', 'For ✕, rest your fretting hand on the strings and copy the movement.'], ['heard', 'Look for an even row of ticks.']], more: 'Choose any strum under Pattern in Settings, or make your own.' },
  'strum-switch': { why: 'using one strum for the verse and another for the chorus', at: 21, steps: [['band', 'The band says which of the two strums to play.'], ['boxes', 'Play it for two bars, then the arrows change.'], ['heard', 'Watch the first beat after the change. That’s the hard one.']], more: 'Choose both strums in Settings.' },
  'metronome-strum': { why: 'not speeding up or slowing down in a song', at: 21, steps: [['boxes', 'Strum the arrows along with the click.'], ['heard', 'A tick means you were with the click.'], ['coming', 'Look at the next chord before you get there.']], more: 'Choose any strum and any chords in Settings.' },
  'chucking': { why: 'a drum-like beat, for livelier songs', at: 21, steps: [['boxes', 'Strum down on 1 and 3. On ✕, let your hand land on the strings as you strum, for a short “chk”.'], ['heard', 'A tick means the strum or the “chk” was in time.']] },
  'ladder': { why: 'changing rhythm without changing speed', at: 21, steps: [['band', 'The band names the rhythm, and how to count it.'], ['boxes', 'Every two bars there are more strokes in each beat.'], ['heard', 'Look for a tick under each one. The beat stays the same; only your hand goes faster.']] },
  'dynamics': { why: 'making a song quieter and louder, so it isn’t all the same', at: 21, steps: [['band', 'This says SOFT or LOUD, two bars of each.'], ['boxes', 'Play the same strum both times.'], ['heard', 'Keep the ticks even. Loud isn’t faster, and soft isn’t slower.']] },
  'metronome': { why: 'keeping time with anything, and finding the speed of a song', at: 12, steps: [['tempo', 'Set the speed with − and +.'], ['tap', 'Or tap along to a song to find its speed.'], ['chords', 'Press Start and play anything. The first beat of the bar is louder.']] },
  // Picking
  'single-string': { why: 'picking clear single notes, ready for tunes', next: 6, steps: [['finger', 'This names the string and the finger that picks it: index (i), then middle (m).'], ['board', 'The red dot is the note. The arrow points to the string.'], ['tab', 'Press Next note after each one, or let the microphone hear it.']], more: 'At the end, press Now try it in time to play with a click.' },
  'alternating': { why: 'picking with two fingers instead of one, so you can go faster', next: 6, steps: [['finger', 'Pick the lower string with your index finger (i), and the higher one with your middle finger (m).'], ['tab', 'Play the two strings in turn, then move to the next pair.'], ['board', 'The arrow points to the string to pick.']], more: 'At the end, press Now try it in time to play with a click.' },
  'up-down-strings': { why: 'moving smoothly across all the strings', at: 17, steps: [['band', 'Listen to one bar, then play when it turns green.'], ['tab', 'Pick across all four strings and back.'], ['finger', 'Take turns with your index and middle fingers.']] },
  'four-string': { why: 'your first picked accompaniment, with one finger for each string', at: 24, steps: [['board', 'Hold the whole chord down the whole time.'], ['tab', 'Each finger has its own string: thumb (p), index (i), middle (m), ring (a).'], ['coming', 'In a get-ready bar, move to this chord and don’t play.'], ['score', 'Green is right. Red is missed. Orange is the wrong string.']] },
  'pick-patterns': { why: 'picking a song instead of strumming it, with a choice of patterns', at: 24, steps: [['tab', 'The tab shows the pattern, and the letters under it show which finger picks.'], ['board', 'Hold the chord, and pick the red dot.'], ['score', 'Aim for a row of green.']], more: 'Choose another pattern in Settings.' },
  'flowing': { why: 'picking through chord changes without a gap', at: 22, steps: [['tab', 'Pick up through the chord and back down.'], ['board', 'Keep the chord held, so the notes ring into each other.'], ['coming', 'Look at the next chord early, so the notes don’t stop.']] },
  // Melody
  'c-major': { why: 'finding the notes that most simple tunes use', next: 6, steps: [['finger', 'This tells you the string, the fret and the finger.'], ['board', 'Play the red dot. A ring at the end of the neck is an open string.'], ['tab', 'Press Next note after each one, or let the microphone hear it.']], more: 'Say the note names as you play. At the end, press Now try it in time.' },
  'pentatonic': { why: 'solos and fills, with five notes that fit almost anything', at: 17, steps: [['band', 'Listen to one bar, then play when it turns green.'], ['board', 'Play the red dot. The pale dots are the notes you’ve just played.'], ['tab', 'Go up the five notes, then back down.']], more: 'The same five notes are in Pentatonic noodling, to make your own tune.' },
  'scales': { why: 'knowing where the notes are in the key of your song', at: 17, steps: [['band', 'Listen to one bar, then play when it turns green.'], ['tab', 'Go up the scale and back down, one note to a beat.'], ['score', 'Green boxes are right and in time.']], more: 'Choose the scale, the key and the place on the neck in Settings.' },
  'sequences': { why: 'playing tunes that don’t just go straight up and down', at: 17, steps: [['tab', 'Play three notes, go back one, then play the next three.'], ['board', 'Follow the red dot.'], ['score', 'Green boxes are right and in time.']], more: 'This turns a scale into something like a tune.' },
  'melodies': { why: 'playing tunes you know, a note at a time', at: 17, steps: [['band', 'Listen to the start of the tune, then play when it turns green.'], ['tab', 'Read the tune from left to right. The numbers are frets.'], ['board', 'Look here when you’re not sure where a note is.']], more: 'Choose another tune in Settings.' },
  // Ear
  'ear-updown': { why: 'following a tune, which starts with hearing whether it goes up or down', answer: 1, steps: [['ask', 'You hear two notes.'], ['answers', 'Was the second higher or lower? Tap one. The right answer turns green.'], ['picture', 'See where the two notes are on the fretboard.']] },
  'ear-string': { why: 'knowing your strings by sound, which helps you tune', answer: 1, steps: [['ask', 'You hear one open string.'], ['answers', 'Tap the string you think it was.'], ['again', 'Hear it as often as you like. It isn’t counted.']] },
  'ear-quality': { why: 'telling a happy-sounding chord from a sad one', answer: 1, steps: [['ask', 'You hear one chord.'], ['answers', 'Major sounds bright. Minor sounds sad. Tap one.'], ['picture', 'See the chord you heard.']] },
  'ear-chord': { why: 'recognising the chords you already play', answer: 1, steps: [['ask', 'You hear one strum.'], ['answers', 'Tap the chord you think it was.'], ['questions', 'There are ten questions. The boxes show how you’re doing.']] },
  'ear-change': { why: 'hearing when a song moves to a new chord', answer: 1, steps: [['ask', 'You hear two bars. The first chord is named.'], ['answers', 'Did it change? Tap No change, or the new chord.'], ['picture', 'See both chords.']], more: 'This is how you work out a song by ear.' },
  'ear-home': { why: 'finding the key of a song, the first step in working out its chords', answer: 1, steps: [['ask', 'You hear four bars.'], ['answers', 'Does it sound finished, or is there more to come? Tap one.'], ['bars', 'See the chords. 1 is home, where a song comes to rest.']], more: 'In level 2 you say which bar was home.' },
  'ear-number': { why: 'working out chords in any key, not just one', answer: 1, steps: [['ask', 'First you hear the key (1, 4, 5, 1), then one chord.'], ['answers', 'Which number is it? 1 sounds finished. 5 wants to go back to 1.'], ['picture', 'See the chord it was in this key.']] },
  'ear-progression': { why: 'working out a whole line of a song', answer: 1, steps: [['bars', 'You hear four bars. One number is missing.'], ['answers', 'Tap the number that fills the gap.'], ['again', 'Hear it again, and watch the bars light up.']], more: 'Later levels have more gaps.' },
  'ear-pattern': { why: 'recognising a new song’s chords because they go like one you know', answer: 1, steps: [['answers', 'Before you press Start, tap each song to hear it, and learn how it goes.'], ['ask', 'Then you hear only chords. Tap the song they go like.'], ['bars', 'See the pattern in numbers.']] },
  'ear-variation': { why: 'noticing where a song does something unexpected', answer: 1, steps: [['bars', 'You hear a pattern, then the same pattern with one chord changed.'], ['answers', 'Tap the bar that changed.'], ['ask', 'Read what it changed to, such as 1 to 6m.']] },
  'ear-song': { why: 'learning a song’s changes by ear, so you need the sheet less', answer: 1, steps: [['ask', 'You hear four bars of chords.'], ['answers', 'Tap the bar where the chord changes, or No change.'], ['bars', 'See the chords you heard.']], more: 'To use your own song, open it and choose Practise this song.' },
  'ear-strum': { why: 'copying the strum from a recording', answer: 1, steps: [['ask', 'You hear two bars of one strum.'], ['answers', 'Tap the arrows that match it. Listen for the gaps.'], ['again', 'Hear it again, and count “1 & 2 & 3 & 4 &”.']] },
  'ear-interval': { why: 'picking out a tune by ear', answer: 1, steps: [['ask', 'You hear two notes, then both together.'], ['answers', 'How far apart are they? Tap one.'], ['picture', 'See the distance on the fretboard.']] },
  'ear-sing': { why: 'holding a tune in your head, and singing in key', answer: 1, steps: [['bars', 'You hear a chord, then a short tune. Its notes light up.'], ['again', 'Sing or hum it, then press Hear it again to check.'], ['answers', 'Tap I had it, or Not yet. You are the judge.']] },
  'ear': { why: 'playing back what you hear', at: 8, press: '#prMobileStepNext', steps: [['band', 'The app plays a short phrase, then waits for you.'], ['tab', 'Find the notes and play them. With the microphone on, each right note fills in.'], ['board', 'Stuck? Press Again to hear it, or Answer to see it.']] },
  // Noodling
  'noodle-free': { why: 'enjoying yourself, and finding your way round the neck', at: 15, steps: [['board', 'Play any dot. They all sound good.'], ['chords', 'The chords change underneath. The orange dots move with them.'], ['strong', 'These notes sound strongest on the chord playing now.']] },
  'noodle-three': { why: 'making up your first tune', at: 15, steps: [['board', 'Use only these three notes: C, D and E.'], ['tips', 'Play a few notes, then leave a gap. Then play them again.'], ['home', 'The dots with a ring are home. End there, and it sounds finished.']] },
  'noodle-pent': { why: 'playing a solo over a song', at: 15, steps: [['board', 'Play any of the five notes, anywhere on the neck.'], ['chords', 'See which chord is playing, and which is next.'], ['strong', 'Stop on one of these when the chord changes.']] },
  'noodle-qa': { why: 'making up phrases that answer each other, as solos do', at: 15, when: 'question', steps: [['turn', 'The app plays a question, two bars long.'], ['chords', 'The next two bars are your answer.'], ['tips', 'Start with something like the question, and change the end.']] },
  'noodle-rhythm': { why: 'making a few notes interesting', at: 15, steps: [['turn', 'Say the rhythm out loud. “Ta” is one beat, “ti-ti” is two quick ones, “ta-a” is two beats long.'], ['board', 'Play it on one note. Then use more notes.'], ['tips', 'You get a new rhythm every two bars.']] },
  'noodle-create': { why: 'turning a phrase you like into a song of your own', at: 15, steps: [['board', 'Play until you find a phrase you like.'], ['tips', 'Play it three times, so you remember it.'], ['strong', 'End on one of these notes.']], more: 'Then press Create song template in Settings, and write it down. Your playing isn’t recorded.' }
};

/** An exercise's guide, its steps as { spot, selector, text } */
function guideFor(id) {
  const g = GUIDE[id];
  return g ? { ...g, steps: g.steps.map(([spot, text]) => ({ spot, selector: SPOTS[spot], text })) } : null;
}

module.exports = { SPOTS, GROUPS, PROBLEMS, SONG, GUIDE, guideFor, fileOf };
