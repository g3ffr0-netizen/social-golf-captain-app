import {
  FORMATS,
  DEFAULT_HOLES,
  getFormat,
  strokesOnHole,
  calcStablefordHole,
  calcAmbroseTeamHandicap,
  computeLeaderboard,
  calcNextSocialHandicap,
  calcKittyPayouts,
  buildPubPresentationText,
  parseRosterText,
  exportRosterCsv,
  encodeGameInvite,
  decodeGameInvite,
  buildPlayerInviteMessage,
} from "./engine.js";

const STORAGE_KEY = "social_golf_captain_v3";
const PROFILE_KEY = "social_golf_player_profile_v1";

const DEFAULT_STATE = {
  clubName: "Sunday Pub Social Golf",
  formatId: "worst_ball_ambrose",
  holesCount: 18,
  activeHole: 1,
  entryFee: 15,
  ntpWinner: "",
  ldWinner: "",
  mode: "player", // "player" | "organiser"
  players: [
    { id: "p1", name: "Dazza", hc: 18, paid: true, playing: true, scores: {}, hioCancelled: 0 },
    { id: "p2", name: "Shazza", hc: 22, paid: true, playing: true, scores: {}, hioCancelled: 0 },
    { id: "p3", name: "Bazza", hc: 14, paid: true, playing: true, scores: {}, hioCancelled: 0 },
    { id: "p4", name: "Mazza", hc: 26, paid: false, playing: true, scores: {}, hioCancelled: 0 },
  ],
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem("social_golf_captain_v1");
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    const merged = { ...structuredClone(DEFAULT_STATE), ...parsed };
    merged.players = (merged.players || []).map((p) => ({
      playing: true,
      paid: true,
      scores: {},
      hioCancelled: 0,
      ...p,
    }));
    return merged;
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function loadProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveProfile(prof) {
  playerProfile = prof;
  try {
    if (prof) localStorage.setItem(PROFILE_KEY, JSON.stringify(prof));
    else localStorage.removeItem(PROFILE_KEY);
  } catch {}
}

let state = loadState();
let playerProfile = loadProfile();
let showProfilePicker = !playerProfile;
let showGroupScorer = false;

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

// Check for Organiser's Magic ?game=... Invite Link on page load!
function applyIncomingGameLink() {
  try {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("game");
    if (!code) return false;
    const inv = decodeGameInvite(code);
    if (!inv) return false;
    state.clubName = inv.clubName;
    state.formatId = inv.formatId;
    state.holesCount = inv.holesCount;
    state.entryFee = inv.entryFee;
    state.activeHole = 1;
    state.mode = "player";
    if (inv.players.length > 0) {
      state.players = inv.players;
    }
    // If player already has a saved profile, match them by name automatically!
    if (playerProfile) {
      const match = state.players.find((p) => p.name.toLowerCase() === playerProfile.name.toLowerCase());
      if (match) {
        saveProfile({ id: match.id, name: match.name, hc: match.hc });
        showProfilePicker = false;
      } else {
        // Add returning player cleanly to today's list
        const added = {
          id: "p_me_" + Date.now(),
          name: playerProfile.name,
          hc: playerProfile.hc,
          paid: true,
          playing: true,
          scores: {},
          hioCancelled: 0,
        };
        state.players.unshift(added);
        saveProfile({ id: added.id, name: added.name, hc: added.hc });
        showProfilePicker = false;
      }
    } else {
      showProfilePicker = true;
    }
    saveState();
    // Clean URL so refreshing later doesn't wipe scores
    window.history.replaceState({}, "", window.location.pathname);
    return true;
  } catch {
    return false;
  }
}

const el = (id) => document.getElementById(id);

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function getActivePlayers() {
  const active = state.players.filter((p) => p.playing !== false);
  return active.length ? active : state.players;
}

function getMyPlayer() {
  if (!playerProfile) return null;
  let p = state.players.find((x) => x.id === playerProfile.id);
  if (!p) p = state.players.find((x) => x.name.toLowerCase() === String(playerProfile.name || "").toLowerCase());
  return p || null;
}

function setMode(mode) {
  state.mode = mode === "organiser" ? "organiser" : "player";
  saveState();
  renderAll();
}

function renderModeTabs() {
  const isOrg = state.mode === "organiser";
  el("modePlayerBtn").classList.toggle("active", !isOrg);
  el("modeOrgBtn").classList.toggle("active", isOrg);
  el("playerView").style.display = isOrg ? "none" : "block";
  el("orgView").style.display = isOrg ? "block" : "none";
  el("headerSub").textContent = isOrg
    ? "Organiser Desk · Database, Format, Magic Invite & Kitty"
    : `${state.clubName || "Social Golf"} · Easy 1-Handed Scorecard`;
}

function renderPlayerProfile() {
  const me = getMyPlayer();
  const pickCard = el("profileSetupCard");
  const activeBar = el("profileActiveBar");

  if (!me || showProfilePicker) {
    pickCard.style.display = "block";
    activeBar.style.display = me ? "flex" : "none";
  } else {
    pickCard.style.display = "none";
    activeBar.style.display = "flex";
  }

  if (me) {
    el("myProfileLabel").textContent = `⛳ ${me.name}`;
    el("myProfileSub").textContent = `Handicap ${me.hc} · Profile saved on this phone`;
  }

  const grid = el("profilePickGrid");
  grid.innerHTML = getActivePlayers()
    .map((p) => {
      const isMe = me && me.id === p.id;
      return `<button type="button" class="profile-btn ${isMe ? "me" : ""}" data-pick-me="${p.id}">
        ${isMe ? "✅ " : ""}${escapeHtml(p.name)}
        <small>HC ${p.hc}</small>
      </button>`;
    })
    .join("");

  grid.querySelectorAll("[data-pick-me]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = state.players.find((x) => x.id === btn.dataset.pickMe);
      if (!p) return;
      saveProfile({ id: p.id, name: p.name, hc: p.hc });
      showProfilePicker = false;
      renderAll();
      showToast(`⛳ Profile saved as ${p.name} (HC ${p.hc})!`);
    });
  });
}

