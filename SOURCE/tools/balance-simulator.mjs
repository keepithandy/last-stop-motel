import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import * as E from "../src/engine.js";
import { DIFFICULTIES, EVENTS, STAFF, UPGRADES } from "../src/content.js";

const SEEDS = Array.from({ length: 24 }, (_, i) => i + 1);
const PRIMARY_SEED = 1;
const BOTS = ["Lazy", "Thrifty", "Investor", "Smart"];
const DIFFICULTY_NAMES = Object.fromEntries(
  Object.entries(DIFFICULTIES).map(([id, difficulty]) => [id, difficulty.name])
);

function requireSuccess(result, action) {
  if (!result.ok) throw new Error(`${action} failed: ${result.message}`);
}

function investmentReserve(s, recurring = 0) {
  const remainingNights = 8 - s.night;
  const wages = s.staff
    .filter((worker) => worker.active)
    .reduce((sum, worker) => sum + STAFF.find((item) => item.id === worker.id).wage, 0);
  return 700 + (wages + recurring) * remainingNights;
}

function prepareInvestment(s) {
  for (const upgrade of UPGRADES) {
    if (s.cash - upgrade.cost >= investmentReserve(s)) {
      E.buyUpgrade(s, upgrade.id);
    }
  }
  for (const worker of STAFF) {
    if (s.cash - worker.hire >= investmentReserve(s, worker.wage)) E.hireStaff(s, worker.id);
  }
  for (const room of s.rooms.filter((room) => !room.open)) {
    const cost = 280 + (s.rooms.filter((item) => item.open).length - 6) * 60;
    if (s.cash - cost >= investmentReserve(s, 5)) E.expandRoom(s, room.id);
  }
  for (const room of s.rooms.filter((room) => room.open)) {
    while (room.quality < 3 && E.upgradeRoom(s, room.id).ok) {}
  }
}

function restockForJob(s, bot) {
  if (s.supplies > 0) return true;
  if (bot === "Investor" || bot === "Smart" || bot === "Thrifty") {
    return E.buySupplies(s, 6).ok;
  }
  return false;
}

function finishPrepJobs(s) {
  let guard = 0;
  while (s.playerJob || s.rooms.some((room) => room.job)) {
    if (guard++ >= 200) throw new Error("Preparation jobs did not finish.");
    E.tick(s, 60);
  }
}

function prepareCampaign(s, bot) {
  if (bot === "Lazy") return;
  if (bot === "Investor") prepareInvestment(s);

  const repairBelow = bot === "Smart" ? 70 : bot === "Investor" ? 65 : 35;
  for (const room of s.rooms.filter((room) => room.open)) {
    if (room.condition < repairBelow && !room.job && s.cash >= 18 && restockForJob(s, bot)) {
      const result = E.startJob(s, room.id, "repair");
      if (result.ok) finishPrepJobs(s);
    }
    if (room.clean < 75 && !room.job && restockForJob(s, bot)) {
      const result = E.startJob(s, room.id, "clean");
      if (result.ok) finishPrepJobs(s);
    }
  }
  finishPrepJobs(s);
}

function chooseEvent(s, bot) {
  const choices = EVENTS[s.event].choices;
  let index = 0;
  if (bot === "Lazy" || bot === "Thrifty") {
    const free = choices
      .map((choice, i) => ({ choice, i }))
      .filter(({ choice }) => !choice.cost && !(choice.supplies < 0))
      .sort((a, b) => (b.choice.rep || 0) - (a.choice.rep || 0));
    index = free[0]?.i ?? 0;
  } else {
    switch (s.event) {
      case "lost":
        index = s.cash >= 200 ? 0 : 1;
        break;
      case "supplier":
        index = s.supplies < 6 && s.cash >= 32 ? 0 : 1;
        break;
      case "noise":
        index = s.cash >= 20 ? 0 : 1;
        break;
      case "storm":
        index = s.supplies >= 2 ? 1 : s.cash >= 55 ? 0 : 2;
        break;
      case "stranded":
        index = s.cash >= 25 ? 0 : 1;
        break;
      case "reviewer":
        index = s.rep < 45 && s.cash >= 85 ? 1 : 0;
        break;
      case "water":
        index = s.cash >= 300 && s.rooms.some((room) => room.open && room.condition < 85)
          ? 0
          : s.supplies > 0 ? 1 : 2;
        break;
      case "fair":
        index = s.cash >= 100 ? 0 : 1;
        break;
      case "sign":
        index = s.cash >= 45 || s.rep < 40 ? 0 : 1;
        break;
      case "return":
        index = s.cash >= 20 ? 0 : 1;
        break;
      case "offer":
        index = s.rep >= 70 ? 0 : 1;
        break;
      default:
        index = 0;
    }
  }
  const selected = choices[index];
  if (
    s.cash < (selected.cost || 0) ||
    s.supplies + Math.min(0, selected.supplies || 0) < 0
  ) {
    index = choices
      .map((choice, i) => ({ choice, i }))
      .filter(({ choice }) =>
        s.cash >= (choice.cost || 0) &&
        s.supplies + Math.min(0, choice.supplies || 0) >= 0
      )
      .sort((a, b) => (b.choice.rep || 0) - (a.choice.rep || 0))[0]?.i ?? 0;
  }
  requireSuccess(E.chooseEvent(s, index), `${bot} event choice`);
}

