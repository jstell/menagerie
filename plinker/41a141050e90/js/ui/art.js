import { woods, space } from './landscape.js';
// Hand-drawn flat SVG art for items and scene backdrops. Item SVGs tag one
// moving sub-part with a class (.door, .board, .bird, .drop, .can, .lid, .bug,
// .fiddle, .twigtop, .tool, .tape, .slab, .cang, .water, .head, .ball, .steam)
// that CSS animates when the item fires. `anim` picks the keyframe; `size` is
// the glyph's on-screen box in px (default 60).
//
// Style guide: flat fills, light from upper-left (lighter fill on top/left
// faces), no strokes except deliberate outlines, palette shared with the app.

export const ITEM_ART = {
  faucet: {
    anim: 'drip', size: 54,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="8" y="10" width="11" height="34" rx="3" fill="#8b97a8"/>
      <rect x="6" y="8" width="15" height="7" rx="3" fill="#aab6c6"/>
      <path d="M13 20h22a8 8 0 0 1 8 8v3h-9v-2a5 5 0 0 0-5-5H13z" fill="#aab6c6"/>
      <rect x="36" y="29" width="11" height="7" rx="2.5" fill="#6f7d8e"/>
      <circle cx="22" cy="9" r="4" fill="#cfd9e6"/>
      <ellipse class="drop" cx="41.5" cy="42" rx="4.2" ry="5.2" fill="#4cc4ff"/>
    </svg>`,
  },
  // Bird faces RIGHT, beak toward the trunk it's pecking.
  woodpecker: {
    anim: 'peck', size: 58,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="44" y="2" width="18" height="60" rx="4" fill="#6b4f2f"/>
      <rect x="44" y="2" width="6" height="60" fill="#5a4126"/>
      <ellipse cx="48" cy="20" rx="3" ry="6" fill="#3a2a18"/>
      <ellipse cx="50" cy="46" rx="2.5" ry="5" fill="#3a2a18"/>
      <g class="bird">
        <path d="M14 33 L2 28 L4 39 Z" fill="#1c1f26"/>
        <ellipse cx="26" cy="34" rx="13" ry="9" fill="#2b2f38"/>
        <path d="M19 33a11 7 0 0 0 17 3z" fill="#3a4150"/>
        <circle cx="36" cy="27" r="8" fill="#e23b4e"/>
        <circle cx="39" cy="25" r="1.9" fill="#10131a"/>
        <path d="M43 26 l10 1 -10 2 z" fill="#ffb454"/>
      </g>
    </svg>`,
  },
  bbcan: {
    anim: 'ring', size: 52,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <g class="can">
        <rect x="18" y="14" width="28" height="38" rx="4" fill="#d98a5b"/>
        <rect x="18" y="14" width="28" height="38" rx="4" fill="url(#cg)"/>
        <ellipse cx="32" cy="14" rx="14" ry="4.5" fill="#f0b48a"/>
        <ellipse cx="32" cy="52" rx="14" ry="4.5" fill="#b9683f"/>
        <rect x="22" y="24" width="20" height="13" rx="2" fill="#fff" opacity=".85"/>
        <rect x="24" y="27" width="16" height="2.4" rx="1.2" fill="#d98a5b"/>
        <rect x="24" y="31" width="11" height="2.4" rx="1.2" fill="#d98a5b"/>
      </g>
      <defs><linearGradient id="cg" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
    </svg>`,
  },
  screendoor: {
    anim: 'swing', size: 74,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="8" y="6" width="48" height="54" rx="3" fill="#3a2f23"/>
      <rect x="12" y="10" width="40" height="46" rx="2" fill="#1a1f29"/>
      <g class="door">
        <rect x="13" y="11" width="38" height="44" rx="2" fill="#9b8cff" opacity=".25"/>
        <rect x="13" y="11" width="38" height="44" rx="2" fill="none" stroke="#9b8cff" stroke-width="3"/>
        <line x1="13" y1="33" x2="51" y2="33" stroke="#9b8cff" stroke-width="3"/>
        <circle cx="46" cy="33" r="2.5" fill="#ffd27a"/>
      </g>
    </svg>`,
  },
  windsign: {
    anim: 'shake', size: 58,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="29" y="6" width="6" height="54" rx="2" fill="#6f6256"/>
      <g class="board">
        <rect x="12" y="12" width="40" height="24" rx="3" fill="#6fd3c7"/>
        <rect x="12" y="12" width="40" height="24" rx="3" fill="none" stroke="#0d1712" stroke-width="2" opacity=".4"/>
        <rect x="17" y="18" width="30" height="3.5" rx="1.75" fill="#0d3b35"/>
        <rect x="17" y="25" width="22" height="3.5" rx="1.75" fill="#0d3b35"/>
      </g>
      <path d="M50 44q6-2 10 2" stroke="#8b97a8" stroke-width="2" fill="none" opacity=".6"/>
      <path d="M48 50q7-2 12 2" stroke="#8b97a8" stroke-width="2" fill="none" opacity=".4"/>
    </svg>`,
  },
  // Cricket faces right; the bent hind leg (.fiddle) rubs/stridulates.
  cricket: {
    anim: 'fiddle', size: 46,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <g class="bug">
        <path d="M44 26 q12 -10 18 -7 M44 28 q13 -4 19 -1" stroke="#5ba63f" stroke-width="1.6" fill="none" stroke-linecap="round"/>
        <path d="M26 41 l-5 12 M33 42 l-2 13" stroke="#5ba63f" stroke-width="2.2" fill="none" stroke-linecap="round"/>
        <ellipse cx="30" cy="36" rx="17" ry="9" fill="#8ad26a"/>
        <ellipse cx="30" cy="36" rx="17" ry="9" fill="none" stroke="#5ba63f" stroke-width="2"/>
        <path d="M20 31 q15 5 26 2" stroke="#5ba63f" stroke-width="1.3" fill="none" opacity=".6"/>
        <circle cx="45" cy="33" r="6" fill="#6fbf4f"/>
        <circle cx="47" cy="32" r="1.7" fill="#10131a"/>
      </g>
      <g class="fiddle">
        <path d="M20 34 q-12 -1 -16 9" stroke="#5ba63f" stroke-width="3.2" fill="none" stroke-linecap="round"/>
        <path d="M4 43 l15 7" stroke="#5ba63f" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      </g>
    </svg>`,
  },
  twig: {
    anim: 'snap', size: 50,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <path class="twigtop" d="M30 34 L14 12" stroke="#9c7b4a" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path class="twigtop" d="M20 24 l-9 2M24 20 l2-9" stroke="#7d6038" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <path d="M30 34 L50 54" stroke="#9c7b4a" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M42 46 l9-2M46 50 l-2 9" stroke="#7d6038" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <circle cx="30" cy="34" r="3.5" fill="#b9a06a"/>
    </svg>`,
  },
  potlid: {
    anim: 'ring', size: 54,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M12 36h40v8a8 8 0 0 1-8 8H20a8 8 0 0 1-8-8z" fill="#5a6470"/>
      <g class="lid">
        <path d="M12 36a20 8 0 0 1 40 0z" fill="#d98cc0"/>
        <path d="M12 36a20 8 0 0 1 40 0z" fill="none" stroke="#a85f8e" stroke-width="2"/>
        <rect x="29" y="22" width="6" height="9" rx="3" fill="#8b4f74"/>
        <circle cx="32" cy="22" r="4" fill="#b873a0"/>
      </g>
    </svg>`,
  },
  cowbell: {
    anim: 'ring', size: 50,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <g class="bell">
        <path d="M22 14h20l6 32a4 4 0 0 1-4 4H20a4 4 0 0 1-4-4z" fill="#c79a3a"/>
        <path d="M22 14h20l2 10H20z" fill="#e0b85a"/>
        <rect x="27" y="8" width="10" height="8" rx="3" fill="#8a6a2a"/>
        <rect x="19" y="44" width="26" height="5" rx="2.5" fill="#8a6a2a"/>
      </g>
    </svg>`,
  },
  frog: {
    anim: 'croak', size: 52,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <g class="bug">
        <ellipse cx="12" cy="50" rx="7" ry="3.5" fill="#3f9443"/><ellipse cx="52" cy="50" rx="7" ry="3.5" fill="#3f9443"/>
        <ellipse cx="32" cy="40" rx="22" ry="15" fill="#4caf50"/>
        <ellipse cx="20" cy="24" rx="8" ry="8" fill="#4caf50"/><ellipse cx="44" cy="24" rx="8" ry="8" fill="#4caf50"/>
        <circle cx="20" cy="23" r="3.4" fill="#fff"/><circle cx="20" cy="23" r="1.7" fill="#10131a"/>
        <circle cx="44" cy="23" r="3.4" fill="#fff"/><circle cx="44" cy="23" r="1.7" fill="#10131a"/>
        <path d="M22 44q10 6 20 0" stroke="#2e7d32" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      </g>
      <ellipse class="throat" cx="32" cy="50" rx="11" ry="5" fill="#7bc97f"/>
    </svg>`,
  },
  windchime: {
    anim: 'chime', size: 58,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <ellipse cx="32" cy="12" rx="15" ry="4" fill="#6b4f2f"/>
      <g class="tubes">
        <rect x="17" y="14" width="5" height="30" rx="2.5" fill="#c9d2da"/>
        <rect x="26" y="14" width="5" height="38" rx="2.5" fill="#aab6c6"/>
        <rect x="35" y="14" width="5" height="34" rx="2.5" fill="#c9d2da"/>
        <rect x="44" y="14" width="5" height="26" rx="2.5" fill="#aab6c6"/>
        <circle cx="32" cy="55" r="5" fill="#8a6a44"/>
      </g>
    </svg>`,
  },
  kettle: {
    anim: 'steam', size: 56,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <path class="steam" d="M42 6q6 4 0 8q-6 4 0 8" stroke="#cfe6f5" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M48 32q11 0 9 13" stroke="#5a6470" stroke-width="6" fill="none"/>
      <path d="M12 38a20 14 0 0 1 40 0v2a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4z" fill="#5a6470"/>
      <path d="M22 18q10-12 20 0" stroke="#42495a" stroke-width="5" fill="none"/>
      <ellipse cx="32" cy="24" rx="4" ry="3" fill="#c9d2da"/>
    </svg>`,
  },
  glassclink: {
    anim: 'ring', size: 46,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <g class="glass">
        <path d="M22 12h20l-3 22a7 7 0 0 1-14 0z" fill="#a9d8ef" opacity=".5"/>
        <path d="M22 12h20l-3 22a7 7 0 0 1-14 0z" fill="none" stroke="#cfe6f5" stroke-width="2"/>
        <rect x="30" y="34" width="4" height="14" fill="#cfe6f5"/>
        <ellipse cx="32" cy="50" rx="9" ry="3" fill="#cfe6f5"/>
        <ellipse cx="28" cy="20" rx="2.6" ry="6" fill="#fff" opacity=".55"/>
      </g>
    </svg>`,
  },
  owl: {
    anim: 'hoot', size: 56,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <g class="owl">
        <path d="M15 20q3-12 13-7M49 20q-3-12-13-7" fill="#6b4f2f"/>
        <ellipse cx="32" cy="37" rx="18" ry="21" fill="#8a6a44"/>
        <circle cx="24" cy="29" r="9" fill="#f0e6d2"/><circle cx="40" cy="29" r="9" fill="#f0e6d2"/>
        <circle cx="24" cy="29" r="4.6" fill="#10131a"/><circle cx="40" cy="29" r="4.6" fill="#10131a"/>
        <circle cx="25.6" cy="27.4" r="1.4" fill="#fff"/><circle cx="41.6" cy="27.4" r="1.4" fill="#fff"/>
        <path d="M28 34l4 5 4-5z" fill="#ffb454"/>
        <path d="M18 47q14 9 28 0" stroke="#6b4f2f" stroke-width="2" fill="none"/>
      </g>
    </svg>`,
  },

  // ---- workshop tools -------------------------------------------------------
  // Hammer raised over a nail in a board; the hammer (.tool) swings down.
  hammer: {
    anim: 'whack', size: 54,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="6" y="50" width="52" height="10" rx="2" fill="#8a6a44"/>
      <rect x="6" y="50" width="52" height="3" rx="1.5" fill="#9c7c52"/>
      <rect x="30.6" y="39" width="2.8" height="12" fill="#aab6c6"/>
      <rect x="27" y="37" width="10" height="3" rx="1.5" fill="#cfd9e6"/>
      <g class="tool">
        <line x1="50" y1="36" x2="27" y2="15" stroke="#b98a4f" stroke-width="5.5" stroke-linecap="round"/>
        <g transform="rotate(-42 25 13)">
          <rect x="15" y="8" width="20" height="10" rx="2.5" fill="#8b97a8"/>
          <rect x="15" y="8" width="7" height="10" rx="2.5" fill="#aab6c6"/>
        </g>
      </g>
    </svg>`,
  },
  // Handsaw over a plank corner; the saw (.tool) strokes along its blade.
  saw: {
    anim: 'sawing', size: 58,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="2" y="46" width="36" height="14" rx="2" fill="#9c7b4a"/>
      <rect x="2" y="46" width="36" height="4" rx="2" fill="#b98a4f"/>
      <g class="tool">
        <path d="M6 44 L42 20 L42 31 L13 48 Z" fill="#c9d2da"/>
        <path d="M6 44 l4 2 4-1 4 2 4-1 3 2" stroke="#aab6c6" stroke-width="2" fill="none"/>
        <path d="M40 16 h12 a5 7 0 0 1 0 14 l-10 2 z" fill="#6b4f2f"/>
        <circle cx="48" cy="23" r="3" fill="#3a2f23"/>
      </g>
    </svg>`,
  },
  // Ratchet on a bolt; the handle (.tool) cranks back and forth.
  ratchet: {
    anim: 'crank', size: 50,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="10" y="47" width="16" height="8" rx="2" fill="#8a6a2a"/>
      <g class="tool">
        <line x1="18" y1="44" x2="50" y2="20" stroke="#aab6c6" stroke-width="6" stroke-linecap="round"/>
        <rect x="43" y="13" width="14" height="9" rx="4" transform="rotate(-37 50 18)" fill="#e0533c"/>
        <circle cx="18" cy="44" r="9" fill="#8b97a8"/>
        <circle cx="18" cy="44" r="8" fill="none" stroke="#6f7d8e" stroke-width="1.5"/>
        <circle cx="18" cy="44" r="3.6" fill="#5a6470"/>
      </g>
    </svg>`,
  },
  // Tape measure; the blade (.tape) zips back into the case.
  tapemeasure: {
    anim: 'zipline', size: 48,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <g class="tape">
        <rect x="8" y="40" width="26" height="6" fill="#f4d27a"/>
        <path d="M10 41.5 h4 M17 41.5 h4 M24 41.5 h4" stroke="#8a6a2a" stroke-width="1.6"/>
        <rect x="5" y="37" width="4" height="12" rx="1" fill="#8b97a8"/>
      </g>
      <rect x="30" y="24" width="28" height="28" rx="9" fill="#e0533c"/>
      <rect x="30" y="24" width="28" height="12" rx="9" fill="#ef6a4f"/>
      <circle cx="44" cy="38" r="7" fill="#f4d27a"/>
      <circle cx="44" cy="38" r="3" fill="#c9a24f"/>
      <rect x="40" y="50" width="8" height="5" rx="2" fill="#8f2f27"/>
    </svg>`,
  },
  // Cordless drill; the whole tool (.tool) buzzes.
  drill: {
    anim: 'buzz', size: 56,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <g class="tool">
        <rect x="3" y="29" width="12" height="3.6" fill="#cfd9e6"/>
        <rect x="14" y="25" width="9" height="12" rx="2.5" fill="#8b97a8"/>
        <rect x="22" y="22" width="27" height="17" rx="5" fill="#f2c14e"/>
        <rect x="22" y="22" width="27" height="7" rx="3.5" fill="#f6d47c"/>
        <path d="M42 26 h5 M42 30 h5" stroke="#c9992e" stroke-width="1.6"/>
        <path d="M34 39 h11 l-2 14 a3 3 0 0 1 -3 3 h-4 a3 3 0 0 1 -3 -3 z" fill="#e0b23c"/>
        <rect x="33" y="41" width="4" height="6" rx="2" fill="#3a4150"/>
        <rect x="29" y="55" width="18" height="7" rx="2.5" fill="#3a4150"/>
      </g>
      <path d="M2 24 l3 3 M2 40 l3 -3" stroke="#cfe6f5" stroke-width="1.8" opacity=".7"/>
    </svg>`,
  },
  // Bench vise; the T-handle (.tool) cranks.
  vise: {
    anim: 'crank', size: 56,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="14" y="50" width="36" height="8" rx="2" fill="#5a6470"/>
      <rect x="18" y="26" width="13" height="24" fill="#a05a5a"/>
      <rect x="18" y="26" width="13" height="6" fill="#c9d2da"/>
      <rect x="36" y="26" width="13" height="24" fill="#8f4f4f"/>
      <rect x="36" y="26" width="13" height="6" fill="#aab6c6"/>
      <rect x="29" y="38" width="9" height="5" fill="#8b97a8"/>
      <rect x="47" y="38" width="12" height="5" rx="2" fill="#8b97a8"/>
      <g class="tool">
        <line x1="57" y1="30" x2="57" y2="52" stroke="#c9d2da" stroke-width="3.4" stroke-linecap="round"/>
        <circle cx="57" cy="30" r="2.6" fill="#e0e6ee"/>
        <circle cx="57" cy="52" r="2.6" fill="#e0e6ee"/>
      </g>
    </svg>`,
  },
  // Nail gun; the whole tool (.tool) recoils.
  nailgun: {
    anim: 'kick', size: 54,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <g class="tool">
        <rect x="12" y="14" width="32" height="15" rx="4" fill="#8fd0e0"/>
        <rect x="12" y="14" width="32" height="6" rx="3" fill="#b3e0ec"/>
        <rect x="5" y="20" width="9" height="16" rx="2" fill="#5a6470"/>
        <path d="M40 29 h9 l-2 20 h-8 z" fill="#4a5560"/>
        <rect x="41" y="33" width="4" height="6" rx="2" fill="#2b333d"/>
        <path d="M13 34 l22 16 l-7 4 l-18 -13 z" fill="#f2c14e"/>
      </g>
      <path d="M2 24 l4 2 M2 32 l4 -1" stroke="#cfe6f5" stroke-width="1.8" opacity=".7"/>
    </svg>`,
  },
  // Paint can with a wire handle; the can (.cang) shakes.
  paintcan: {
    anim: 'shakecan', size: 52,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <g class="cang">
        <path d="M20 16 q12 -13 24 0" stroke="#8b97a8" stroke-width="2.4" fill="none"/>
        <rect x="17" y="18" width="30" height="36" rx="3" fill="#7fc9a9"/>
        <ellipse cx="32" cy="18" rx="15" ry="4.6" fill="#cfd9e6"/>
        <ellipse cx="32" cy="18" rx="10" ry="2.8" fill="#aab6c6"/>
        <rect x="17" y="30" width="30" height="14" fill="#fff" opacity=".88"/>
        <circle cx="26" cy="37" r="3.4" fill="#7fc9a9"/>
        <rect x="32" y="34" width="10" height="2.6" rx="1.3" fill="#5a8f78"/>
        <rect x="32" y="39" width="7" height="2.6" rx="1.3" fill="#5a8f78"/>
        <path d="M22 20 q1 6 3 8 q2 -2 1 -8" fill="#5fb08d"/>
      </g>
    </svg>`,
  },
  // Belt sander; the whole tool (.tool) buzzes over the board.
  sander: {
    anim: 'buzz', size: 56,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="4" y="52" width="56" height="8" rx="2" fill="#8a6a44"/>
      <g class="tool">
        <rect x="10" y="40" width="42" height="12" rx="6" fill="#3a4150"/>
        <circle cx="17" cy="46" r="4" fill="#5a6470"/>
        <circle cx="45" cy="46" r="4" fill="#5a6470"/>
        <rect x="14" y="26" width="34" height="16" rx="4" fill="#caa06a"/>
        <rect x="14" y="26" width="34" height="6" rx="3" fill="#dab77e"/>
        <path d="M18 26 q3 -10 13 -10 h8" stroke="#3a4150" stroke-width="5" fill="none"/>
        <rect x="44" y="30" width="7" height="5" rx="2.5" fill="#3a4150"/>
      </g>
      <path d="M54 50 q4 -2 6 1 M53 45 q4 -1 7 2" stroke="#c9b48a" stroke-width="1.6" fill="none" opacity=".7"/>
    </svg>`,
  },
  // Anvil on a stump; rings like a bell (.bell reuses the ring animation).
  anvil: {
    anim: 'ring', size: 62,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="16" y="50" width="32" height="11" rx="2" fill="#6b4f2f"/>
      <rect x="16" y="50" width="32" height="3.5" rx="1.75" fill="#7d6038"/>
      <g class="bell">
        <path d="M4 22 q8 8 20 8 h28 q6 0 6 -5 v-5 h-34 q-14 0 -20 2 z" fill="#6f7d8e"/>
        <path d="M4 22 q8 3 18 3 h36 v-3 h-34 q-14 0 -20 0 z" fill="#8b97a8"/>
        <rect x="26" y="30" width="15" height="11" fill="#5a6470"/>
        <path d="M20 41 h28 l5 9 h-38 z" fill="#6f7d8e"/>
      </g>
    </svg>`,
  },
  // A pair of dropped boards (.slab) that thud and kick up dust.
  plankdrop: {
    anim: 'thud', size: 62,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <ellipse cx="32" cy="57" rx="26" ry="4" fill="#10131a" opacity=".35"/>
      <g class="slab">
        <rect x="8" y="42" width="50" height="9" rx="2" transform="rotate(-5 32 46)" fill="#b98a4f"/>
        <rect x="8" y="42" width="50" height="3" rx="1.5" transform="rotate(-5 32 46)" fill="#cf9f5f"/>
        <rect x="6" y="49" width="52" height="9" rx="2" fill="#9c7b4a"/>
        <rect x="6" y="49" width="52" height="3" rx="1.5" fill="#b08a55"/>
      </g>
      <path d="M4 50 q-3 -4 1 -7 M60 50 q3 -4 -1 -7" stroke="#c9b48a" stroke-width="2" fill="none" opacity=".6"/>
    </svg>`,
  },
  // A wrench (.slab) mid-drop over the concrete.
  wrenchdrop: {
    anim: 'thud', size: 52,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <ellipse cx="34" cy="56" rx="22" ry="3.5" fill="#10131a" opacity=".35"/>
      <g class="slab">
        <line x1="20" y1="24" x2="46" y2="44" stroke="#d4b25e" stroke-width="7" stroke-linecap="round"/>
        <circle cx="17" cy="21" r="9" fill="#d4b25e"/>
        <rect x="8" y="17" width="10" height="8" rx="2" transform="rotate(38 13 21)" fill="#2e2a22"/>
        <circle cx="49" cy="47" r="7.5" fill="#c9a24f"/>
        <circle cx="49" cy="47" r="3.4" fill="#2e2a22"/>
      </g>
    </svg>`,
  },
  // Shop compressor; a hiss (.steam) puffs from the valve.
  compressor: {
    anim: 'steam', size: 62,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <path class="steam" d="M56 22 q6 -5 2 -12" stroke="#cfe6f5" stroke-width="3" fill="none" stroke-linecap="round"/>
      <rect x="20" y="12" width="20" height="14" rx="3" fill="#5a6470"/>
      <rect x="20" y="12" width="20" height="5" rx="2.5" fill="#6f7d8e"/>
      <circle cx="49" cy="22" r="5" fill="#e0e6ee"/>
      <circle cx="49" cy="22" r="2.2" fill="#8b97a8"/>
      <path d="M49 22 l3 -2" stroke="#e0533c" stroke-width="1.4"/>
      <rect x="8" y="26" width="48" height="20" rx="10" fill="#a5aeba"/>
      <rect x="8" y="26" width="48" height="8" rx="4" fill="#c2cad4"/>
      <circle cx="18" cy="52" r="6" fill="#3a4150"/><circle cx="18" cy="52" r="2.4" fill="#8b97a8"/>
      <circle cx="46" cy="52" r="6" fill="#3a4150"/><circle cx="46" cy="52" r="2.4" fill="#8b97a8"/>
    </svg>`,
  },

  // ---- scene additions ------------------------------------------------------
  // Crow perched facing left; the head (.head) tips back to caw.
  crow: {
    anim: 'caw', size: 54,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <line x1="8" y1="54" x2="58" y2="51" stroke="#6b4f2f" stroke-width="4" stroke-linecap="round"/>
      <path d="M28 44 l-2 8 M38 44 l1 8" stroke="#3a4150" stroke-width="2.2" stroke-linecap="round"/>
      <ellipse cx="34" cy="36" rx="15" ry="10" fill="#1c1f26"/>
      <path d="M46 33 l14 -5 -11 10 z" fill="#10131a"/>
      <path d="M27 32 a12 8 0 0 0 18 4z" fill="#2b2f38"/>
      <g class="head">
        <circle cx="20" cy="26" r="8.5" fill="#1c1f26"/>
        <circle cx="17.5" cy="24" r="1.7" fill="#cfd9e6"/>
        <path d="M12 26 l-10 2.5 10 3 z" fill="#5a6470"/>
      </g>
    </svg>`,
  },
  // Rain cloud; the drops (.drop) fall (reuses the drip animation).
  rain: {
    anim: 'drip', size: 60,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <g class="drop" fill="#4cc4ff">
        <ellipse cx="16" cy="38" rx="2.4" ry="4"/>
        <ellipse cx="28" cy="46" rx="2.4" ry="4"/>
        <ellipse cx="40" cy="38" rx="2.4" ry="4"/>
        <ellipse cx="50" cy="46" rx="2.4" ry="4"/>
      </g>
      <ellipse cx="26" cy="22" rx="16" ry="10" fill="#8b97a8"/>
      <ellipse cx="42" cy="20" rx="13" ry="9" fill="#aab6c6"/>
      <ellipse cx="33" cy="26" rx="21" ry="8" fill="#9aa6b5"/>
    </svg>`,
  },
  // Rooster facing right; the head (.head) throws back to crow.
  rooster: {
    anim: 'caw', size: 56,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M8 24 q-8 6 -2 16 q4 6 12 4 z" fill="#2e5a38"/>
      <path d="M12 20 q-10 2 -8 14 q2 8 10 8 z" fill="#357044"/>
      <ellipse cx="28" cy="38" rx="15" ry="12" fill="#b8463a"/>
      <path d="M20 34 a13 9 0 0 0 18 6z" fill="#a03a30"/>
      <path d="M24 49 l-2 9 M32 49 l2 9" stroke="#c9992e" stroke-width="2.4" stroke-linecap="round"/>
      <g class="head">
        <path d="M40 20 q1 -8 6 -8 q0 4 -1 6 q4 -3 7 -1 q-2 4 -5 5 z" fill="#e0533c"/>
        <circle cx="45" cy="24" r="7.5" fill="#d95340"/>
        <circle cx="47.5" cy="22" r="1.7" fill="#10131a"/>
        <path d="M52 24 l9 2 -9 3 z" fill="#ffb454"/>
        <path d="M46 30 q3 5 -1 7 q-3 -2 -2 -7 z" fill="#e23b4e"/>
      </g>
    </svg>`,
  },
  // Water trough; the surface (.water) sloshes.
  trough: {
    anim: 'slosh', size: 66,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M4 28 h56 l-7 26 h-42 z" fill="#8a6a44"/>
      <path d="M4 28 h56 l-1.6 6 h-52.8 z" fill="#9c7c52"/>
      <path d="M10 40 h44 M8 34 h48" stroke="#6b4f2f" stroke-width="2" opacity=".55"/>
      <g class="water">
        <ellipse cx="32" cy="31" rx="24" ry="4.6" fill="#4cc4ff"/>
        <ellipse cx="26" cy="30" rx="9" ry="1.8" fill="#9fe0ff" opacity=".8"/>
      </g>
    </svg>`,
  },
  // Frying pan on a flame; steam (.steam) rises when it sizzles.
  sizzle: {
    anim: 'steam', size: 58,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <path class="steam" d="M22 26 q4 -6 0 -12 M32 28 q5 -7 1 -14" stroke="#cfe6f5" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      <ellipse cx="28" cy="40" rx="20" ry="7.5" fill="#3a4150"/>
      <ellipse cx="28" cy="38" rx="16" ry="5.5" fill="#5a6470"/>
      <circle cx="22" cy="37" r="4" fill="#f6e27c"/><circle cx="22" cy="37" r="2" fill="#f0a35e"/>
      <path d="M30 35 q6 -1 8 2 q-5 2 -8 -2z" fill="#e08a5e"/>
      <path d="M46 37 h14 a3 3 0 0 1 0 6 h-13 z" fill="#2b2f38"/>
      <path d="M20 51 q2 -5 5 0 q2 -5 5 0 q2 -5 5 0" stroke="#ffb454" stroke-width="2.4" fill="none"/>
    </svg>`,
  },
  // Knife over a cutting board; the knife (.tool) chops down.
  chop: {
    anim: 'whack', size: 52,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="4" y="47" width="56" height="9" rx="3" fill="#b98a4f"/>
      <rect x="4" y="47" width="56" height="3" rx="1.5" fill="#cf9f5f"/>
      <circle cx="14" cy="44" r="3" fill="#f0a35e"/><circle cx="22" cy="45" r="3" fill="#f0a35e"/>
      <g class="tool">
        <path d="M6 28 h34 q5 5 -2 11 h-32 z" fill="#e0e6ee"/>
        <path d="M6 28 h34 l-1 3 h-33 z" fill="#f4f7fa"/>
        <rect x="40" y="26" width="18" height="8" rx="3.5" fill="#3a2f23"/>
      </g>
    </svg>`,
  },
  // Dog mid-bark; the head (.head) snaps up.
  dogbark: {
    anim: 'bark', size: 58,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M30 34 q16 -4 22 6 q4 8 -2 16 h-22 q-6 -10 2 -22z" fill="#b58a5e"/>
      <path d="M50 56 h6 M28 56 h6" stroke="#9a7048" stroke-width="4" stroke-linecap="round"/>
      <path d="M52 40 q8 -6 8 -14 q-6 2 -8 8" fill="#9a7048"/>
      <g class="head">
        <circle cx="22" cy="26" r="10" fill="#b58a5e"/>
        <path d="M14 18 q-6 -6 -10 -2 q2 6 8 8 z" fill="#8f6a42"/>
        <path d="M30 18 q4 -8 9 -6 q0 7 -5 10 z" fill="#8f6a42"/>
        <circle cx="19" cy="23" r="1.8" fill="#10131a"/>
        <path d="M10 30 q4 5 10 4 l-1 -5 z" fill="#a3794e"/>
        <circle cx="10" cy="29" r="2.6" fill="#10131a"/>
      </g>
      <path d="M2 18 q3 1 3 4 M4 12 q4 2 4 6" stroke="#cfe6f5" stroke-width="2" fill="none" opacity=".8"/>
    </svg>`,
  },
  // Basketball; the ball (.ball) bounces off the slab.
  ballbounce: {
    anim: 'bounce', size: 48,
    svg: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <ellipse cx="32" cy="57" rx="15" ry="3.2" fill="#10131a" opacity=".4"/>
      <g class="ball">
        <circle cx="32" cy="32" r="17" fill="#e08a3c"/>
        <path d="M15 32 h34 M32 15 v34 M20 20 q12 12 24 24 M44 20 q-12 12 -24 24"
          stroke="#7a3f1a" stroke-width="1.8" fill="none" opacity=".8"/>
        <circle cx="32" cy="32" r="17" fill="none" stroke="#7a3f1a" stroke-width="1.5" opacity=".6"/>
      </g>
    </svg>`,
  },
};

// Helper builders for repeated shapes.
const grass = (y, color, n = 40) => {
  let s = `<g stroke="${color}" stroke-width="3" stroke-linecap="round" fill="none">`;
  for (let i = 0; i < n; i++) {
    const x = i * (1200 / n) + 8;
    const h = 14 + (i % 3) * 8;
    const lean = (i % 2 ? 6 : -6);
    s += `<path d="M${x} ${y} q${lean} ${-h / 2} ${lean / 2} ${-h}"/>`;
  }
  return s + '</g>';
};

const pegboardHoles = (x0, y0, w, h, step = 34) => {
  let s = '<g fill="#3f3a30">';
  for (let y = y0 + 14; y < y0 + h - 8; y += step) {
    for (let x = x0 + 16; x < x0 + w - 8; x += step) s += `<circle cx="${x}" cy="${y}" r="3.4"/>`;
  }
  return s + '</g>';
};

// Illustrated backdrops. Drawn in the same 1200x440 space that item x/y
// percentages map onto — preserveAspectRatio="none" keeps that mapping exact
// at any window size, so items land on their painted anchors (bench, stove,
// branch, fence rail…). Flat style tolerates the mild stretch.
const SVG = (inner) =>
  `<svg viewBox="0 0 1200 440" preserveAspectRatio="none" aria-hidden="true">${inner}</svg>`;

export const SCENE_ART = {
  woods: SVG(woods),
  space: SVG(space),
  farm: SVG(`
    <defs>
      <linearGradient id="fsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fb4e6"/><stop offset="1" stop-color="#cfe6f5"/></linearGradient>
    </defs>
    <rect width="1200" height="440" fill="url(#fsky)"/>
    <circle cx="794" cy="76" r="46" fill="#fff3b0"/><circle cx="794" cy="76" r="64" fill="#fff3b0" opacity=".3"/>
    <g fill="#fff" opacity=".85"><ellipse cx="560" cy="70" rx="60" ry="24"/><ellipse cx="610" cy="60" rx="44" ry="20"/><ellipse cx="860" cy="100" rx="50" ry="20"/></g>
    <path fill="#849bb0" d="M0 240L155 151 420 220 650 133 993 234 1160 133 1200 197V300H0Z"/>
    <path fill="#678e70" d="M0 197Q180 95 468 253Q802 185 900 240Q1120 162 1200 180V315H0Z"/>
    <path d="M0 260 q300 -40 600 0 t600 0 V440 H0Z" fill="#7cae54"/>
    <path d="M0 330 q300 26 600 0 t600 0 V440 H0Z" fill="#5f9440"/>
    <!-- silo -->
    <rect x="430" y="150" width="64" height="180" rx="7" fill="#c9d2da"/>
    <rect x="430" y="150" width="20" height="180" fill="#aab6c6"/>
    <ellipse cx="462" cy="150" rx="32" ry="17" fill="#9fb0c0"/>
    <!-- barn; the door opening frames the screen door item, the spigot pipe
         runs down the near wall to the faucet -->
    <g>
      <rect x="60" y="168" width="360" height="196" fill="#b8463a"/>
      <rect x="60" y="168" width="360" height="10" fill="#c9564a"/>
      <path d="M48 170 l192 -110 192 110z" fill="#8f2f27"/>
      <path d="M48 170 l192 -110 0 12 -178 102z" fill="#a03a30"/>
      <rect x="204" y="96" width="72" height="40" fill="#7a2820"/>
      <path d="M204 96 h72 M204 116 h72 M240 96 v40" stroke="#e7ddc8" stroke-width="4" opacity=".7"/>
      <rect x="196" y="228" width="112" height="136" fill="#5c1f18"/>
      <rect x="204" y="236" width="96" height="128" fill="#2a0f0b"/>
      <path d="M60 200 h360 M60 320 h360" stroke="#8f2f27" stroke-width="4" opacity=".6"/>
      <rect x="86" y="290" width="9" height="74" fill="#6f7d8e"/>
      <rect x="82" y="286" width="17" height="8" rx="3" fill="#8b97a8"/>
    </g>
    <!-- fence with a taller gate; the cowbell hangs on a post, the rooster
         stands the rail, the sign hangs from the gate beam -->
    <g stroke="#e7ddc8" stroke-width="8">
      <path d="M470 278 h690"/><path d="M470 306 h690"/>
    </g>
    <g fill="#dfd5be">
      <rect x="470" y="256" width="12" height="86" rx="3"/><rect x="558" y="256" width="12" height="86" rx="3"/>
      <rect x="646" y="256" width="12" height="86" rx="3"/><rect x="734" y="256" width="12" height="86" rx="3"/>
      <rect x="822" y="256" width="12" height="86" rx="3"/><rect x="1076" y="256" width="12" height="86" rx="3"/>
      <rect x="1148" y="256" width="12" height="86" rx="3"/>
    </g>
    <g fill="#cfc3a8">
      <rect x="920" y="176" width="14" height="166" rx="4"/><rect x="998" y="176" width="14" height="166" rx="4"/>
      <rect x="908" y="168" width="116" height="14" rx="5"/>
    </g>
    <!-- mud + shadow under the trough, scrub at the field edge -->
    <ellipse cx="432" cy="392" rx="90" ry="13" fill="#4a6b32"/>
    <ellipse cx="1056" cy="392" rx="70" ry="11" fill="#4a6b32"/>
    <g fill="#557a3a"><circle cx="1022" cy="376" r="16"/><circle cx="1092" cy="378" r="14"/></g>
    <!-- hay bale -->
    <rect x="700" y="352" width="74" height="44" rx="8" fill="#e0c06a"/>
    <path d="M700 366 h74 M700 382 h74" stroke="#c9a24f" stroke-width="3"/>
    <rect y="416" width="1200" height="24" fill="#4f7e35"/>
  `),

  kitchen: SVG(`
    <defs><linearGradient id="kwin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9d8ef"/><stop offset="1" stop-color="#dff0d8"/></linearGradient></defs>
    <rect width="1200" height="440" fill="#e7d8c3"/>
    <g fill="#d8c4a8" opacity=".9">
      ${Array.from({ length: 17 }, (_, c) => Array.from({ length: 4 }, (_, r) =>
    `<rect x="${c * 72 + 5}" y="${r * 50 + 5}" width="64" height="42" rx="4"/>`).join('')).join('')}
    </g>
    <!-- window above the sink -->
    <rect x="90" y="46" width="240" height="160" rx="6" fill="url(#kwin)"/>
    <circle cx="270" cy="96" r="26" fill="#fff3b0"/>
    <path d="M90 166 q60 -30 120 -10 t120 10 V206 H90Z" fill="#8fc26a"/>
    <rect x="82" y="38" width="256" height="176" rx="6" fill="none" stroke="#7a5c3a" stroke-width="12"/>
    <line x1="210" y1="38" x2="210" y2="214" stroke="#7a5c3a" stroke-width="8"/>
    <line x1="82" y1="126" x2="338" y2="126" stroke="#7a5c3a" stroke-width="8"/>
    <!-- open shelf with jars, above the glasses -->
    <rect x="880" y="128" width="280" height="14" rx="3" fill="#8a6a44"/>
    <g>
      <rect x="906" y="82" width="44" height="46" rx="6" fill="#ef9a9a"/><rect x="906" y="82" width="44" height="12" rx="6" fill="#c97a7a"/>
      <rect x="986" y="72" width="44" height="56" rx="6" fill="#a5d6a7"/><rect x="986" y="72" width="44" height="12" rx="6" fill="#7aa97c"/>
      <rect x="1066" y="88" width="44" height="40" rx="6" fill="#90caf9"/><rect x="1066" y="88" width="44" height="12" rx="6" fill="#6a9fc9"/>
    </g>
    <!-- upper cabinets between window and shelf -->
    <rect x="400" y="40" width="420" height="130" rx="6" fill="#9c7c52"/>
    <path d="M400 40 h420 v10 h-420z" fill="#b08a55"/>
    <line x1="610" y1="40" x2="610" y2="170" stroke="#7a5c3a" stroke-width="8"/>
    <circle cx="588" cy="108" r="6" fill="#5c4326"/><circle cx="632" cy="108" r="6" fill="#5c4326"/>
    <!-- range: backsplash, cooktop with two burners (front for the pan,
         raised back burner for the kettle), oven below -->
    <rect x="530" y="196" width="270" height="90" fill="#8b97a8"/>
    <rect x="530" y="196" width="270" height="10" fill="#aab6c6"/>
    <circle cx="590" cy="240" r="9" fill="#3a4150"/><circle cx="650" cy="240" r="9" fill="#3a4150"/>
    <circle cx="710" cy="240" r="9" fill="#3a4150"/><circle cx="757" cy="240" r="9" fill="#3a4150"/>
    <rect x="700" y="252" width="120" height="12" rx="4" fill="#6f7d8e"/>
    <ellipse cx="756" cy="264" rx="46" ry="8" fill="#3a4150"/>
    <ellipse cx="624" cy="286" rx="48" ry="8" fill="#3a4150"/>
    <ellipse cx="624" cy="285" rx="36" ry="5" fill="#2b333d"/>
    <!-- countertop; sink basin at the faucet, everything sits on this line -->
    <rect y="286" width="1200" height="20" fill="#9c7c52"/>
    <rect y="306" width="1200" height="134" fill="#7a5c3a"/>
    <rect x="100" y="292" width="140" height="10" rx="4" fill="#5c4326"/>
    <rect x="108" y="296" width="124" height="26" rx="6" fill="#8b97a8"/>
    <!-- stove front + oven door -->
    <rect x="530" y="306" width="270" height="120" fill="#6f7d8e"/>
    <rect x="548" y="322" width="234" height="76" rx="6" fill="#42495a"/>
    <rect x="560" y="334" width="210" height="36" rx="4" fill="#2b333d"/>
    <path d="M566 306 h198" stroke="#8b97a8" stroke-width="6"/>
    <!-- cabinet doors + drawers -->
    <g stroke="#5c4326" stroke-width="5" fill="none" opacity=".7">
      <rect x="30" y="322" width="200" height="96" rx="6"/>
      <rect x="260" y="322" width="110" height="40" rx="6"/><rect x="260" y="374" width="110" height="44" rx="6"/>
      <rect x="830" y="322" width="150" height="96" rx="6"/><rect x="1010" y="322" width="150" height="96" rx="6"/>
    </g>
  `),

  backyard: SVG(`
    <defs><linearGradient id="bsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fa8d6"/><stop offset="1" stop-color="#bfe0ef"/></linearGradient></defs>
    <rect width="1200" height="440" fill="url(#bsky)"/>
    <circle cx="560" cy="66" r="40" fill="#fff3b0"/><circle cx="560" cy="66" r="58" fill="#fff3b0" opacity=".3"/>
    <g fill="#fff" opacity=".85"><ellipse cx="740" cy="70" rx="52" ry="22"/><ellipse cx="790" cy="60" rx="38" ry="18"/></g>
    <path fill="#83a496" d="M0 218Q200 103 461 210T954 183L1200 201V345H0Z"/>
    <path fill="#497b70" d="M0 270Q411 156 696 244T1200 214V338H0Z"/>
    <!-- house wall + porch; the eave hook holds the wind chime, the door
         frame holds the screen door, steps drop to the lawn -->
    <g>
      <rect x="0" y="34" width="380" height="306" fill="#d8b46a"/>
      <path d="M0 44 h380 M0 84 h380 M0 124 h380 M0 164 h380 M0 204 h380 M0 244 h380 M0 284 h380" stroke="#c19a4e" stroke-width="5"/>
      <rect x="0" y="24" width="400" height="26" fill="#8f5a3a"/>
      <rect x="0" y="46" width="392" height="8" fill="#7a4a2e"/>
      <rect x="164" y="54" width="8" height="72" fill="#6b4f2f"/>
      <rect x="286" y="176" width="88" height="164" fill="#5c4326"/>
      <rect x="294" y="184" width="72" height="156" fill="#2a2118"/>
      <rect x="270" y="340" width="120" height="14" rx="3" fill="#9aa3ad"/>
      <rect x="282" y="354" width="96" height="12" rx="3" fill="#848d97"/>
      <!-- kitchen window with flower box -->
      <rect x="60" y="120" width="120" height="96" rx="5" fill="#a9d8ef"/>
      <rect x="52" y="112" width="136" height="112" rx="5" fill="none" stroke="#8f5a3a" stroke-width="10"/>
      <rect x="52" y="222" width="136" height="14" rx="4" fill="#7a4a2e"/>
      <g fill="#e26a8f"><circle cx="78" cy="220" r="7"/><circle cx="112" cy="218" r="7"/><circle cx="148" cy="220" r="7"/></g>
    </g>
    <!-- lawn + patio slab for the ball -->
    <rect y="330" width="1200" height="110" fill="#74b25a"/>
    <rect y="330" width="1200" height="12" fill="#5f9b46"/>
    <path d="M390 344 h250 l18 82 h-286 z" fill="#9aa3ad"/>
    <path d="M390 344 h250 l4 18 h-258 z" fill="#aeb7c0"/>
    <path d="M436 362 l-12 64 M520 362 l0 64 M600 362 l14 64" stroke="#848d97" stroke-width="3" opacity=".8"/>
    <!-- picket fence; cowbell on a post, bb can on the rail -->
    <g fill="#eae3d3" stroke="#c7bda3" stroke-width="2">
      ${Array.from({ length: 9 }, (_, i) =>
    `<path d="M${i * 56 + 420} 244 h34 v86 h-34z M${i * 56 + 420} 244 l17 -16 l17 16z"/>`).join('')}
    </g>
    <rect x="414" y="266" width="516" height="10" fill="#eae3d3" stroke="#c7bda3" stroke-width="2"/>
    <rect x="414" y="300" width="516" height="10" fill="#eae3d3" stroke="#c7bda3" stroke-width="2"/>
    <!-- tree + doghouse on the right -->
    <rect x="1000" y="140" width="36" height="220" fill="#6b4f2f"/>
    <path d="M1000 200 q-20 -10 -28 -30" stroke="#6b4f2f" stroke-width="12" fill="none"/>
    <g fill="#3f8a4f"><circle cx="1018" cy="128" r="82"/><circle cx="952" cy="168" r="54"/><circle cx="1088" cy="164" r="56"/></g>
    <g>
      <rect x="1092" y="300" width="96" height="70" fill="#b8463a"/>
      <path d="M1084 302 l56 -40 56 40z" fill="#8f2f27"/>
      <path d="M1124 336 a16 16 0 0 1 32 0 v34 h-32z" fill="#2a0f0b"/>
    </g>
    <!-- flower bed for the frog -->
    <path d="M0 384 h230 q10 28 0 56 h-230z" fill="#5c4326"/>
    <g fill="#e26a8f"><circle cx="36" cy="380" r="8"/><circle cx="150" cy="378" r="8"/><circle cx="205" cy="382" r="7"/></g>
    <g fill="#f4d27a"><circle cx="78" cy="376" r="8"/><circle cx="184" cy="380" r="7"/></g>
    <path d="M36 388 v-14 M78 384 v-14 M150 386 v-14 M184 388 v-12 M205 389 v-11" stroke="#3f7a35" stroke-width="3"/>
    ${grass(404, '#4f8a3c', 48)}
  `),

  workshop: SVG(`
    <defs>
      <linearGradient id="shwall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#443e33"/><stop offset="1" stop-color="#332e25"/></linearGradient>
      <linearGradient id="shglow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9b0" stop-opacity=".28"/><stop offset="1" stop-color="#ffe9b0" stop-opacity="0"/></linearGradient>
    </defs>
    <rect width="1200" height="440" fill="url(#shwall)"/>
    <path d="M0 60 h1200 M0 140 h1200 M0 220 h1200 M0 300 h1200" stroke="#2c2820" stroke-width="4" opacity=".6"/>
    <!-- hanging work light -->
    <rect x="614" y="0" width="4" height="34" fill="#2c2820"/>
    <path d="M594 34 h44 l-8 14 h-28 z" fill="#5a5245"/>
    <ellipse cx="616" cy="50" rx="10" ry="6" fill="#ffe9b0"/>
    <polygon points="576,56 656,56 760,440 472,440" fill="url(#shglow)"/>
    <!-- pegboard: hammer, saw, ratchet and tape measure hang here -->
    <rect x="52" y="30" width="520" height="212" rx="8" fill="#5a5245"/>
    <rect x="52" y="30" width="520" height="212" rx="8" fill="none" stroke="#6b6152" stroke-width="6"/>
    ${pegboardHoles(52, 30, 520, 212)}
    <g fill="#8b97a8">
      <rect x="138" y="52" width="14" height="6" rx="3"/><rect x="306" y="46" width="14" height="6" rx="3"/>
      <rect x="450" y="62" width="14" height="6" rx="3"/><rect x="222" y="140" width="14" height="6" rx="3"/>
    </g>
    <!-- shelf: paint can and sander sit on it -->
    <rect x="690" y="140" width="330" height="16" rx="3" fill="#8a6a44"/>
    <rect x="690" y="140" width="330" height="5" rx="2.5" fill="#9c7c52"/>
    <path d="M710 156 l0 26 l22 -26z M986 156 l0 26 l22 -26z" fill="#6b5136"/>
    <g opacity=".9">
      <rect x="700" y="108" width="26" height="32" rx="3" fill="#6f7d8e"/>
      <rect x="860" y="116" width="40" height="24" rx="3" fill="#8a6a2a"/>
      <path d="M864 116 h32 M864 124 h32" stroke="#6b511f" stroke-width="2"/>
    </g>
    <!-- window into the night -->
    <rect x="1052" y="44" width="120" height="88" rx="5" fill="#1a2233"/>
    <circle cx="1140" cy="66" r="12" fill="#e9eef6" opacity=".85"/>
    <rect x="1044" y="36" width="136" height="104" rx="5" fill="none" stroke="#5a5245" stroke-width="10"/>
    <line x1="1112" y1="36" x2="1112" y2="140" stroke="#5a5245" stroke-width="7"/>
    <!-- workbench: drill, vise and nail gun live on top -->
    <g>
      <rect x="48" y="282" width="560" height="24" rx="4" fill="#8a6a44"/>
      <rect x="48" y="282" width="560" height="8" rx="4" fill="#9c7c52"/>
      <rect x="66" y="306" width="20" height="112" fill="#6b5136"/>
      <rect x="560" y="306" width="20" height="112" fill="#6b5136"/>
      <rect x="66" y="360" width="514" height="12" fill="#6b5136"/>
      <rect x="380" y="306" width="180" height="54" fill="#7a5c3a"/>
      <rect x="392" y="314" width="72" height="16" rx="3" fill="#5c4326"/><rect x="476" y="314" width="72" height="16" rx="3" fill="#5c4326"/>
      <rect x="392" y="336" width="156" height="16" rx="3" fill="#5c4326"/>
      <circle cx="428" cy="322" r="3" fill="#c9d2da"/><circle cx="512" cy="322" r="3" fill="#c9d2da"/><circle cx="470" cy="344" r="3" fill="#c9d2da"/>
    </g>
    <!-- concrete floor -->
    <rect y="340" width="1200" height="100" fill="#4a463e"/>
    <rect y="340" width="1200" height="8" fill="#57534a"/>
    <path d="M700 380 l90 22 M960 356 l-30 40" stroke="#3c3831" stroke-width="3" opacity=".8"/>
    <ellipse cx="520" cy="420" rx="60" ry="10" fill="#3c3831" opacity=".7"/>
    <!-- stump under the anvil -->
    <rect x="612" y="352" width="120" height="56" rx="6" fill="#6b4f2f"/>
    <ellipse cx="672" cy="352" rx="60" ry="12" fill="#8a6a44"/>
    <ellipse cx="672" cy="352" rx="38" ry="7" fill="#9c7c52"/>
    <!-- lumber pile behind the dropped planks -->
    <g>
      <rect x="778" y="386" width="130" height="12" rx="3" fill="#7d6038"/>
      <rect x="788" y="374" width="110" height="12" rx="3" fill="#8a6a44"/>
    </g>
    <!-- red toolbox by the dropped wrench -->
    <g>
      <rect x="898" y="352" width="104" height="44" rx="5" fill="#b8463a"/>
      <rect x="898" y="352" width="104" height="14" rx="5" fill="#c9564a"/>
      <rect x="934" y="344" width="32" height="10" rx="4" fill="#8f2f27"/>
      <rect x="944" y="368" width="12" height="8" rx="2" fill="#f4d27a"/>
    </g>
    <!-- sawdust + stray screws -->
    <ellipse cx="220" cy="428" rx="70" ry="7" fill="#5c554a"/>
    <g fill="#aab6c6"><rect x="180" y="410" width="10" height="3" rx="1.5"/><rect x="250" y="416" width="10" height="3" rx="1.5" transform="rotate(30 255 417)"/></g>
  `),
};

function sprite(body) {
  return { anim: 'pulse', svg: `<svg viewBox="0 0 64 64" aria-hidden="true">${body}</svg>` };
}
Object.assign(ITEM_ART, {
  impact: sprite(`
    <path fill="#ff6748" d="M7 36 36 6l-2 10L61 2 46 27l11-4-26 34z"/>
    <path fill="#ffce59" d="M14 35 32 22l-1 7 17-15-14 25z"/>
    <circle cx="23" cy="41" r="18" fill="#744054"/>
    <circle cx="21" cy="38" r="15" fill="#ae6970"/>
    <path stroke="#693650" stroke-width="7" stroke-linecap="round" d="M15 36h1m12-4h1m-7 13h3"/>`),
  phaser: sprite(`<g transform="rotate(-24 32 32)">
    <path fill="#664879" d="M11 28h20l-6 26H9z"/>
    <path fill="#69e4ed" d="M22 18h30v14H22z"/><rect x="4" y="13" width="32" height="24" rx="11" fill="#ff6c78"/>
    <path stroke="#783958" stroke-width="4" d="M41 15v20m7-18v16"/><circle cx="56" cy="25" r="6" fill="#ffcb61"/>
    <circle cx="19" cy="25" r="7" fill="#ffe398"/></g>`),
  jet: sprite(`<g transform="rotate(35 32 32)">
    <path fill="#ffbe53" d="M23 39 32 63 41 39z"/><path fill="#ef5267" d="M23 24 11 46l21-6 21 6-13-22z"/>
    <path fill="#eae7fc" d="M32 1Q14 14 23 42H41Q50 14 32 1"/>
    <path fill="#ff6375" d="M32 1q-6 5-9 13h18Q38 6 32 1"/>
    <circle cx="32" cy="25" r="7" stroke="#505577" stroke-width="3" fill="#54cdff"/></g>`),
  beacon: sprite(`<g transform="rotate(30 32 32)">
    <path fill="#4e83da" stroke="#9ac9ff" stroke-width="2" d="M2 23h60v17H2zM10 23v17m8-17v17m28-17v17m8-17v17M2 32h60"/>
    <rect x="22" y="16" width="20" height="34" rx="6" fill="#ffc453"/>
    <path fill="#fff2cc" d="M16 9a16 16 0 0 0 32 0z"/><circle cx="32" cy="6" r="4" fill="#f96477"/></g>`),
  saucer: sprite(`<path fill="#80f0ea" d="M14 34a18 22 0 0 1 36 0"/>
    <ellipse cx="32" cy="39" rx="29" ry="12" fill="#7857ca"/><ellipse cx="32" cy="34" rx="30" ry="10" fill="#bb9aff"/>
    <path stroke="#fff5ae" stroke-linecap="round" stroke-width="6" d="M12 34h1m12 3h1m12 0h1m12-3h1"/>`),
  robot: sprite(`<path stroke="#96a5d7" stroke-width="6" d="M32 5v15M3 34h58"/>
    <circle cx="32" cy="6" r="5" fill="#ff5975"/>
    <rect x="8" y="16" width="48" height="41" rx="10" fill="#c8d9ff"/>
    <rect x="13" y="23" width="38" height="22" rx="8" fill="#252449"/>
    <path stroke="#83ffc9" stroke-width="5" stroke-linecap="round" d="M23 32v5m18-5v5"/><path stroke="#6b76ab" stroke-width="3" d="M24 51h16"/>`),
});
