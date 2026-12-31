// Social Golf Captain — Pure Scoring, Novelty Formats, Rolling Handicaps & Kitty Math Engine
// Zero external dependencies. Works 100% offline on phone browsers.

export const FORMATS = [
  {
    id: "stableford",
    name: "Stableford (Individual)",
    badge: "Classic",
    teamMode: false,
    scoreLabel: "Pts",
    higherWins: true,
    shortRule: "Earn points per hole vs your nett par: 2 pts Par, 3 Birdie, 4 Eagle, 1 Bogey, 0 Double+.",
    captainTip: "Best all-round Aussie social club format — keeps pace fast since you pick up at zero points.",
  },
  {
    id: "ambrose",
    name: "Best-Ball Ambrose (Scramble)",
    badge: "Team Classic",
    teamMode: true,
    scoreLabel: "Nett",
    higherWins: false,
    shortRule: "Everyone tees off, pick the BEST shot, everyone plays from there until holed. Team HC = sum / (2 × players).",
    captainTip: "Great for mixed-ability work days and social outings — beginners contribute big putts!",
  },
  {
    id: "worst_ball_ambrose",
    name: "Worst-Ball Ambrose (From Hell!)",
    badge: "Novelty",
    teamMode: true,
    scoreLabel: "Nett",
    higherWins: false,
    shortRule: "Everyone hits — team MUST play the WORST shot every single time! Even if your mate jars a Hole-in-One, you're playing the shank out of the scrub until ALL balls drop!",
    captainTip: "Absolute comedy gold. Putts only count when EVERY team member sinks it from the worst lie!",
  },
  {
    id: "skins",
    name: "Skins (Carryover Pot)",
    badge: "Money Game",
    teamMode: false,
    scoreLabel: "Skins",
    higherWins: true,
    shortRule: "Lowest nett score on a hole wins 1 Skin outright. Any tie carries the pot over to the next hole for massive pressure!",
    captainTip: "One birdie on hole 14 after 4 carryovers can win half the pub kitty in one swing.",
  },
  {
    id: "wolf",
    name: "Wolf (4-Ball Rotating Captain)",
    badge: "Novelty",
    teamMode: false,
    scoreLabel: "Pts",
    higherWins: true,
    shortRule: "Rotating 'Wolf' watches each mate tee off and picks a partner immediately — or yells LONE WOLF (2× pts) / BLIND WOLF before tee-off (3× pts) to play 1 vs 3!",
    captainTip: "Pure banter on the tee box. Score Wolf points per hole right in the live scorecard.",
  },
  {
    id: "bbb4",
    name: "4BBB (2-Ball Best Ball)",
    badge: "Pairs",
    teamMode: true,
    scoreLabel: "Pts",
    higherWins: true,
    shortRule: "Pairs play their own ball; the higher Stableford score of the two partners counts on each hole.",
    captainTip: "Let the big hitter swing freely once their partner is safely in play.",
  },
  {
    id: "stroke",
    name: "Stroke Play (Medal)",
    badge: "Classic",
    teamMode: false,
    scoreLabel: "Nett",
    higherWins: false,
    shortRule: "Every single shot counts — no picking up! Final score = Gross strokes minus your daily handicap.",
    captainTip: "Brutal and honest. Perfect for annual club championship rounds.",
  },
  {
    id: "bingo_bango_bongo",
    name: "Bingo Bango Bongo",
    badge: "Novelty",
    teamMode: false,
    scoreLabel: "Pts",
    higherWins: true,
    shortRule: "3 points on every hole: 1 pt first ball on green (Bingo), 1 pt closest to pin once all on (Bango), 1 pt first in the hole (Bongo). Strict farthest-from-hole plays first!",
    captainTip: "Massive leveller — a 28-handicapper laying up onto the green first beats a scratch player!",
  },
  {
    id: "yellow_ball",
    name: "Yellow Ball (Team Pressure)",
    badge: "Novelty",
    teamMode: true,
    scoreLabel: "Pts",
    higherWins: true,
    shortRule: "Team of 4 rotates 1 bright yellow ball each hole. The Yellow Ball player's Stableford points count DOUBLE — lose the yellow ball in the drink and the team's bonus is gone!",
    captainTip: "Watch knees shake when it's your turn with the Yellow Ball on a water par 3!",
  },
  {
    id: "three_club",
    name: "3-Club + Putter Challenge",
    badge: "Novelty",
    teamMode: false,
    scoreLabel: "Pts",
    higherWins: true,
    shortRule: "Leave the rest of the bag in the car — pick only 3 clubs + putter for all 18 holes! Scored as Stableford.",
    captainTip: "Most blokes shoot almost the exact same score with a 5-wood, 7-iron, wedge & putter!",
  },
];

