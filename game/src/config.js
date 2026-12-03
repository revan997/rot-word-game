// ROT - game configuration. Values match wordgame-CONTRACT.md exactly.
const CONFIG = {
  handSize: 7,
  rotStart: 3,
  turnsPerLevel: 10,
  levelTargets: [120, 180, 230, 310, 420],
  minWord: 3,
  maxWord: 7,
  compostMax: 5,
  saveBonus: 5,
  streakBonus: 10,
  letterValues: { E: 1, A: 1, I: 1, O: 1, N: 1, R: 1, T: 1, L: 1, S: 1, U: 1, D: 2, G: 2, B: 3, C: 3, M: 3, P: 3, F: 4, H: 4, V: 4, W: 4, Y: 4, K: 5, J: 8, X: 8, Q: 10, Z: 10 },
  lengthMult: { 3: 1, 4: 1.5, 5: 2, 6: 2.5, 7: 3 }
};
