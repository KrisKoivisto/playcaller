// Receipts YouTube search proxy. v1 · Dec 16, 2026 · CURRENT
// GET /api/yt?q=terms  ->  { results: [{ id, title, channel, length, published, views, thumb }] }
// YouTube pages can't be fetched from a browser on another site (CORS), so this runs on Netlify.

const CLIENT = { clientName: "WEB", clientVersion: "2.20241201.00.00", hl: "en", gl: "US" };

function text(t) {
  if (!t) return "";
  if (t.simpleText) return t.simpleText;
  if (t.runs) return t.runs.map((r) => r.text).join("");
  return "";
}

function collect(node, out) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) { node.forEach((n) => collect(n, out)); return; }
  if (node.videoRenderer && node.videoRenderer.videoId) {
    const v = node.videoRenderer;
    out.push({
      id: v.videoId,
      title: text(v.title),
      channel: text(v.ownerText || v.longBylineText),
      length: text(v.lengthText),
      published: text(v.publishedTimeText),
      views: text(v.shortViewCountText || v.viewCountText),
      thumb: `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
      live: !v.lengthText,
    });
    return;
  }
  for (const k in node) collect(node[k], out);
}

async function viaApi(q) {
  const r = await fetch("https://www.youtube.com/youtubei/v1/search?prettyPrint=false", {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": "Mozilla/5.0" },
    body: JSON.stringify({ context: { client: CLIENT }, query: q, params: "EgIQAQ%3D%3D" }),
  });
  if (!r.ok) throw new Error("api " + r.status);
  const out = [];
  collect(await r.json(), out);
  return out;
}

async function viaPage(q) {
  const r = await fetch("https://www.youtube.com/results?hl=en&search_query=" + encodeURIComponent(q), {
    headers: { "User-Agent": "Mozilla/5.0", "Accept-Language": "en-US" },
  });
  const html = await r.text();
  const m = html.match(/var ytInitialData = (\{.*?\});<\/script>/s);
  if (!m) throw new Error("page parse");
  const out = [];
  collect(JSON.parse(m[1]), out);
  return out;
}

exports.handler = async (event) => {
  const q = (((event.queryStringParameters || {}).q) || "").trim().slice(0, 200);
  const headers = { "Content-Type": "application/json", "Cache-Control": "public, max-age=300" };
  if (!q) return { statusCode: 200, headers, body: JSON.stringify({ results: [] }) };
  let results = [];
  let source = "api";
  try {
    results = await viaApi(q);
  } catch (e) {
    source = "page";
  }
  if (!results.length) {
    try { results = await viaPage(q); source = "page"; } catch (e) { source = "none"; }
  }
  const seen = new Set();
  results = results.filter((v) => (seen.has(v.id) ? false : seen.add(v.id))).slice(0, 30);
  return { statusCode: 200, headers, body: JSON.stringify({ results, source }) };
};
