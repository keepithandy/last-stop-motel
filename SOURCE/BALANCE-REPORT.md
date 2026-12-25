# Automated Campaign Balance Simulation

Reproducible run: fixed seeds 1–24; detailed traces use seed 1.
Each result is a complete seven-night campaign. Nightly cash is the sunrise register before the final automatic debt settlement.
These are deterministic bot simulations, not human playtesting; use them as input to the separate human balance pass.

## Results

| Bot | Difficulty | Seed 1 | Final cash / debt | Reputation | Cash after nights 1–7 |
| --- | --- | --- | ---: | ---: | --- |
| Lazy | Scenic route | Loss | $927 / $1,700 | 7 | $1,357 → $1,282 → $1,207 → $1,132 → $1,077 → $1,002 → $927 |
| Lazy | The long week | Loss | $677 / $2,300 | 0 | $1,107 → $1,032 → $957 → $882 → $827 → $752 → $677 |
| Lazy | Against the odds | Loss | $577 / $2,900 | 0 | $1,007 → $932 → $857 → $782 → $727 → $652 → $577 |
| Thrifty | Scenic route | Win | $3,032 / $0 | 61 | $1,606 → $2,213 → $2,716 → $3,230 → $3,778 → $4,240 → $4,732 |
| Thrifty | The long week | Win | $2,140 / $0 | 41 | $1,356 → $1,956 → $2,459 → $2,973 → $3,426 → $3,928 → $4,440 |
| Thrifty | Against the odds | Win | $1,478 / $0 | 47 | $1,256 → $1,839 → $2,360 → $2,873 → $3,304 → $3,804 → $4,378 |
| Investor | Scenic route | Win | $276 / $0 | 90 | $680 → $661 → $463 → $871 → $1,122 → $1,204 → $1,726 |
| Investor | The long week | Loss | $1,743 / $2,050 | 84 | $464 → $541 → $608 → $845 → $776 → $1,238 → $1,743 |
| Investor | Against the odds | Loss | $1,484 / $2,650 | 72 | $469 → $733 → $578 → $849 → $245 → $952 → $1,484 |
| Smart | Scenic route | Win | $4,074 / $0 | 96 | $1,718 → $2,372 → $2,934 → $3,519 → $4,207 → $4,811 → $5,524 |
| Smart | The long week | Win | $3,174 / $0 | 92 | $1,468 → $2,086 → $2,684 → $3,267 → $3,998 → $4,562 → $5,224 |
| Smart | Against the odds | Win | $2,323 / $0 | 95 | $1,368 → $1,905 → $2,500 → $3,087 → $3,752 → $4,317 → $4,973 |

## Win rates

Win rates use the same fixed 24-seed cohort for every bot and difficulty.

| Bot | Difficulty | Wins / campaigns | Win rate |
| --- | --- | ---: | ---: |
| Lazy | Scenic route | 0 / 24 | 0% |
| Lazy | The long week | 0 / 24 | 0% |
| Lazy | Against the odds | 0 / 24 | 0% |
| Thrifty | Scenic route | 20 / 24 | 83% |
| Thrifty | The long week | 17 / 24 | 71% |
| Thrifty | Against the odds | 12 / 24 | 50% |
| Investor | Scenic route | 22 / 24 | 92% |
| Investor | The long week | 0 / 24 | 0% |
| Investor | Against the odds | 0 / 24 | 0% |
| Smart | Scenic route | 24 / 24 | 100% |
| Smart | The long week | 24 / 24 | 100% |
| Smart | Against the odds | 24 / 24 | 100% |

## Balance signals for the human pass

- **No-maintenance play:** Lazy wins 0% on Scenic route and 0% on The long week, so skipping preparation and guest care is not a viable route in this cohort.
- **Investment pressure:** Investor wins 92% on Scenic route but 0% and 0% on the other settings; seed 1 finishes those losses with cash remaining but debt unpaid.
- **Execution gap:** Thrifty's win rate falls to 50% on Against the odds while Smart wins 100%, indicating outcomes depend heavily on maintenance, pricing, and event decisions.

## Bot policies

- **Lazy:** opens each night, books ready affordable rooms, and skips preparation, jobs, and guest requests.
- **Thrifty:** restores only rooms needed for service, buys supplies only when work requires them, and favors free event choices.
- **Investor:** buys property upgrades, staff, room reopenings, and room renovations in a fixed order when cash remains above a reserve; staff wages and automatic work use the engine rules.
- **Smart:** restores dirty rooms and low-condition rooms, maximizes affordable room prices, resolves requests when supplies allow, and chooses event actions using cash, supplies, and reputation thresholds.

## Interpretation

This report measures outcomes for these four fixed policies and this seed cohort only. It does not establish human difficulty, accessibility, or the quality of the in-game guidance. Review the traces and win rates alongside the planned human sessions before changing balance.