// Standard Par 72 layout (18 holes) with realistic stroke index (SI 1..18)
export const DEFAULT_HOLES = [
  { hole: 1, par: 4, si: 7 },
  { hole: 2, par: 4, si: 13 },
  { hole: 3, par: 3, si: 17 },
  { hole: 4, par: 5, si: 3 },
  { hole: 5, par: 4, si: 1 },
  { hole: 6, par: 4, si: 11 },
  { hole: 7, par: 3, si: 15 },
  { hole: 8, par: 5, si: 5 },
  { hole: 9, par: 4, si: 9 },
  { hole: 10, par: 4, si: 6 },
  { hole: 11, par: 4, si: 14 },
  { hole: 12, par: 3, si: 18 },
  { hole: 13, par: 5, si: 2 },
  { hole: 14, par: 4, si: 4 },
  { hole: 15, par: 4, si: 12 },
  { hole: 16, par: 3, si: 16 },
  { hole: 17, par: 5, si: 8 },
  { hole: 18, par: 4, si: 10 },
];

export function getFormat(formatId) {
  return FORMATS.find((f) => f.id === formatId) || FORMATS[0];
}

/**
 * Strokes received on a hole given daily playing handicap & hole Stroke Index (1..18).
 */
export function strokesOnHole(handicap, strokeIndex) {
  const hc = Math.round(Number(handicap) || 0);
  if (hc <= 0) return 0;
  const base = Math.floor(hc / 18);
  const rem = hc % 18;
  return base + (strokeIndex <= rem ? 1 : 0);
}

/**
 * Classic Stableford points for one hole.
 */
export function calcStablefordHole(gross, par, handicap, strokeIndex) {
  const g = Number(gross);
  if (!g || g <= 0) return 0;
  const nett = g - strokesOnHole(handicap, strokeIndex);
  const diff = par - nett; // +2 eagle -> 4 pts, +1 birdie -> 3, 0 par -> 2, -1 bogey -> 1
  return Math.max(0, 2 + diff);
}

/**
 * Team Ambrose handicap: standard Aussie club rule = sum(HCs) / (2 * teamSize), rounded to 0.1.
 */
export function calcAmbroseTeamHandicap(handicaps) {
  if (!handicaps || handicaps.length === 0) return 0;
  const sum = handicaps.reduce((a, b) => a + (Number(b) || 0), 0);
  const div = 2 * handicaps.length;
  return Math.round((sum / div) * 10) / 10;
}

/**
 * Compute Skins winners & carryovers across played holes (nett strokes).
 */
export function calcSkins(players, holes) {
  const counts = {};
  players.forEach((p) => { counts[p.id] = 0; });
  let carryover = 1;
  const holeLog = [];

  for (const h of holes) {
    const scored = players
      .map((p) => {
        const g = Number(p.scores?.[h.hole]);
        if (!g || g <= 0) return null;
        return { id: p.id, name: p.name, nett: g - strokesOnHole(p.hc, h.si) };
      })
      .filter(Boolean);

    if (scored.length < 2) {
      holeLog.push({ hole: h.hole, winner: null, skins: 0, carryover });
      continue;
    }

    const minNett = Math.min(...scored.map((s) => s.nett));
    const winners = scored.filter((s) => s.nett === minNett);
    if (winners.length === 1) {
      counts[winners[0].id] += carryover;
      holeLog.push({ hole: h.hole, winner: winners[0].name, skins: carryover, carryover: 0 });
      carryover = 1;
    } else {
      holeLog.push({ hole: h.hole, winner: null, skins: 0, carryover });
      carryover += 1;
    }
  }
  return { counts, holeLog, remainingCarryover: carryover - 1 };
}

/**
 * Evaluate full leaderboard for any of the 10 formats.
 */