function adjustPlayerScore(playerId, delta) {
  const p = state.players.find((x) => x.id === playerId);
  if (!p) return;
  const h = DEFAULT_HOLES[state.activeHole - 1];
  const isPointsOnly = state.formatId === "wolf" || state.formatId === "bingo_bango_bongo";
  const cur = Number(p.scores[h.hole] || 0);
  if (cur === 0 && delta > 0) {
    p.scores[h.hole] = isPointsOnly ? 1 : h.par;
  } else {
    const next = Math.max(0, Math.min(20, cur + delta));
    if (next === 0) delete p.scores[h.hole];
    else p.scores[h.hole] = next;
  }
  saveState();
  renderAll();
}

function renderPlayerScorer() {
  const fmt = getFormat(state.formatId);
  const h = DEFAULT_HOLES[state.activeHole - 1];
  const me = getMyPlayer() || getActivePlayers()[0];
  const isPointsOnly = state.formatId === "wolf" || state.formatId === "bingo_bango_bongo";

  el("plyClubTitle").textContent = state.clubName || "Social Golf Club";
  el("plyFormatBadge").textContent = fmt.badge;
  el("plyFormatName").textContent = `${fmt.name} · ${state.holesCount} Holes`;
  el("plyFormatRule").textContent = fmt.shortRule;
  el("plyWorstBox").style.display = state.formatId === "worst_ball_ambrose" ? "flex" : "none";

  el("bigHoleTitle").textContent = `Hole ${h.hole} · Par ${h.par}`;
  const shots = me ? strokesOnHole(me.hc, h.si) : 0;
  el("bigHoleSub").textContent = isPointsOnly
    ? `SI ${h.si} · Enter ${fmt.name.split(" ")[0]} points won`
    : `SI ${h.si} · ${me ? `${me.name} gets ${shots} shot${shots === 1 ? "" : "s"}` : ""}`;

  // Compact hole pills
  const strip = el("plyHoleStrip");
  strip.innerHTML = "";
  for (let i = 1; i <= state.holesCount; i++) {
    const hi = DEFAULT_HOLES[i - 1];
    const done = me && Number(me.scores?.[i]) > 0;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "hole-pill" + (i === state.activeHole ? " active" : "");
    b.innerHTML = `<span>H${i}${done ? "✓" : ""}</span><small>P${hi.par}</small>`;
    b.addEventListener("click", () => {
      state.activeHole = i;
      saveState();
      renderAll();
    });
    strip.appendChild(b);
  }

  const val = me ? Number(me.scores?.[h.hole] || 0) : 0;
  el("bigScoreVal").textContent = val > 0 ? String(val) : "–";
  el("bigPlayerPrompt").textContent = me
    ? (isPointsOnly ? `Tap + / − for ${me.name}'s points on Hole ${h.hole}` : `Tap + to start at Par ${h.par} for ${me.name}`)
    : "Pick your name above to start scoring!";

  if (me && val > 0 && !isPointsOnly) {
    const pts = calcStablefordHole(val, h.par, me.hc, h.si);
    const diff = val - h.par;
    const word = diff <= -2 ? "🦅 Eagle!" : diff === -1 ? "🐦 Birdie!" : diff === 0 ? "⛳ Par" : diff === 1 ? "Bogey" : `+${diff}`;
    el("bigHoleResult").textContent = `${word} · ${pts} Stableford pt${pts === 1 ? "" : "s"}`;
  } else if (me && val > 0 && isPointsOnly) {
    el("bigHoleResult").textContent = `⭐ ${val} pt${val === 1 ? "" : "s"} logged`;
  } else {
    el("bigHoleResult").textContent = "";
  }

  // My running stats
  const { rows } = computeLeaderboard(state.formatId, getActivePlayers(), state.holesCount);
  const myRow = me ? rows.find((r) => r.id === me.id) : null;
  el("myThruVal").textContent = `${myRow ? myRow.holesPlayed : 0} / ${state.holesCount}`;
  el("myGrossVal").textContent = String(myRow ? myRow.grossTotal : 0);
  el("myMetricLbl").textContent = fmt.scoreLabel;
  el("myMetricVal").textContent = String(myRow ? myRow.metric : 0);

  // Optional 4-ball group scorer
  const box = el("plyGroupScoreBox");
  box.style.display = showGroupScorer ? "block" : "none";
  el("toggleGroupScoreBtn").textContent = showGroupScorer ? "▲ Hide 4-Ball Group Scorer" : "👥 Score Mates in My 4-Ball (Optional)";
  if (showGroupScorer) {
    renderScoreRowsInto(el("plyGroupList"));
  }
}

