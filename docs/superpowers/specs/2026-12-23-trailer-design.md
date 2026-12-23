# Trailer and screenshots for the README

Approved on 2026-12-23.

**Why:** the owner wants to show the game in public. The media must say what the game is, what can be done in
it, and make people want to play.

**What:**

- a trailer of about 75–80 seconds, 1080p at 60 frames per second, captions in English only;
- 8 screenshots: camp, village, lake, swamp, dialogue, fight with Mira, character growth, finale in the mine;
- a new top of `README.md` with an animated preview that links to the trailer, and the screenshots.

**Limits:** no change to the game's code and no new dependencies. Every shot is rendered by the real game;
camera moves, captions and effects are added on top. `docs/media/` stays small: the full-quality master is
kept in `assets/trailer/`, which git ignores.

**Approaches:**

| Approach | Trade-off |
|---|---|
| The game stepped frame by frame through its development hooks, then edited by script (chosen) | smooth and repeatable, but more work |
| A plain screen recording | quick, but no camera moves, and it can stutter |
| An AI video generator | would not show this game |

**README on GitHub:** a video file from the repository does not play inside a README, so the preview is an
animated image that links to it. The trailer in the repository stays under 10 MB, so that it can also be
dropped into GitHub's editor to get a player.

**Music:** composed for the trailer from CC0 orchestra samples, because the origin of the game's own track is
unknown.

**Story:** a spark at the camp; five lands; the goblin and three ways to deal with him; a natural 20; Mira
joins; fights; a new level; the silent mine and the cyclops; the title.
