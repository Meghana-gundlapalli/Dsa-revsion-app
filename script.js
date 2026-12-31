"use strict";
const KEY = "dsaData";
const PLATFORMS = ["LeetCode","GeeksforGeeks","CodeChef","HackerRank","Other"];
const TOPICS = ["Arrays","Strings","Binary Search","Linked List","Stack","Queue","Deque","Sliding Window","Two Pointers","Hashing","Recursion","Backtracking","Trees","Binary Search Trees","Graphs","Dynamic Programming","Greedy","Heaps","Tries","Other"];
const LEVELS = ["Easy","Medium","Hard"];
const CONF = ["Easy to solve","Needed some help","Difficult to solve"];
const RESULTS = { ok: "Solved Independently", help: "Solved With Help", fail: "Could Not Solve" };

/* ---------- helpers ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,8);
const opts = (list, sel, all) => (all ? `<option value="">${all}</option>` : "") + list.map(v => `<option${v===sel?" selected":""}>${v}</option>`).join("");
const link = u => /^https?:\/\//i.test(u) ? `<a class="btn" href="${esc(u)}" target="_blank" rel="noopener noreferrer">Open problem</a>` : "";
const empty = t => `<div class="card mute">${t}</div>`;
const stat = (label, v) => `<div class="card stat"><b>${v}</b>${label}</div>`;
let toastTimer;
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.style.display = "block";
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.style.display = "none", 4000);
}

/* ---------- storage ---------- */
const isDate = d => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d));
const isId = i => typeof i === "string" && /^[\w-]+$/.test(i);
const validInfo = p => p && typeof p.name === "string" && p.name.trim() && PLATFORMS.includes(p.platform) && TOPICS.includes(p.topic) && LEVELS.includes(p.difficulty) && isDate(p.date) && typeof (p.url ?? "") === "string";
const validProblem = p => validInfo(p) && isId(p.id) && CONF.includes(p.confidence);
const validSession = s => s && isId(s.id) && isDate(s.date) && Number.isInteger(s.no) && typeof s.done === "boolean" && Array.isArray(s.items) && s.items.every(i => i && isId(i.pid) && validInfo(i.snap) && ["","ok","help","fail"].includes(i.result));
const validData = d => d && Array.isArray(d.problems) && Array.isArray(d.sessions) && uniqueIds(d.problems) && uniqueIds(d.sessions) && d.problems.every(validProblem) && d.sessions.every(validSession);

const VERSION = 1;
const fresh = () => ({ version: VERSION, problems: [], sessions: [], settings: { count: 10, lastPlatform: "LeetCode" } });
/* While locked, nothing is written, so unreadable data is never overwritten. */
let locked = "", damaged = null, lastGood = null;
function setStatus(t) { const el = $("#status"); if (el) el.textContent = t; }
const uniqueIds = list => new Set(list.map(x => x.id)).size === list.length;
function loadData() {
  locked = ""; damaged = null;
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
    lastGood = raw;
    if (raw === null) { setStatus("Saved"); return fresh(); }
    const d = JSON.parse(raw);
    if (d.version > VERSION) throw new Error("newer");
    const full = { ...fresh(), ...d, version: VERSION, settings: { ...fresh().settings, ...d.settings } };
    if (validData(full)) { setStatus("Saved"); return full; }
    throw Object.assign(new Error("invalid"), { partial: full });
  } catch (e) {
    damaged = raw;
    locked = e.message === "newer" ? "This data was saved by a newer version of the app." : "Saved data could not be fully read. It has not been changed.";
    setStatus("Storage Error");
    const d = e.partial || fresh(), keep = (l, ok) => Array.isArray(l) ? l.filter(ok) : [];
    return { ...fresh(), problems: keep(d.problems, validProblem), sessions: keep(d.sessions, validSession) };
  }
}
let db = loadData();
function saveData(force) {
  if (locked && !force) { toast("Not saved. Open Settings / Backup to recover your data first."); db = loadData(); return false; }
  setStatus("Saving");
  try {
    const next = JSON.stringify(db);
    localStorage.setItem(KEY, next);
    lastGood = next; locked = ""; damaged = null;
    setStatus("Saved");
    return true;
  } catch (e) {
    if (lastGood && !locked) db = JSON.parse(lastGood); else if (!locked) db = fresh();
    setStatus("Storage Error");
    toast("Could not save that change. Storage may be full or blocked. Export a backup.");
    return false;
  }
}

