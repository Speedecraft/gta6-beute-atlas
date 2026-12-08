/* GTA 6 Beute-Atlas – app logic. Map data: Open GTA 6 Map (CC BY 4.0). No libraries, works offline. */
{
const CHIPS = [["W", "Unique-Waffen"], ["T", "Waffen"], ["G", "Geld & Raub"], ["D", "Gangs"], ["S", "Juweliere"], ["K", "Karten"], ["H", "Hehler"], ["P", "Sammeln"]];
const COL = {W: "#f6c945", T: "#ff5a5a", G: "#3ddc84", D: "#b06bff", S: "#ff4fa3", K: "#2de2e6", H: "#f2f2f2", P: "#6b7cff"};
const KIND = {weapon: "Waffe", safe: "Safe", bank: "Bank / Tresor", store: "Laden-Überfall", payday: "Payday Loans", towatm: "Geldautomat (abschleppbar)",
  treasure: "Schatz", gang: "Gang-Versteck", card: "Sammelkarte", smash: "Juwelier", fence: "Hehler / Pay 'n' Spray", package: "Verstecktes Paket",
  flamingo: "Kokain-Flamingo", waink: "WAiNK-Scan", magazine: "Magazin / Buch", meteorite: "Meteorit", underwater: "Unterwasserfund",
  bottle: "Flaschenpost", bookswap: "Book Swap", mural: "1010-Mural", kenton: "Kenton-Set", playlist: "Playlist"};
const GMAP = {safe: 1, bank: 1, store: 1, payday: 1, towatm: 1, treasure: 1};
const $ = id => document.getElementById(id);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const chip = t => `<span class="c" style="background:${COL[t]}">${t === "G" ? "$" : t}</span>`;
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
let found = store.get("gta6-found", {});
const st = {cats: new Set(store.get("gta6-cats", ["W", "T", "G", "D", "S", "K", "H"])), open: false, q: "", only: null, sel: null, tiles: store.get("gta6-tiles", true)};
let G = {raids: [], codes: [], chapters: []}, LOOT = [], BY = {};

function cat(l) {
  if (l.k === "weapon") return /^unique-weapon/.test(l.id) || /unique|legendary/i.test(l.n + " " + (l.t || "")) ? "W" : "T";
  if (GMAP[l.k]) return "G";
  return {gang: "D", card: "K", smash: "S", fence: "H"}[l.k] || "P";
}
function ok(l) {
  if (st.only) { if (!st.only.kinds.includes(l.k)) return false; }
  else if (!st.cats.has(l.c)) return false;
  if (st.open && found[l.id]) return false;
  if (st.q && !l.s.includes(st.q)) return false;
  return true;
}

const map = createMap($("map"), {
  items: () => LOOT, color: l => COL[l.c], isFound: id => !!found[id], selected: () => BY[st.sel], tilesOn: () => st.tiles,
  onTap: l => (l ? select(l.id) : closeSheet())
});
$("zin").onclick = map.zoomIn;
$("zout").onclick = map.zoomOut;
$("zfit").onclick = map.fit;
function applyFilter() {
  let n = 0;
  for (const l of LOOT) { l.v = ok(l); if (l.v) n++; }
  $("only").classList.toggle("on", !!st.only);
  if (st.only) $("only").textContent = `Nur: ${st.only.label}  ✕`;
  map.draw(); return n;
}
function progress() {
  const n = LOOT.filter(l => found[l.id]).length;
  $("progN").textContent = n; $("progT").textContent = `von ${LOOT.length} Orten`;
  $("stats").innerHTML = CHIPS.map(([t, name]) => {
    const all = LOOT.filter(l => l.c === t), f = all.filter(l => found[l.id]).length, p = all.length ? f / all.length * 100 : 0;
    return `${chip(t)}<div><div style="display:flex;justify-content:space-between"><span>${name}</span><span>${f} / ${all.length}</span></div><div class="bar"><i style="width:${p}%;background:${COL[t]}"></i></div></div><span></span>`;
  }).join("");
}
function notes(l) {
  const cs = G.codes.filter(c => c.id === l.id).map(c => `<div class="note">${c.what}: <span class="code">${c.code}</span></div>`);
  const rs = G.raids.filter(r => r.link && r.link.id === l.id).map(r => `<div class="note"><b>Karteikarte: ${r.title}</b>${r.fields.slice(0, 4).map(f => `<div>${f[0]}: ${f[1]}</div>`).join("")}</div>`);
  return cs.join("") + rs.join("");
}
function select(id, fly) {
  const l = BY[id]; if (!l) return;
  st.sel = id;
  const sh = $("sheet");
  sh.innerHTML = `<button class="x" id="shx" aria-label="Schließen">×</button><h2>${esc(l.n)}</h2>
    <div class="meta">${chip(l.c)} ${esc(KIND[l.k] || l.k)}${l.t && l.t !== KIND[l.k] ? " · " + esc(l.t) : ""}${l.a ? " · " + esc(l.a) : ""}</div>
    ${l.d ? `<p class="desc">${esc(l.d)}</p>` : ""}${notes(l)}
    <div class="btns"><button class="btn ${found[id] ? "done" : "pri"}" id="shf">${found[id] ? "Gefunden ✓" : "Als gefunden markieren"}</button><button class="btn" id="shn">Nächster offener</button></div>`;
  sh.classList.add("on");
  $("shx").onclick = closeSheet;
  $("shf").onclick = () => { found[id] ? delete found[id] : (found[id] = 1); store.set("gta6-found", found); progress(); applyFilter(); select(id); };
  $("shn").onclick = () => {
    let best = null, bd = 1e9;
    for (const o of LOOT) { if (!o.v || o.id === id || found[o.id] || o.c !== l.c) continue; const d = Math.hypot(o.x - l.x, o.y - l.y); if (d < bd) { bd = d; best = o; } }
    best ? select(best.id, true) : toast("Keiner mehr offen");
  };
  if (fly) map.center(l, 4); else map.draw();
}
function closeSheet() { st.sel = null; $("sheet").classList.remove("on"); map.draw(); }
function chipsUI() {
  $("chips").innerHTML = CHIPS.map(([t, n]) => `<button class="fc" data-c="${t}" aria-pressed="${st.cats.has(t)}">${chip(t)}${n}</button>`).join("") +
    `<button class="fc tog" id="openTog" aria-pressed="${st.open}">Nur offene</button>`;
}
$("chips").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.id === "openTog") st.open = !st.open;
  else { const t = b.dataset.c; st.cats.has(t) ? st.cats.delete(t) : st.cats.add(t); store.set("gta6-cats", [...st.cats]); }
  chipsUI(); applyFilter();
});
$("only").onclick = () => { st.only = null; applyFilter(); };
let qt;
$("q").addEventListener("input", e => {
  clearTimeout(qt);
  qt = setTimeout(() => {
    st.q = e.target.value.trim().toLowerCase();
    applyFilter();
    const res = $("res");
    if (st.q.length < 2) { res.classList.remove("on"); return; }
    const hits = LOOT.filter(l => l.v).slice(0, 40);
    res.innerHTML = hits.length ? hits.map(l => `<button data-id="${esc(l.id)}">${chip(l.c)}<span>${esc(l.n)}<small>${esc(KIND[l.k] || l.k)}${l.a ? " · " + esc(l.a) : ""}</small></span></button>`).join("") : `<div class="empty">Nichts gefunden</div>`;
    res.classList.add("on");
  }, 120);
});
$("res").addEventListener("click", e => { const b = e.target.closest("[data-id]"); if (b) { $("res").classList.remove("on"); $("q").blur(); select(b.dataset.id, true); } });

