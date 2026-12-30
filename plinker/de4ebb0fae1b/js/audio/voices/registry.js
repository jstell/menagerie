import { foley, techniques } from './foley.js';
import { spaceVoices } from './space.js';
// Voice registry: name -> voice. Adding a sound = one import + one entry.
import { faucet } from './faucet.js';
import { woodpecker } from './woodpecker.js';
import { bbcan } from './bbcan.js';
import { screendoor } from './screendoor.js';
import { windsign } from './windsign.js';
import { cricket } from './cricket.js';
import { twig } from './twig.js';
import { potlid } from './potlid.js';
import { cowbell } from './cowbell.js';
import { frog } from './frog.js';
import { windchime } from './windchime.js';
import { kettle } from './kettle.js';
import { glassclink } from './glassclink.js';
import { owl } from './owl.js';
import { hammer } from './hammer.js';
import { anvil } from './anvil.js';
import { wrenchdrop } from './wrenchdrop.js';
import { plankdrop } from './plankdrop.js';
import { ratchet } from './ratchet.js';
import { tapemeasure } from './tapemeasure.js';
import { vise } from './vise.js';
import { paintcan } from './paintcan.js';
import { crow } from './crow.js';
import { trough } from './trough.js';
import { chop } from './chop.js';
import { ballbounce } from './ballbounce.js';
import {
  drill, saw, sander, nailgun, compressor, rain, rooster, sizzle, dogbark,
} from './sampled.js';

export const VOICES = {
  faucet,
  woodpecker: foley(woodpecker, 'peck', techniques.peck),
  bbcan,
  screendoor,
  windsign: foley(windsign, 'chain', techniques.windsign, ['hinge', 'windsign']),
  cricket: foley(cricket, 'cricket', techniques.cricket),
  twig: foley(twig, 'twig', techniques.twig, ['branch']),
  potlid,
  cowbell,
  frog,
  windchime: foley(windchime, 'chimes', techniques.chimes),
  kettle,
  glassclink,
  owl,
  hammer: foley(hammer, 'hammer', techniques.hammer),
  anvil,
  wrenchdrop,
  plankdrop,
  ratchet,
  tapemeasure,
  vise,
  paintcan,
  crow,
  trough: foley(trough, 'swash', techniques.trough, ['trough']),
  chop: foley(chop, 'chop', techniques.chop),
  ballbounce: foley(ballbounce, 'bounce', techniques.bounce),
  drill,
  saw,
  sander,
  nailgun,
  compressor,
  rain,
  rooster,
  sizzle,
  dogbark,
  ...spaceVoices,
};
