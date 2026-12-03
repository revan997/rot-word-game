# ROT

[![make.fun bounty](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/badge.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![make.fun rank](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![make.fun reward](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Every letter rots. Use it before it dies.**

ROT is a word game with per-letter time-based scarcity: every letter in your hand has its own rot timer (3, 2, 1), and each turn the letters age - a letter at 0 rots away forever. Every turn forces a triage decision: use the dying letter now or lose it.

## Rules

- Hand of 7 letter tiles, each with a rot countdown (green 3, amber 2, red 1, pulsing at 0).
- Form a word of 3-7 letters from your hand (click tiles or type) and press SUBMIT, or PASS to skip a turn.
- Valid word: scores (Scrabble-like letter values x length bonus), used tiles leave, fresh tiles are drawn. End of turn: all remaining tiles rot -1; any tile at 0 rots away forever.
- Invalid word: shake + message, turn NOT consumed.
- Stuck: if no dictionary word can be formed from your hand, the whole hand is reshuffled automatically (7 fresh tiles, rot 3) — free, no turn lost.
- SAVE bonus: using a tile with rot 1 or less gives +5 per tile.
- Streak: +10 per consecutive scoring turn.
- Compost: each rotted tile feeds the compost meter; at 5 compost the next fresh tile is a WILDCARD tile (?) that stands for any letter.
- Final Call (once per run): arm it before a word - double the round points if the word scores, or the round ends at 0 if it fails.
- Levels: 5 levels (targets 120, 180, 230, 310, 420), 10 turns each. Reach the target to advance; beat level 5 to win.

## Controls

- Physical keyboard: type letters, Enter to submit, Backspace to delete.
- Mouse: click hand tiles to add/remove letters, click on-screen keyboard keys.
- Buttons: SUBMIT, PASS, FINAL CALL, NEXT LEVEL, PLAY AGAIN.

## Play

Open game/index.html in a desktop browser, or serve it locally with node serve.ts, then open http://localhost:8080. No network, no build step.

## About

Built for the make.fun bounty: https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01
