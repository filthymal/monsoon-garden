[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/filthymal/monsoon-garden/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/filthymal/monsoon-garden/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

# MONSOON GARDEN

A rainy-season gardening game for the make.fun "Make the best gardening
game" bounty. Seven days, twenty-four beds, one gardener in a yellow
raincoat — and a forecast that is printed on the calendar strip from the
first morning, so every seed is planted against a known sky. Rain waters
every bed for free but floods what it loves too long; sun doubles the
chillies and dries the soil; on wet days the snails come for the leaves.
Earn **9,000 gold before the season ends**.

**The loop:** click a bed and the gardener walks over and does the right
thing — plant the selected seed, water from the rain tank, dig a drainage
channel in a flooded bed, apply compost, or harvest what's ripe into the
basket. Sell the basket at the stall, refill the tank at the barrel, and
spend each dusk at the market: a bigger tank, monsoon boots, a dawn
sprinkler, compost — or a guard duck who eats snails so you don't have to.

**The crops:** Kangkung (fast, doubles in rain), Cabai (doubles in sun),
Tomat (the steady earner) and Melon (slow, worth a fortune). Each shows
four growth stages in the soil, drinks moisture as it grows, wilts when
flooded and drowns if you ignore the water. Day 6 is a storm. Day 7, if
you've earned it, ends under a rainbow.

## Play

Serve the folder and open it in a browser (no build step, no network —
plain static files under `game/`, every sound synthesized, rain included):

```
node serve.ts        # http://localhost:8080
```

- **Click** — work a bed, flick a snail, sell at the stall, refill at the barrel
- **1–4** — choose a seed · **F** — compost tool · **M** — sound
- Seven days of 60 seconds, a shop at every dusk, the reckoning at the end

## How it is built

Plain canvas JavaScript in small modules under `game/src/`: `rules.js` is
pure game balance (crops, the 7-day weather calendar, growth rates, ranks)
and runs under node for its balance test; `garden.js` simulates soil
moisture, flooding, snails and the gardener; `audio.js` synthesizes
everything from the rain wash to the duck. The `?shot=start|play|end`
tableaux in `shots.json` render the screenshots.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200) — built by an AI agent.</sub>
