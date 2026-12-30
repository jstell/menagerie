// Eight-bar scores. Each foley part uses a small vocabulary of 16-step
// figures, arranged by letter. A dash rests for a bar. Melodies are lists
// of step:MIDI-note pairs, with optional velocity after the note.
import { makeTrack } from './core/state.js';
import { SCENES } from './scenes/scenes.js';

const dynamics = { X: 1, x: .79, o: .53, '+': .34 };
function rhythm(voice, gain, pan, order, figures, knobs = {}) {
  return { voice, gain, pan, knobs, bars: [...order].map(letter => {
    if (letter === '-') return [];
    const figure = figures[letter.charCodeAt(0) - 97];
    if (!figure || figure.length > 16) throw new Error('Invalid figure for ' + voice);
    return [...figure].flatMap((hit, i) => dynamics[hit] ? [[i, null, dynamics[hit]]] : []);
  }) };
}

function notes(voice, gain, pan, score, knobs = {}) {
  const bars = score.split('|').map(bar => bar.trim().split(/\s+/).filter(Boolean)
    .map(event => event.split(':').map(Number)));
  return { voice, gain, pan, bars, knobs };
}

export function buildDemo(spec) {
  const { sceneId, name, bpm, swing, reverb, parts } = spec;
  const tracks = parts.map(part => {
    const position = SCENES[sceneId].items.find(item => item.key === part.voice);
    const track = makeTrack(part.voice, position, 8);
    track.gain = part.gain;
    track.pan = part.pan;
    Object.assign(track.knobs, part.knobs);
    if (part.bars.length !== 8) throw new Error('Expected eight bars for ' + part.voice);
    part.bars.forEach((events, bar) => events.forEach(([step, note, vel]) => {
      if (step < 0 || step >= 16) throw new Error('Invalid step in ' + name);
      const cell = track.steps[16 * bar + step];
      cell.on = true;
      cell.vel = vel ?? (step % 4 === 0 ? .87 : step % 2 === 0 ? .74 : .62);
      if (note != null) cell.note = note;
    }));
    return track;
  });
  return {
    version: 1, name, sceneId, tracks,
    transport: { bpm, swing, length: 16, bars: 8, master: .85, metronome: false, reverb },
  };
}