function renderScoreRowsInto(container) {
  const h = DEFAULT_HOLES[state.activeHole - 1];
  const isPointsOnly = state.formatId === "wolf" || state.formatId === "bingo_bango_bongo";
  container.innerHTML = "";

  getActivePlayers().forEach((p) => {
    const val = Number(p.scores[h.hole] || 0);
    const shots = strokesOnHole(p.hc, h.si);
    const pts = !isPointsOnly && val > 0 ? calcStablefordHole(val, h.par, p.hc, h.si) : null;
    const row = document.createElement("div");
    row.className = "score-row";
    row.innerHTML = `
      <div class="score-name">
        <strong>${escapeHtml(p.name)}</strong>
        <small>HC ${p.hc}${!isPointsOnly ? ` · +${shots} shot${shots === 1 ? "" : "s"}` : ""}${pts !== null ? ` · <b>${pts} pts</b>` : ""}</small>
      </div>
      <div class="stepper">
        <button class="step-btn" data-act="minus" type="button">−</button>
        <span class="step-val">${val > 0 ? val : "–"}</span>
        <button class="step-btn" data-act="plus" type="button">+</button>
      </div>
    `;
    row.querySelector('[data-act="minus"]').addEventListener("click", () => adjustPlayerScore(p.id, -1));
    row.querySelector('[data-act="plus"]').addEventListener("click", () => adjustPlayerScore(p.id, +1));
    container.appendChild(row);
  });
}

