// Receipts · Color Commentary. v2.4.1 · Dec 23, 2026 · CURRENT
// Search everything said on the show, open the moment in a lightbox editor, trim it, save it as an MP4, build reels.
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);

  const PRESETS = ["on record", "guarantee", "mark my words", "bust", "overrated", "trash", "never", "lock it in", "i'm telling you", "calling it"];
  const REELS = {
    scoot: {
      name: "Scoot receipts",
      bites: [
        { id: "R7eawBtaGCw", start: 236, end: 246 },
        { id: "1gRmwwtL37I", start: 2966, end: 2984 },
        { id: "A160-IYVQzI", start: 133, end: 152 },
        { id: "A160-IYVQzI", start: 2592, end: 2617 },
        { id: "EoxyhfvFe6A", start: 3182, end: 3215 },
        { id: "EoxyhfvFe6A", start: 3328, end: 3339 },
        { id: "oo4JY9qjCbc", start: 1141, end: 1151 },
        { id: "u1orzaXQx3U", start: 2864, end: 2874 },
        { id: "3wmFlQ7NQSA", start: 488, end: 519 },
        { id: "3wmFlQ7NQSA", start: 599, end: 613 },
        { id: "iXutog3T5zo", start: 1320, end: 1348 },
        { id: "FMAyACAHWqc", start: 2810, end: 2818 },
        { id: "XUAMMrGY4Y8", start: 3310, end: 3335 },
      ],
    },
  };

  const state = {
    mode: "receipts",
    videos: [],
    byId: new Map(),
    terms: [],
    hits: [],
    episodes: [],
    sort: "new",
    shown: 50,
    yt: [],
    reel: load("receipts.reel", []),
    queue: null,
    qi: 0,
    item: null,
    clipIn: null,
    clipOut: null,
    winA: 0,
    winB: 120,
    txEls: new Map(),
    txOn: null,
  };

  // ---------- helpers ----------
  function load(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  // The host is Kris. Auto-captions write "Chris" for him about 95% of the time. Real Chrises (Paul, Bosh, ...) stay.
  const CHRISES = "Paul|Paul's|Pauls|Bosch|Bosh|Weber|Webber|Haynes|McGawan|Leak|Dunn|Finch|Jackson|Mullen|Mullin|Winky|Pan|Jones|Peterson|Patrick|Miles|Dudley|Rogers|Middleton|Melo|Herron|Childs|Boucher|Godwin|Evans|Brown|Cole|Johnson|Wood|Long|Duarte|Carrabba";
  const KRIS_RE = new RegExp("\\bChris(?=([’']s)?\\b)(?!\\s+(?:" + CHRISES + ")\\b)", "g");
  function fixKris(t) { return t.replace(KRIS_RE, "Kris"); }
  function norm(s) { return s.toLowerCase().replace(/\bchris\b/g, "kris").replace(/[\u2018\u2019]/g, "'").replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim(); }
  function ts(sec) {
    sec = Math.max(0, Math.floor(sec));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s).padStart(2, "0");
  }
  function toDate(d) { return new Date(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8)); }
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function fmtDate(d) { const x = toDate(d); return MONTHS[x.getMonth()] + " " + x.getDate() + ", " + x.getFullYear(); }
  function ago(d) {
    const days = Math.floor((Date.now() - toDate(d).getTime()) / 86400000);
    if (days < 1) return "today";
    if (days < 60) return days + (days === 1 ? " day ago" : " days ago");
    if (days < 730) return Math.floor(days / 30.44) + " months ago";
    return Math.floor(days / 365.25) + " years ago";
  }
  function highlight(text, words) {
    if (!words.length) return esc(text);
    const re = new RegExp("\\b(" + words.map(escRe).join("|") + ")", "gi");
    let out = "", last = 0, m;
    while ((m = re.exec(text))) {
      out += esc(text.slice(last, m.index)) + "<mark>" + esc(m[0]) + "</mark>";
      last = m.index + m[0].length;
      if (m[0].length === 0) re.lastIndex++;
    }
    return out + esc(text.slice(last));
  }
  function words() { return state.terms.flatMap((t) => t.split(" ")).filter((w) => w.length > 1); }
  let toastTimer;
  function toast(msg, ms) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), ms || 1800);
  }
  function lineAt(v, sec) {
    let lo = 0, hi = v.l.length - 1, ans = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (v.l[mid][0] <= sec) { ans = mid; lo = mid + 1; } else hi = mid - 1; }
    return ans;
  }
  function quoteRange(v, start, end) {
    const out = [];
    for (const [s, t] of v.l) { if (s >= start && s < end) out.push(t); }
    return out.join(" ");
  }

  // ---------- data ----------
  const ready = fetch("data/transcripts.json")
    .then((r) => r.json())
    .then((data) => {
      state.videos = data.videos;
      for (const v of data.videos) for (const x of v.l) x[1] = fixKris(x[1]);
      let secs = 0, oldest = "99999999", newest = "0";
      for (const v of data.videos) {
        v.n = v.l.map((x) => norm(x[1]));
        v.nt = norm(v.t + " " + (v.desc || ""));
        state.byId.set(v.id, v);
        secs += v.s;
        if (v.d < oldest) oldest = v.d;
        if (v.d > newest) newest = v.d;
      }
      $("#meta").textContent = data.videos.length + " videos · " + Math.round(secs / 3600) + " hours of tape · " + fmtDate(oldest) + " to " + fmtDate(newest);
    })
    .catch(() => { $("#meta").textContent = "Couldn't load the episodes. Refresh to try again."; });

  // ---------- search: our show ----------
  function parse(q) {
    q = q.trim();
    const quoted = /^".+"$/.test(q);
    const n = norm(quoted ? q.slice(1, -1) : q);
    if (!n) return { terms: [], phrase: false };
    return quoted ? { terms: [n], phrase: true } : { terms: n.split(" "), phrase: false };
  }

  function searchOne(q) {
    const { terms, phrase } = parse(q);
    const out = { terms, hits: [], episodes: [] };
    if (!terms.length) return out;
    const res = terms.map((t) => new RegExp("(^| )" + escRe(t)));
    const span = phrase || terms.length === 1 ? 3 : 6;
    for (const v of state.videos) {
      if (res.every((r) => r.test(v.nt))) out.episodes.push(v);
      let lastSec = -1e9;
      for (let i = 0; i < v.n.length; i++) {
        const sec = v.l[i][0];
        if (sec < lastSec + 25) continue;
        const line = v.n[i];
        if (phrase) {
          const first = terms[0].split(" ")[0];
          if (!new RegExp("(^| )" + escRe(first)).test(line)) continue;
          if (!res[0].test(v.n.slice(i, i + span).join(" "))) continue;
        } else {
          if (!res.some((r) => r.test(line))) continue;
          if (terms.length > 1 && !res.every((r) => r.test(v.n.slice(i, i + span).join(" ")))) continue;
        }
        out.hits.push({ v, i, sec });
        lastSec = sec;
      }
    }
    return out;
  }

  // "wimby" or "wemby" (also |, and commas between quoted bits): every option counts, results merge.
  function searchShow(q) {
    const alts = q.split(/\s+or\s+|\s*\|\s*/i).map((x) => x.trim()).filter(Boolean);
    const parts = alts.length ? alts : [q];
    state.terms = [];
    state.hits = [];
    state.episodes = [];
    const seen = new Set();
    const byVideo = new Map();
    for (const part of parts) {
      const r = searchOne(part);
      for (const t of r.terms) if (!state.terms.includes(t)) state.terms.push(t);
      for (const v of r.episodes) if (!seen.has(v.id)) { seen.add(v.id); state.episodes.push(v); }
      for (const h of r.hits) { const k = h.v.id; if (!byVideo.has(k)) byVideo.set(k, []); byVideo.get(k).push(h); }
    }
    for (const list of byVideo.values()) {
      list.sort((x, y) => x.sec - y.sec);
      let last = -1e9;
      for (const h of list) { if (h.sec < last + 25) continue; state.hits.push(h); last = h.sec; }
    }
  }

  function sortedHits() {
    const h = state.hits.slice();
    h.sort((a, b) => (state.sort === "old" ? a.v.d.localeCompare(b.v.d) || a.sec - b.sec : b.v.d.localeCompare(a.v.d) || a.sec - b.sec));
    return h;
  }

  function renderShow() {
    const box = $("#results");
    if (!state.terms.length) { box.innerHTML = ""; return; }
    const hits = sortedHits();
    state.view = hits;
    const eps = new Set(hits.map((h) => h.v.id)).size;
    let html = '<div class="res-head"><div class="count"><span>' + hits.length + "</span> " + (hits.length === 1 ? "receipt" : "receipts") + " in <span>" + eps + "</span> " + (eps === 1 ? "video" : "videos") + "</div>";
    html += '<div class="sorter"><button data-sort="new" class="' + (state.sort === "new" ? "on" : "") + '">Newest</button><button data-sort="old" class="' + (state.sort === "old" ? "on" : "") + '">First time</button></div></div>';
    if (state.episodes.length) {
      html += '<div class="eps-label">Videos about this</div><div class="eps">' + state.episodes.slice(0, 12).map((v) => '<button class="ep-card" data-ep="' + v.id + '"><span class="ep-th"><img loading="lazy" alt="" src="https://i.ytimg.com/vi/' + v.id + '/mqdefault.jpg"><span class="pl"></span></span><span class="ep-d">' + fmtDate(v.d) + '</span><span class="ep-t">' + esc(v.t) + "</span></button>").join("") + "</div>";
    }
    if (!hits.length) html += '<div class="empty">No receipts for that. Try fewer words, or one name.</div>';
    const w = words();
    hits.slice(0, state.shown).forEach((h, k) => {
      const v = h.v;
      const snippet = v.l.slice(Math.max(0, h.i - 1), h.i + 4).map((x) => x[1]).join(" ");
      html += '<div class="hit"><button class="th" data-play="' + k + '" aria-label="Open in the editor"><img loading="lazy" alt="" src="https://i.ytimg.com/vi/' + v.id + '/mqdefault.jpg"><span class="pl"></span><span class="at">' + ts(h.sec) + "</span></button>";
      html += '<div><div class="date">' + fmtDate(v.d) + "<small>" + ago(v.d) + '</small></div><div class="ttl">' + (v.short ? '<span class="short">SHORT</span>' : "") + esc(v.t) + '</div><div class="quote">' + highlight(snippet, w) + "</div></div>";
      html += '<div class="acts"><button class="btn y" data-play="' + k + '">Play <span class="ts">' + ts(h.sec) + '</span></button><button class="btn clip" data-clip="' + k + '">Clip</button><button class="btn" data-add="' + k + '">+ Reel</button><a class="btn ghost" href="https://youtu.be/' + v.id + "?t=" + Math.max(0, h.sec - 2) + '" target="_blank" rel="noopener">YouTube</a></div></div>';
    });
    if (hits.length > state.shown) html += '<button class="btn more" data-more="1">Show ' + Math.min(50, hits.length - state.shown) + " more</button>";
    box.innerHTML = html;
  }

  // ---------- search: YouTube ----------
  function parseYouTube(q) {
    const m = q.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/) || (/^[\w-]{11}$/.test(q.trim()) ? [0, q.trim()] : null);
    if (!m) return null;
    let start = 0;
    const t = q.match(/[?&](?:t|start)=(\d+h)?(\d+m)?(\d+)?s?/);
    if (t) start = (parseInt(t[1]) || 0) * 3600 + (parseInt(t[2]) || 0) * 60 + (parseInt(t[3]) || 0);
    return { id: m[1], start };
  }

  async function searchYT(q) {
    const box = $("#results");
    const link = parseYouTube(q);
    if (link) { box.innerHTML = ""; openYT({ id: link.id, title: "", channel: "" }, link.start); return; }
    box.innerHTML = '<div class="empty">Searching YouTube...</div>';
    try {
      const r = await fetch("/api/yt?q=" + encodeURIComponent(q));
      const j = await r.json();
      state.yt = j.results || [];
    } catch (e) { state.yt = []; }
    if (!state.yt.length) { box.innerHTML = '<div class="empty">Nothing came back. Try different words, or paste a YouTube link.</div>'; return; }
    box.innerHTML = '<div class="res-head"><div class="count"><span>' + state.yt.length + "</span> clips</div></div><div class=\"grid\">" +
      state.yt.map((v, k) => '<button class="card" data-yt="' + k + '"><div class="thumb" style="background-image:url(' + v.thumb + ')">' + (v.length ? '<span class="len">' + esc(v.length) + "</span>" : "") + '</div><div class="info"><b>' + esc(v.title) + "</b><small>" + esc(v.channel) + (v.published ? " · " + esc(v.published) : "") + (v.views ? " · " + esc(v.views) : "") + "</small></div></button>").join("") + "</div>";
  }

  // ---------- run a search ----------
  function run(push) {
    const q = $("#q").value;
    $("#hero").classList.toggle("compact", !!q.trim());
    if (push !== false) {
      const u = new URL(location.href);
      if (q.trim()) u.searchParams.set("q", q); else u.searchParams.delete("q");
      if (state.mode === "yt") u.searchParams.set("m", "yt"); else u.searchParams.delete("m");
      history.replaceState(null, "", u);
    }
    if (!q.trim()) { $("#results").innerHTML = ""; return; }
    if (state.mode === "yt") { searchYT(q); return; }
    state.shown = 50;
    ready.then(() => { searchShow(q); renderShow(); });
  }

  function setMode(mode) {
    state.mode = mode;
    document.querySelectorAll(".modes button").forEach((b) => b.classList.toggle("on", b.dataset.mode === mode));
    $("#headline").textContent = mode === "yt" ? "Pull up any clip." : "Pull up the receipts.";
    $("#q").placeholder = mode === "yt" ? "Search YouTube, or paste a link" : "Search everything we've ever said";
    renderChips();
    run();
    $("#q").focus();
  }

  function renderChips() {
    const box = $("#chips");
    if (state.mode === "yt") { box.innerHTML = ""; return; }
    box.innerHTML = '<span class="chip-label">Cold takes</span>' + PRESETS.map((p) => '<button class="chip" data-q="' + esc(p) + '">' + esc(p) + "</button>").join("") +
      Object.keys(REELS).map((k) => '<button class="chip reel" data-reel="' + k + '">Play ' + esc(REELS[k].name) + " (" + REELS[k].bites.length + ")</button>").join("");
  }

  // ---------- reel ----------
  function renderTray() {
    const n = state.reel.length;
    $("#tray").classList.toggle("hidden", !n || state.trayHidden);
    $("#trayTab").classList.toggle("hidden", !n || !state.trayHidden);
    $("#trayCount").textContent = n + (n === 1 ? " clip" : " clips");
    $("#trayTabCount").textContent = n;
    $("#trayList").innerHTML = state.reel.map((b, k) => {
      const v = state.byId.get(b.id);
      const label = v ? fmtDate(v.d) : (b.channel || "YouTube");
      const text = v && v.l.length ? quoteRange(v, b.start, b.end) || v.t : (b.title || b.id);
      return "<li><b>" + (k + 1) + ". " + esc(label) + " · " + ts(b.start) + "</b><span>" + esc(text) + '</span><button data-rm="' + k + '" aria-label="Remove">x</button></li>';
    }).join("");
    save("receipts.reel", state.reel);
  }
  function addBite(b) {
    state.reel.push(b);
    state.trayHidden = false;
    renderTray();
    toast("Added to reel (" + state.reel.length + ")");
  }

  // Result of the last save: toast plus a line that stays in the editor.
  function note(msg, bad) {
    toast(msg, 8000);
    const el = $("#saveMsg");
    if (el) { el.textContent = msg; el.classList.toggle("bad", !!bad); el.classList.remove("hidden"); }
  }

  // ---------- on-air stage ----------
  let player, playerReady, tick, idleTimer, stampTimer;
  function ensurePlayer() {
    if (playerReady) return playerReady;
    playerReady = new Promise((resolve) => {
      window.onYouTubeIframeAPIReady = () => {
        player = new YT.Player("player", {
          host: "https://www.youtube-nocookie.com",
          playerVars: { controls: 0, rel: 0, modestbranding: 1, iv_load_policy: 3, playsinline: 1, disablekb: 1, fs: 0, autoplay: 1, cc_load_policy: 0, origin: location.origin },
          events: { onReady: () => resolve(player), onStateChange, onError },
        });
      };
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(s);
    });
    return playerReady;
  }
  const log = (window.__receiptsLog = []);
  function onStateChange(e) {
    log.push("state " + e.data + " @" + Math.round(performance.now()));
    $("#playBtn").textContent = e.data === 1 ? "Pause" : "Play";
    if (e.data === 1 || e.data === 3) {
      $("#tapPlay").classList.add("hidden");
      try { player.unloadModule("captions"); player.unloadModule("cc"); } catch (err) {}
    }
    if (state.hook) state.hook(e.data);
    if (e.data === 0 && state.queue && !state.rec) {
      if (state.qi < state.queue.length - 1) next();
      else $("#stageCount").textContent = "END OF REEL";
    }
  }
  function onError(e) {
    log.push("error " + e.data);
    const it = state.item;
    const url = "https://youtu.be/" + it.id + "?t=" + Math.floor(it.start || 0);
    $("#blocked").innerHTML = (e.data === 101 || e.data === 150 ? "The owner blocks this video outside YouTube." : "This video won't play.") + '<br><a href="' + url + '" target="_blank" rel="noopener">Open it on YouTube</a>';
    $("#blocked").classList.remove("hidden");
  }

  function openStage() {
    const st = $("#stage");
    st.classList.remove("hidden");
    st.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    clearInterval(tick);
    tick = setInterval(update, 200);
    clearInterval(watcher);
    watcher = setInterval(watchStop, 40);
  }
  function closeStage() {
    if (state.rec) { toast("Recording, hang on"); return; }
    $("#stage").classList.add("hidden");
    $("#stage").setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    clearInterval(tick);
    clearInterval(watcher);
    state.stopAt = null;
    state.queue = null;
    hideStamp();
    $("#tapPlay").classList.add("hidden");
    if (player && player.stopVideo) player.stopVideo();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }

  function play(item, keepWin) {
    state.stopAt = null;
    state.stopArmed = false;
    state.stopFrom = (item.start || 0) - 1;
    state.item = item;
    if (!keepWin) state.topic = null;
    state.clipIn = item.start || 0;
    state.clipOut = item.end || state.clipIn + clipper.len;
    if (!keepWin) setWin(Math.max(0, state.clipIn - 30));
    $("#stage").scrollTop = 0;
    $("#blocked").classList.add("hidden");
    hideStamp();
    const v = state.byId.get(item.id);
    $("#stage").classList.toggle("vertical", !!(v && v.short) || !!item.vertical);
    if (v) {
      $("#tag").textContent = "RECEIPT";
      $("#tag").className = "tag";
      $("#when").innerHTML = esc(fmtDate(v.d)) + " <span>· " + esc(ago(v.d)) + "</span>";
      $("#ep").textContent = v.t;
    } else {
      $("#tag").textContent = "CLIP";
      $("#tag").className = "tag yt";
      $("#when").textContent = item.channel || "YouTube";
      $("#ep").textContent = item.title || "";
    }
    $("#lower").classList.toggle("hidden", !v && !item.title && !item.channel);
    $("#cap").innerHTML = "";
    applyFmt();
    paintInfo();
    paintCaps();
    $("#stageCount").textContent = state.queue ? "RECEIPT " + (state.qi + 1) + " / " + state.queue.length : "";
    $("#nextBtn").classList.toggle("hidden", !state.queue);
    openStage();
    ensurePlayer().then((p) => {
      const opts = { videoId: item.id, startSeconds: item.start || 0 };
      state.stopAt = item.end || null;
      state.stopArmed = false;
      state.stopFrom = (item.start || 0) - 1;
      p.loadVideoById(opts);
      clearTimeout(state.tapTimer);
      state.tapTimer = setTimeout(() => {
        const s = p.getPlayerState ? p.getPlayerState() : -1;
        if (s !== 1 && s !== 3 && $("#blocked").classList.contains("hidden")) $("#tapPlay").classList.remove("hidden");
      }, 2500);
    });
  }
  function playReel(bites) {
    if (!bites.length) return;
    state.queue = bites.slice();
    state.qi = 0;
    ready.then(() => play(state.queue[0]));
  }
  function next() {
    if (!state.queue || state.qi >= state.queue.length - 1) return;
    state.qi++;
    play(state.queue[state.qi]);
  }
  function openHit(h) {
    play({ id: h.v.id, start: Math.max(0, h.sec - 3) });
  }
  function openYT(v, start) {
    ready.finally(() => play({ id: v.id, start: start || 0, title: v.title, channel: v.channel }));
  }

  // Stops at the end of the range BEFORE YouTube can show its end screen ("More videos", replay), so none of it lands in a clip.
  function watchStop() {
    if (!state.stopAt || !player || !player.getCurrentTime || player.getPlayerState() !== 1) return;
    try { if (player.getVideoData().video_id !== state.item.id) return; } catch (e) { return; }
    const t = player.getCurrentTime();
    // Only count the end once we have seen the playhead inside the range. A stale reading from before a seek must never stop it early.
    if (!state.stopArmed) { if (t > state.stopFrom && t < state.stopAt - 0.3) state.stopArmed = true; return; }
    if (t < state.stopAt - 0.04) return;
    state.stopAt = null;
    if (state.recStop) state.recStop();
    player.pauseVideo();
    if (state.hook) state.hook(0);
    else if (state.queue && !state.rec) {
      if (state.qi < state.queue.length - 1) next();
      else $("#stageCount").textContent = "END OF REEL";
    }
  }
  let watcher;

  function update() {
    if (!player || !player.getCurrentTime || !state.item) return;
    const t = player.getCurrentTime() || 0;
    const v = state.byId.get(state.item.id);
    const showCap = capsOn(state.item);
    $("#cap").classList.toggle("hidden", !showCap);
    if (v && v.l.length && showCap) {
      const i = lineAt(v, t + 0.3);
      const w = words();
      const a = i >= 0 ? v.l[i][1] : "";
      const b = i >= 0 && v.l[i + 1] ? v.l[i + 1][1] : "";
      const html = highlight(a, w) + (b ? ' <span class="next">' + highlight(b, w) + "</span>" : "");
      if ($("#cap").innerHTML !== html) $("#cap").innerHTML = html;
    }
    $("#clipInfo").textContent = ts(t);
    paintEditor(t);
  }

  // ---------- captions, length and size options ----------
  // Our captions are off by default for videos that already have captions burned into the picture (data field bc), so nothing doubles up.
  function capMap() { return load("receipts.cap", {}); }
  function capsOn(item) {
    const v = item && state.byId.get(item.id);
    if (!v || !v.l.length) return false;
    const o = capMap()[item.id];
    return o ? o === "on" : !v.bc;
  }
  function paintCaps() {
    const b = $("#capBtn");
    if (!b || !state.item) return;
    const v = state.byId.get(state.item.id);
    const o = capMap()[state.item.id];
    b.disabled = !v || !v.l.length;
    b.textContent = !v || !v.l.length ? "None for this video" : o ? (o === "on" ? "On" : "Off") : "Auto (" + (capsOn(state.item) ? "on" : "off, video has its own") + ")";
    b.classList.toggle("on", capsOn(state.item));
  }
  function cycleCaps() {
    const id = state.item.id, m = capMap();
    m[id] = !m[id] ? "on" : m[id] === "on" ? "off" : "";
    if (!m[id]) delete m[id];
    save("receipts.cap", m);
    paintCaps();
  }
  function setLen(n) {
    clipper.len = n;
    localStorage.setItem("receipts.len", n);
    $("#lenSel").value = String(n);
    let end = state.clipIn + n;
    const d = dur();
    if (d) end = Math.min(end, d);
    state.clipOut = end;
    paintEditor();
  }
  // chapters come from the video description ("12:41 Topic title")
  function chapters(v) {
    if (v._ch) return v._ch;
    const out = [];
    String(v.desc || "").split("\n").forEach((ln) => {
      const m = ln.match(/^\s*(?:(\d+):)?(\d{1,2}):(\d{2})\s+(.+?)\s*$/);
      if (m) out.push({ s: (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3], t: m[4] });
    });
    v._ch = out.length >= 2 ? out : [];
    return v._ch;
  }
  const TAGS = { receipts: "WE GOT RECEIPTS", cold: "ICE COLD", aged: "THIS DIDN'T AGE WELL", clip: "IN THIS CLIP" };
  function tagText() {
    const k = localStorage.getItem("receipts.tag") || "receipts";
    if (k === "custom") return (localStorage.getItem("receipts.tagText") || "").trim() || TAGS.receipts;
    return TAGS[k] || TAGS.receipts;
  }
  function handleText() { return (localStorage.getItem("receipts.handle") || "@ColorCommentaryPod").trim(); }
  function paintInfo() {
    if (!state.item) return;
    const v = state.byId.get(state.item.id);
    $("#fpTop").classList.toggle("hidden", !v);
    $("#fpBot").classList.toggle("hidden", !v);
    if (!v) return;
    let cur = null;
    chapters(v).forEach((c) => { if (c.s <= state.clipIn + 1) cur = c; });
    const auto = cur ? cur.t : v.t;
    const head = state.topic != null ? state.topic : auto;
    const tag = tagText(), handle = handleText(), at = "AT " + ts(state.clipIn) + " IN THE EPISODE";
    const key = [v.id, head, cur ? 1 : 0, tag, handle, at].join("|");
    if (state.infoKey !== key) {
      state.infoKey = key;
      $("#fpLab").textContent = tag;
      $("#fpHead").textContent = head;
      $("#fpHead").dataset.n = head.length > 75 ? "s" : head.length > 45 ? "m" : "l";
      $("#fpEp").textContent = cur ? v.t : "";
      $("#fpEp").classList.toggle("hidden", !cur);
      $("#fpAt").textContent = at;
      $("#fpHandle").textContent = handle;
    }
    if (state.topic == null && document.activeElement !== $("#topicIn")) $("#topicIn").value = auto;
  }
  function initInfoControls() {
    const sel = $("#tagSel"), cu = $("#tagCustom"), tp = $("#topicIn"), hd = $("#handleIn");
    sel.value = localStorage.getItem("receipts.tag") || "receipts";
    cu.value = localStorage.getItem("receipts.tagText") || "";
    hd.value = handleText();
    const showCu = () => cu.classList.toggle("hidden", sel.value !== "custom");
    showCu();
    sel.addEventListener("change", () => { localStorage.setItem("receipts.tag", sel.value); showCu(); if (sel.value === "custom") cu.focus(); paintInfo(); });
    cu.addEventListener("input", () => { localStorage.setItem("receipts.tagText", cu.value); paintInfo(); });
    hd.addEventListener("input", () => { localStorage.setItem("receipts.handle", hd.value); paintInfo(); });
    tp.addEventListener("input", () => { state.topic = tp.value.trim() ? tp.value : null; paintInfo(); });
    tp.addEventListener("blur", () => { if (!tp.value.trim()) { state.topic = null; paintInfo(); } });
  }
  function applyFmt() {
    const f = state.fmt || "wide";
    const fr = $("#frame");
    fr.classList.remove("fmt-square", "fmt-vertical");
    if (f !== "wide") fr.classList.add("fmt-" + f);
    fr.classList.toggle("fill", f !== "wide" && state.fit === "fill");
    $("#fitGrp").classList.toggle("hidden", f === "wide");
    $("#textRow").classList.toggle("hidden", f === "wide" || state.fit === "fill");
    document.querySelectorAll("#fitSeg button").forEach((b) => b.classList.toggle("on", b.dataset.fit === (state.fit || "fit")));
    document.querySelectorAll("#fmtSeg button").forEach((b) => b.classList.toggle("on", b.dataset.fmt === f));
  }
  state.fmt = localStorage.getItem("receipts.fmt") || "wide";
  state.fit = localStorage.getItem("receipts.fit") || "fit";
  document.addEventListener("click", (e) => {
    const l = e.target.closest("#lenSeg [data-len]");
    if (l) { setLen(+l.dataset.len); return; }
    const f = e.target.closest("#fmtSeg [data-fmt]");
    if (f) { state.fmt = f.dataset.fmt; localStorage.setItem("receipts.fmt", state.fmt); applyFmt(); }
    const ft = e.target.closest("#fitSeg [data-fit]");
    if (ft) { state.fit = ft.dataset.fit; localStorage.setItem("receipts.fit", state.fit); applyFmt(); }
  });

  // ---------- editor: timeline, nudges, transcript ----------
  function dur() { const v = state.byId.get(state.item && state.item.id); return v && v.s ? v.s : 0; }
  function setWin(a) {
    const d = dur();
    if (d) a = Math.min(a, Math.max(0, d - 120));
    state.winA = Math.max(0, Math.floor(a));
    state.winB = state.winA + 120;
    if (d) state.winB = Math.min(state.winB, d);
    renderTx();
  }
  function pct(x) { return Math.max(0, Math.min(100, ((x - state.winA) / (state.winB - state.winA)) * 100)); }
  function paintEditor(t) {
    if (!state.item) return;
    paintInfo();
    if (t != null && !state.dragging && !state.rec && (t > state.winB || t < state.winA - 1)) setWin(Math.max(0, t - 10));
    const a = pct(state.clipIn), b = pct(state.clipOut);
    $("#tlSel").style.left = a + "%";
    $("#tlSel").style.width = Math.max(0, b - a) + "%";
    $("#tlIn").style.left = a + "%";
    $("#tlOut").style.left = b + "%";
    if (t != null) {
      const head = $("#tlHead");
      head.style.display = t < state.winA || t > state.winB ? "none" : "";
      head.style.left = pct(t) + "%";
    }
    $("#tlA").textContent = ts(state.winA);
    $("#tlB").textContent = ts(state.winB);
    $("#inT").textContent = ts(state.clipIn);
    $("#outT").textContent = ts(state.clipOut);
    const len = Math.max(0, state.clipOut - state.clipIn);
    document.querySelectorAll("#lenSeg button").forEach((b) => b.classList.toggle("on", Math.abs(len - +b.dataset.len) < 0.6));
    $("#lenOut").textContent = Math.floor(len / 60) + ":" + String(Math.round(len % 60)).padStart(2, "0");
    state.txEls.forEach((el, i) => {
      const v = state.byId.get(state.item.id);
      const s = v.l[i][0];
      el.classList.toggle("in-range", s >= state.clipIn - 0.01 && s < state.clipOut);
    });
    if (t != null) {
      const v = state.byId.get(state.item.id);
      if (v && v.l.length) {
        const el = state.txEls.get(lineAt(v, t + 0.3));
        if (el !== state.txOn) {
          if (state.txOn) state.txOn.classList.remove("on");
          if (el) { el.classList.add("on"); const tx = $("#tx"); if (!state.dragging) tx.scrollTop = Math.max(0, el.offsetTop - tx.clientHeight / 2); }
          state.txOn = el || null;
        }
      }
    }
  }
  function renderTx() {
    const box = $("#tx");
    state.txEls = new Map();
    state.txOn = null;
    const v = state.item && state.byId.get(state.item.id);
    if (!v || !v.l.length) { box.classList.add("hidden"); box.innerHTML = ""; return; }
    const w = words();
    let html = "";
    v.l.forEach((x, i) => {
      if (x[0] < state.winA - 4 || x[0] > state.winB + 2) return;
      html += '<div class="tx-line" data-i="' + i + '"><time>' + ts(x[0]) + "</time><span>" + highlight(x[1], w) + '</span><button data-txin="' + i + '">In</button><button data-txout="' + i + '">Out</button></div>';
    });
    box.innerHTML = html;
    box.classList.toggle("hidden", !html);
    box.querySelectorAll(".tx-line").forEach((el) => state.txEls.set(+el.dataset.i, el));
  }
  function txBound(v, i, end) {
    return end ? (v.l[i + 1] ? v.l[i + 1][0] : v.l[i][0] + 4) : v.l[i][0];
  }
  $("#tx").addEventListener("click", (e) => {
    const v = state.item && state.byId.get(state.item.id);
    if (!v) return;
    const bi = e.target.closest("[data-txin]"), bo = e.target.closest("[data-txout]");
    if (bi) { state.clipIn = txBound(v, +bi.dataset.txin, false); if (state.clipOut <= state.clipIn + 1) state.clipOut = state.clipIn + clipper.len; if (player) player.seekTo(state.clipIn, true); paintEditor(); return; }
    if (bo) { const o = txBound(v, +bo.dataset.txout, true); if (o > state.clipIn + 1) state.clipOut = o; else toast("End has to come after the start"); paintEditor(); return; }
    const line = e.target.closest(".tx-line");
    if (line && player) { player.seekTo(v.l[+line.dataset.i][0], true); player.playVideo(); }
  });
  // drag the start and end handles; click the track to jump
  (() => {
    const track = $("#tlTrack");
    let mode = null;
    const at = (e) => { const r = track.getBoundingClientRect(); return state.winA + Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (state.winB - state.winA); };
    track.addEventListener("pointerdown", (e) => {
      const h = e.target.closest(".tl-h");
      mode = h ? (h.id === "tlIn" ? "in" : "out") : "seek";
      state.dragging = true;
      track.setPointerCapture(e.pointerId);
      move(e);
    });
    function move(e) {
      if (!mode) return;
      const t = at(e);
      if (mode === "in") state.clipIn = Math.max(0, Math.min(Math.round(t * 2) / 2, state.clipOut - 1));
      else if (mode === "out") state.clipOut = Math.max(Math.round(t * 2) / 2, state.clipIn + 1);
      else if (player) player.seekTo(t, true);
      paintEditor(mode === "seek" ? t : null);
    }
    track.addEventListener("pointermove", move);
    const up = () => {
      if (mode === "in" && player) player.seekTo(state.clipIn, true);
      if (mode === "out" && player) player.seekTo(Math.max(state.clipIn, state.clipOut - 3), true);
      mode = null;
      state.dragging = false;
    };
    track.addEventListener("pointerup", up);
    track.addEventListener("pointercancel", up);
  })();

  function stamp(kind) {
    const el = $("#stamp");
    const txt = { cold: "Freezing<br>cold", milk: "Aged like<br>milk", called: "Called<br>it" }[kind];
    if (el.classList.contains("on") && el.dataset.kind === kind) { hideStamp(); return; }
    el.innerHTML = txt;
    el.dataset.kind = kind;
    el.className = "stamp " + kind;
    void el.offsetWidth;
    el.classList.add("on");
    clearTimeout(stampTimer);
    stampTimer = setTimeout(hideStamp, 5000);
  }
  function hideStamp() { const el = $("#stamp"); el.classList.remove("on"); el.dataset.kind = ""; }

  function wake() {}

  function act(a) {
    if (a === "close") { closeStage(); return; }
    if (!player) return;
    const t = player.getCurrentTime ? player.getCurrentTime() : 0;
    switch (a) {
      case "back": player.seekTo(Math.max(0, t - 5), true); break;
      case "fwd": player.seekTo(t + 5, true); break;
      case "play": (player.getPlayerState() === 1 ? player.pauseVideo() : player.playVideo()); break;
      case "in": state.clipIn = t; if (state.clipOut <= t + 1) state.clipOut = t + clipper.len; toast("Start set at " + ts(t)); paintEditor(t); break;
      case "out": if (t > state.clipIn + 1) { state.clipOut = t; toast("End set at " + ts(t)); } else toast("End has to come after the start"); paintEditor(t); break;
      case "inm": state.clipIn = Math.max(0, state.clipIn - 1); player.seekTo(state.clipIn, true); paintEditor(); break;
      case "inp": state.clipIn = Math.min(state.clipOut - 1, state.clipIn + 1); player.seekTo(state.clipIn, true); paintEditor(); break;
      case "outm": state.clipOut = Math.max(state.clipIn + 1, state.clipOut - 1); player.seekTo(Math.max(state.clipIn, state.clipOut - 3), true); paintEditor(); break;
      case "outp": state.clipOut = state.clipOut + 1; player.seekTo(Math.max(state.clipIn, state.clipOut - 3), true); paintEditor(); break;
      case "winl": setWin(state.winA - 30); paintEditor(t); break;
      case "winr": setWin(state.winA + 30); paintEditor(t); break;
      case "preview": {
        state.stopAt = state.clipOut;
        state.stopArmed = false;
        state.stopFrom = state.clipIn - 1;
        player.loadVideoById({ videoId: state.item.id, startSeconds: state.clipIn });
        break;
      }
      case "add": {
        const start = state.clipIn != null ? state.clipIn : Math.max(0, t - 3);
        let end = state.clipOut && state.clipOut > start ? state.clipOut : start + 20;
        addBite({ id: state.item.id, start: Math.floor(start), end: Math.ceil(end), title: state.item.title, channel: state.item.channel });
        break;
      }
      case "cold": case "milk": case "called": stamp(a); break;
      case "save": saveClip(); break;
      case "caps": cycleCaps(); break;
      case "next": next(); break;
      case "full": {
        const fr = $("#frame");
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        else if (fr.requestFullscreen) fr.requestFullscreen().catch(() => {});
        break;
      }
    }
  }

  // ---------- events ----------
  $("#searchForm").addEventListener("submit", (e) => { e.preventDefault(); run(); $("#q").blur(); });
  document.querySelector(".modes").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setMode(b.dataset.mode); });
  $("#chips").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.reel) { const r = REELS[b.dataset.reel]; state.reel = r.bites.map((x) => Object.assign({}, x)); renderTray(); playReel(state.reel); return; }
    // Multi-word cold takes search as exact phrases ("on record", not "on" near "record").
    $("#q").value = b.dataset.q.includes(" ") ? '"' + b.dataset.q + '"' : b.dataset.q;
    run();
  });
  $("#results").addEventListener("click", (e) => {
    const b = e.target.closest("[data-play],[data-add],[data-clip],[data-sort],[data-more],[data-yt],[data-ep]");
    if (!b) return;
    if (b.dataset.ep) { state.queue = null; play({ id: b.dataset.ep, start: 0 }); }
    else if (b.dataset.clip) clipHit(state.view[+b.dataset.clip]);
    else if (b.dataset.play) openHit(state.view[+b.dataset.play]);
    else if (b.dataset.add) { const h = state.view[+b.dataset.add]; addBite({ id: h.v.id, start: Math.max(0, h.sec - 3), end: h.sec + 22 }); }
    else if (b.dataset.sort) { state.sort = b.dataset.sort; renderShow(); }
    else if (b.dataset.more) { state.shown += 50; renderShow(); }
    else if (b.dataset.yt) openYT(state.yt[+b.dataset.yt], 0);
  });
  $("#trayList").addEventListener("click", (e) => { const b = e.target.closest("[data-rm]"); if (b) { state.reel.splice(+b.dataset.rm, 1); renderTray(); } });
  $("#playReel").addEventListener("click", () => playReel(state.reel));
  $("#clearReel").addEventListener("click", () => { state.reel = []; renderTray(); });
  $("#hideTray").addEventListener("click", () => { state.trayHidden = true; renderTray(); });
  $("#trayTab").addEventListener("click", () => { state.trayHidden = false; renderTray(); });
  $("#modal").addEventListener("click", (e) => { const b = e.target.closest("[data-act]"); if (b) act(b.dataset.act); });
  $("#stage").addEventListener("click", (e) => { if (e.target === $("#stage")) closeStage(); });
  $("#shield").addEventListener("click", () => act("play"));
  $("#shield").addEventListener("dblclick", () => act("full"));
  $("#tapPlay").addEventListener("click", () => { $("#tapPlay").classList.add("hidden"); if (player) player.playVideo(); });

  document.addEventListener("keydown", (e) => {
    const onStage = !$("#stage").classList.contains("hidden");
    if (/^(INPUT|SELECT|TEXTAREA)$/.test((e.target && e.target.tagName) || "")) {
      if (e.key === "Escape" || (e.key === "Enter" && e.target.tagName === "INPUT")) e.target.blur();
      if (e.target.id !== "q") return;
    }
    if (!onStage) {
      if (e.key === "/" && document.activeElement !== $("#q")) { e.preventDefault(); $("#q").focus(); $("#q").select(); }
      return;
    }
    const map = { " ": "play", ArrowLeft: "back", ArrowRight: "fwd", Escape: "close", f: "full", n: "next", i: "in", o: "out", r: "add", c: "cold", m: "milk", k: "called", s: "save" };
    const a = map[e.key] || map[e.key.toLowerCase()];
    if (a) { e.preventDefault(); act(a); wake(); }
  });


  // ---------- clipper: arm once, then every clip is one tap (records the branded stage in real time) ----------
  const REC_TYPES = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"];
  const LENS = [10, 15, 30, 45, 60];
  const clipper = { stream: null, busy: false, keep: false, dir: null, last: null, len: LENS.includes(+localStorage.getItem("receipts.len")) ? +localStorage.getItem("receipts.len") : 15 };
  function waitPlayer(match, ms) {
    return new Promise((resolve) => {
      const t = setTimeout(() => { state.hook = null; resolve(false); }, ms);
      state.hook = (d) => { if (match(d)) { clearTimeout(t); state.hook = null; resolve(true); } };
    });
  }
  function paintArm() {
    const b = $("#armBtn");
    if (!b) return;
    const on = !!clipper.stream;
    b.classList.toggle("on", on);
    b.textContent = on ? "Clipper armed" : "Arm clipper";
    document.body.classList.toggle("sharing", on);
    b.title = on ? "This tab is shared with Chrome (that is the recording dot on the tab). Click to stop sharing." : "Share this tab once. Save MP4 stays one tap until you stop sharing.";
  }
  async function arm() {
    if (clipper.stream && clipper.stream.getVideoTracks()[0].readyState === "live") return true;
    if (!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia && window.MediaRecorder)) { toast("Clipping needs Chrome on a computer"); return false; }
    try {
      clipper.stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true, preferCurrentTab: true, selfBrowserSurface: "include", surfaceSwitching: "exclude", systemAudio: "exclude" });
    } catch (err) { clipper.stream = null; paintArm(); note("Pick This tab and tap Share once, then Save MP4 again.", true); return false; }
    clipper.stream.getVideoTracks()[0].addEventListener("ended", () => { clipper.stream = null; paintArm(); });
    paintArm();
    return true;
  }
  function disarm() { if (clipper.stream) clipper.stream.getTracks().forEach((t) => t.stop()); clipper.stream = null; paintArm(); }
  function clipName(it, start) {
    const v = state.byId.get(it.id);
    const d = v ? fmtDate(v.d) : "clip";
    const q = state.terms && state.terms.length && state.mode === "receipts" ? " " + state.terms.join(" ") : "";
    return ("Receipt " + d + q + " " + ts(start)).replace(/[^\w ,.-]/g, "").replace(/\s+/g, " ").trim();
  }
  // Crops the shared tab down to #frame ourselves, so the file always matches the frame whatever the zoom or window size.
  async function cropStream(stream, el) {
    const vid = document.createElement("video");
    vid.muted = true;
    vid.playsInline = true;
    vid.srcObject = new MediaStream([stream.getVideoTracks()[0]]);
    await vid.play();
    for (let i = 0; i < 100 && !vid.videoWidth; i++) await new Promise((r) => setTimeout(r, 30));
    if (!vid.videoWidth) throw new Error("no video from the shared tab");
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const r0 = el.getBoundingClientRect();
    canvas.width = Math.min(1440, Math.round(r0.width * (vid.videoWidth / window.innerWidth))) & ~1;
    canvas.height = Math.round((canvas.width * r0.height) / r0.width) & ~1;
    const draw = () => {
      const r = el.getBoundingClientRect(), k = vid.videoWidth / window.innerWidth;
      ctx.drawImage(vid, r.left * k, r.top * k, r.width * k, r.height * k, 0, 0, canvas.width, canvas.height);
    };
    draw();
    const timer = setInterval(draw, 33);
    const out = canvas.captureStream(30);
    stream.getAudioTracks().forEach((t) => out.addTrack(t));
    return { stream: out, stop: () => { clearInterval(timer); out.getVideoTracks().forEach((t) => t.stop()); vid.srcObject = null; } };
  }

  // Records the branded frame for one moment. The editor stays open afterwards so you can trim and save again.
  async function recordClip(it, start, end, opts) {
    if (clipper.busy) { toast("Still recording the last clip"); return; }
    if (!(await arm())) return;
    clipper.busy = true;
    const st = $("#stage");
    const frame = $("#frame");
    const mime = REC_TYPES.find((t) => MediaRecorder.isTypeSupported(t)) || "";
    state.rec = true;
    st.classList.add("rec");
    $("#recFlag").classList.remove("hidden");
    document.body.classList.add("rec");
    let crop = null, guard = null, rec = null;
    const finish = () => { clearTimeout(guard); if (crop) crop.stop(); state.recStop = null; $("#recFlag").classList.add("hidden"); clipper.busy = false; state.rec = false; state.hook = null; st.classList.remove("rec"); document.body.classList.remove("rec"); if (!clipper.keep) disarm(); };
    const fail = (msg) => { finish(); note(msg, true); };
    try {
      crop = await cropStream(clipper.stream, frame);
      rec = new MediaRecorder(crop.stream, Object.assign({ videoBitsPerSecond: 6000000 }, mime ? { mimeType: mime } : {}));
    } catch (err) { log.push("crop failed " + err); fail("Couldn't read the shared tab. Stop sharing, then Save MP4 again."); return; }
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    const stopped = new Promise((r) => { rec.onstop = r; });
    guard = setTimeout(() => { if (rec.state !== "inactive") rec.stop(); }, (end - start + 60) * 1000);
    // Start the video 5s early. YouTube shows its pause/"More videos" overlay for the first few seconds after a load,
    // so the recording only begins once the playhead reaches the start and the overlay is gone.
    const lead = Math.max(0, start - 5);
    let sawPlaying = false;
    state.hook = (d) => { if (d === 1) sawPlaying = true; };
    play({ id: it.id, start: lead, end }, true);
    state.clipIn = start;
    state.clipOut = end;
    paintEditor();
    if (!sawPlaying && !(await waitPlayer((d) => d === 1, 30000))) { fail("The video didn't start, clip not saved. Try again."); return; }
    // Wait for the real playhead: it must be seen between the lead-in and the start first (a stale reading from before the seek can't pass), then reach the start.
    let early = start <= 0.5;
    for (let i = 0; i < 900; i++) {
      const t = player.getCurrentTime() || 0, ps = player.getPlayerState();
      if (ps === 1 && t > lead - 1 && t < start - 0.3) early = true;
      if (early && ps === 1 && t >= start - 0.05) break;
      await new Promise((r) => setTimeout(r, 30));
    }
    rec.start(500);
    state.recStop = () => { if (rec.state !== "inactive") rec.stop(); };
    log.push("rec start " + rec.mimeType + " " + crop.stream.getVideoTracks()[0].getSettings().width);
    await waitPlayer((d) => d === 0, (end - start + 6) * 1000);
    if (rec.state !== "inactive") rec.stop();
    await stopped;
    const type = rec.mimeType || mime || "video/webm";
    const ext = /mp4/.test(type) ? "mp4" : "webm";
    const blob = new Blob(chunks, { type });
    finish();
    if (blob.size < 20000) { note("Clip came out empty. Try again.", true); return; }
    const name = clipName(it, start) + "." + ext;
    await showSaved(new File([blob], name, { type }), ext);
  }

  // ---------- after saving: download, optional iCloud folder, share, preview ----------
  function kv(mode, fn) {
    return new Promise((resolve, reject) => {
      const o = indexedDB.open("receipts", 1);
      o.onupgradeneeded = () => o.result.createObjectStore("kv");
      o.onerror = () => reject(o.error);
      o.onsuccess = () => { const tx = o.result.transaction("kv", mode); const rq = fn(tx.objectStore("kv")); tx.oncomplete = () => resolve(rq && rq.result); tx.onerror = () => reject(tx.error); };
    });
  }
  async function writeToDir(file, ask) {
    const d = clipper.dir;
    if (!d) return "none";
    try {
      let p = await d.queryPermission({ mode: "readwrite" });
      if (p !== "granted" && ask) p = await d.requestPermission({ mode: "readwrite" });
      if (p !== "granted") return "needs";
      const fh = await d.getFileHandle(file.name, { create: true });
      const w = await fh.createWritable();
      await w.write(file);
      await w.close();
      return "ok";
    } catch (e) { log.push("dir write " + e); return "err"; }
  }
  async function showSaved(file, ext) {
    if (clipper.last) URL.revokeObjectURL(clipper.last.url);
    const url = URL.createObjectURL(file);
    clipper.last = { file, url, ext };
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    const where = await writeToDir(file, false);
    paintSaved(where);
    toast("Saved: " + file.name, 8000);
  }
  function paintSaved(where) {
    const L = clipper.last, el = $("#saveMsg");
    if (!L || !el) return;
    const canShare = !!(navigator.canShare && navigator.canShare({ files: [L.file] }));
    const dirName = clipper.dir ? esc(clipper.dir.name) : "";
    let dirBtn = "";
    if (!window.showDirectoryPicker) dirBtn = "";
    else if (where === "ok") dirBtn = '<span class="sm-ok">Also in your folder: ' + dirName + "</span>";
    else if (where === "needs") dirBtn = '<button data-sm="dir">Save to ' + dirName + "</button>";
    else dirBtn = '<button data-sm="pick">Also save to an iCloud folder</button>';
    el.className = "savemsg";
    el.innerHTML = '<video src="' + L.url + '" controls muted playsinline preload="metadata"></video><div class="sm-body"><b>' + (L.ext === "mp4" ? "Saved to Downloads" : "Saved as WebM (iPhone can't play it)") + "</b><span>" + esc(L.file.name) + '</span><div class="sm-btns">' + dirBtn + (canShare ? '<button data-sm="share">Share</button>' : "") + '<button data-sm="again">Download again</button></div></div>';
  }
  $("#saveMsg").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-sm]");
    const L = clipper.last;
    if (!b || !L) return;
    const k = b.dataset.sm;
    if (k === "again") { const a = document.createElement("a"); a.href = L.url; a.download = L.file.name; document.body.appendChild(a); a.click(); a.remove(); }
    else if (k === "share") { try { await navigator.share({ files: [L.file], title: L.file.name }); } catch (err) {} }
    else if (k === "pick") {
      try {
        clipper.dir = await window.showDirectoryPicker({ id: "receipts-clips", mode: "readwrite" });
        await kv("readwrite", (s) => s.put(clipper.dir, "dir"));
      } catch (err) { return; }
      paintSaved(await writeToDir(L.file, true));
    } else if (k === "dir") paintSaved(await writeToDir(L.file, true));
  });
  kv("readonly", (s) => s.get("dir")).then((d) => { if (d) clipper.dir = d; }).catch(() => {});

  // Stage button / S key: save the marked range (In to Out), or 20s from the start.
  function saveClip() {
    const it = state.item;
    if (!it) return;
    const start = Math.max(0, state.clipIn || 0);
    let end = state.clipOut;
    if (!end || end <= start + 1) end = start + clipper.len;
    recordClip(it, start, Math.min(end, start + 180), {});
  }
  // Search card Clip button: open the editor on the moment (3s before the line, chosen length), ready to trim and save.
  function clipHit(h) {
    state.queue = null;
    const start = Math.max(0, h.sec - 3);
    play({ id: h.v.id, start, end: start + clipper.len });
  }

  $("#armBtn").addEventListener("click", () => { if (clipper.stream) { clipper.keep = false; disarm(); } else { clipper.keep = true; arm(); } });
  $("#lenSel").value = String(clipper.len);
  $("#lenSel").addEventListener("change", (e) => { clipper.len = +e.target.value; localStorage.setItem("receipts.len", clipper.len); });
  initInfoControls();
  applyFmt();
  paintArm();

  // ---------- start ----------
  renderChips();
  renderTray();
  const p = new URLSearchParams(location.search);
  if (p.get("m") === "yt") setMode("yt");
  if (p.get("q")) { $("#q").value = p.get("q"); run(false); }
  // ?clip=VIDEOID,start,end plays one moment, once. Used to screen-record a single receipt.
  if (p.get("clip")) { const c = p.get("clip").split(","); if (/^[\w-]{11}$/.test(c[0])) { const b = { id: c[0], start: +c[1] || 0, end: +c[2] || undefined }; state.reel = []; playReel([b]); } }
  if (p.get("reel") && REELS[p.get("reel")]) { state.reel = REELS[p.get("reel")].bites.map((x) => Object.assign({}, x)); renderTray(); playReel(state.reel); }
  ready.then(renderTray);
})();
