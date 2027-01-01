import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  FORMATS,
  DEFAULT_HOLES,
  strokesOnHole,
  calcStablefordHole,
  calcAmbroseTeamHandicap,
  calcSkins,
  computeLeaderboard,
  calcNextSocialHandicap,
  calcKittyPayouts,
  buildPubPresentationText,
  parseRosterText,
  exportRosterCsv,
  encodeGameInvite,
  decodeGameInvite,
  buildPlayerInviteMessage,
} from "../src/engine.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

// 1. All 10 formats present including Worst-Ball Ambrose
assert.equal(FORMATS.length, 10);
assert.ok(FORMATS.some((f) => f.id === "worst_ball_ambrose"));

// 2. Stableford & stroke index math
assert.equal(strokesOnHole(18, 1), 1);
assert.equal(strokesOnHole(20, 2), 2);
assert.equal(strokesOnHole(20, 3), 1);
assert.equal(calcStablefordHole(4, 4, 18, 1), 3); // Nett birdie -> 3 pts
assert.equal(calcStablefordHole(8, 4, 0, 1), 0);  // Pick-up floor = 0

// 3. Ambrose team handicap math (4 players -> sum / 8)
assert.equal(calcAmbroseTeamHandicap([12, 18, 22, 28]), 10.0);

// 4. Skins carryover math
const players = [
  { id: "a", name: "Alice", hc: 0, paid: true, scores: { 1: 4, 2: 3, 3: 4 }, hioCancelled: 1 },
  { id: "b", name: "Bob", hc: 0, paid: true, scores: { 1: 4, 2: 4, 3: 4 }, hioCancelled: 0 },
];
const skins = calcSkins(players, DEFAULT_HOLES.slice(0, 3));
assert.equal(skins.counts.a, 2); // Hole 1 tied -> Hole 2 worth 2 skins!
assert.equal(skins.remainingCarryover, 1); // Hole 3 tied -> 1 carryover

// 5. Worst-Ball Ambrose leaderboard (lower nett wins)
const lb = computeLeaderboard("worst_ball_ambrose", players, 18);
assert.equal(lb.rows[0].id, "a");

// 6. Rolling social handicap auto-adjust
assert.equal(calcNextSocialHandicap(20, 42, 18), 17); // -3 cut
assert.equal(calcNextSocialHandicap(20, 25, 18), 21); // +1 back

// 7. Kitty payout exact reconciliation
const kitty = calcKittyPayouts(
  [{ paid: true }, { paid: true }, { paid: true }, { paid: false }],
  20
);
assert.equal(kitty.totalKitty, 60);
assert.equal(kitty.first + kitty.second + kitty.third + kitty.novelties, 60);

// 8. Pub presentation text includes Worst-Ball HIO cancelled note
const pub = buildPubPresentationText("Sunday Social", "worst_ball_ambrose", lb.rows, kitty, { ntp: "Alice", ld: "Bob" });
assert.ok(pub.includes("Hole-in-Ones Cancelled"));
assert.ok(pub.includes("$60"));

// 9. Zero external CDN guard & Step-by-Step Guide presence check
for (const rel of ["index.html", "styles.css", "src/app.js", "src/engine.js"]) {
  const txt = fs.readFileSync(path.join(ROOT, rel), "utf8");
  assert.ok(!/https?:\/\/(cdn|unpkg|fonts\.googleapis|cdnjs)/i.test(txt), `External CDN found in ${rel}`);
}
const htmlTxt = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
assert.ok(htmlTxt.includes("guideOrg") && htmlTxt.includes("guidePly"), "Missing Organiser/Player step-by-step guide!");
assert.ok(htmlTxt.includes("btnShareFeedback") && htmlTxt.includes("fbNoteInput"), "Missing Road-Test Feedback card!");
assert.ok(htmlTxt.includes("modePlayerBtn") && htmlTxt.includes("modeOrgBtn") && htmlTxt.includes("csvFileInput") && htmlTxt.includes("shareInviteBtn") && htmlTxt.includes("bigPlusBtn"), "Missing v3 2-Mode Froffie-Proof controls!");

// 10. CSV / Pasted Club Roster Database parser & exporter
const imported = parseRosterText("Name,Handicap\nDazza, 18\nShazza - 22\nBazza\t14\nDazza, 18\nNewbie");
assert.equal(imported.length, 4);
assert.equal(imported[0].name, "Dazza"); assert.equal(imported[0].hc, 18);
assert.equal(imported[1].name, "Shazza"); assert.equal(imported[1].hc, 22);
assert.equal(imported[2].name, "Bazza"); assert.equal(imported[2].hc, 14);
assert.equal(imported[3].name, "Newbie"); assert.equal(imported[3].hc, 18);
const csvOut = exportRosterCsv(imported);
assert.ok(csvOut.startsWith("Name,Handicap\n") && csvOut.includes('"Dazza",18'));

// 11. 1-Tap Magic Game Invite Link round-trip + WhatsApp Profile Setup message
const code = encodeGameInvite({
  clubName: "Sunday Pub Social",
  formatId: "worst_ball_ambrose",
  holesCount: 18,
  entryFee: 20,
  players: imported,
});
const decoded = decodeGameInvite(code);
assert.equal(decoded.clubName, "Sunday Pub Social");
assert.equal(decoded.formatId, "worst_ball_ambrose");
assert.equal(decoded.holesCount, 18);
assert.equal(decoded.entryFee, 20);
assert.equal(decoded.players.length, 4);
const msg = buildPlayerInviteMessage("Sunday Pub Social", "worst_ball_ambrose", 18, 20, `https://example.com/?game=${code}`);
assert.ok(msg.includes("Player Profile") && msg.includes("Worst-Ball Ambrose") && msg.includes(code));

// 12. Full Airplane-Mode Offline PWA files & Swing Lab cross-link present
assert.ok(fs.existsSync(path.join(ROOT, "sw.js")), "Missing sw.js offline service worker");
assert.ok(fs.existsSync(path.join(ROOT, "manifest.webmanifest")), "Missing PWA manifest");
const swTxt = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
assert.ok(swTxt.includes("social-golf-captain-v3-2") && swTxt.includes("./src/engine.js"));
assert.ok(htmlTxt.includes('href="/swing-lab-phone-app/"') && htmlTxt.includes('id="linkSwingLab"'), "Missing Swing Lab cross-link");

console.log("ALL 16 SOCIAL GOLF CAPTAIN v3.2 TESTS PASSED!");
