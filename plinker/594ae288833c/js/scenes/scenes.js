// Scene definitions: each scene is a "drum set" — which voices appear and where
// they sit in the illustrated panel (x/y are percentages). Positions are chosen
// to land on backdrop anchor features (workbench, stove, branch, fence rail…)
// drawn in ui/art.js, so items look like they rest on / hang from something.
// Switching scenes loads a fresh kit. Voices can appear in multiple scenes.

export const SCENES = {
  woods: {
    name: 'Woods',
    bg: 'radial-gradient(120% 100% at 50% 0%, #2b4a36 0%, #16241c 70%, #0d1712 100%)',
    items: [
      { key: 'rain', x: 24, y: 25 },
      { key: 'woodpecker', x: 9, y: 50 },
      { key: 'owl', x: 37, y: 43 },
      { key: 'crow', x: 73, y: 29 },
      { key: 'windsign', x: 91, y: 50 },
      { key: 'cricket', x: 76, y: 76 },
      { key: 'twig', x: 24, y: 76 },
      { key: 'frog', x: 52, y: 77 },
    ],
  },
  farm: {
    name: 'Farm',
    bg: 'radial-gradient(120% 100% at 50% 0%, #5a6a86 0%, #34405a 55%, #1a2030 100%)',
    items: [
      { key: 'screendoor', x: 21, y: 62 }, // the barn door
      { key: 'cowbell', x: 47, y: 60 },    // hanging on the fence post
      { key: 'rooster', x: 60, y: 56 },    // up on the fence rail
      { key: 'windsign', x: 80, y: 46 },   // sign swinging by the gate
      { key: 'faucet', x: 8, y: 74 },      // yard spigot by the barn
      { key: 'trough', x: 36, y: 82 },     // water trough on the ground
      { key: 'twig', x: 88, y: 82 },       // scrub at the field edge
    ],
  },
  kitchen: {
    name: 'Kitchen',
    bg: 'radial-gradient(120% 100% at 50% 0%, #6a5a4a 0%, #45382c 55%, #241c16 100%)',
    items: [
      { key: 'faucet', x: 14, y: 56 },     // over the sink
      { key: 'chop', x: 32, y: 62 },       // cutting board on the counter
      { key: 'sizzle', x: 52, y: 58 },     // pan on the front burner
      { key: 'kettle', x: 63, y: 52 },     // back burner
      { key: 'potlid', x: 80, y: 60 },     // pot on the counter
      { key: 'glassclink', x: 92, y: 60 }, // glasses by the shelf
    ],
  },
  backyard: {
    name: 'Backyard',
    bg: 'radial-gradient(120% 100% at 50% 0%, #4a5a6a 0%, #2c3a45 55%, #161e24 100%)',
    items: [
      { key: 'windchime', x: 14, y: 38 },  // hanging from the porch eave
      { key: 'screendoor', x: 27, y: 54 }, // the back door
      { key: 'cowbell', x: 55, y: 50 },    // on the picket fence
      { key: 'bbcan', x: 70, y: 56 },      // can on the fence rail
      { key: 'ballbounce', x: 42, y: 80 }, // on the patio slab
      { key: 'dogbark', x: 84, y: 74 },    // dog by the tree
      { key: 'frog', x: 10, y: 84 },       // in the flower bed
      { key: 'cricket', x: 62, y: 84 },    // in the lawn
    ],
  },
  workshop: {
    name: 'Workshop',
    bg: 'radial-gradient(120% 100% at 50% 0%, #4c463c 0%, #2e2a22 55%, #191611 100%)',
    items: [
      { key: 'hammer', x: 8, y: 34 },      // pegboard
      { key: 'saw', x: 26, y: 20 },         // pegboard
      { key: 'ratchet', x: 38, y: 24 },     // pegboard
      { key: 'tapemeasure', x: 19, y: 49 }, // pegboard, lower hook
      { key: 'drill', x: 8, y: 69 },       // workbench top
      { key: 'vise', x: 28, y: 57 },        // bolted to the bench
      { key: 'nailgun', x: 44, y: 60 },     // workbench top
      { key: 'paintcan', x: 64, y: 26 },    // shelf
      { key: 'sander', x: 78, y: 26 },      // shelf
      { key: 'anvil', x: 56, y: 74 },       // floor, on the stump
      { key: 'plankdrop', x: 70, y: 80 },   // leaning stack on the floor
      { key: 'wrenchdrop', x: 82, y: 84 },  // dropped by the toolbox
      { key: 'compressor', x: 92, y: 71 },  // tank in the corner
    ],
  },
  space: {
    name: 'Space',
    bg: '#141230',
    items: [
      { key: 'impact', x: 10, y: 52 },
      { key: 'phaser', x: 33, y: 72 },
      { key: 'jet', x: 27, y: 28 },
      { key: 'beacon', x: 73, y: 28 },
      { key: 'saucer', x: 66, y: 72 },
      { key: 'robot', x: 90, y: 55 },
    ],
  },
};