function raidsUI() {
  const H2 = {G: "#3ddc84", W: "#f6c945", D: "#b06bff", S: "#ff4fa3", O: "#ff9a3c", T: "#ff5a5a", M: "#6b7cff"};
  $("raids").innerHTML = G.raids.map((r, i) => `<article class="kk ${found[r.id] ? "done" : ""}"><div class="hd" style="background:${H2[r.cat]}"><span>${r.title}</span><span class="tag">${r.tag}</span></div>
    <div class="bd">${r.fields.map(f => `<div class="f"><span>${f[0]}</span><span>${f[1]}</span></div>`).join("")}</div>
    <div class="ft">${r.link ? `<button class="btn" data-show="${i}">Auf Karte zeigen</button>` : "<span></span>"}<label class="chk"><input type="checkbox" data-done="${r.id}" ${found[r.id] ? "checked" : ""}> erledigt</label></div></article>`).join("");
}
function codesUI() {
  $("codes").innerHTML = G.codes.map(c => `<div class="row"><span class="code">${esc(c.code)}</span><div class="w">${esc(c.what)}<small>${esc(c.where)}</small></div>${c.id && BY[c.id] ? `<button class="btn" data-goto="${esc(c.id)}">Karte</button>` : ""}</div>`).join("");
}
function chapsUI() {
  $("chaps").innerHTML = G.chapters.map(c => `<article class="chap"><h3>Kapitel ${c.n} – ${esc(c.name)}</h3><div class="meta">${esc(c.base)}</div><div class="ponr">Point of No Return: ${esc(c.ponr)}</div><div class="gate">${esc(c.gate)}</div>
    <ul>${c.list.map((t, i) => { const id = `c${c.n}-${i}`; return `<li><label><input type="checkbox" data-done="${id}" ${found[id] ? "checked" : ""}><span>${esc(t)}</span></label></li>`; }).join("")}</ul></article>`).join("");
}
document.addEventListener("change", e => {
  const id = e.target.dataset && e.target.dataset.done; if (!id) return;
  e.target.checked ? (found[id] = 1) : delete found[id];
  store.set("gta6-found", found); e.target.closest(".kk")?.classList.toggle("done", e.target.checked);
});
document.addEventListener("click", e => {
  const code = e.target.closest(".code"); if (code) { copy(code.textContent.trim(), "Kopiert: " + code.textContent.trim()); return; }
  const g = e.target.closest("[data-goto]"); if (g) { show("karte"); select(g.dataset.goto, true); return; }
  const sh = e.target.closest("[data-show]");
  if (sh) {
    const r = G.raids[+sh.dataset.show]; show("karte");
    if (r.link.id) select(r.link.id, true);
    else { st.only = {kinds: r.link.kinds, label: r.title}; closeSheet(); applyFilter(); map.fit(); }
  }
});
let tt;
function toast(m) { const t = $("toast"); t.textContent = m; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), 1700); }
function copy(text, msg) {
  try { navigator.clipboard.writeText(text).then(() => toast(msg), () => toast("Bitte manuell kopieren")); } catch (e) { toast("Bitte manuell kopieren"); }
}
$("exp").onclick = () => {
  const code = "GTA6ATLAS1:" + btoa(unescape(encodeURIComponent(JSON.stringify(Object.keys(found)))));
  $("xfer").value = code; copy(code, "Fortschritts-Code kopiert");
};
$("imp").onclick = () => {
  try {
    const v = $("xfer").value.trim(); if (!v.startsWith("GTA6ATLAS1:")) throw 0;
    const ids = JSON.parse(decodeURIComponent(escape(atob(v.slice(11)))));
    ids.forEach(i => { if (typeof i === "string") found[i] = 1; });
    store.set("gta6-found", found); progress(); applyFilter(); raidsUI(); chapsUI(); toast(`${ids.length} Haken übernommen`);
  } catch (e) { toast("Code ungültig"); }
};
$("tilesOn").checked = st.tiles;
$("tilesOn").onchange = e => { st.tiles = e.target.checked; store.set("gta6-tiles", st.tiles); map.draw(); };
$("reset").onclick = e => {
  const b = e.target;
  if (b.dataset.arm) { found = {}; store.set("gta6-found", found); progress(); applyFilter(); raidsUI(); chapsUI(); b.textContent = "Alle Haken löschen"; delete b.dataset.arm; toast("Gelöscht"); }
  else { b.dataset.arm = 1; b.textContent = "Wirklich? Nochmal tippen"; setTimeout(() => { if (b.dataset.arm) { delete b.dataset.arm; b.textContent = "Alle Haken löschen"; } }, 4000); }
};
const VIEWS = {karte: "v-karte", raub: "v-raub", codes: "v-codes", kap: "v-kap", info: "v-info"};
function show(v) {
  if (!VIEWS[v]) v = "karte";
  for (const k in VIEWS) $(VIEWS[k]).classList.toggle("on", k === v);
  document.querySelectorAll("#tabs button").forEach(b => b.dataset.v === v ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  if (location.hash.slice(1) !== v) history.replaceState(null, "", "#" + v);
  if (v === "karte") requestAnimationFrame(map.resize);
  if (v === "info") progress();
}
$("tabs").addEventListener("click", e => { const b = e.target.closest("[data-v]"); if (b) show(b.dataset.v); });
window.addEventListener("hashchange", () => show(location.hash.slice(1)));

async function boot() {
  chipsUI(); show(location.hash.slice(1) || "karte");
  try {
    const get = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); });
    const [g, loot, land, meta] = await Promise.all([get("guide.json"), get("data/loot.json"), get("data/land.json"), get("data/meta.json").catch(() => ({}))]);
    G = g;
    LOOT = loot.map(l => Object.assign(l, {c: cat(l), s: (l.n + " " + (l.t || "") + " " + (l.a || "") + " " + (l.d || "") + " " + (KIND[l.k] || "")).toLowerCase()}));
    LOOT.forEach(l => { BY[l.id] = l; });
    const p = new Path2D(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const poly of land) for (const ring of poly) {
      ring.forEach(([x, y], i) => { i ? p.lineTo(x, y) : p.moveTo(x, y); if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; });
      p.closePath();
    }
    map.setLand(p, [x0, y0, x1, y1]);
    if (meta.stand) $("about").insertAdjacentHTML("beforeend", ` Kartendaten-Stand: ${esc(meta.stand)}.`);
    applyFilter(); progress(); raidsUI(); codesUI(); chapsUI();
  } catch (err) {
    $("sheet").innerHTML = `<h2>Daten konnten nicht geladen werden</h2><p class="desc">Bitte einmal mit Internet öffnen. (${esc(err.message)})</p>`;
    $("sheet").classList.add("on");
  }
}
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
boot();
}
