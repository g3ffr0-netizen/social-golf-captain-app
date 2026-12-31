import {
  FORMATS,
  DEFAULT_HOLES,
  getFormat,
  computeLeaderboard,
  calcKittyPayouts,
  calcNextSocialHandicap,
  calcAmbroseTeamHandicap,
  buildPubPresentationText,
} from "./engine.js";

const STORAGE_KEY = "social_golf_captain_v1";

const DEFAULT_STATE = {
  clubName: "Sunday Social Golf Club",
  formatId: "worst_ball_ambrose",
  holesCount: 18,
  entryFee: 15,
  activeHole: 1,
  ntpWinner: "",
  ldWinner: "",
  players: [
    { id: "p1", name: "Team A (Dave & Baz)", hc: 11, paid: true, scores: { 1: 5, 2: 6, 3: 4 }, bonusPts: 0, hioCancelled: 1 },
    { id: "p2", name: "Team B (Mick & Trev)", hc: 14, paid: true, scores: { 1: 6, 2: 5, 3: 4 }, bonusPts: 0, hioCancelled: 0 },
    { id: "p3", name: "Team C (Shazza & Kel)", hc: 16, paid: true, scores: { 1: 5, 2: 5, 3: 5 }, bonusPts: 0, hioCancelled: 0 },
    { id: "p4", name: "Team D (Gaz & Robbo)", hc: 18, paid: false, scores: { 1: 7, 2: 6, 3: 4 }, bonusPts: 0, hioCancelled: 0 },
  ],
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return { ...structuredClone(DEFAULT_STATE), ...parsed };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

let state = loadState();
function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

function el(id) {
  return document.getElementById(id);
}

function renderFormats() {
  const sel = el("formatSelect");
  sel.innerHTML = FORMATS.map(
    (f) => `<option value="${f.id}" ${f.id === state.formatId ? "selected" : ""}>[${f.badge}] ${f.name}</option>`
  ).join("");

  const fmt = getFormat(state.formatId);
  el("formatBadge").textContent = fmt.badge;
  el("formatRule").textContent = fmt.shortRule;
  el("formatTip").textContent = `Captain's Tip: ${fmt.captainTip}`;

  const worstBox = el("worstBallBox");
  worstBox.style.display = state.formatId === "worst_ball_ambrose" ? "flex" : "none";
}

function renderHoleSelector() {
  const strip = el("holeStrip");
  const holes = DEFAULT_HOLES.slice(0, state.holesCount);
  strip.innerHTML = holes
    .map(
      (h) =>
        `<button class="hole-pill ${h.hole === state.activeHole ? "active" : ""}" data-hole="${h.hole}">` +
        `H${h.hole}<small>P${h.par}</small></button>`
    )
    .join("");
  strip.querySelectorAll(".hole-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeHole = Number(btn.dataset.hole);
      saveState();
      renderAll();
    });
  });
}

function renderScoreEntry() {
  const h = DEFAULT_HOLES[state.activeHole - 1];
  const fmt = getFormat(state.formatId);
  el("activeHoleTitle").textContent = `Hole ${h.hole} · Par ${h.par} · SI ${h.si}`;

  const isDirectPts = state.formatId === "wolf" || state.formatId === "bingo_bango_bongo";
  el("entryHint").textContent = isDirectPts
    ? `Enter ${fmt.name} points won on Hole ${h.hole}:`
    : `Tap +/- to enter ${fmt.teamMode ? "team" : "gross"} strokes on Hole ${h.hole}:`;

  const container = el("scoreEntryList");
  container.innerHTML = state.players
    .map((p) => {
      const cur = Number(p.scores?.[h.hole]) || 0;
      const defaultVal = isDirectPts ? 1 : h.par;
      return `
        <div class="score-row">
          <div class="score-name">
            <strong>${escapeHtml(p.name)}</strong>
            <small>HC ${p.hc}${p.paid ? " · ✅ Paid" : " · ⏳ Unpaid"}</small>
          </div>
          <div class="stepper">
            <button class="step-btn" data-act="dec" data-pid="${p.id}">−</button>
            <span class="step-val">${cur > 0 ? cur : "—"}</span>
            <button class="step-btn" data-act="inc" data-pid="${p.id}" data-def="${defaultVal}">+</button>
          </div>
        </div>
      `;
    })
    .join("");

  container.querySelectorAll(".step-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = state.players.find((x) => x.id === btn.dataset.pid);
      if (!p) return;
      if (!p.scores) p.scores = {};
      const cur = Number(p.scores[h.hole]) || 0;
      if (btn.dataset.act === "inc") {
        p.scores[h.hole] = cur === 0 ? Number(btn.dataset.def) : cur + 1;
      } else {
        p.scores[h.hole] = Math.max(0, cur - 1);
      }
      saveState();
      renderAll();
    });
  });
}

