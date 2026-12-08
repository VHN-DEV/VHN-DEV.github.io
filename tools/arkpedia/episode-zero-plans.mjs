// SPDX-License-Identifier: GPL-3.0-or-later
// Deploy when affordable. Tile labels count from one in the lower-left corner.
const fang = 'char_123_fang', kroos = 'char_124_kroos', melantha = 'char_208_melan';
const steward = 'char_210_stward', hibiscus = 'char_120_hibisc', beagle = 'char_122_beagle';

// Hunting and Nearl use the same terrain and converge at the eastern exit.
const easternExit = [
  [fang, 4, 6, 'LEFT'], [kroos, 4, 5, 'LEFT'], [steward, 5, 7, 'LEFT'],
  [beagle, 4, 7, 'LEFT'], [hibiscus, 3, 7, 'UP'], [melantha, 5, 6, 'LEFT'],
];

export const episodeZeroPlans = {
  '0-1': [
    [fang, 4, 2, 'RIGHT'], [kroos, 5, 4, 'DOWN'], [melantha, 3, 7, 'RIGHT'],
  ],
  '0-2': [
    [fang, 4, 5, 'RIGHT'], [kroos, 3, 4, 'RIGHT'], [melantha, 3, 7, 'RIGHT'],
    [steward, 4, 7, 'LEFT'], [hibiscus, 5, 5, 'RIGHT'], [beagle, 3, 3, 'RIGHT'],
  ],
  '0-3': [
    [fang, 3, 5, 'LEFT'], [kroos, 4, 5, 'LEFT'], [steward, 2, 6, 'LEFT'],
    [melantha, 4, 7, 'LEFT'], [hibiscus, 5, 6, 'DOWN'], [beagle, 4, 6, 'LEFT'],
  ],
  '0-4': [
    [fang, 5, 6, 'LEFT'], [kroos, 4, 6, 'LEFT'], [steward, 3, 6, 'UP'],
    [melantha, 5, 5, 'LEFT'], [hibiscus, 6, 6, 'DOWN'], [beagle, 4, 8, 'LEFT'],
  ],
  '0-5': [
    [fang, 5, 6, 'LEFT'], [kroos, 4, 6, 'LEFT'], [steward, 4, 7, 'UP'],
    [melantha, 5, 5, 'LEFT'], [hibiscus, 6, 6, 'DOWN'], [beagle, 5, 8, 'LEFT'],
  ],
  '0-6': [
    [kroos, 4, 5, 'RIGHT'], [fang, 5, 6, 'LEFT'], [melantha, 3, 7, 'LEFT'],
    [steward, 4, 6, 'LEFT'], [hibiscus, 4, 7, 'RIGHT'], [beagle, 3, 6, 'LEFT'],
  ],
  '0-7': [
    [fang, 4, 4, 'RIGHT'], [kroos, 5, 4, 'RIGHT'], [steward, 3, 4, 'RIGHT'],
    [melantha, 4, 6, 'RIGHT'], [hibiscus, 3, 5, 'UP'], [beagle, 4, 5, 'RIGHT'],
  ],
  '0-8': easternExit,
  '0-9': easternExit,
  '0-10': [
    [fang, 5, 8, 'LEFT'], [kroos, 6, 9, 'LEFT'], [steward, 5, 10, 'LEFT'],
    [beagle, 5, 9, 'LEFT'], [hibiscus, 6, 10, 'LEFT'], [melantha, 5, 7, 'LEFT'],
  ],
  '0-11': [
    [fang, 4, 8, 'LEFT'], [kroos, 4, 9, 'LEFT'], [steward, 3, 7, 'UP'],
    [beagle, 3, 8, 'UP'], [hibiscus, 5, 9, 'LEFT'], [melantha, 5, 8, 'LEFT'],
  ],
};