/* ---------- problems ---------- */
function normUrl(u) {
  return (u || "").trim().toLowerCase().split(/[?#]/)[0].replace(/^https?:\/\/(www\.)?/, "").replace(/\/(description\/?)?$/, "");
}
function findDuplicate(p, skipId) {
  return db.problems.find(q => q.id !== skipId && ((normUrl(p.url) && normUrl(q.url) === normUrl(p.url)) ||
    (q.platform === p.platform && q.name.trim().toLowerCase() === p.name.trim().toLowerCase())));
}
function addProblem(p) { db.problems.push({ ...p, id: uid() }); return saveData(); }
function updateProblem(id, p) { const i = db.problems.findIndex(q => q.id === id); if (i < 0) return false; db.problems[i] = { ...p, id }; return saveData(); }
function deleteProblem(id) {
  if (!confirm("Delete this problem? Past revision records are kept.")) return;
  db.problems = db.problems.filter(p => p.id !== id); saveData(); render();
}

/* ---------- revision ---------- */
/* History is derived from completed sessions only, so unfinished ones never count. */
function getHistory(id) {
  return db.sessions.filter(s => s.done).flatMap(s => s.items.filter(i => i.pid === id && i.result).map(i => ({ date: s.date, result: i.result, note: i.note })));
}
function revisionInfo(id) {
  const h = getHistory(id), count = r => h.filter(x => x.result === r).length;
  const last = h.reduce((a, x) => !a || x.date >= a.date ? x : a, null);
  return { h, total: h.length, ok: count("ok"), help: count("help"), fail: count("fail"), last };
}
const getEligibleProblems = (today = ymd()) => db.problems.filter(p => p.date < today);
function calculateRevisionPriority(p, today = ymd()) {
  const r = revisionInfo(p.id);
  let w;
  if (!r.last) w = 6 + (p.confidence === CONF[2] ? 3 : p.confidence === CONF[1] ? 1.5 : 0);
  else {
    const age = Math.max(0, daysBetween(r.last.date, today));
    w = { fail: 6, help: 4, ok: 1 }[r.last.result] + Math.min(r.fail * 1.5, 6) + Math.min(age, 60) / 10;
    if (age === 0) w *= 0.15;
  }
  const prev = db.sessions[db.sessions.length - 1];
  return prev && prev.items.some(i => i.pid === p.id) ? w * 0.4 : w;
}
function generateRevisionSet(n, today = ymd()) {
  const pool = getEligibleProblems(today).map(p => ({ p, w: calculateRevisionPriority(p, today) })), picked = [];
  while (pool.length && picked.length < n) {
    const weights = pool.map(x => x.w / (1 + picked.filter(q => q.topic === x.p.topic).length) / (1 + 0.3 * picked.filter(q => q.difficulty === x.p.difficulty).length));
    let r = Math.random() * weights.reduce((a, b) => a + b, 0), i = 0;
    while (i < pool.length - 1 && (r -= weights[i]) > 0) i++;
    picked.push(pool.splice(i, 1)[0].p);
  }
  return picked;
}
function startSession(n) {
  const today = ymd(), set = generateRevisionSet(n, today);
  if (!set.length) return toast("No eligible problems yet. Problems solved today unlock tomorrow.");
  const no = Math.max(0, ...db.sessions.filter(s => s.date === today).map(s => s.no)) + 1;
  const s = { id: uid(), date: today, no, done: false, items: set.map(p => ({ pid: p.id, snap: { name: p.name, platform: p.platform, difficulty: p.difficulty, topic: p.topic, url: p.url, date: p.date, notes: p.notes }, result: "", note: "" })) };
  db.sessions.push(s); db.active = s.id; db.settings.count = n; saveData(); render();
}
function saveRevisionSession(s) {
  const marked = s.items.filter(i => i.result).length;
  if (!marked) return toast("Mark at least one problem before finishing.");
  if (marked < s.items.length && !confirm(`${s.items.length - marked} problem(s) are unmarked and will not count as revised. Finish anyway?`)) return;
  s.done = true; delete db.active;
  if (!updateRevisionHistory()) return;
  toast("Revision session saved.");
  location.hash = "history";
}
const updateRevisionHistory = () => saveData();

/* ---------- statistics ---------- */
function calculateStatistics() {
  const today = ymd(), monday = new Date();
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  const rows = db.problems.map(p => ({ p, r: revisionInfo(p.id) }));
  const done = db.sessions.filter(s => s.done);
  const marked = done.flatMap(s => s.items).filter(i => i.result);
  return {
    total: rows.length,
    today: db.problems.filter(p => p.date === today).length,
    week: db.problems.filter(p => p.date >= ymd(monday) && p.date <= today).length,
    sessions: done.length,
    waiting: rows.filter(({ p, r }) => p.date < today && (!r.last || r.last.result !== "ok" || daysBetween(r.last.date, today) >= 7)).length,
    struggling: rows.filter(x => x.r.fail + x.r.help >= 2),
    strong: rows.filter(x => x.r.ok >= 2),
    needHelp: rows.filter(x => x.r.help >= 2),
    failing: rows.filter(x => x.r.fail >= 2),
    marked: marked.length,
    success: marked.length >= 5 ? Math.round(100 * marked.filter(i => i.result === "ok").length / marked.length) + "%" : "Not enough data"
  };
}
function chart(entries) {
  const max = Math.max(1, ...entries.map(e => e[1]));
  return entries.map(([k, v]) => `<div class="bar"><span>${k}</span><span><i style="width:${100*v/max}%"></i></span><span>${v}</span></div>`).join("");
}
const countBy = (list, key) => list.map(v => [v, db.problems.filter(p => p[key] === v).length]);
const names = rows => rows.length ? rows.map(x => `<div>${esc(x.p.name)} <span class="mute">${x.r.ok} alone, ${x.r.help} with help, ${x.r.fail} failed</span></div>`).join("") : `<span class="mute">None yet.</span>`;
const box = (title, body) => `<div class="card"><h3>${title}</h3>${body}</div>`;

/* ---------- views ---------- */
let editId = null, shown = 50, openSession = null;
const filters = { q: "", topic: "", difficulty: "", platform: "", from: "", to: "", sort: "new" };

function problemList() {
  const f = filters;
  const list = db.problems.map(p => ({ p, r: revisionInfo(p.id) })).filter(({ p }) =>
    p.name.toLowerCase().includes(f.q.toLowerCase()) && ["topic","difficulty","platform"].every(k => !f[k] || p[k] === f[k]) &&
    (!f.from || p.date >= f.from) && (!f.to || p.date <= f.to));
  list.sort((a, b) => f.sort === "revs" ? b.r.total - a.r.total : (f.sort === "old" ? 1 : -1) * a.p.date.localeCompare(b.p.date));
  if (!list.length) return empty(db.problems.length ? "No problems match these filters." : "No problems yet. Add your first one from Add Problem.");
  return `<p class="mute">${list.length} problem(s)</p><div class="grid cols">` + list.slice(0, shown).map(({ p, r }) =>
    `<div class="card problem ${p.difficulty}"><h3>${esc(p.name)}</h3><div>${p.topic}, <span class="${p.difficulty}">${p.difficulty}</span>, ${p.platform}</div>
    <div class="mute">Solved ${p.date}. Last revised ${r.last ? r.last.date : "never"}. Revisions: ${r.total}</div>
    <div class="row">${link(p.url)}<button data-a="edit" data-id="${p.id}">Edit</button><button class="danger" data-a="del" data-id="${p.id}">Delete</button></div></div>`).join("") +
    "</div>" + (list.length > shown ? `<p><button data-a="more">Show more</button></p>` : "");
}

function sessionView(s, editable) {
  return s.items.map((i, n) => {
    const p = i.snap, h = getHistory(i.pid);
    return `<div class="card problem ${p.difficulty}" style="margin-bottom:12px"><h3>${n+1}. ${esc(p.name)}</h3>
    <div>${p.platform}, <span class="${p.difficulty}">${p.difficulty}</span>, ${p.topic}. Solved ${p.date}</div>
    <div>${esc(p.url)}</div><div class="row">${link(p.url)}</div>
    <details><summary>Saved approach and history</summary><pre>${esc(p.notes) || "No notes saved."}</pre>
    ${h.map(x => `<div class="mute">${x.date}: ${RESULTS[x.result]}${x.note ? ". " + esc(x.note) : ""}</div>`).join("") || '<div class="mute">No earlier revisions.</div>'}</details>
    ${editable ? `<div class="radios">${Object.entries(RESULTS).map(([k, v]) => `<label><input type="radio" name="r${n}" data-n="${n}" value="${k}"${i.result===k?" checked":""}> ${v}</label>`).join("")}</div>
    <label>New notes or corrections<textarea data-n="${n}">${esc(i.note)}</textarea></label>`
    : `<p><b>${RESULTS[i.result] || "Not marked"}</b></p><pre>${esc(i.note)}</pre>`}</div>`;
  }).join("");
}

const views = {
  dashboard() {
    const s = calculateStatistics();
    return `<h1>Dashboard</h1><p><a class="btn primary big" href="#revise">Revise Problems</a> <a class="btn big" href="#add">Add Problem</a></p>
    <div class="grid">${[["Total solved",s.total],["Solved today",s.today],["Solved this week",s.week],["Revision sessions",s.sessions],["Waiting for revision",s.waiting],...countBy(LEVELS,"difficulty")].map(([k,v]) => stat(k,v)).join("")}</div>
    <p class="mute">Waiting means never revised, last attempt needed help or failed, or 7+ days since revision.</p>
    <div class="grid cols">${box("Topics", chart(countBy(TOPICS,"topic").filter(e => e[1])) || '<span class="mute">No problems yet.</span>')}${box("Repeatedly struggling", names(s.struggling))}</div>`;
  },
  add() {
    const p = db.problems.find(q => q.id === editId) || { name:"", platform:db.settings.lastPlatform, url:"", topic:"Arrays", difficulty:"Easy", date:ymd(), notes:"", confidence:CONF[0] };
    return `<h1>${editId ? "Edit problem" : "Add problem"}</h1><form id="form" class="card grid cols">
    <label class="wide">Problem name<input name="name" required value="${esc(p.name)}" autofocus></label>
    <label>Platform<select name="platform">${opts(PLATFORMS,p.platform)}</select></label>
    <label>Problem URL<input name="url" type="url" value="${esc(p.url)}"></label>
    <label>DSA topic<select name="topic">${opts(TOPICS,p.topic)}</select></label>
    <label>Difficulty<select name="difficulty">${opts(LEVELS,p.difficulty)}</select></label>
    <label>Date solved<input name="date" type="date" required value="${p.date}"></label>
    <label>Confidence<select name="confidence">${opts(CONF,p.confidence)}</select></label>
    <label class="wide">My approach / important notes<textarea name="notes">${esc(p.notes)}</textarea></label>
    <div><button class="primary">${editId ? "Save changes" : "Add Problem"}</button></div></form>`;
  },
  problems() {
    const f = filters, sel = (k, l, all) => `<label>${k}<select data-f="${k}">${opts(l,f[k],all)}</select></label>`;
    return `<h1>My Problems</h1><div class="row"><label>Search<input data-f="q" value="${esc(f.q)}"></label>${sel("topic",TOPICS,"All")}${sel("difficulty",LEVELS,"All")}${sel("platform",PLATFORMS,"All")}
    <label>Solved from<input type="date" data-f="from" value="${f.from}"></label><label>Solved to<input type="date" data-f="to" value="${f.to}"></label>
    <label>Sort<select data-f="sort">${[["new","Newest solved"],["old","Oldest solved"],["revs","Most revised"]].map(([v,t]) => `<option value="${v}"${f.sort===v?" selected":""}>${t}</option>`).join("")}</select></label></div><div id="list">${problemList()}</div>`;
  },
  revise() {
    const s = db.sessions.find(x => x.id === db.active && !x.done);
    if (s) return `<h1>Session ${s.no}, ${s.date}</h1><p class="mute">Your marks are kept as a draft. They count only after you finish.</p>${sessionView(s,true)}
      <div class="row"><button class="primary big" data-a="finish">Finish Revision Session</button><button data-a="pause">Set aside and start another</button></div>`;
    const n = getEligibleProblems().length;
    return `<h1>Revise Problems</h1><div class="card"><p>${n} problem(s) eligible (solved before ${ymd()}).</p>
    ${n ? `<div class="row"><label>How many<input id="count" type="number" min="1" value="${db.settings.count}"></label><button class="primary big" data-a="start">Revise Problems</button></div>` : `<p class="mute">${db.problems.length ? "Problems dated today or later are not eligible yet." : "Add a problem first. It unlocks the next day."}</p>`}</div>`;
  },
  history() {
    const s = db.sessions.find(x => x.id === openSession);
    if (s) return `<h1>Session ${s.no}, ${s.date}</h1><p><button data-a="back">Back to history</button></p>${sessionView(s,false)}`;
    return `<h1>Revision History</h1>` + (db.sessions.length ? [...db.sessions].reverse().map(s => {
      const c = r => s.items.filter(i => i.result === r).length;
      return `<div class="card" style="margin-bottom:10px"><h3>${s.date}, session ${s.no}: ${s.done ? "Completed" : "Unfinished"}</h3>
      <div>${s.items.length} selected. ${c("ok")} independent, ${c("help")} with help, ${c("fail")} not solved</div>
      <div class="row"><button data-a="view" data-id="${s.id}">View</button>${s.done ? "" : `<button data-a="resume" data-id="${s.id}">Resume</button><button class="danger" data-a="discard" data-id="${s.id}">Discard</button>`}</div></div>`;
    }).join("") : empty("No revision sessions yet."));
  },
  analytics() {
    const s = calculateStatistics();
    if (!s.total) return "<h1>Analytics</h1>" + empty("Add problems to see your progress.");
    const months = [...new Set(db.problems.map(p => p.date.slice(0,7)))].sort();
    return `<h1>Analytics</h1><div class="grid">${stat("Completed sessions",s.sessions)}${stat("Success rate (needs 5 results)",s.success)}${stat("Marked attempts",s.marked)}</div>
    <div class="grid cols" style="margin-top:12px">${box("Total problems over time", chart(months.map(m => [m, db.problems.filter(p => p.date.slice(0,7) <= m).length])))}
    ${box("By topic", chart(countBy(TOPICS,"topic").filter(e => e[1])))}${box("By difficulty", chart(countBy(LEVELS,"difficulty")))}
    ${box("Often solved independently", names(s.strong))}${box("Repeatedly need help", names(s.needHelp))}${box("Repeatedly fail", names(s.failing))}</div>`;
  },
  settings() {
    return `<h1>Settings / Backup</h1><div class="card"><p>Data lives in this browser only. Export a backup often.</p>
    <button class="primary" data-a="export">Export Backup</button>
    ${damaged !== null ? '<p><button data-a="raw">Download damaged data</button> <button class="danger" data-a="recover">Keep only readable records</button></p>' : ""}<p><label>Import backup (JSON)<input id="file" type="file" accept=".json,application/json"></label></p></div>`;
  }
};
const route = () => views[location.hash.slice(1)] ? location.hash.slice(1) : "dashboard";
function render() {
  $("#app").innerHTML = (locked ? `<p class="card Hard">${locked} <a href="#settings">Recover it</a></p>` : "") + views[route()]();
  document.querySelectorAll("nav a").forEach(a => a.classList.toggle("on", a.hash === "#" + route()));
}

/* ---------- backup ---------- */
function download(text, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function exportBackup(label = "backup") {
  download(JSON.stringify({ ...db, backupCreatedAt: new Date().toISOString() }, null, 2), `dsa-${label}-${ymd()}.json`);
}
async function importBackup(file) {
  try {
    const { backupCreatedAt, ...d } = JSON.parse(await file.text());
    const full = { ...d, version: d.version || VERSION, settings: { ...fresh().settings, ...d.settings } };
    if (full.version > VERSION || !validData(full)) throw new Error("invalid");
    if (!confirm(`Replace current data (${db.problems.length} problems) with this backup (${full.problems.length} problems, ${full.sessions.length} sessions)?`)) return;
    if (db.problems.length || db.sessions.length) exportBackup("before-import");
    const old = db; db = full;
    if (saveData(true)) toast("Backup restored."); else db = old;
    render();
  } catch (e) { toast("Import failed: not a valid backup. Nothing was changed."); }
}

/* ---------- events ---------- */
document.addEventListener("submit", e => {
  e.preventDefault();
  const p = Object.fromEntries(new FormData(e.target));
  p.name = p.name.trim(); p.url = p.url.trim();
  if (!p.name || !isDate(p.date)) return toast("Enter a name and a valid date.");
  if (p.url && !/^https?:\/\//i.test(p.url)) return toast("URL must start with http or https.");
  const dup = findDuplicate(p, editId);
  if (dup) return toast(`Already saved as "${dup.name}" (${dup.date}).`);
  const editing = editId;
  if (!(editing ? updateProblem(editing, p) : addProblem(p))) return;
  db.settings.lastPlatform = p.platform; saveData(); editId = null;
  toast("Problem saved.");
  if (editing) location.hash = "problems"; else render();
});
document.addEventListener("click", e => {
  if (e.target.closest('nav a[href="#add"]')) { editId = null; if (route() === "add") render(); }
  if (e.target.closest('nav a[href="#history"]')) { openSession = null; if (route() === "history") render(); }
  const b = e.target.closest("[data-a]"); if (!b) return;
  const { a, id } = b.dataset, s = db.sessions.find(x => x.id === db.active);
  if (a === "edit") { editId = id; location.hash = "add"; }
  else if (a === "del") deleteProblem(id);
  else if (a === "more") { shown += 50; $("#list").innerHTML = problemList(); }
  else if (a === "start") startSession(Math.max(1, parseInt($("#count").value, 10) || 10));
  else if (a === "finish" && s) saveRevisionSession(s);
  else if (a === "pause") { delete db.active; saveData(); render(); }
  else if (a === "resume") { db.active = id; saveData(); location.hash = "revise"; }
  else if (a === "discard" && confirm("Discard this unfinished session?")) { db.sessions = db.sessions.filter(x => x.id !== id); saveData(); render(); }
  else if (a === "view") { openSession = id; render(); }
  else if (a === "back") { openSession = null; render(); }
  else if (a === "export") exportBackup();
  else if (a === "raw") download(damaged, "dsa-damaged-data.json");
  else if (a === "recover" && confirm("Remove unreadable records? Download the damaged data first.")) { if (saveData(true)) render(); }
});
document.addEventListener("input", e => {
  const t = e.target;
  if (t.id === "count" && +t.value >= 1) { db.settings.count = Math.floor(+t.value); saveData(); }
  if (t.dataset.f) { filters[t.dataset.f] = t.value; shown = 50; $("#list").innerHTML = problemList(); }
  const s = db.sessions.find(x => x.id === db.active && !x.done);
  if (s && t.dataset.n !== undefined) { s.items[t.dataset.n][t.type === "radio" ? "result" : "note"] = t.value; saveData(); }
});
document.addEventListener("change", e => { if (e.target.id === "file" && e.target.files[0]) importBackup(e.target.files[0]); });
window.addEventListener("hashchange", () => { if (route() !== "add") editId = null; render(); scrollTo(0, 0); });
window.addEventListener("storage", () => { db = loadData(); if (route() !== "add") render(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden && ["dashboard","revise"].includes(route())) render(); });
render();
globalThis.navigator?.storage?.persist?.().catch(() => {});