function renderLeaderboardInto(tbodyEl, skinsNoteEl) {
  const { format, rows, skinsRes } = computeLeaderboard(state.formatId, getActivePlayers(), state.holesCount);
  tbodyEl.innerHTML = rows
    .map((r, idx) => {
      const rank = r.holesPlayed === 0 ? "–" : idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : idx + 1;
      const hioTag = r.hioCancelled > 0 ? ` <span class="tag-skull">💀×${r.hioCancelled}</span>` : "";
      return `
        <tr>
          <td class="rank-col">${rank}</td>
          <td><strong>${escapeHtml(r.name)}</strong>${hioTag}<br><small style="color:#94a3b8;">HC ${r.hc} · Thru ${r.holesPlayed}</small></td>
          <td class="num-col">${r.holesPlayed > 0 ? r.grossTotal : "–"}</td>
          <td class="num-col"><strong>${r.holesPlayed > 0 ? `${r.metric} ${format.scoreLabel}` : "–"}</strong></td>
        </tr>
      `;
    })
    .join("");

  if (skinsRes && skinsRes.remainingCarryover > 0) {
    skinsNoteEl.textContent = `🔥 Live Skins Carryover Pot: ${skinsRes.remainingCarryover} unclaimed skin(s) rolling into the next hole!`;
    skinsNoteEl.style.display = "block";
  } else {
    skinsNoteEl.style.display = "none";
  }
}