export function computeLeaderboard(formatId, players, holesCount = 18) {
  const fmt = getFormat(formatId);
  const holes = DEFAULT_HOLES.slice(0, holesCount);
  const skinsRes = formatId === "skins" ? calcSkins(players, holes) : null;

  const rows = players.map((p) => {
    let grossTotal = 0;
    let holesPlayed = 0;
    let stablefordPts = 0;
    let manualPts = 0;

    for (const h of holes) {
      const val = Number(p.scores?.[h.hole]);
      if (val > 0) {
        holesPlayed += 1;
        grossTotal += val;
        stablefordPts += calcStablefordHole(val, h.par, p.hc, h.si);
        manualPts += val;
      }
    }

    const proratedHc = Math.round(((Number(p.hc) || 0) * (holesPlayed / 18)) * 10) / 10;
    const nettTotal = holesPlayed > 0 ? Math.round((grossTotal - proratedHc) * 10) / 10 : 0;

    let metric = 0;
    if (formatId === "stableford" || formatId === "three_club" || formatId === "bbb4" || formatId === "yellow_ball") {
      metric = stablefordPts + (Number(p.bonusPts) || 0);
    } else if (formatId === "skins") {
      metric = skinsRes.counts[p.id] || 0;
    } else if (formatId === "wolf" || formatId === "bingo_bango_bongo") {
      metric = manualPts;
    } else {
      // stroke, ambrose, worst_ball_ambrose -> lower nett wins
      metric = nettTotal;
    }

    return {
      id: p.id,
      name: p.name,
      hc: Number(p.hc) || 0,
      paid: Boolean(p.paid),
      holesPlayed,
      grossTotal,
      nettTotal,
      metric,
      hioCancelled: Number(p.hioCancelled) || 0,
    };
  });

  rows.sort((a, b) => {
    if (a.holesPlayed === 0 && b.holesPlayed > 0) return 1;
    if (b.holesPlayed === 0 && a.holesPlayed > 0) return -1;
    return fmt.higherWins ? b.metric - a.metric : a.metric - b.metric;
  });

  return { format: fmt, rows, skinsRes };
}

/**
 * Rolling Aussie Social Club Handicap Auto-Adjustment (Stableford benchmark = 36 pts).
 */
export function calcNextSocialHandicap(currentHc, stablefordPts, holesPlayed = 18) {
  const hc = Number(currentHc) || 0;
  if (holesPlayed < 9) return hc;
  const scaled = holesPlayed === 9 ? stablefordPts * 2 : stablefordPts;
  let delta = 0;
  if (scaled >= 42) delta = -3;
  else if (scaled >= 39) delta = -2;
  else if (scaled >= 37) delta = -1;
  else if (scaled <= 27) delta = +1;
  return Math.max(0, Math.min(45, hc + delta));
}

/**
 * Kitty & Pub Payout Splitter (reconciles to exact total kitty dollars!).
 */
export function calcKittyPayouts(players, entryFee, splits = { first: 50, second: 25, third: 10, novelties: 15 }) {
  const paidCount = players.filter((p) => p.paid).length;
  const totalKitty = Math.round(paidCount * (Number(entryFee) || 0));
  const first = Math.round((totalKitty * splits.first) / 100);
  const second = Math.round((totalKitty * splits.second) / 100);
  const third = Math.round((totalKitty * splits.third) / 100);
  const novelties = totalKitty - (first + second + third); // exact reconciliation!
  return {
    paidCount,
    unpaidCount: players.length - paidCount,
    totalKitty,
    first,
    second,
    third,
    novelties,
  };
}

/**
 * Build a 1-tap WhatsApp / SMS Pub Presentation Summary Card.
 */
export function buildPubPresentationText(clubName, formatId, lbRows, kitty, novelties) {
  const fmt = getFormat(formatId);
  const scored = lbRows.filter((r) => r.holesPlayed > 0);
  const lines = [
    `⛳ ${clubName || "Social Golf Club"} — ${fmt.name}`,
    `━━━━━━━━━━━━━━━━━━━━`,
  ];

  if (scored.length === 0) {
    lines.push("No scores entered yet!");
  } else {
    const medals = ["🥇 1st", "🥈 2nd", "🥉 3rd"];
    scored.slice(0, 3).forEach((r, idx) => {
      const prize = idx === 0 ? kitty.first : idx === 1 ? kitty.second : kitty.third;
      const prizeStr = prize > 0 ? ` ($${prize})` : "";
      lines.push(`${medals[idx]}: ${r.name} — ${r.metric} ${fmt.scoreLabel}${prizeStr}`);
    });
    if (scored.length >= 4) {
      const naga = scored[scored.length - 1];
      lines.push(`🥄 NAGA (Wooden Spoon): ${naga.name} (${naga.metric} ${fmt.scoreLabel})`);
    }
  }

  if (formatId === "worst_ball_ambrose") {
    const hios = lbRows.reduce((a, r) => a + (r.hioCancelled || 0), 0);
    if (hios > 0) lines.push(`💀 Hole-in-Ones Cancelled by Worst-Ball Rule: ${hios}`);
  }

  if (novelties?.ntp) lines.push(`🎯 Nearest the Pin: ${novelties.ntp}`);
  if (novelties?.ld) lines.push(`🚀 Longest Drive: ${novelties.ld}`);
  if (kitty.totalKitty > 0) {
    lines.push(`💰 Kitty: $${kitty.totalKitty} (${kitty.paidCount} paid · $${kitty.novelties} novelties)`);
  }
  lines.push(`Built with Social Golf Captain 🍻`);
  return lines.join("\n");
}
