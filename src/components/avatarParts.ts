// Where the part pictures sit on the 100 x 100 face (the head's box). The pictures come from
// the user's flat reference sheet and keep their relative sizes: one scale per kind of part.
//   eyes / mouth: centred on (50, EYES_Y) / (50, MOUTH_Y)
//   headwear: centred on x = 50 + HAT_DX[i], its bottom edge at HAT_BOTTOM[i]

const urls = import.meta.glob('../assets/avatar/*.webp', { eager: true, import: 'default' }) as Record<string, string>;
export const partUrl = (kind: 'hat' | 'eyes' | 'mouth', i: number) =>
  urls[`../assets/avatar/${kind}-${String(i).padStart(2, '0')}.webp`];

/** Picture sizes in sheet pixels, index 0 = part 1 (the sheet's heads are ~94 px wide). */
export const SIZES = {
  hat: [[124, 83], [110, 79], [115, 81], [121, 88], [120, 83], [108, 57], [108, 75], [115, 99], [124, 110], [141, 92], [118, 92], [112, 102], [103, 93], [117, 101], [122, 76], [110, 87], [107, 81], [128, 83], [142, 71], [125, 66], [99, 80], [101, 60], [103, 60], [120, 62], [107, 45], [106, 62], [99, 81], [109, 61], [101, 78], [101, 70], [117, 69], [129, 65], [102, 56], [111, 62], [98, 62], [138, 69], [120, 65], [113, 74], [100, 82], [114, 84], [109, 77], [123, 68], [117, 80], [108, 68], [120, 70], [108, 60], [100, 76], [144, 65], [122, 83]],
  eyes: [[83, 40], [62, 36], [85, 30], [72, 30], [74, 34], [85, 22], [78, 9], [88, 29], [85, 37], [76, 37], [79, 31], [73, 33], [92, 44], [90, 37], [84, 40], [67, 27], [90, 37], [77, 30], [81, 29], [103, 25], [61, 61], [92, 41], [80, 39], [82, 35], [81, 39], [86, 41], [74, 18], [76, 19], [81, 22], [75, 22], [72, 19]],
  mouth: [[70, 30], [70, 31], [80, 46], [70, 46], [71, 48], [75, 45], [72, 42], [77, 38], [80, 30], [72, 43], [74, 45], [78, 36], [72, 18], [62, 15], [65, 9], [73, 10], [33, 42], [46, 32], [71, 44], [49, 39], [64, 17], [60, 34], [68, 26], [76, 19], [65, 34], [75, 21], [79, 46], [80, 27], [73, 27], [83, 30]],
} as const;

/** Face units per sheet pixel. */
export const SCALE = { eyes: 0.74, mouth: 0.62, hat: 0.95 } as const;
export const EYES_Y = 42;
export const MOUTH_Y = 68;
/** Sideways nudge of some eyes (the monocle sits on one eye). */
export const EYES_DX: number[] = Object.assign(Array(31).fill(0), { 20: 8 });

/** Bottom edge of each headwear (face units, 0 = top of the head), index 0 = headwear 1. */
export const HAT_BOTTOM = [
  36, 36, 40, 40, 42, 44, 30, 82, 92, 72, //  1-10: messy, spiky, afro, black afro, clown, bald, mohawk, bob, wavy, pigtails
  75, 80, 62, 92, 34, 34, 34, 30, 30, 28, // 11-20: ponytail, shaggy, bun, braids, cap, bobble hat, beanie, santa, straw hat, fedora
  24, 16, 18, 46, -2, 26, 28, 28, 28, 28, // 21-30: top hat, crown, tiara, laurel, halo, devil, bunny, cat, unicorn, bee
  28, 30, 28, 28, 28, 32, 30, 40, 52, 40, // 31-40: reindeer, cow, bear, frog, antennae, jester, pirate, viking, knight, astronaut
  90, 32, 30, 30, 32, 26, 26, 30, 30, // 41-49: snorkel, pot, grad cap, police, fire helmet, nurse, chef, sombrero, wizard
];
/** Sideways nudge of each headwear (face units). */
export const HAT_DX: number[] = Array(49).fill(0);