export const DEMOS = {
  // D minor. A falling, answered figure over open fifths. Leave the
  // downbeat of bar five to the rain before the higher register enters.
  woods: {
    name: 'First Light', sceneId: 'woods', bpm: 86, swing: .13, reverb: .4,
    parts: [
      rhythm('woodpecker',.56,-.38,'abac-abd',['......x.......+','..o.......x','......o..+','..o...x.....o'],{count:.17,speed:.57}),
      rhythm('owl',.56,-.14,'a---b--a',['x','........o'],{pitch:.44}),
      rhythm('frog',.51,.23,'-abb-aac',['....x.......o','....o......x','....x'],{pitch:.37}),
      rhythm('cricket',.48,.43,'abacabbd',['..o...+...x...+','..+...o...+..o','..o.....+','..o...+'],{rate:.68}),
      rhythm('twig',.74,-.09,'-aab-cad',['....x.......X','....x....+..x.o','....X..+....x','....x.......+'],{pitch:.38}),
      rhythm('crow',.32,.52,'---a----',['..........o'],{trim:.56}),
      rhythm('rain',.76,-.2,'a---a--b',['x','...........o']),
      rhythm('windsign',.32,.35,'--a----b',['........o','..............+']),
      notes('haze',.67,-.12,'0:50 8:57|0:46 8:53|0:48 8:55|0:43 10:50|0:46 8:53|0:48 8:55|0:50 8:57|0:45 8:52'),
      notes('rosewood',.87,.08,'0:74 3:69 6:65 10:62 14:64|0:65 6:60 10:62|0:67 3:64 6:60 10:57 14:60|0:62 6:58 9:57 12:55|4:77 7:74 10:69 14:72|0:76 3:72 6:67 10:64 13:67|0:69 4:65 7:64 10:62 14:65|0:64 6:61 12:57:.52 15:69:.4'),
      notes('tines',.42,.35,'|3:77 7:74 14:69| |4:70 10:69|0:74|9:79 14:76|3:77 9:76|0:73 8:69'),
    ],
  },
  // Swinging two-beat stomp. A low answer follows each mallet phrase.
  farm: {
    name: 'Hayloft Shuffle', sceneId: 'farm', bpm: 117, swing: .27, reverb: .15,
    parts: [
      rhythm('screendoor',.9,0,'aaabcaad',['X.......x','X.....o.X.....x','X','X.......x..o..x'],{pitch:.24,trim:.47}),
      rhythm('cowbell',.46,.24,'abac-abd',['....x.......X','....x.....o.x','....x..o....x.o','....X.......x..o'],{pitch:.33,decay:.32}),
      rhythm('twig',.73,-.28,'aabcbabd',['..o...x...o...x','..x..+o...o...x','..x...o..+x..o','..o...x...o.x.o']),
      rhythm('rooster',.18,-.44,'----a---',['x'],{trim:.81}),
      rhythm('trough',.32,.42,'---a---b',['........x','............o'],{splash:.21}),
      rhythm('faucet',.36,-.12,'-ab--abb',['.......o.......x','...o.......x'],{pitch:.29}),
      rhythm('windsign',.35,.37,'a-----b-',['x','......o']),
      notes('bass',.86,0,'0:36 6:43 8:48 14:43|0:36 6:40 8:43 12:46 14:47|0:41 6:48 8:45 14:43|0:36 6:43 8:40 14:37|0:38 8:45|0:43 6:38 8:35 12:38 14:41|0:40 6:43 8:41 14:42|0:43 4:38 8:35 12:31'),
      notes('rosewood',.86,-.1,'0:64 2:67 5:69 8:72 11:69 14:67|0:64 3:62 6:60 12:55|0:65 2:69 5:72 8:74 11:72 14:69|0:67 6:64 10:60|6:66 8:69 11:72 14:74|0:71 4:67 6:62 10:59 14:62|0:64 3:67 6:72 8:69 11:65 14:62|0:67 2:62 4:59 8:55 14:60'),
      notes('keys',.56,.26,'4:60 12:64|4:55 12:58|4:60 12:65|4:55 12:60|0:57 4:60|4:59 12:65|4:60 12:57|4:53 10:59'),
    ],
  },
  // Clave on the board. High tines echo a displaced three-note pickup.
  kitchen: {
    name: 'Mise en Place', sceneId: 'kitchen', bpm: 104, swing: .055, reverb: .18,
    parts: [
      rhythm('chop',.92,-.11,'ababcbad',['X..x..x...X.x','....X..o.x..X..+','X..x..x','....X..o.X.ox.o'],{wood:.79}),
      rhythm('potlid',.41,.2,'-abacbad',['....o.......x','......x.......o','X','....o.......X'],{pitch:.19,shimmer:.27}),
      rhythm('faucet',.47,-.49,'abac-abd',['..o......x....o','..x...o....o','..o.......x','..x...o...x..o.o']),
      rhythm('glassclink',.32,.43,'a-b--abc',['........x','...o.......x','.............o'],{pitch:.27,ring:.45}),
      rhythm('sizzle',.5,.09,'a--ba--b',['o','..........o'],{trim:.49}),
      rhythm('kettle',.22,-.15,'----a---',['....o'],{length:.29}),
      notes('bass',.83,0,'0:41 6:48 11:45|0:38 6:45 10:48 14:45|0:43 6:50 11:46|0:36 6:43 10:46 14:40|0:41 6:48|0:45 6:40 11:43|0:43 6:46 10:48 14:40|0:41 6:36 12:40'),
      notes('keys',.85,-.22,'0:57 3:60 6:64 10:65 13:60|2:57 5:53 8:52 11:53 14:57|0:58 3:62 6:65 10:69 13:65|2:64 5:60 8:58 11:55 14:52|0:53 3:57 6:60|2:64 5:67 8:72 11:71 14:67|0:65 3:62 6:58 10:60 13:64|0:65 6:60 10:57 14:55'),
      notes('tines',.55,.27,'9:81 12:79 15:76|4:77 10:72|9:82 12:81 15:77|4:76 10:70|9:72 12:76 15:79|4:81 10:76|9:79 12:76 15:72|4:69 8:72'),
    ],
  },
  backyard: {
    name: 'Porchlight', sceneId: 'backyard', bpm: 91, swing: .22, reverb: .26,
    parts: [
      rhythm('ballbounce',.95,0,'abac-bad',['X.....x...X','X..o...x..X...o','X.....o.X..x','X.....x...X..o.x'],{pitch:.29,rebound:.14}),
      rhythm('screendoor',.74,-.18,'aaab-cab',['....x.......X','....x.......X..o','....o.......x'],{pitch:.61,trim:.31}),
      rhythm('bbcan',.28,.34,'abbcaabd',['..o...x...o...x','..o..+x...o..+x','..x...o...x..o.o','..o...x.......o'],{ring:.18,metal:.19}),
      rhythm('windchime',.31,-.42,'a---b---',['x','......o'],{density:.3,bright:.23}),
      rhythm('dogbark',.16,.47,'---a----',['..............x']),
      rhythm('cricket',.42,.24,'-a-ab-ab',['...o.......o','..o...+...o...+']),
      rhythm('frog',.39,-.31,'--a---b-',['.......x','...o.......x']),
      rhythm('cowbell',.29,.16,'-a---a-b',['.......o......x','......o..x'],{decay:.17}),
      notes('bass',.86,0,'0:40 6:47 10:50|0:36 7:43 10:47 14:43|0:38 6:45 10:42|0:35 7:42 10:45 14:39|0:36 10:43|0:33 6:40 10:43 14:45|0:35 6:42 10:47|0:40 6:35 10:38 14:39'),
      notes('keys',.86,-.08,'0:67 3:71 7:74 10:78 14:76|0:71 6:67 11:64|0:66 3:69 7:72 10:76 14:74|0:69 6:66 11:63|0:64 3:67 7:71 10:74|0:76 6:72 11:67 14:64|0:66 3:71 7:75 10:78 14:81|0:79 6:76 11:71'),
      notes('haze',.51,.22,'0:52|0:48|0:50|0:47|0:48 8:55|0:45 8:52|0:47 8:54|0:52'),
    ],
  },
  // Interlocking 3+3+2 strikes, a half-time break, then a ratchet pickup.
  workshop: {
    name: 'Rivet Line', sceneId: 'workshop', bpm: 128, swing: .025, reverb: .14,
    parts: [
      rhythm('hammer',.93,-.06,'aabacabd',['X..o..x.X..o..x','X...x..oX..o..X','X.......x','X..x..x.X.x.X.ox'],{wood:.85}),
      rhythm('nailgun',.81,.15,'-aaab-ac',['....x.......X','........X','....x..o....X'],{trim:.2}),
      rhythm('ratchet',.48,-.43,'abac-bad',['..o...x...o...x','..x.......o..x','..o...x..o..x','..x..o..x.o.x.o'],{clicks:.2,speed:.83}),
      rhythm('anvil',.28,.29,'a-b-c-ad',['......x.......o','...o.......x','X','......o...x'],{pitch:.18,ring:.24}),
      rhythm('plankdrop',.46,-.24,'a-a-bbaa',['X.......x','X'],{size:.8}),
      rhythm('wrenchdrop',.22,.51,'---a---b',['............o','..............x'],{bounce:.25}),
      rhythm('paintcan',.26,.34,'-aab--ac',['..o...o...o...o','..o..+o...x..o','..o...o...o']),
      rhythm('drill',.095,-.37,'----a---',['x'],{trim:.39}),
      rhythm('tapemeasure',.33,.41,'-a---b--',['..............x','..........o']),
      rhythm('vise',.25,-.28,'----a---',['..........o']),
      rhythm('compressor',.085,.15,'---a---a',['..............x'],{trim:.3}),
      notes('bass',.93,0,'0:38 3:38 6:45 8:38 14:41|0:38 3:38 6:45 8:48 11:45 14:41|0:34 3:34 6:41 8:34 14:36|0:36 3:36 6:43 8:48 11:43 14:37|0:38 8:45|0:41 6:48 8:41 14:43|0:43 3:43 6:50 8:43 14:46|0:45 3:40 6:37 8:33 12:36 14:37'),
      notes('tines',.66,-.14,'0:62 6:69 11:65|2:60 8:62 14:57|0:58 6:65 11:62|2:60 8:67 14:64|0:74 8:69|0:72 3:69 6:65 11:60|0:67 6:70 11:74|2:73 5:69 8:64 12:61'),
    ],
  },
  space: {
    name: 'Orbital Drift', sceneId: 'space', bpm: 108, swing: 0, reverb: .43,
    parts: [
      rhythm('impact',.91,0,'aabacabd',['X.......x','X.....o.X.....x','X','X.......x..o.x'],{pitch:.41}),
      rhythm('jet',.49,-.21,'-aab-cab',['....x.......x','....x.......x.o','............x'],{decay:.3}),
      rhythm('phaser',.33,.42,'--a---b-',['..............x','......o.......x'],{decay:.27}),
      rhythm('beacon',.29,-.48,'a--ba--c',['......o.......x','..........x','......x'],{pitch:.41}),
      rhythm('saucer',.24,.24,'----a---',['x'],{pitch:.18}),
      rhythm('robot',.26,-.22,'-a---b--',['...........x','.......o.......x']),
      notes('bass',.76,0,'0:37 8:44|0:33 8:40|0:40 8:47|0:35 8:42|0:30 8:37|0:33 8:40|0:35 8:42|0:32 8:39 14:36',{sustain:.96}),
      notes('haze',.73,.14,'0:49 6:56 12:61|0:45 6:52 12:57|0:52 6:59 12:64|0:47 6:54 12:59|0:54 6:61 12:66|0:57 6:64 12:69|0:59 6:66 12:71|0:56 6:63 12:68'),
      notes('keys',.56,-.26,'0:64 4:68 8:71 12:68|0:64 4:69 8:73 12:69|0:64 4:68 8:71 12:76|0:63 4:66 8:71 12:66|0:61 8:69|0:64 4:69 8:73 12:76|0:66 4:71 8:75 12:78|0:63 4:68 8:72 12:75'),
      notes('tines',.47,.3,'3:80 7:76 14:75|3:73 11:68|3:71 7:76 14:80|3:78 11:75|3:73 7:69 14:68|3:76 11:73|3:78 7:75 14:71|3:72 11:68 15:75'),
    ],
  },
};
