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
  woodpecker,
  bbcan,
  screendoor,
  windsign,
  cricket,
  twig,
  potlid,
  cowbell,
  frog,
  windchime,
  kettle,
  glassclink,
  owl,
  hammer,
  anvil,
  wrenchdrop,
  plankdrop,
  ratchet,
  tapemeasure,
  vise,
  paintcan,
  crow,
  trough,
  chop,
  ballbounce,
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