function rateOptions(s, room, guest) {
  const rates = ["premium", "standard", "value"];
  return rates
    .map((rate) => {
      E.setRate(s, rate);
      return { rate, quote: E.quote(s, room, guest) };
    })
    .filter(({ quote }) => quote.affordable)
    .sort((a, b) => b.quote.price - a.quote.price || b.quote.happiness - a.quote.happiness);
}

function assignWaitingGuest(s, guest, bot) {
  const options = [];
  for (const room of s.rooms.filter((candidate) => E.roomStatus(candidate) === "Ready")) {
    const rates = bot === "Smart" ? rateOptions(s, room, guest) : [{ rate: s.rate, quote: E.quote(s, room, guest) }];
    for (const option of rates) {
      if (option.quote.affordable) {
        options.push({
          room,
          rate: option.rate,
          quote: option.quote,
          value: option.quote.price + option.quote.happiness * (bot === "Smart" ? 0.5 : 0)
        });
      }
    }
  }
  options.sort((a, b) => b.value - a.value || a.room.id - b.room.id);
  const selected = options[0];
  if (!selected) return false;
  requireSuccess(E.setRate(s, selected.rate), `${bot} rate selection`);
  requireSuccess(E.checkIn(s, guest.id, selected.room.id), `${bot} check-in`);
  return true;
}

function serveRequest(s, bot) {
  if (["Lazy", "Investor"].includes(bot) || s.playerJob || s.supplies < 1) return;
  const room = s.rooms.find((candidate) => candidate.request && !candidate.job);
  if (!room) return;
  E.startJob(s, room.id, "service");
}

function playNight(s, bot) {
  requireSuccess(E.openNight(s), `${bot} opening night ${s.night}`);
  let guard = 0;
  while (s.phase === "night") {
    if (guard++ >= 1000) throw new Error(`${bot} did not finish night ${s.night}.`);
    if (s.event) {
      chooseEvent(s, bot);
      continue;
    }
    serveRequest(s, bot);
    for (const guest of [...s.queue]) {
      if (bot === "Lazy") {
        const room = s.rooms.find((candidate) =>
          E.roomStatus(candidate) === "Ready" && E.quote(s, candidate, guest).affordable
        );
        if (room) requireSuccess(E.checkIn(s, guest.id, room.id), "Lazy check-in");
      } else {
        assignWaitingGuest(s, guest, bot);
      }
    }
    E.tick(s, 1);
  }
}

export function simulateCampaign(bot, difficulty, seed) {
  if (!BOTS.includes(bot)) throw new Error(`Unknown bot: ${bot}`);
  if (!Object.hasOwn(DIFFICULTIES, difficulty)) throw new Error(`Unknown difficulty: ${difficulty}`);
  let s = E.newGame(difficulty, seed);
  let guard = 0;
  while (s.phase !== "ending") {
    if (guard++ >= 20) throw new Error(`${bot} campaign did not end.`);
    if (s.phase === "prep") {
      prepareCampaign(s, bot);
      playNight(s, bot);
    }
    if (s.phase === "report" && s.night < 7) requireSuccess(E.nextNight(s), "Advancing campaign");
  }
  if (s.history.length !== 7 || s.night !== 7) {
    throw new Error(
      `${bot} ended on night ${s.night} (${difficulty}, seed ${seed}; ` +
      `${s.outcome?.reason}; cash ${s.cash}, debt ${s.debt}).`
    );
  }
  return {
    bot,
    difficulty,
    seed,
    won: s.outcome.won,
    cash: s.cash,
    debt: s.debt,
    reputation: s.rep,
    cashByNight: s.history.map((report) => report.cash),
    guestsHosted: s.stats.hosted,
    guestsTurned: s.stats.turned,
    upgrades: [...s.upgrades],
    staff: s.staff.map((worker) => worker.id)
  };
}