function renderOrganiserDesk() {
  el("clubNameInput").value = state.clubName;
  el("entryFeeInput").value = state.entryFee;
  el("holesSelect").value = String(state.holesCount);
  el("ntpInput").value = state.ntpWinner || "";
  el("ldInput").value = state.ldWinner || "";

  const sel = el("formatSelect");
  sel.innerHTML = FORMATS.map(
    (f) => `<option value="${f.id}" ${f.id === state.formatId ? "selected" : ""}>${f.name} [${f.badge}]</option>`
  ).join("");
  const fmt = getFormat(state.formatId);
  el("formatBadge").textContent = fmt.badge;
  el("formatRule").textContent = fmt.shortRule;
  el("formatTip").textContent = "💡 Captain's Tip: " + fmt.captainTip;
  el("worstBallBox").style.display = state.formatId === "worst_ball_ambrose" ? "flex" : "none";

  // Hole strip for organiser scorecard
  const strip = el("holeStrip");
  strip.innerHTML = "";
  for (let i = 1; i <= state.holesCount; i++) {
    const h = DEFAULT_HOLES[i - 1];
    const b = document.createElement("button");
    b.type = "button";
    b.className = "hole-pill" + (i === state.activeHole ? " active" : "");
    b.innerHTML = `<span>H${i}</span><small>P${h.par}</small>`;
    b.addEventListener("click", () => {
      state.activeHole = i;
      saveState();
      renderAll();
    });
    strip.appendChild(b);
  }
  const h = DEFAULT_HOLES[state.activeHole - 1];
  const isPointsOnly = state.formatId === "wolf" || state.formatId === "bingo_bango_bongo";
  el("activeHoleTitle").textContent = `4. Organiser Scorecard · Hole ${h.hole} · Par ${h.par} (SI ${h.si})`;
  el("entryHint").textContent = isPointsOnly
    ? `Enter ${fmt.name.split(" ")[0]} points won on Hole ${h.hole}:`
    : `Tap + to start at Par ${h.par} for each player/team:`;
  renderScoreRowsInto(el("scoreEntryList"));

  // Kitty & Roster
  const activePlayers = getActivePlayers();
  const kitty = calcKittyPayouts(activePlayers, state.entryFee);
  el("kittySummary").innerHTML = `
    <div class="kitty-grid">
      <div class="k-pill"><span>Total Kitty</span><strong>$${kitty.totalKitty}</strong><small>${kitty.paidCount}/${activePlayers.length} playing paid</small></div>
      <div class="k-pill"><span>🥇 1st (50%)</span><strong>$${kitty.first}</strong></div>
      <div class="k-pill"><span>🥈 2nd (25%)</span><strong>$${kitty.second}</strong></div>
      <div class="k-pill"><span>🥉 3rd / 🎯 Nov</span><strong>$${kitty.third} / $${kitty.novelties}</strong></div>
    </div>
  `;

  const list = el("rosterList");
  list.innerHTML = state.players
    .map(
      (p) => `
      <div class="roster-row" style="opacity:${p.playing === false ? 0.5 : 1};">
        <div>
          <strong>${escapeHtml(p.name)}</strong>
          <small>HC ${p.hc}${p.playing === false ? " · Sitting out today" : ""}</small>
        </div>
        <div class="roster-actions">
          <button class="pill-btn ${p.playing !== false ? "paid" : ""}" data-play="${p.id}" title="Toggle playing today">${p.playing !== false ? "⛳ In" : "Out"}</button>
          <button class="pill-btn ${p.paid ? "paid" : ""}" data-paid="${p.id}">${p.paid ? "✅ Paid" : "💵 Unpaid"}</button>
          <button class="pill-btn danger" data-del="${p.id}">✕</button>
        </div>
      </div>
    `
    )
    .join("");

  list.querySelectorAll("[data-play]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = state.players.find((x) => x.id === btn.dataset.play);
      if (p) p.playing = p.playing === false ? true : false;
      saveState();
      renderAll();
    });
  });

  list.querySelectorAll("[data-paid]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = state.players.find((x) => x.id === btn.dataset.paid);
      if (p) p.paid = !p.paid;
      saveState();
      renderAll();
    });
  });

  list.querySelectorAll("[data-del]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.players = state.players.filter((x) => x.id !== btn.dataset.del);
      saveState();
      renderAll();
    });
  });
}

function renderAll() {
  renderModeTabs();
  renderPlayerProfile();
  renderPlayerScorer();
  renderLeaderboardInto(el("plyLbBody"), el("plySkinsNote"));
  renderOrganiserDesk();
  renderLeaderboardInto(el("lbBody"), el("skinsCarryNote"));
}

function importRosterList(rawText, replace = false) {
  const parsed = parseRosterText(rawText);
  if (parsed.length === 0) {
    showToast("No valid names found — try one per line like: Dazza, 18");
    return;
  }
  const now = Date.now();
  const mapped = parsed.map((item, idx) => ({
    id: `p_imp_${now}_${idx}`,
    name: item.name,
    hc: item.hc,
    paid: false,
    playing: true,
    scores: {},
    hioCancelled: 0,
  }));
  if (replace) {
    state.players = mapped;
  } else {
    const existingNames = new Set(state.players.map((p) => p.name.toLowerCase()));
    mapped.forEach((m) => {
      if (!existingNames.has(m.name.toLowerCase())) {
        state.players.push(m);
        existingNames.add(m.name.toLowerCase());
      }
    });
  }
  saveState();
  el("pasteRosterInput").value = "";
  el("pasteRosterBox").style.display = "none";
  renderAll();
  showToast(`✅ Imported ${parsed.length} player${parsed.length === 1 ? "" : "s"} into Club Database!`);
}

