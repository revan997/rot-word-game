// ROT — dictionary + letter bag (game/src/words.js)
// WORDS_34 / WORDS_5 / WORDS_67 are loaded before this file (plain scripts,
// window globals): ~400 words of length 3-4, ~450 of length 5, ~350 of
// length 6-7. All lowercase a-z, unique, sorted, no proper nouns, no
// plurals ending in S, no hyphenated words.

// Full dictionary: one flat sorted array, 3-7 letters.
const WORDS = [...WORDS_34, ...WORDS_5, ...WORDS_67].sort();

// Letter bag frequencies (Scrabble-like, 98 tiles total).
const BAG = {
  E: 12, A: 9, I: 9, O: 8, N: 6, R: 6, T: 6, L: 4, S: 4, U: 4, D: 4, G: 3,
  B: 2, C: 2, M: 2, P: 2, F: 2, H: 2, V: 2, W: 2, Y: 2,
  K: 1, J: 1, X: 1, Q: 1, Z: 1,
};

// True when the word (any case) is in the dictionary.
function isValidWord(word) {
  if (typeof word !== "string" || word.length === 0) return false;
  return WORDS.includes(word.toLowerCase());
}

// Fill a bagState array with one full BAG, shuffled in place (Fisher-Yates).
// bagState is a mutable array of single letters; rng returns [0, 1).
function fillBag(bagState, rng) {
  const random = typeof rng === "function" ? rng : Math.random;
  bagState.length = 0;
  for (const letter in BAG) {
    for (let i = 0; i < BAG[letter]; i++) bagState.push(letter);
  }
  for (let i = bagState.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const tmp = bagState[i];
    bagState[i] = bagState[j];
    bagState[j] = tmp;
  }
  return bagState;
}

// Draw one letter from the bag. When the bag is empty it is refilled from
// BAG and reshuffled first, so draws never run out.
function drawLetter(bagState, rng) {
  if (!Array.isArray(bagState) || bagState.length === 0) {
    fillBag(bagState, rng);
  }
  return bagState.pop();
}
