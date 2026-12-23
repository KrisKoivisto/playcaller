// Color Commentary BOX. v1.0 · Dec 18, 2026 · CURRENT
// One page, two faces. The console (default) is where Kris works. ?stage is the clean box window that gets shared on the show.
// The console owns all state and tells the box window what to show over a BroadcastChannel (same origin, same browser).
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const STAGE = new URLSearchParams(location.search).has("stage");
  const CH = "BroadcastChannel" in self ? new BroadcastChannel("cc-pip-v1") : null;

  // ---------- helpers ----------
  function load(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  function norm(s) { return s.toLowerCase().replace(/\bchris\b/g, "kris").replace(/[\u2018\u2019]/g, "'").replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim(); }
  function ts(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s).padStart(2, "0");
  }
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function toDate(d) { return new Date(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8)); }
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
  // The host is Kris. Auto-captions write "Chris" for him about 95% of the time. Real Chrises (Paul, Bosh, ...) stay. Same rule as Receipts.
  const CHRISES = "Paul|Paul's|Pauls|Bosch|Bosh|Weber|Webber|Haynes|McGawan|Leak|Dunn|Finch|Jackson|Mullen|Mullin|Winky|Pan|Jones|Peterson|Patrick|Miles|Dudley|Rogers|Middleton|Melo|Herron|Childs|Boucher|Godwin|Evans|Brown|Cole|Johnson|Wood|Long|Duarte|Carrabba";
  const KRIS_RE = new RegExp("\\bChris(?=([\u2019']s)?\\b)(?!\\s+(?:" + CHRISES + ")\\b)", "g");
  function kfix(s) { return String(s == null ? "" : s).replace(KRIS_RE, "Kris"); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function parseYouTube(q) {
    const m = q.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/) || (/^[\w-]{11}$/.test(q.trim()) ? [0, q.trim()] : null);
    if (!m) return null;
    let start = 0;
    const t = q.match(/[?&](?:t|start)=(\d+h)?(\d+m)?(\d+)?s?/);
    if (t) start = (parseInt(t[1]) || 0) * 3600 + (parseInt(t[2]) || 0) * 60 + (parseInt(t[3]) || 0);
    return { id: m[1], start };
  }
  let toastTimer;
  function toast(msg, ms) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), ms || 2200);
  }
  const RATIOS = { "16:9": [1280, 720], "4:3": [960, 720], "1:1": [720, 720], "9:16": [405, 720], "21:9": [1280, 549] };

  // ---------- the box renderer (used by the console monitor and by the box window) ----------
  let YTAPI;
  function loadYTAPI() {
    if (YTAPI) return YTAPI;
    YTAPI = new Promise((resolve) => {
      if (window.YT && window.YT.Player) return resolve();
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { if (prev) prev(); resolve(); };
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(s);
    });
    return YTAPI;
  }
  let rid = 0;

  // o: { live, getSrc(pid) -> Promise<url>, getLines(id) -> Promise<[[sec,text]]|null>, onStatus(s), onError(msg) }
  function createRenderer(frame, o) {
    const uid = "yt" + ++rid;
    frame.innerHTML =
      '<div class="layer slate l-idle"><div><img src="../img/logo.png" alt=""><b>COLOR COMMENTARY</b><i>RECEIPTS</i></div></div>' +
      '<div class="layer l-video off"><div class="yt"><div id="' + uid + '"></div></div><video playsinline></video><div class="poster"></div><div class="shield"></div></div>' +
      '<div class="layer l-photo off"><img alt=""></div>' +
      '<div class="layer l-card off"></div>' +
      '<div class="bug"><img src="../img/logo.png" alt=""><span>Receipts</span></div>' +
      '<div class="lower"><span class="t"></span><span class="w"></span><span class="e"></span></div>' +
      '<div class="cap"></div><div class="guides"></div>';
    const q = (s) => frame.querySelector(s);
    const L = { idle: q(".l-idle"), video: q(".l-video"), photo: q(".l-photo"), card: q(".l-card") };
    const h5 = q(".l-video video"), ytBox = q(".l-video .yt"), poster = q(".poster");
    const pimg = q(".l-photo img"), cardBox = q(".l-card");
    const lower = q(".lower"), cap = q(".cap"), bug = q(".bug");
    let box = null, kind = "idle", ytPlayer = null, ytP = null, curN = null, curVideo = null, curPid = null, curUrl = null;
    let lines = null, lastCur = 0, clockTimer = null, live = o.live !== false, token = 0;

    function setFrame(b) {
      const [a, c] = b.ratio.split(":").map(Number);
      frame.style.setProperty("--ar", a + " / " + c);
      frame.style.setProperty("--arn", a / c);
      frame.classList.toggle("fill", !!b.fill);
      frame.classList.toggle("guides-on", !!b.guides);
      bug.style.display = b.bug ? "" : "none";
    }
    function show(k) {
      kind = k;
      for (const n in L) L[n].classList.toggle("off", n !== k);
    }
    function vol() { return Math.round(box.vol * (box.duck ? 0.15 : 1)); }
    function applyAudio() {
      if (!box) return;
      const v = vol();
      h5.volume = clamp(v / 100, 0, 1); h5.muted = !!box.muted;
      if (ytPlayer) { try { ytPlayer.setVolume(v); box.muted ? ytPlayer.mute() : ytPlayer.unMute(); } catch (e) {} }
    }
    function ensureYT() {
      if (ytP) return ytP;
      ytP = loadYTAPI().then(() => new Promise((resolve) => {
        const p = new YT.Player(uid, {
          host: "https://www.youtube-nocookie.com", width: "100%", height: "100%",
          playerVars: { controls: 0, rel: 0, modestbranding: 1, iv_load_policy: 3, playsinline: 1, disablekb: 1, fs: 0, autoplay: 1, cc_load_policy: 0, origin: location.origin },
          events: {
            onReady: () => { ytPlayer = p; resolve(p); },
            onStateChange: (e) => {
              if (e.data === 0) frame.classList.add("ended");
              if (e.data === 1) { frame.classList.remove("ended", "err", "prep"); try { p.unloadModule("captions"); p.unloadModule("cc"); } catch (err) {} }
            },
            onError: (e) => {
              const m = e.data === 101 || e.data === 150 ? "The owner blocked embedding. Pick another copy." : "That video would not load.";
              poster.dataset.msg = m.toUpperCase(); frame.classList.add("err");
              if (o.onError) o.onError(m);
            },
          },
        });
      }));
      return ytP;
    }
    function resetVideoFlags() { frame.classList.remove("ended", "err"); }
    function clearPrep() { frame.classList.remove("prep"); }
    function stopVideo() {
      try { h5.pause(); } catch (e) {}
      if (ytPlayer) { try { ytPlayer.pauseVideo(); } catch (e) {} }
    }
    async function loadVideo(v, at, playing) {
      const my = ++token;
      curVideo = v; lines = null; lastCur = at || v.start || 0;
      resetVideoFlags();
      poster.style.backgroundImage = v.src === "yt" ? "url(https://i.ytimg.com/vi/" + v.id + "/hqdefault.jpg)" : "none";
      poster.dataset.msg = "PLAYING IN THE BOX WINDOW";
      frame.classList.toggle("remote", !live);
      if (v.show && o.getLines) o.getLines(v.id).then((l) => { if (my === token) lines = l; });
      if (!live) { stopVideo(); return; }
      const start = Math.max(0, at != null ? at : v.start || 0);
      if (v.src === "yt") {
        h5.pause(); h5.removeAttribute("src"); h5.style.display = "none"; ytBox.style.display = "";
        const p = await ensureYT();
        if (my !== token) return;
        frame.classList.add("prep");
        const spec = { videoId: v.id, startSeconds: start };
        if (v.end && v.end > start) spec.endSeconds = v.end;
        if (playing === false) p.cueVideoById(spec); else p.loadVideoById(spec);
        applyAudio();
      } else {
        if (ytPlayer) { try { ytPlayer.pauseVideo(); } catch (e) {} }
        clearPrep(); ytBox.style.display = "none"; h5.style.display = "";
        const url = v.src === "file" ? await o.getSrc(v.pid) : v.url;
        if (my !== token || !url) return;
        h5.src = url;
        h5.onloadedmetadata = () => { try { h5.currentTime = start; } catch (e) {} };
        h5.onended = () => frame.classList.add("ended");
        h5.onerror = () => { poster.dataset.msg = "THAT VIDEO WOULD NOT LOAD"; frame.classList.add("err"); if (o.onError) o.onError("That video would not load."); };
        applyAudio();
        if (playing !== false) h5.play().catch(() => {});
      }
    }
    function status() {
      if (kind !== "video" || !live || !curVideo) return null;
      let cur = 0, dur = 0, playing = false, ended = frame.classList.contains("ended");
      if (curVideo.src === "yt") {
        if (!ytPlayer) return { playing: false, cur: 0, dur: 0, ended: false, loading: true };
        try {
          cur = ytPlayer.getCurrentTime() || 0; dur = ytPlayer.getDuration() || 0;
          const st = ytPlayer.getPlayerState(); playing = st === 1 || st === 3; ended = ended || st === 0;
        } catch (e) {}
      } else {
        cur = h5.currentTime || 0; dur = h5.duration || 0; playing = !h5.paused && !h5.ended; ended = ended || h5.ended;
      }
      let ytTitle = "";
      if (curVideo.src === "yt" && ytPlayer) { try { ytTitle = (ytPlayer.getVideoData() || {}).title || ""; } catch (e) {} }
      return { playing, cur, dur, ended, id: curVideo.id || null, title: curVideo.title || curVideo.name || "", ytTitle };
    }
    function drawCaption(cur) {
      if (!lines || !box || !box.caps) { cap.textContent = ""; return; }
      let lo = 0, hi = lines.length - 1, ans = -1;
      while (lo <= hi) { const mid = (lo + hi) >> 1; if (lines[mid][0] <= cur) { ans = mid; lo = mid + 1; } else hi = mid - 1; }
      cap.textContent = ans >= 0 && cur - lines[ans][0] < 7 ? kfix(lines[ans][1]) : "";
    }
    const poll = setInterval(() => {
      const s = status();
      if (!s) return;
      lastCur = s.cur;
      drawCaption(s.cur);
      if (o.onStatus) o.onStatus(s);
    }, 350);

    function renderCard(c) {
      frame.classList.toggle("inv", !!c.inv && c.type === "take");
      clearInterval(clockTimer);
      if (c.type === "score") {
        cardBox.innerHTML = '<div class="card score">' + (c.label ? '<div class="lab">' + esc(c.label) + "</div>" : "") +
          '<div class="row"><div class="nm l">' + esc(c.an || "") + '</div><div class="sc"><span>' + esc(c.as) + "</span><i>-</i><span>" + esc(c.bs) + '</span></div><div class="nm r">' + esc(c.bn || "") + "</div></div></div>";
      } else if (c.type === "clock") {
        cardBox.innerHTML = '<div class="card clock">' + (c.label ? '<div class="lab">' + esc(c.label) + "</div>" : "") + '<div class="t"></div></div>';
        const t = cardBox.querySelector(".t"), wrap = cardBox.querySelector(".clock");
        const tick = () => {
          const left = c.endAt ? Math.max(0, Math.ceil((c.endAt - Date.now()) / 1000)) : c.left;
          t.textContent = ts(left);
          wrap.classList.toggle("done", left === 0 && !!c.endAt);
        };
        tick();
        if (c.endAt) clockTimer = setInterval(tick, 200);
      } else {
        const head = c.head || "";
        cardBox.innerHTML = '<div class="card">' + (c.tag ? '<span class="tag">' + esc(c.tag) + "</span>" : "") +
          '<div class="head' + (head.length > 60 ? " long" : "") + '">' + esc(head).replace(/\n/g, "<br>") + "</div>" +
          (c.sub ? '<div class="sub">' + esc(c.sub) + "</div>" : "") + (c.src ? '<div class="src">' + esc(c.src) + "</div>" : "") + "</div>";
      }
    }
    function drawLower(b, v) {
      const m = v && v.kind === "video" ? v.meta : null;
      const on = !!(b.lower && m);
      lower.style.display = on ? "" : "none";
      frame.classList.toggle("nolower", !on);
      if (on) {
        lower.querySelector(".t").textContent = m.tag || "";
        lower.querySelector(".w").innerHTML = esc(m.when || "") + (m.ago ? "<small>" + esc(m.ago) + "</small>" : "");
        lower.querySelector(".e").textContent = m.ep || "";
      }
    }

    function apply(b, at, playing) {
      const prev = box;
      box = b;
      setFrame(b);
      const v = b.view || { kind: "idle" };
      drawLower(b, v);
      if (!(v.kind === "card" && v.card.type === "take")) frame.classList.remove("inv");
      if (v.kind !== "video") { clearPrep(); cap.textContent = ""; if (kind === "video") { stopVideo(); curVideo = null; token++; } }
      if (v.kind === "idle") { show("idle"); return; }
      if (v.kind === "video") {
        show("video");
        if (v.n !== curN) { curN = v.n; loadVideo(v, at, playing); }
        applyAudio();
        if (!b.caps) cap.textContent = "";
        return;
      }
      if (v.kind === "photo") {
        show("photo");
        if (v.pid !== curPid) {
          curPid = v.pid;
          const my = v.pid;
          pimg.removeAttribute("src");
          o.getSrc(v.pid).then((url) => { if (curPid === my && url) pimg.src = url; });
        }
        pimg.style.transform = "translate(" + (v.x || 0) + "%, " + (v.y || 0) + "%) scale(" + (v.zoom || 1) + ")";
        return;
      }
      if (v.kind === "card") { show("card"); renderCard(v.card); }
    }
    function cmd(c, v) {
      if (!live || kind !== "video" || !curVideo) return;
      const isYT = curVideo.src === "yt";
      const p = ytPlayer;
      const s = status() || {};
      if (c === "toggle") {
        if (s.ended) {
          resetVideoFlags();
          if (isYT && p) { p.seekTo(curVideo.start || 0, true); p.playVideo(); } else { h5.currentTime = curVideo.start || 0; h5.play().catch(() => {}); }
        } else if (s.playing) c = "pause"; else c = "play";
      }
      if (c === "play") { resetVideoFlags(); isYT ? p && p.playVideo() : h5.play().catch(() => {}); }
      if (c === "pause") { isYT ? p && p.pauseVideo() : h5.pause(); }
      if (c === "seek" || c === "rel") {
        const t = c === "seek" ? v : (s.cur || 0) + v;
        const to = Math.max(0, s.dur ? Math.min(t, s.dur - 0.3) : t);
        resetVideoFlags();
        isYT ? p && p.seekTo(to, true) : (h5.currentTime = to);
      }
    }
    function setLive(b, at) {
      if (b === live) return;
      live = b;
      frame.classList.toggle("remote", !live);
      if (!live) { stopVideo(); return; }
      if (curVideo && box && box.view && box.view.kind === "video") { const v = box.view; curN = null; apply(box, at != null ? at : lastCur, true); curN = v.n; }
    }
    function destroy() { clearInterval(poll); clearInterval(clockTimer); }
    function play() { if (ytPlayer) try { ytPlayer.playVideo(); } catch (e) {} h5.play && h5.src && h5.play().catch(() => {}); }
    return { apply, cmd, setLive, destroy, applyAudio, play, get live() { return live; }, get last() { return lastCur; } };
  }

  // ============================================================ the box window
  if (STAGE) {
    document.title = "Color Commentary · BOX";
    $("#console").classList.add("hidden");
    $("#stageRoot").classList.remove("hidden");
    const blobs = new Map(), waiting = new Map();
    let got = false, lastBox = null, rend;
    function getSrc(pid) {
      if (!pid) return Promise.resolve(null);
      if (pid.startsWith("url:")) return Promise.resolve(pid.slice(4));
      if (blobs.has(pid)) return Promise.resolve(blobs.get(pid));
      return new Promise((res) => { waiting.set(pid, res); CH.postMessage({ t: "need", pid }); });
    }
    let data = null;
    function getLines(id) {
      if (!data) data = fetch("../data/transcripts.json").then((r) => r.json()).catch(() => ({ videos: [] }));
      return data.then((d) => { const v = d.videos.find((x) => x.id === id); return v && !v.bc ? v.l : null; });
    }
    rend = createRenderer($("#stageFrame"), {
      live: true, getSrc, getLines,
      onStatus: (s) => { CH.postMessage({ t: "status", s }); armCheck(s); },
      onError: (m) => CH.postMessage({ t: "err", m }),
    });
    const arm = $("#armBtn");
    let armTimer = null;
    function armCheck(s) {
      const active = navigator.userActivation && navigator.userActivation.hasBeenActive;
      if (active || s.playing || s.ended) { arm.classList.add("hidden"); return; }
      if (!armTimer) armTimer = setTimeout(() => { armTimer = null; arm.classList.remove("hidden"); }, 2000);
    }
    arm.addEventListener("click", () => { arm.classList.add("hidden"); rend.play(); });
    CH.onmessage = (ev) => {
      const m = ev.data || {};
      if (m.t === "box") {
        got = true; lastBox = m.box;
        const wasVideo = m.resume && m.box.view && m.box.view.kind === "video";
        rend.apply(m.box, wasVideo ? m.at : undefined, wasVideo ? m.playing : undefined);
        // when a brand new video starts the arm pill logic restarts
        armTimer = null;
      } else if (m.t === "cmd") {
        if (m.c === "snap") {
          const [a, b] = m.v.ratio.split(":").map(Number);
          const cw = window.outerWidth - window.innerWidth, ch = window.outerHeight - window.innerHeight;
          const iw = window.innerWidth, ih = Math.round(iw * b / a);
          try { window.resizeTo(iw + cw, ih + ch); } catch (e) {}
        } else if (m.c === "audio") rend.applyAudio();
        else rend.cmd(m.c, m.v);
      } else if (m.t === "blob") {
        blobs.set(m.pid, URL.createObjectURL(m.blob));
        const w = waiting.get(m.pid);
        if (w) { waiting.delete(m.pid); w(blobs.get(m.pid)); }
      }
    };
    const hello = () => CH && CH.postMessage({ t: "hello" });
    hello();
    const helloTimer = setInterval(() => { if (got) clearInterval(helloTimer); else hello(); }, 1000);
    window.addEventListener("pagehide", () => CH && CH.postMessage({ t: "bye" }));
    // blank until the console speaks: show the slate
    rend.apply({ ratio: "16:9", bug: true, lower: true, caps: false, guides: false, fill: false, vol: 100, muted: false, duck: false, view: { kind: "idle" } });
    document.addEventListener("dblclick", () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); });
    document.addEventListener("keydown", (e) => { if (e.key === "f" || e.key === "F") document.dispatchEvent(new Event("dblclick")); });
    let curTimer;
    document.addEventListener("mousemove", () => { $("#stageRoot").classList.add("show-cursor"); clearTimeout(curTimer); curTimer = setTimeout(() => $("#stageRoot").classList.remove("show-cursor"), 1800); });
    return;
  }

  // ============================================================ the console
  const box = Object.assign(
    { ratio: "16:9", bug: true, lower: true, caps: true, guides: false, fill: false, vol: 100, muted: false, duck: false },
    load("pip.box", {})
  );
  box.view = { kind: "idle" };
  let nonce = 0;
  let popped = false, stageWin = null, stageWatch = null, lastStatus = null;

  // photo + file store: id -> { id, blob?, url?, name }
  const photos = [];
  const store = new Map();
  let photoIdx = -1;
  let dbp = null;
  function idb() {
    if (dbp) return dbp;
    dbp = new Promise((res) => {
      try {
        const r = indexedDB.open("cc-pip", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("photos", { keyPath: "id" });
        r.onsuccess = () => res(r.result);
        r.onerror = () => res(null);
      } catch (e) { res(null); }
    });
    return dbp;
  }
  async function dbRun(mode, fn) {
    const db = await idb();
    if (!db) return null;
    return new Promise((res) => { try { const tx = db.transaction("photos", mode); const rq = fn(tx.objectStore("photos")); tx.oncomplete = () => res(rq && rq.result); tx.onerror = () => res(null); } catch (e) { res(null); } });
  }
  function srcUrl(pid) {
    if (!pid) return Promise.resolve(null);
    if (pid.startsWith("url:")) return Promise.resolve(pid.slice(4));
    const rec = store.get(pid);
    if (!rec) return Promise.resolve(null);
    if (!rec.obj) rec.obj = URL.createObjectURL(rec.blob);
    return Promise.resolve(rec.obj);
  }

  // transcripts (our show)
  let videos = [], byId = new Map();
  const ready = fetch("../data/transcripts.json").then((r) => r.json()).then((d) => {
    videos = d.videos;
    let secs = 0, oldest = "99999999", newest = "0";
    for (const v of videos) {
      for (const x of v.l) x[1] = kfix(x[1]);
      v.n = v.l.map((x) => norm(x[1]));
      v.nt = norm(v.t + " " + (v.desc || ""));
      byId.set(v.id, v);
      secs += v.s; if (v.d < oldest) oldest = v.d; if (v.d > newest) newest = v.d;
    }
    $("#sMeta").textContent = videos.length + " videos · " + Math.round(secs / 3600) + " hours of tape · " + fmtDate(oldest) + " to " + fmtDate(newest);
  }).catch(() => { $("#sMeta").textContent = "Couldn't load the episodes. Refresh to try again."; });

  const local = createRenderer($("#frame"), {
    live: true, getSrc: srcUrl,
    getLines: (id) => ready.then(() => { const v = byId.get(id); return v && !v.bc ? v.l : null; }),
    onStatus: (s) => gotStatus(s),
    onError: (m) => toast(m, 4000),
  });

  function send(opts) {
    opts = opts || {};
    local.apply(box, undefined, undefined);
    if (popped && CH) CH.postMessage({ t: "box", box: JSON.parse(JSON.stringify(box)) });
  }
  function command(c, v) {
    if (popped && CH) CH.postMessage({ t: "cmd", c, v }); else local.cmd(c, v);
  }
  function persistOpts() { const { view, ...rest } = box; save("pip.box", rest); }

  // ---- video views
  function showVideo(v, quiet) {
    box.view = Object.assign({ kind: "video", n: ++nonce }, v);
    send();
    if (!quiet) toast("On the box: " + (v.title || v.name || "video"));
    updateNow();
  }
  function showStatusless() { lastStatus = null; gotStatus({ playing: false, cur: 0, dur: 0 }); }

  // ---- queue
  let queue = load("pip.queue", []);
  function saveQueue() { save("pip.queue", queue.filter((x) => x.src !== "file")); }
  function addQueue(v) { queue.push(v); saveQueue(); renderQueue(); toast("Up next: " + queue.length); }
  function nextQueue() {
    if (!queue.length) { toast("Nothing up next."); return; }
    const v = queue.shift(); saveQueue(); renderQueue(); showVideo(v); setTab("video");
  }
  function renderQueue() {
    $("#qCount").textContent = queue.length ? queue.length + (queue.length === 1 ? " clip" : " clips") : "empty";
    $("#queue").innerHTML = queue.map((v, i) => "<li><b>" + (i + 1) + "</b><span>" + esc((v.meta && v.meta.when ? v.meta.when + " · " : "") + (v.title || v.name || v.id)) + '</span><button data-qgo="' + i + '">Box</button><button data-qrm="' + i + '" aria-label="Remove">x</button></li>').join("");
  }

  // ---- search
  const PRESETS = ["on record", "guarantee", "mark my words", "bust", "overrated", "trash", "never", "lock it in", "i'm telling you", "calling it"];
  let sMode = "show", terms = [], hits = [], eps = [], ytRes = [], shown = 25;
  function parse(q) {
    q = q.trim();
    const quoted = /^".+"$/.test(q);
    const n = norm(quoted ? q.slice(1, -1) : q);
    if (!n) return { terms: [], phrase: false };
    return quoted ? { terms: [n], phrase: true } : { terms: n.split(" "), phrase: false };
  }
  function searchOne(q) {
    const { terms: t, phrase } = parse(q);
    const out = { terms: t, hits: [], episodes: [] };
    if (!t.length) return out;
    const res = t.map((x) => new RegExp("(^| )" + escRe(x)));
    const span = phrase || t.length === 1 ? 3 : 6;
    for (const v of videos) {
      if (res.every((r) => r.test(v.nt))) out.episodes.push(v);
      let lastSec = -1e9;
      for (let i = 0; i < v.n.length; i++) {
        const sec = v.l[i][0];
        if (sec < lastSec + 25) continue;
        const line = v.n[i];
        if (phrase) {
          const first = t[0].split(" ")[0];
          if (!new RegExp("(^| )" + escRe(first)).test(line)) continue;
          if (!res[0].test(v.n.slice(i, i + span).join(" "))) continue;
        } else {
          if (!res.some((r) => r.test(line))) continue;
          if (t.length > 1 && !res.every((r) => r.test(v.n.slice(i, i + span).join(" ")))) continue;
        }
        out.hits.push({ v, i, sec });
        lastSec = sec;
      }
    }
    return out;
  }
  function searchShow(q) {
    const alts = q.split(/\s+or\s+|\s*\|\s*/i).map((x) => x.trim()).filter(Boolean);
    const parts = alts.length ? alts : [q];
    terms = []; hits = []; eps = [];
    const seen = new Set(), byVideo = new Map();
    for (const part of parts) {
      const r = searchOne(part);
      for (const t of r.terms) if (!terms.includes(t)) terms.push(t);
      for (const v of r.episodes) if (!seen.has(v.id)) { seen.add(v.id); eps.push(v); }
      for (const h of r.hits) { if (!byVideo.has(h.v.id)) byVideo.set(h.v.id, []); byVideo.get(h.v.id).push(h); }
    }
    for (const list of byVideo.values()) {
      list.sort((x, y) => x.sec - y.sec);
      let last = -1e9;
      for (const h of list) { if (h.sec < last + 25) continue; hits.push(h); last = h.sec; }
    }
    hits.sort((a, b) => b.v.d.localeCompare(a.v.d) || a.sec - b.sec);
  }
  function showView(v, sec, snippet) {
    return { kind: "video", src: "yt", id: v.id, start: Math.max(0, sec - 3), title: v.t, show: true, meta: { tag: "RECEIPT", when: fmtDate(v.d), ago: ago(v.d), ep: v.t }, quote: snippet || "" };
  }
  function renderShow() {
    const box_ = $("#sRes");
    if (!terms.length) { box_.innerHTML = ""; return; }
    const w = terms.flatMap((t) => t.split(" ")).filter((x) => x.length > 1);
    let html = "";
    const vids = new Set(hits.map((h) => h.v.id)).size;
    html += '<div class="smeta"><b>' + hits.length + "</b> " + (hits.length === 1 ? "receipt" : "receipts") + " in <b>" + vids + "</b> " + (vids === 1 ? "video" : "videos") + "</div>";
    const only = eps.filter((v) => !hits.some((h) => h.v.id === v.id)).slice(0, 5);
    only.forEach((v, k) => {
      html += '<div class="hit"><button class="th" data-ep="' + k + '"><img loading="lazy" alt="" src="https://i.ytimg.com/vi/' + v.id + '/mqdefault.jpg"></button><div><div class="d">' + fmtDate(v.d) + "<small>VIDEO MATCH</small></div><div class=\"tt\">" + esc(v.t) + '</div><div class="acts"><button class="btn y" data-ep="' + k + '">Box</button><button class="btn" data-epq="' + k + '">+ Next</button></div></div></div>';
    });
    if (!hits.length && !only.length) html += '<div class="empty">No receipts for that. Try fewer words, or one name.</div>';
    hits.slice(0, shown).forEach((h, k) => {
      const v = h.v;
      const snippet = kfix(v.l.slice(Math.max(0, h.i - 1), h.i + 3).map((x) => x[1]).join(" "));
      html += '<div class="hit"><button class="th" data-hit="' + k + '"><img loading="lazy" alt="" src="https://i.ytimg.com/vi/' + v.id + '/mqdefault.jpg"><span class="at">' + ts(h.sec) + '</span></button><div><div class="d">' + fmtDate(v.d) + "<small>" + ago(v.d) + '</small></div><div class="tt">' + esc(v.t) + '</div><div class="q">' + highlight(snippet, w) + '</div><div class="acts"><button class="btn y" data-hit="' + k + '">Box</button><button class="btn" data-hitq="' + k + '">+ Next</button></div></div></div>';
    });
    if (hits.length > shown) html += '<button class="btn more" data-more="1" style="margin:12px auto;display:block">Show ' + Math.min(25, hits.length - shown) + " more</button>";
    box_.innerHTML = html;
    state.eps = only;
  }
  const state = { eps: [] };
  async function runSearch() {
    const q = $("#sq").value.trim();
    if (!q) { $("#sRes").innerHTML = ""; return; }
    const link = parseYouTube(q);
    if (link && /youtu|^[\w-]{11}$/.test(q)) { showVideo({ kind: "video", src: "yt", id: link.id, start: link.start, title: "YouTube " + link.id, meta: { tag: "CLIP", when: "YouTube", ago: "", ep: "" } }); setTab("video"); return; }
    if (sMode === "yt") {
      $("#sRes").innerHTML = '<div class="empty">Searching YouTube...</div>';
      try { const r = await fetch("/api/yt?q=" + encodeURIComponent(q)); ytRes = (await r.json()).results || []; } catch (e) { ytRes = []; }
      if (!ytRes.length) { $("#sRes").innerHTML = '<div class="empty">Nothing came back. Try different words, or paste a link.</div>'; return; }
      $("#sRes").innerHTML = ytRes.map((v, k) => '<div class="hit"><button class="th" data-yt="' + k + '"><img loading="lazy" alt="" src="' + esc(v.thumb) + '">' + (v.length ? '<span class="at">' + esc(v.length) + "</span>" : "") + '</button><div><div class="d">' + esc(v.channel) + "<small>" + esc(v.published || "") + '</small></div><div class="tt" style="white-space:normal">' + esc(v.title) + '</div><div class="acts"><button class="btn y" data-yt="' + k + '">Box</button><button class="btn" data-ytq="' + k + '">+ Next</button></div></div></div>').join("");
      return;
    }
    shown = 25;
    await ready;
    searchShow(q);
    renderShow();
  }
  function ytView(v) { return { kind: "video", src: "yt", id: v.id ? v.id : v, start: 0, title: v.title, meta: { tag: "CLIP", when: v.channel || "YouTube", ago: v.published || "", ep: v.title } }; }

  function renderChips() {
    $("#sChips").innerHTML = sMode === "show" ? PRESETS.map((p) => '<button class="chip" data-q="' + esc(p) + '">' + esc(p) + "</button>").join("") : "";
    $("#sq").placeholder = sMode === "yt" ? "Search YouTube, or paste a link (/)" : "Search everything we've ever said (/)";
  }

  // ---- video tab
  function loadLink(txt) {
    txt = txt.trim();
    if (!txt) return false;
    const yt = parseYouTube(txt);
    if (yt && /youtu|^[\w-]{11}$/.test(txt)) { showVideo({ src: "yt", id: yt.id, start: yt.start, title: "YouTube " + yt.id, meta: { tag: "CLIP", when: "YouTube", ago: "", ep: "" } }); return true; }
    if (/^https?:\/\/\S+\.(mp4|webm|mov|m4v)(\?\S*)?$/i.test(txt)) { showVideo({ src: "url", url: txt, start: 0, title: txt.split("/").pop().split("?")[0] }); return true; }
    return false;
  }
  function addFileVideo(file) {
    const id = "f" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    store.set(id, { id, blob: file, name: file.name });
    showVideo({ src: "file", pid: id, start: 0, title: file.name, name: file.name });
    setTab("video");
  }
  function updateNow() {
    const v = box.view;
    $("#vNow").textContent = v.kind === "video" ? (v.meta && v.meta.when ? v.meta.when + " · " : "") + (v.title || v.name || "") : "Nothing loaded";
  }
  let scrubbing = false;
  function gotStatus(s) {
    lastStatus = s;
    if (box.view.kind !== "video") return;
    const bv = box.view;
    if (s.ytTitle && bv.src === "yt" && /^YouTube /.test(bv.title || "") && s.id === bv.id) {
      bv.title = s.ytTitle;
      if (bv.meta && !bv.meta.ep) bv.meta.ep = s.ytTitle;
      send(); updateNow();
    }
    $("#vCur").textContent = ts(s.cur); $("#vDur").textContent = ts(s.dur);
    if (!scrubbing && s.dur) $("#vScrub").value = Math.round((s.cur / s.dur) * 1000);
    const pb = $("#vPlay");
    pb.textContent = s.ended ? "Replay" : s.playing ? "Pause" : "Play";
  }

  // ---- photos
  function curPhoto() { return photos[photoIdx] || null; }
  function showPhoto(i, keepZoom) {
    if (!photos.length) return;
    photoIdx = (i + photos.length) % photos.length;
    const p = photos[photoIdx];
    const prev = box.view;
    const same = keepZoom && prev.kind === "photo" && prev.pid === p.id;
    box.view = { kind: "photo", pid: p.id, zoom: same ? prev.zoom : 1, x: same ? prev.x : 0, y: same ? prev.y : 0 };
    $("#pZoom").value = Math.round(box.view.zoom * 100);
    send(); renderThumbs();
  }
  function pushBlob(pid) {
    const rec = store.get(pid);
    if (popped && CH && rec && rec.blob) CH.postMessage({ t: "blob", pid, blob: rec.blob });
  }
  async function addPhotoBlob(blob, name, show) {
    const id = "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    const rec = { id, blob, name: name || "Photo" };
    store.set(id, rec); photos.push(rec);
    dbRun("readwrite", (s) => s.put({ id, blob, name: rec.name, at: Date.now() }));
    renderThumbs();
    if (show !== false) showPhoto(photos.length - 1);
  }
  function addPhotoUrl(url) {
    const id = "url:" + url;
    if (photos.some((p) => p.id === id)) return showPhoto(photos.findIndex((p) => p.id === id));
    const rec = { id, url, name: url.split("/").pop().split("?")[0] || "Image" };
    photos.push(rec);
    dbRun("readwrite", (s) => s.put({ id, url, name: rec.name, at: Date.now() }));
    renderThumbs(); showPhoto(photos.length - 1);
  }
  function removePhoto() {
    const p = curPhoto();
    if (!p) return;
    photos.splice(photoIdx, 1); store.delete(p.id);
    dbRun("readwrite", (s) => s.delete(p.id));
    if (!photos.length) { photoIdx = -1; box.view = { kind: "idle" }; send(); renderThumbs(); return; }
    showPhoto(Math.min(photoIdx, photos.length - 1));
  }
  function renderThumbs() {
    $("#thumbs").innerHTML = photos.map((p, i) => '<button data-pi="' + i + '" class="' + (i === photoIdx && box.view.kind === "photo" ? "on" : "") + '"><i>' + (i + 1) + '</i><img alt="" data-pid="' + esc(p.id) + '"></button>').join("");
    document.querySelectorAll("#thumbs img").forEach((img) => srcUrl(img.dataset.pid).then((u) => { if (u) img.src = u; }));
  }
  function setZoom(z) {
    if (box.view.kind !== "photo") return;
    box.view = Object.assign({}, box.view, { zoom: clamp(z, 1, 4) });
    if (box.view.zoom === 1) { box.view.x = 0; box.view.y = 0; }
    $("#pZoom").value = Math.round(box.view.zoom * 100);
    send();
  }

  // ---- cards
  const STAMPS = ["Freezing cold", "Aged like milk", "Called it", "Hot take", "Breaking", "Stat"];
  let score = { a: 0, b: 0 };
  let clock = { total: 120, left: 120, endAt: null };
  function takeCard() { return { type: "take", tag: $("#cTag").value.trim(), head: $("#cHead").value.trim(), sub: $("#cSub").value.trim(), src: $("#cSrc").value.trim(), inv: $("#cInv").checked }; }
  function scoreCard() { return { type: "score", label: $("#sLabel").value.trim(), an: $("#sNameA").value.trim(), bn: $("#sNameB").value.trim(), as: score.a, bs: score.b }; }
  function clockCard() { return { type: "clock", label: $("#kLabel").value.trim(), total: clock.total, left: clock.left, endAt: clock.endAt }; }
  function showCard(c) { box.view = { kind: "card", card: c }; send(); }
  function liveCard(type) { return box.view.kind === "card" && box.view.card.type === type; }
  let cardTimer;
  function liveUpdate() { clearTimeout(cardTimer); cardTimer = setTimeout(() => { if (liveCard("take")) showCard(takeCard()); }, 120); }
  let saved = load("pip.cards", []);
  function renderSaved() {
    $("#savedCount").textContent = saved.length ? saved.length + " saved" : "none yet";
    $("#saved").innerHTML = saved.map((c, i) => '<div class="sv"><button class="go" data-sv="' + i + '">' + esc((c.tag ? c.tag + " · " : "") + c.head) + '</button><button class="x" data-svx="' + i + '" aria-label="Delete">x</button></div>').join("");
  }
  function fillTake(c) { $("#cTag").value = c.tag || ""; $("#cHead").value = c.head || ""; $("#cSub").value = c.sub || ""; $("#cSrc").value = c.src || ""; $("#cInv").checked = !!c.inv; }
  function clockLeft() { return clock.endAt ? Math.max(0, Math.ceil((clock.endAt - Date.now()) / 1000)) : clock.left; }
  function setClock(left, running) {
    clock.left = left; clock.endAt = running ? Date.now() + left * 1000 : null;
    if (liveCard("clock") || running) showCard(clockCard());
  }

  // ---- tabs, layout, options
  let tab = "search";
  function setTab(t) {
    tab = t;
    document.querySelectorAll(".pad").forEach((b) => b.classList.toggle("on", b.dataset.tab === t));
    document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("hidden", p.id !== "p-" + t));
  }
  let layout = load("pip.layout", "auto");
  const LAYOUTS = ["auto", "rail", "wide", "strip"];
  function applyLayout() {
    const w = innerWidth, h = innerHeight;
    const eff = layout !== "auto" ? layout : w < 760 ? "rail" : h < 540 && w > 900 ? "strip" : "wide";
    $("#console").dataset.eff = eff;
    $("#layoutBtn").textContent = "Layout: " + (layout === "auto" ? "auto" : layout);
  }
  function syncOpts() {
    $("#ratioSel").value = box.ratio;
    $("#optBug").checked = box.bug; $("#optLower").checked = box.lower; $("#optCaps").checked = box.caps; $("#optGuides").checked = box.guides; $("#optFill").checked = box.fill;
    $("#vMute").classList.toggle("on", box.muted); $("#vDuck").classList.toggle("on", box.duck);
    $("#vVol").value = box.vol;
  }
  function setAir() {
    const c = $("#airChip");
    c.textContent = popped ? "BOX WINDOW LIVE" : "THIS WINDOW";
    c.classList.toggle("live", popped);
    $("#popBtn").textContent = popped ? "Focus box window" : "Pop out box";
    $("#snapBtn").disabled = !popped;
  }
  function audioChanged() { persistOpts(); syncOpts(); local.applyAudio(); if (popped && CH) CH.postMessage({ t: "box", box: JSON.parse(JSON.stringify(box)), audioOnly: true }); }

  function popOut() {
    if (!CH) { toast("This browser can't open a box window. Use Chrome."); return; }
    if (popped && stageWin && !stageWin.closed) { stageWin.focus(); return; }
    const [w, h] = RATIOS[box.ratio] || RATIOS["16:9"];
    stageWin = window.open(location.pathname + "?stage", "cc-pip-box", "popup=yes,width=" + w + ",height=" + h);
    if (!stageWin) { toast("Pop-ups are blocked for this page. Allow them, then tap Pop out box again.", 5000); return; }
    toast("Box window open. Pick it in Riverside's share list: Color Commentary BOX.", 5000);
    clearInterval(stageWatch);
    stageWatch = setInterval(() => { if (stageWin && stageWin.closed) stageGone(); }, 800);
  }
  function stageGone() {
    clearInterval(stageWatch);
    if (!popped) return;
    popped = false; stageWin = null;
    local.setLive(true, lastStatus ? lastStatus.cur : 0);
    setAir(); toast("Box window closed. The box is back in this window.");
  }

  // ---- channel (console side)
  if (CH) {
    CH.onmessage = (ev) => {
      const m = ev.data || {};
      if (m.t === "hello") {
        const wasPopped = popped;
        popped = true;
        const at = lastStatus ? lastStatus.cur : local.last;
        const playing = lastStatus ? lastStatus.playing : true;
        local.setLive(false);
        setAir();
        CH.postMessage({ t: "box", box: JSON.parse(JSON.stringify(box)), resume: true, at, playing });
        if (box.view.kind === "photo") pushBlob(box.view.pid);
        if (!wasPopped && !stageWatch) stageWatch = setInterval(() => { if (stageWin && stageWin.closed) stageGone(); }, 800);
      } else if (m.t === "status") { if (popped) gotStatus(m.s); }
      else if (m.t === "bye") { stageGone(); }
      else if (m.t === "err") { toast(m.m, 4000); }
      else if (m.t === "need") { const rec = store.get(m.pid); if (rec && rec.blob) CH.postMessage({ t: "blob", pid: m.pid, blob: rec.blob }); }
    };
  }

  // ---------- wiring ----------
  $("#pads").addEventListener("click", (e) => { const b = e.target.closest(".pad"); if (b) setTab(b.dataset.tab); });
  $("#popBtn").onclick = popOut;
  $("#snapBtn").onclick = () => { if (popped && CH) CH.postMessage({ t: "cmd", c: "snap", v: { ratio: box.ratio } }); };
  $("#clearBtn").onclick = clearBox;
  function clearBox() { box.view = { kind: "idle" }; send(); renderThumbs(); toast("Box cleared"); }
  function cycleLayout() { layout = LAYOUTS[(LAYOUTS.indexOf(layout) + 1) % LAYOUTS.length]; save("pip.layout", layout); applyLayout(); toast("Layout: " + layout); }
  $("#layoutBtn").onclick = cycleLayout;
  window.addEventListener("resize", applyLayout);

  $("#ratioSel").onchange = (e) => { box.ratio = e.target.value; persistOpts(); send(); if (popped && CH) setTimeout(() => CH.postMessage({ t: "cmd", c: "snap", v: { ratio: box.ratio } }), 150); };
  for (const [id, key] of [["#optBug", "bug"], ["#optLower", "lower"], ["#optCaps", "caps"], ["#optGuides", "guides"], ["#optFill", "fill"]]) {
    $(id).onchange = (e) => { box[key] = e.target.checked; persistOpts(); send(); };
  }

  // search
  $("#sForm").onsubmit = (e) => { e.preventDefault(); runSearch(); };
  document.querySelectorAll("#p-search .modes button").forEach((b) => b.onclick = () => {
    sMode = b.dataset.m;
    document.querySelectorAll("#p-search .modes button").forEach((x) => x.classList.toggle("on", x === b));
    $("#sRes").innerHTML = ""; renderChips(); if ($("#sq").value.trim()) runSearch();
  });
  $("#sChips").onclick = (e) => { const c = e.target.closest(".chip"); if (c) { $("#sq").value = '"' + c.dataset.q + '"'; runSearch(); } };
  $("#sRes").onclick = (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    const d = t.dataset;
    if (d.hit != null || d.hitq != null) {
      const k = +(d.hit != null ? d.hit : d.hitq), h = hits[k];
      const snippet = kfix(h.v.l.slice(Math.max(0, h.i - 1), h.i + 3).map((x) => x[1]).join(" "));
      const v = showView(h.v, h.sec, snippet);
      if (d.hit != null) { showVideo(v); } else addQueue(v);
    } else if (d.ep != null || d.epq != null) {
      const v0 = state.eps[+(d.ep != null ? d.ep : d.epq)];
      const v = showView(v0, 3); v.start = 0;
      if (d.ep != null) showVideo(v); else addQueue(v);
    } else if (d.yt != null || d.ytq != null) {
      const v0 = ytRes[+(d.yt != null ? d.yt : d.ytq)];
      const v = ytView(v0);
      if (d.yt != null) showVideo(v); else addQueue(v);
    } else if (d.more) { shown += 25; renderShow(); }
  };

  // video
  $("#vForm").onsubmit = (e) => { e.preventDefault(); if (loadLink($("#vq").value)) $("#vq").value = ""; else toast("Not a link I can play. YouTube links and direct .mp4 links work."); };
  $("#vPick").onclick = () => $("#vFile").click();
  $("#vFile").onchange = (e) => { const f = e.target.files[0]; if (f) addFileVideo(f); e.target.value = ""; };
  $("#transport").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-v]");
    if (!b) return;
    const a = b.dataset.v;
    if (a === "back") command("rel", -5); else if (a === "fwd") command("rel", 5); else if (a === "toggle") command("toggle");
    else if (a === "mute") { box.muted = !box.muted; audioChanged(); }
    else if (a === "duck") { box.duck = !box.duck; audioChanged(); }
  });
  const scrub = $("#vScrub");
  scrub.addEventListener("pointerdown", () => { scrubbing = true; });
  scrub.addEventListener("input", () => { if (lastStatus && lastStatus.dur) command("seek", (scrub.value / 1000) * lastStatus.dur); });
  scrub.addEventListener("change", () => { scrubbing = false; });
  window.addEventListener("pointerup", () => { scrubbing = false; });
  $("#vVol").oninput = (e) => { box.vol = +e.target.value; audioChanged(); };
  $("#qNext").onclick = nextQueue;
  $("#qClear").onclick = () => { queue = []; saveQueue(); renderQueue(); };
  $("#queue").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.qgo != null) { const [v] = queue.splice(+b.dataset.qgo, 1); saveQueue(); renderQueue(); showVideo(v); }
    else if (b.dataset.qrm != null) { queue.splice(+b.dataset.qrm, 1); saveQueue(); renderQueue(); }
  };

  // photos
  $("#pPick").onclick = () => $("#pFile").click();
  $("#pFile").onchange = (e) => { [...e.target.files].forEach((f, i, a) => addPhotoBlob(f, f.name, i === a.length - 1)); e.target.value = ""; };
  $("#pUrlForm").onsubmit = (e) => { e.preventDefault(); const u = $("#pUrl").value.trim(); if (/^https?:\/\//i.test(u)) { addPhotoUrl(u); $("#pUrl").value = ""; } else toast("That needs to start with https://"); };
  $("#thumbs").onclick = (e) => { const b = e.target.closest("button[data-pi]"); if (b) showPhoto(+b.dataset.pi); };
  $("#p-photos .tools").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-ph]");
    if (!b) return;
    const a = b.dataset.ph;
    if (a === "prev") showPhoto(photoIdx - 1); else if (a === "next") showPhoto(photoIdx + 1);
    else if (a === "reset") { if (box.view.kind === "photo") { box.view = Object.assign({}, box.view, { zoom: 1, x: 0, y: 0 }); $("#pZoom").value = 100; send(); } }
    else if (a === "remove") removePhoto();
  });
  $("#pZoom").oninput = (e) => setZoom(+e.target.value / 100);
  // drag to move, scroll to zoom, on the monitor
  const mon = $("#frame");
  let drag = null, raf = 0;
  mon.addEventListener("pointerdown", (e) => { if (box.view.kind !== "photo") return; drag = { x: e.clientX, y: e.clientY, vx: box.view.x || 0, vy: box.view.y || 0 }; mon.setPointerCapture(e.pointerId); mon.classList.add("drag"); });
  mon.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const r = mon.getBoundingClientRect();
    box.view = Object.assign({}, box.view, { x: drag.vx + ((e.clientX - drag.x) / r.width) * 100, y: drag.vy + ((e.clientY - drag.y) / r.height) * 100 });
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; send(); });
  });
  mon.addEventListener("pointerup", () => { drag = null; mon.classList.remove("drag"); });
  mon.addEventListener("wheel", (e) => { if (box.view.kind !== "photo") return; e.preventDefault(); setZoom((box.view.zoom || 1) * (1 - e.deltaY * 0.0015)); }, { passive: false });

  // cards
  $("#stamps").innerHTML = STAMPS.map((s) => '<button type="button" data-st="' + esc(s) + '">' + esc(s) + "</button>").join("");
  $("#stamps").onclick = (e) => { const b = e.target.closest("button"); if (b) { $("#cTag").value = b.dataset.st.toUpperCase(); if (liveCard("take")) showCard(takeCard()); } };
  ["#cTag", "#cHead", "#cSub", "#cSrc", "#cInv"].forEach((s) => $(s).addEventListener("input", liveUpdate));
  $("#cShow").onclick = () => { if (!takeCard().head && !takeCard().tag) { toast("Type something first."); return; } showCard(takeCard()); };
  $("#cSave").onclick = () => { const c = takeCard(); if (!c.head) { toast("Nothing to save yet."); return; } saved.unshift(c); saved = saved.slice(0, 30); save("pip.cards", saved); renderSaved(); toast("Saved"); };
  $("#saved").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.sv != null) { const c = saved[+b.dataset.sv]; fillTake(c); document.querySelector('#p-cards .modes [data-c="take"]').click(); showCard(c); }
    else if (b.dataset.svx != null) { saved.splice(+b.dataset.svx, 1); save("pip.cards", saved); renderSaved(); }
  };
  document.querySelectorAll("#p-cards .modes button").forEach((b) => b.onclick = () => {
    document.querySelectorAll("#p-cards .modes button").forEach((x) => x.classList.toggle("on", x === b));
    for (const k of ["take", "score", "clock"]) $("#cf-" + k).classList.toggle("hidden", k !== b.dataset.c);
  });
  function scoreChanged() { $("#sNumA").textContent = score.a; $("#sNumB").textContent = score.b; if (liveCard("score")) showCard(scoreCard()); }
  $("#cf-score").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-s]");
    if (!b) return;
    const [side, op] = b.dataset.s.split("");
    const k = side.toLowerCase();
    score[k] = Math.max(0, score[k] + (op === "+" ? 1 : -1));
    scoreChanged();
  });
  ["#sLabel", "#sNameA", "#sNameB"].forEach((s) => $(s).addEventListener("input", () => { if (liveCard("score")) showCard(scoreCard()); }));
  $("#sShow").onclick = () => showCard(scoreCard());
  $("#sReset").onclick = () => { score = { a: 0, b: 0 }; scoreChanged(); };
  $("#kLabel").addEventListener("input", () => { if (liveCard("clock")) showCard(clockCard()); });
  function clockTotal() { return clamp(+$("#kMin").value || 0, 0, 99) * 60 + clamp(+$("#kSec").value || 0, 0, 59); }
  $("#kMin").onchange = $("#kSec").onchange = () => { clock.total = clockTotal(); if (!clock.endAt) { clock.left = clock.total; if (liveCard("clock")) showCard(clockCard()); } };
  $("#kGo").onclick = () => { clock.total = clockTotal(); const left = clock.endAt ? clockLeft() : (clock.left > 0 && clock.left < clock.total ? clock.left : clock.total); if (left <= 0) return; setClock(left, true); };
  $("#kPause").onclick = () => { if (clock.endAt) { setClock(clockLeft(), false); showCard(clockCard()); } };
  $("#kReset").onclick = () => { clock.total = clockTotal(); setClock(clock.total, false); showCard(clockCard()); };
  $("#cf-clock").addEventListener("click", (e) => { const b = e.target.closest("button[data-k]"); if (!b) return; const d = +b.dataset.k; const left = Math.max(1, clockLeft() + d); setClock(left, !!clock.endAt); showCard(clockCard()); });

  // paste and drop anywhere
  function isTyping(t) {
    if (!t) return false;
    if (t.tagName === "INPUT") return !/^(range|checkbox|radio|button|file|submit)$/.test(t.type);
    return t.tagName === "TEXTAREA" || t.tagName === "SELECT" || !!t.isContentEditable;
  }
  // buttons give focus back after a click so Space and the arrows stay on the box
  document.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) b.blur(); });
  document.addEventListener("keyup", (e) => { if (e.key === " " && !isTyping(e.target)) e.preventDefault(); });
  document.addEventListener("paste", (e) => {
    const items = [...(e.clipboardData ? e.clipboardData.items : [])];
    const img = items.find((i) => i.type.startsWith("image/"));
    if (img && !isTyping(e.target)) { e.preventDefault(); addPhotoBlob(img.getAsFile(), "Pasted " + new Date().toLocaleTimeString(), true); setTab("photos"); toast("Photo on the box"); return; }
    if (isTyping(e.target)) return;
    const txt = e.clipboardData && e.clipboardData.getData("text");
    if (txt) {
      if (/^https?:\/\/\S+\.(png|jpe?g|gif|webp|avif)(\?\S*)?$/i.test(txt.trim())) { addPhotoUrl(txt.trim()); setTab("photos"); }
      else if (loadLink(txt)) setTab("video");
    }
  });
  const over = (on) => { document.querySelectorAll(".drop").forEach((d) => d.classList.toggle("over", on)); };
  window.addEventListener("dragover", (e) => { e.preventDefault(); over(true); });
  window.addEventListener("dragleave", (e) => { if (!e.relatedTarget) over(false); });
  window.addEventListener("drop", (e) => {
    e.preventDefault(); over(false);
    const files = [...(e.dataTransfer ? e.dataTransfer.files : [])];
    const imgs = files.filter((f) => f.type.startsWith("image/")), vids = files.filter((f) => f.type.startsWith("video/"));
    if (imgs.length) { imgs.forEach((f, i) => addPhotoBlob(f, f.name, i === imgs.length - 1)); setTab("photos"); }
    else if (vids.length) addFileVideo(vids[0]);
    else { const txt = e.dataTransfer && e.dataTransfer.getData("text"); if (txt && loadLink(txt)) setTab("video"); }
  });

  // keys: plain letters and arrows, and only when this window has focus
  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (isTyping(e.target)) { if (e.key === "Escape") e.target.blur(); return; }
    const k = e.key;
    if (k >= "1" && k <= "4") setTab(["search", "video", "photos", "cards"][+k - 1]);
    else if (k === " ") { e.preventDefault(); command("toggle"); }
    else if (k === "ArrowLeft") { e.preventDefault(); tab === "photos" ? showPhoto(photoIdx - 1) : command("rel", -5); }
    else if (k === "ArrowRight") { e.preventDefault(); tab === "photos" ? showPhoto(photoIdx + 1) : command("rel", 5); }
    else if (k === "n" || k === "N") nextQueue();
    else if (k === "b" || k === "B") clearBox();
    else if (k === "m" || k === "M") { box.muted = !box.muted; audioChanged(); }
    else if (k === "d" || k === "D") { box.duck = !box.duck; audioChanged(); }
    else if (k === "p" || k === "P") popOut();
    else if (k === "l" || k === "L") cycleLayout();
    else if (k === "/") { e.preventDefault(); setTab("search"); $("#sq").focus(); }
  });

  // ---------- start ----------
  idb().then(() => dbRun("readonly", (s) => s.getAll())).then((rows) => {
    (rows || []).sort((a, b) => a.at - b.at).forEach((r) => {
      const rec = { id: r.id, blob: r.blob, url: r.url, name: r.name };
      photos.push(rec); if (r.blob) store.set(r.id, rec);
    });
    renderThumbs();
  });
  window.addEventListener("pagehide", () => { if (stageWin && !stageWin.closed) { /* leave the box window open */ } });
  syncOpts(); setAir(); applyLayout(); renderChips(); renderQueue(); renderSaved(); updateNow();
  local.apply(box);
  window.__pip = { box, local, get popped() { return popped; } }; // for testing
})();
