import { TONES } from './tones.js';
import { foley } from './foley.js';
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
  faucet: foley(faucet, 'faucet', 2),
  woodpecker: foley(woodpecker, 'woodpecker', 2),
  bbcan,
  screendoor: foley(screendoor, 'screendoor', 1),
  windsign: foley(windsign, 'windsign', 1),
  cricket: foley(cricket, 'cricket', 2),
  twig: foley(twig, 'twig', 3),
  potlid: foley(potlid, 'potlid', 2),
  cowbell: foley(cowbell, 'cowbell', 1),
  frog: foley(frog, 'frog', 1),
  windchime,
  kettle: foley(kettle, 'kettle', 1),
  glassclink: foley(glassclink, 'glassclink', 1),
  owl: foley(owl, 'owl', 2),
  hammer: foley(hammer, 'hammer', 2),
  anvil,
  wrenchdrop,
  plankdrop,
  ratchet: foley(ratchet, 'ratchet', 2),
  tapemeasure,
  vise,
  paintcan,
  crow: foley(crow, 'crow', 2),
  trough: foley(trough, 'trough', 1),
  chop: foley(chop, 'chop', 2),
  ballbounce: foley(ballbounce, 'ballbounce', 2),
  drill,
  saw,
  sander,
  nailgun: foley(nailgun, 'nailgun', 2),
  compressor,
  rain: foley(rain, 'rain', 1),
  rooster,
  sizzle: foley(sizzle, 'sizzle', 1),
  dogbark,
  ...spaceVoices,
  ...TONES,
};