function buildCurrentInvite() {
  const active = getActivePlayers();
  const code = encodeGameInvite({
    clubName: state.clubName,
    formatId: state.formatId,
    holesCount: state.holesCount,
    entryFee: state.entryFee,
    players: active,
  });
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  const url = `${baseUrl}?game=${code}`;
  const text = buildPlayerInviteMessage(state.clubName, state.formatId, state.holesCount, state.entryFee, url);
  return { url, text };
}

function triggerCancelHio() {
  const me = getMyPlayer() || getActivePlayers()[0];
  if (!me) return;
  me.hioCancelled = (me.hioCancelled || 0) + 1;
  saveState();
  renderAll();
  showToast(`💀 Hole-in-One CANCELLED for ${me.name}! Play the worst ball out of the scrub!`);
}

function bindEvents() {
  // 2-Mode Switcher
  el("modePlayerBtn").addEventListener("click", () => setMode("player"));
  el("modeOrgBtn").addEventListener("click", () => setMode("organiser"));

  // Guide toggle
  el("toggleGuideBtn").addEventListener("click", () => {
    const card = el("guideCard");
    card.style.display = card.style.display === "none" ? "block" : "none";
  });
  el("closeGuideBtn").addEventListener("click", () => { el("guideCard").style.display = "none"; });
  el("tabPlyBtn").addEventListener("click", () => {
    el("tabPlyBtn").classList.add("active");
    el("tabOrgBtn").classList.remove("active");
    el("guidePly").style.display = "block";
    el("guideOrg").style.display = "none";
  });
  el("tabOrgBtn").addEventListener("click", () => {
    el("tabOrgBtn").classList.add("active");
    el("tabPlyBtn").classList.remove("active");
    el("guideOrg").style.display = "block";
    el("guidePly").style.display = "none";
  });

  // Player Profile Quick Self-Add & Switch
  el("quickSelfForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = el("quickSelfName").value.trim();
    const hc = Math.max(0, Math.min(45, Number(el("quickSelfHc").value) || 18));
    if (!name) return;
    let existing = state.players.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (!existing) {
      existing = { id: "p_" + Date.now(), name, hc, paid: true, playing: true, scores: {}, hioCancelled: 0 };
      state.players.unshift(existing);
    } else {
      existing.hc = hc;
      existing.playing = true;
    }
    saveProfile({ id: existing.id, name: existing.name, hc: existing.hc });
    showProfilePicker = false;
    el("quickSelfName").value = "";
    saveState();
    renderAll();
    showToast(`⛳ Profile saved for ${existing.name} (HC ${existing.hc})!`);
  });

  el("switchProfileBtn").addEventListener("click", () => {
    showProfilePicker = !showProfilePicker;
    renderPlayerProfile();
  });

  // Giant 1-Handed Hole Scorer controls
  el("prevHoleBtn").addEventListener("click", () => {
    state.activeHole = state.activeHole > 1 ? state.activeHole - 1 : state.holesCount;
    saveState();
    renderAll();
  });
  el("nextHoleBtn").addEventListener("click", () => {
    state.activeHole = state.activeHole < state.holesCount ? state.activeHole + 1 : 1;
    saveState();
    renderAll();
  });
  el("bigMinusBtn").addEventListener("click", () => {
    const me = getMyPlayer() || getActivePlayers()[0];
    if (me) adjustPlayerScore(me.id, -1);
  });
  el("bigPlusBtn").addEventListener("click", () => {
    const me = getMyPlayer() || getActivePlayers()[0];
    if (me) adjustPlayerScore(me.id, +1);
  });
  el("toggleGroupScoreBtn").addEventListener("click", () => {
    showGroupScorer = !showGroupScorer;
    renderPlayerScorer();
  });
  el("plyHioCancelBtn").addEventListener("click", triggerCancelHio);
  el("hioCancelBtn").addEventListener("click", triggerCancelHio);

  // Organiser Comp Controls
  el("clubNameInput").addEventListener("input", (e) => { state.clubName = e.target.value; saveState(); });
  el("formatSelect").addEventListener("change", (e) => { state.formatId = e.target.value; saveState(); renderAll(); });
  el("holesSelect").addEventListener("change", (e) => {
    state.holesCount = Number(e.target.value);
    if (state.activeHole > state.holesCount) state.activeHole = 1;
    saveState();
    renderAll();
  });
  el("entryFeeInput").addEventListener("input", (e) => {
    state.entryFee = Math.max(0, Number(e.target.value) || 0);
    saveState();
    renderOrganiserDesk();
  });
  el("ntpInput").addEventListener("input", (e) => { state.ntpWinner = e.target.value; saveState(); });
  el("ldInput").addEventListener("input", (e) => { state.ldWinner = e.target.value; saveState(); });

  // CSV Upload / Paste / Export
  el("togglePasteRosterBtn").addEventListener("click", () => {
    const b = el("pasteRosterBox");
    b.style.display = b.style.display === "none" ? "block" : "none";
  });
  el("importMergeBtn").addEventListener("click", () => importRosterList(el("pasteRosterInput").value, false));
  el("importReplaceBtn").addEventListener("click", () => importRosterList(el("pasteRosterInput").value, true));
  el("csvFileInput").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const replace = state.players.length <= 4 || confirm("Replace current roster with this CSV? (Cancel to merge/add instead)");
    importRosterList(text, replace);
    e.target.value = "";
  });
  el("exportCsvBtn").addEventListener("click", () => {
    const csv = exportRosterCsv(state.players);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(state.clubName || "club").toLowerCase().replace(/[^a-z0-9]+/g, "_")}_roster.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("⬇ Exported Club Roster & updated handicaps (.CSV)!");
  });

  // Add single player
  el("addPlayerForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = el("newPlayerName").value.trim();
    const hc = Math.max(0, Math.min(45, Number(el("newPlayerHc").value) || 0));
    if (!name) return;
    state.players.push({ id: "p_" + Date.now(), name, hc, paid: false, playing: true, scores: {}, hioCancelled: 0 });
    el("newPlayerName").value = "";
    saveState();
    renderAll();
    showToast(`Added ${name} (HC ${hc})`);
  });

  // Ambrose Team HC Calculator
  el("ambroseCalcBtn").addEventListener("click", () => {
    const raw = prompt("Enter player handicaps separated by commas (e.g. 12, 18, 22, 28):");
    if (!raw) return;
    const nums = raw.split(/[,\s]+/).map(Number).filter((n) => !Number.isNaN(n) && n >= 0);
    if (nums.length < 2) { showToast("Enter at least 2 handicaps!"); return; }
    const teamHc = calcAmbroseTeamHandicap(nums);
    showToast(`🤝 ${nums.length}-Player Ambrose Team HC = ${teamHc}`);
  });

  // Auto-Adjust Rolling Social HCs
  el("autoHcBtn").addEventListener("click", () => {
    const { rows } = computeLeaderboard("stableford", getActivePlayers(), state.holesCount);
    let changed = 0;
    rows.forEach((r) => {
      if (r.holesPlayed < 9) return;
      const p = state.players.find((x) => x.id === r.id);
      if (!p) return;
      const next = calcNextSocialHandicap(p.hc, r.metric, r.holesPlayed);
      if (next !== p.hc) { p.hc = next; changed += 1; }
    });
    saveState();
    renderAll();
    showToast(changed > 0 ? `📉 Updated ${changed} rolling social handicap(s)!` : "Handicaps checked (need 9+ holes played).");
  });

  // 1-Tap Magic Player Invite Link
  el("shareInviteBtn").addEventListener("click", async () => {
    const { text, url } = buildCurrentInvite();
    el("invitePreview").textContent = text;
    el("invitePreview").style.display = "block";
    try {
      if (navigator.share) {
        await navigator.share({ title: `⛳ ${state.clubName}`, text, url });
        showToast("📤 Invite sent to group chat!");
        return;
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast("📋 Magic Game & Profile Invite copied — paste into WhatsApp!");
    } catch {
      showToast("Invite ready below — copy & paste into WhatsApp!");
    }
  });
  el("copyInviteBtn").addEventListener("click", async () => {
    const { text } = buildCurrentInvite();
    el("invitePreview").textContent = text;
    el("invitePreview").style.display = "block";
    try {
      await navigator.clipboard.writeText(text);
      showToast("📋 Magic Invite copied — paste straight into WhatsApp!");
    } catch {
      showToast("Invite ready below — long-press to copy!");
    }
  });

  // 19th Hole Pub Presentation Card
  el("copyPubBtn").addEventListener("click", async () => {
    const active = getActivePlayers();
    const { rows } = computeLeaderboard(state.formatId, active, state.holesCount);
    const kitty = calcKittyPayouts(active, state.entryFee);
    const txt = buildPubPresentationText(state.clubName, state.formatId, rows, kitty, {
      ntp: state.ntpWinner,
      ld: state.ldWinner,
    });
    el("pubPreview").textContent = txt;
    el("pubPreview").style.display = "block";
    try {
      await navigator.clipboard.writeText(txt);
      showToast("🍻 Copied Pub Presentation Card — paste straight into WhatsApp!");
    } catch {
      showToast("🍻 Pub Card ready below — long-press to copy!");
    }
  });

  // New Round
  el("clearScoresBtn").addEventListener("click", () => {
    if (!confirm("Clear all hole scores for a fresh round? (Keeps your club roster & handicaps)")) return;
    state.players.forEach((p) => { p.scores = {}; p.hioCancelled = 0; });
    state.activeHole = 1;
    saveState();
    renderAll();
    showToast("🏌️ Fresh scorecard ready!");
  });

  // Road-Test Feedback
  let selectedRating = "🔥 Love It!";
  document.querySelectorAll(".fb-rate").forEach((b) => {
    b.addEventListener("click", () => {
      selectedRating = b.dataset.rate || "🔥 Love It!";
      document.querySelectorAll(".fb-rate").forEach((x) => {
        x.style.borderColor = x === b ? "#f59e0b" : "";
        x.style.color = x === b ? "#fde68a" : "";
      });
    });
  });

  function buildFeedbackText() {
    const note = (el("fbNoteInput").value || "").trim() || "(No extra notes)";
    const fmt = getFormat(state.formatId).name;
    return `⛳ Social Golf Captain v3 Feedback\nRating: ${selectedRating}\nMode: ${state.mode}\nClub: ${state.clubName}\nFormat: ${fmt} (${state.holesCount} holes)\nNotes: ${note}`;
  }

  el("btnShareFeedback").addEventListener("click", async () => {
    const text = buildFeedbackText();
    try {
      if (navigator.share) {
        await navigator.share({ title: "⛳ Social Golf Captain Feedback", text });
        showToast("✅ Feedback shared — legend!");
        return;
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast("📋 Feedback copied — paste straight into SMS or WhatsApp!");
    } catch {
      showToast("Copy your notes above and text them back!");
    }
  });

  el("btnCopyFeedback").addEventListener("click", async () => {
    const text = buildFeedbackText();
    try {
      await navigator.clipboard.writeText(text);
      showToast("📋 Feedback copied — paste into SMS or WhatsApp!");
    } catch {
      showToast("Could not auto-copy — select and copy your note!");
    }
  });
}

function showToast(msg) {
  const t = el("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(showToast._tid);
  showToast._tid = setTimeout(() => t.classList.remove("show"), 3200);
}

const loadedFromInvite = applyIncomingGameLink();
bindEvents();
renderAll();
if (loadedFromInvite) {
  showToast(`⛳ Loaded ${state.clubName} (${getFormat(state.formatId).name})!`);
}

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