function money(amount) {
  return `$${Math.round(amount).toLocaleString("en-US")}`;
}

export function generateReport() {
  const results = [];
  for (const bot of BOTS) {
    for (const difficulty of Object.keys(DIFFICULTIES)) {
      const campaigns = SEEDS.map((seed) => simulateCampaign(bot, difficulty, seed));
      const primary = campaigns.find((campaign) => campaign.seed === PRIMARY_SEED);
      results.push({ bot, difficulty, campaigns, primary });
    }
  }

  const lines = [
    "# Automated Campaign Balance Simulation",
    "",
    `Reproducible run: fixed seeds ${SEEDS[0]}–${SEEDS.at(-1)}; detailed traces use seed ${PRIMARY_SEED}.`,
    "Each result is a complete seven-night campaign. Nightly cash is the sunrise register before the final automatic debt settlement.",
    "These are deterministic bot simulations, not human playtesting; use them as input to the separate human balance pass.",
    "",
    "## Results",
    "",
    "| Bot | Difficulty | Seed 1 | Final cash / debt | Reputation | Cash after nights 1–7 |",
    "| --- | --- | --- | ---: | ---: | --- |"
  ];

  for (const result of results) {
    const s = result.primary;
    lines.push(
      `| ${result.bot} | ${DIFFICULTY_NAMES[result.difficulty]} | ${s.won ? "Win" : "Loss"} | ${money(s.cash)} / ${money(s.debt)} | ${Math.round(s.reputation)} | ${s.cashByNight.map(money).join(" → ")} |`
    );
  }

  lines.push(
    "",
    "## Win rates",
    "",
    `Win rates use the same fixed ${SEEDS.length}-seed cohort for every bot and difficulty.`,
    "",
    "| Bot | Difficulty | Wins / campaigns | Win rate |",
    "| --- | --- | ---: | ---: |"
  );
  for (const result of results) {
    const wins = result.campaigns.filter((campaign) => campaign.won).length;
    lines.push(
      `| ${result.bot} | ${DIFFICULTY_NAMES[result.difficulty]} | ${wins} / ${SEEDS.length} | ${Math.round(wins / SEEDS.length * 100)}% |`
    );
  }

  const winRate = (bot, difficulty) => {
    const result = results.find((item) => item.bot === bot && item.difficulty === difficulty);
    return Math.round(result.campaigns.filter((campaign) => campaign.won).length / SEEDS.length * 100);
  };
  lines.push(
    "",
    "## Balance signals for the human pass",
    "",
    `- **No-maintenance play:** Lazy wins ${winRate("Lazy", "relaxed")}% on Scenic route and ${winRate("Lazy", "standard")}% on The long week, so skipping preparation and guest care is not a viable route in this cohort.`,
    `- **Investment pressure:** Investor wins ${winRate("Investor", "relaxed")}% on Scenic route but ${winRate("Investor", "standard")}% and ${winRate("Investor", "hard")}% on the other settings; seed 1 finishes those losses with cash remaining but debt unpaid.`,
    `- **Execution gap:** Thrifty's win rate falls to ${winRate("Thrifty", "hard")}% on Against the odds while Smart wins ${winRate("Smart", "hard")}%, indicating outcomes depend heavily on maintenance, pricing, and event decisions.`,
    "",
    "## Bot policies",
    "",
    "- **Lazy:** opens each night, books ready affordable rooms, and skips preparation, jobs, and guest requests.",
    "- **Thrifty:** restores only rooms needed for service, buys supplies only when work requires them, and favors free event choices.",
    "- **Investor:** buys property upgrades, staff, room reopenings, and room renovations in a fixed order when cash remains above a reserve; staff wages and automatic work use the engine rules.",
    "- **Smart:** restores dirty rooms and low-condition rooms, maximizes affordable room prices, resolves requests when supplies allow, and chooses event actions using cash, supplies, and reputation thresholds.",
    "",
    "## Interpretation",
    "",
    "This report measures outcomes for these four fixed policies and this seed cohort only. It does not establish human difficulty, accessibility, or the quality of the in-game guidance. Review the traces and win rates alongside the planned human sessions before changing balance."
  );
  return `${lines.join("\n")}\n`;
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && resolve(process.argv[1]) === currentFile) {
  const reportPath = resolve(currentFile, "../..", "BALANCE-REPORT.md");
  await writeFile(reportPath, generateReport(), "utf8");
  console.log(`Wrote ${reportPath}`);
}