function renderLeaderboard() {
  const { format, rows, skinsRes } = computeLeaderboard(state.formatId, state.players, state.holesCount);
  const tbody = el("lbBody");
  tbody.innerHTML = rows
    .map((r, i) => {
      const rank = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}`;
      const hioTag = state.formatId === "worst_ball_ambrose" && r.hioCancelled > 0 ? ` <span class="tag-skull">💀${r.hioCancelled}</span>` : "";
      return `
        <tr>
          <td class="rank-col">${rank}</td>
          <td><strong>${escapeHtml(r.name)}</strong>${hioTag}<br><small>HC ${r.hc} · ${r.holesPlayed}H played</small></td>
          <td class="num-col">${r.grossTotal || "—"}</td>
          <td class="num-col"><strong>${r.holesPlayed ? r.metric : "—"}</strong> <small>${format.scoreLabel}</small></td>
        </tr>
      `;
    })
    .join("");

  const skinsNote = el("skinsCarryNote");
  if (skinsRes) {
    skinsNote.style.display = "block";
    skinsNote.textContent =
      skinsRes.remainingCarryover > 0
        ? `🎰 Active Carryover: ${skinsRes.remainingCarryover} skin(s) still on the table!`
        : "🎰 All played skins claimed!";
  } else {
    skinsNote.style.display = "none";
  }
}

function renderRosterAndKitty() {
  const kitty = calcKittyPayouts(state.players, state.entryFee);
  el("kittySummary").innerHTML = `
    <div class="kitty-grid">
      <div class="k-pill"><span>Total Kitty</span><strong>$${kitty.totalKitty}</strong><small>${kitty.paidCount}/${state.players.length} paid</small></div>
      <div class="k-pill"><span>🥇 1st (50%)</span><strong>$${kitty.first}</strong></div>
      <div class="k-pill"><span>🥈 2nd (25%)</span><strong>$${kitty.second}</strong></div>
      <div class="k-pill"><span>🥉 3rd / 🎯 Nov</span><strong>$${kitty.third} / $${kitty.novelties}</strong></div>
    </div>
  `;

  const list = el("rosterList");
  list.innerHTML = state.players
    .map(
      (p) => `
      <div class="roster-row">
        <div>
          <strong>${escapeHtml(p.name)}</strong>
          <small>HC ${p.hc}</small>
        </div>
        <div class="roster-actions">
          <button class="pill-btn ${p.paid ? "paid" : ""}" data-paid="${p.id}">${p.paid ? "✅ Paid" : "💵 Unpaid"}</button>
          <button class="pill-btn danger" data-del="${p.id}">✕</button>
        </div>
      </div>
    `
    )
    .join("");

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

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function renderAll() {
  el("clubNameInput").value = state.clubName;
  el("entryFeeInput").value = state.entryFee;
  el("holesSelect").value = String(state.holesCount);
  el("ntpInput").value = state.ntpWinner || "";
  el("ldInput").value = state.ldWinner || "";

  renderFormats();
  renderHoleSelector();
  renderScoreEntry();
  renderLeaderboard();
  renderRosterAndKitty();
}

function bindEvents() {
  el("toggleGuideBtn").addEventListener("click", () => {
    const p = el("guidePanel");
    const open = p.style.display === "none";
    p.style.display = open ? "block" : "none";
    el("toggleGuideBtn").textContent = open ? "Hide Guide" : "Show Guide";
  });
  el("tabOrgBtn").addEventListener("click", () => {
    el("tabOrgBtn").classList.add("active");
    el("tabPlyBtn").classList.remove("active");
    el("guideOrg").style.display = "block";
    el("guidePly").style.display = "none";
  });
  el("tabPlyBtn").addEventListener("click", () => {
    el("tabPlyBtn").classList.add("active");
    el("tabOrgBtn").classList.remove("active");
    el("guidePly").style.display = "block";
    el("guideOrg").style.display = "none";
  });

  el("clubNameInput").addEventListener("input", (e) => {
    state.clubName = e.target.value;
    saveState();
  });
  el("formatSelect").addEventListener("change", (e) => {
    state.formatId = e.target.value;
    saveState();
    renderAll();
  });
  el("holesSelect").addEventListener("change", (e) => {
    state.holesCount = Number(e.target.value);
    if (state.activeHole > state.holesCount) state.activeHole = 1;
    saveState();
    renderAll();
  });
  el("entryFeeInput").addEventListener("input", (e) => {
    state.entryFee = Math.max(0, Number(e.target.value) || 0);
    saveState();
    renderRosterAndKitty();
  });
  el("ntpInput").addEventListener("input", (e) => {
    state.ntpWinner = e.target.value;
    saveState();
  });
  el("ldInput").addEventListener("input", (e) => {
    state.ldWinner = e.target.value;
    saveState();
  });

  el("addPlayerForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = el("newPlayerName").value.trim();
    const hc = Math.max(0, Math.min(45, Number(el("newPlayerHc").value) || 18));
    if (!name) return;
    state.players.push({
      id: "p_" + Date.now(),
      name,
      hc,
      paid: false,
      scores: {},
      bonusPts: 0,
      hioCancelled: 0,
    });
    el("newPlayerName").value = "";
    saveState();
    renderAll();
  });

  el("hioCancelBtn").addEventListener("click", () => {
    if (state.players.length === 0) return;
    state.players[0].hioCancelled = (Number(state.players[0].hioCancelled) || 0) + 1;
    saveState();
    renderAll();
    showToast("💀 Hole-in-One CANCELLED! Back to the scrub for the worst ball!");
  });

  el("ambroseCalcBtn").addEventListener("click", () => {
    const raw = prompt("Enter individual handicaps separated by commas (e.g. 12, 18, 22, 28):", "12, 18, 22, 28");
    if (!raw) return;
    const nums = raw.split(",").map((x) => Number(x.trim())).filter((n) => !Number.isNaN(n));
    const teamHc = calcAmbroseTeamHandicap(nums);
    showToast(`🤝 ${nums.length}-Player Ambrose Team HC = ${teamHc}`);
  });

  el("autoHcBtn").addEventListener("click", () => {
    const { rows } = computeLeaderboard("stableford", state.players, state.holesCount);
    let changed = 0;
    rows.forEach((r) => {
      if (r.holesPlayed >= 9) {
        const p = state.players.find((x) => x.id === r.id);
        if (p) {
          const next = calcNextSocialHandicap(p.hc, r.metric, r.holesPlayed);
          if (next !== p.hc) {
            p.hc = next;
            changed += 1;
          }
        }
      }
    });
    saveState();
    renderAll();
    showToast(changed > 0 ? `📉 Updated ${changed} rolling social handicap(s)!` : "Handicaps checked (need 9+ holes played).");
  });

  el("copyPubBtn").addEventListener("click", async () => {
    const { rows } = computeLeaderboard(state.formatId, state.players, state.holesCount);
    const kitty = calcKittyPayouts(state.players, state.entryFee);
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

  el("clearScoresBtn").addEventListener("click", () => {
    if (!confirm("Clear all hole scores for a fresh round? (Keeps your player roster & handicaps)")) return;
    state.players.forEach((p) => {
      p.scores = {};
      p.hioCancelled = 0;
    });
    state.activeHole = 1;
    saveState();
    renderAll();
    showToast("🏌️ Fresh scorecard ready!");
  });

  // Road-Test Feedback & Club Ideas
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
    const fmt = FORMATS.find((f) => f.id === state.formatId)?.name || state.formatId;
    return `⛳ Social Golf Captain Feedback\nRating: ${selectedRating}\nClub: ${state.clubName}\nFormat tried: ${fmt} (${state.holesCount} holes)\nNotes: ${note}`;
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

bindEvents();
renderAll();
