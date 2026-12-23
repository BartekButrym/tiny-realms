# Polish as a second language — design

**Status:** approved, 2026-12-23.

**Intent:** the player chooses between English and Polish. All of the game follows the choice: the interface,
the conversations, the quests, the event log, the hints and the words of the AI Game Master.

**Not included:** a third language, voices, a change of the rules, a new save version.

## Approaches

| Approach | For | Against |
| --- | --- | --- |
| **A. Our own text files, one set per language (picked)** | One copy of the logic; a missing translation is a type error; no dependency | The texts have to move out of the code |
| B. i18next | Ready-made, with plural forms | A dependency that gives little with two languages |
| C. A Polish copy of every conversation | Least change to the code there is | Every condition twice; the copies drift apart |

## Decided with the user

- The game addresses the hero **neutrally** in Polish too: no "znalazłeś/znalazłaś", no "wędrowcze". The present
  tense and "udało ci się" are used instead. A test looks for gendered forms in the static texts.
- The names of places are translated (Birchford — Brzozowy Bród). Mira stays Mira.

## Decided by the builder

- `apps/web/src/i18n`: `en/` and `pl/` hold the texts, `texts()` gives those of the chosen language, and `useTexts()`
  also renders a component again when it changes. The type of the Polish texts is that of the English ones.
- The choice is kept in localStorage (`tiny-realms.language`), beside the save. Without one the language of the
  browser decides: Polish for Polish, English for everything else.
- The switch is on the title screen and in the corner beside the sound. It works at once; an open conversation and
  entries already in the event log stay in the language they were written in.
- Polish notation: k20, k6, ST (DC), KP (AC), PW (HP), PD (XP).
- The request to the Game Master carries `language`. The instructions of the prompt stay in English; for Polish they
  gain a section with the rules for the hero's gender, the names of places and the gender of the character. The check
  of claims knows Polish words with their endings. A gendered form does not reject a reply.

## Slices

1. The mechanism, the switch, the title screen and the controls.
2. The interface: HUD, event log, fight, dice, map, character, hints.
3. The story: conversations, quests, Mira's comments.
4. The Game Master.
5. A playthrough in Polish, `npm run check`, the documents.
