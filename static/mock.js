// AxomRank mock tests: timed papers from real PYQs, scored on the phone. No server, no sign-in.
(() => {
"use strict";
const $ = (s, el = document) => el.querySelector(s), view = $("#view");
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} }
};
const CUR = "axr-mock-current", HIST = "axr-mock-history";
const L = "ABCDEFGH";
let papers = [], cache = {}, tick = null;
const fmt = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
const num = n => Number.isInteger(n) ? n : n.toFixed(2);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
async function load(id) { return cache[id] ??= await (await fetch(`papers/${id}.json`)).json(); }

// ---------- home ----------
function home() {
  const hist = store.get(HIST, []), cur = store.get(CUR);
  const best = {}; hist.forEach(h => { if (!best[h.pid] || h.score > best[h.pid]) best[h.pid] = h.score; });
  const groups = {}; papers.forEach(p => (groups[p.exam] ??= []).push(p));
  const subjects = [...new Set(papers.flatMap(p => p.subjects))].sort();
  view.innerHTML = `
  <section class="hero"><p class="eyebrow">Free · Real previous-year papers</p>
  <h1>Sit a real Assam exam paper, timed</h1>
  <p class="lede" lang="as">আচল প্ৰশ্নকাকতেৰে সময় বান্ধি পৰীক্ষা দিয়ক — বিনামূলীয়া।</p>
  <p class="lede">${papers.length} papers from ADRE, APSC CCE, Assam Police and TET, ${papers.reduce((a, p) => a + p.n, 0).toLocaleString("en-IN")} questions with checked answers. Negative marking, a question palette like the OMR sheet, and a subject-wise report at the end.</p></section>
  ${cur ? `<section class="card"><h2>Test in progress</h2><p>${esc(cur.title)} · ${cur.answers.filter(a => a >= 0).length} of ${cur.qs.length} answered · ${fmt((cur.end - Date.now()) / 1000)} left</p><div class="row"><a class="btn" href="#/test">Continue</a><button class="btn plain" id="drop">Discard</button></div></section>` : ""}
  <section><h2>Subject mock</h2><div class="card"><p class="muted small">Random questions on one subject from every paper.</p>
  <div class="field"><label for="ss">Subject</label><select id="ss">${subjects.map(s => `<option>${esc(s)}</option>`).join("")}</select></div>
  <div class="field"><label for="sn">Questions</label><select id="sn"><option>25</option><option selected>50</option><option>100</option></select></div>
  <button class="btn" id="sgo">Start subject mock</button></div></section>
  ${Object.entries(groups).map(([g, ps]) => `<section><h2>${esc(g)}</h2><div class="grid two three">${ps.map(p => `
    <a class="card paper" href="#/paper/${p.id}"><span class="tag">${p.year}</span><h3>${esc(p.title)}</h3>
    <span class="small muted">${p.n} questions · ${p.min} min${p.neg ? ` · −${num(p.neg)} per wrong` : ""}</span>
    ${best[p.id] != null ? `<span class="small best">Your best: ${num(best[p.id])}</span>` : ""}</a>`).join("")}</div></section>`).join("")}
  ${hist.length ? `<section><h2>Your recent attempts</h2><div class="grid">${hist.slice(0, 10).map((h, i) => `<a class="card paper" href="#/result/${i}"><h3>${esc(h.title)}</h3><span class="small muted">${new Date(h.date).toLocaleDateString("en-IN")} · ${num(h.score)} / ${h.max} · ${h.correct} right, ${h.wrong} wrong</span></a>`).join("")}</div></section>` : ""}`;
  $("#drop")?.addEventListener("click", () => { if (confirm("Discard this test? Your answers will be lost.")) { store.del(CUR); home(); } });
  $("#sgo").addEventListener("click", async () => {
    const s = $("#ss").value, n = +$("#sn").value, b = $("#sgo"); b.disabled = true; b.textContent = "Loading questions…";
    const pool = (await Promise.all(papers.filter(p => p.subjects.includes(s)).map(p => load(p.id)))).flat().filter(q => q.s === s);
    const qs = shuffle(pool).slice(0, n);
    begin({ pid: "subject-" + s.toLowerCase().replace(/\W+/g, "-"), title: `${s} mock · ${qs.length} questions`, qs, neg: 0.25, min: Math.max(10, Math.round(qs.length * 1.2 / 5) * 5) });
  });
}

// ---------- paper intro ----------
function intro(id) {
  const p = papers.find(x => x.id === id); if (!p) return home();
  view.innerHTML = `<section class="hero"><p class="eyebrow"><a href="#/">Mock tests</a> / ${esc(p.exam)}</p><h1>${esc(p.exam)} ${p.year}: ${esc(p.title)}</h1></section>
  <section class="card"><h2>Before you start</h2><ul class="rules">
  <li>${p.n} questions${p.n < p.of ? ` (${p.of - p.n} left out until their answers are checked)` : ""}. Subjects: ${p.subjects.map(esc).join(", ")}.</li>
  <li>The clock keeps running if you leave; come back to this site to continue. It submits itself at zero.</li>
  <li>Tap a question number in the palette to jump. Use “Mark” for questions to revisit.</li></ul>
  <div class="field"><label for="tm">Time (minutes)</label><select id="tm">${[...new Set([p.min, 30, 60, 90, 120, 150, 180])].sort((a, b) => a - b).map(m => `<option ${m === p.min ? "selected" : ""}>${m}</option>`).join("")}</select></div>
  <div class="field"><label for="ng">Negative marking per wrong answer</label><select id="ng">${[[0, "None"], [0.25, "−0.25"], [1 / 3, "−1/3"], [0.5, "−0.5"]].map(([v, t]) => `<option value="${v}" ${Math.abs(v - p.neg) < 1e-3 ? "selected" : ""}>${t}</option>`).join("")}</select>
  <span class="small muted">Practice setting. Check your exam's notice for the real rule.</span></div>
  <div class="field"><label><input type="checkbox" id="sh"> Shuffle question order</label></div>
  <button class="btn" id="go">Start the test</button></section>`;
  $("#go").addEventListener("click", async () => {
    $("#go").disabled = true; $("#go").textContent = "Loading…";
    const qs = [...await load(id)]; if ($("#sh").checked) shuffle(qs);
    begin({ pid: id, title: `${p.exam} ${p.year} · ${p.title}`, qs, neg: +$("#ng").value, min: +$("#tm").value });
  });
}

// ---------- test ----------
function begin({ pid, title, qs, neg, min }) {
  const now = Date.now();
  store.set(CUR, { pid, title, qs, neg, start: now, end: now + min * 60000, answers: qs.map(() => -1), marked: qs.map(() => false), i: 0 });
  location.hash = "#/test";
}
function test() {
  const t = store.get(CUR); if (!t) { location.hash = "#/"; return; }
  document.body.classList.add("testing");
  const save = () => store.set(CUR, t);
  const draw = () => {
    const q = t.qs[t.i], a = t.answers[t.i];
    view.innerHTML = `<div class="tbar"><span class="tt">${esc(t.title)}</span><span class="timer" id="clock">--:--</span><button class="btn small plain" id="pal">${t.answers.filter(x => x >= 0).length}/${t.qs.length}</button></div>
    <div class="qhead"><span>Question ${t.i + 1} of ${t.qs.length}</span><span class="tag">${esc(q.s)}</span></div>
    ${q.c ? `<p class="ctx">${esc(q.c)}</p>` : ""}${q.img.map(src => `<img class="qimg" src="${esc(src)}" alt="Figure for this question" loading="lazy">`).join("")}
    <p class="qtext">${esc(q.q)}</p>
    <ul class="opts">${q.o.map((o, k) => `<li><button class="opt" data-k="${k}" aria-pressed="${a === k}"><span class="b">${L[k]}</span><span>${esc(o) || "Option " + L[k] + " in the figure"}</span></button></li>`).join("")}</ul>
    <div class="dock"><div class="wrap"><button class="btn plain" id="prev" ${t.i ? "" : "disabled"}>Back</button><button class="btn gold" id="mark" aria-pressed="${t.marked[t.i]}">Mark</button><button class="btn plain" id="clr" ${a >= 0 ? "" : "disabled"}>Clear</button>
    ${t.i < t.qs.length - 1 ? `<button class="btn" id="next">Next</button>` : `<button class="btn" id="sub">Submit</button>`}</div></div>
    <div class="sheet" id="sheet" hidden><div class="panel" role="dialog" aria-label="Question palette"><div class="row" style="justify-content:space-between"><h2>Questions</h2><button class="btn small plain" id="close">Close</button></div>
    <div class="legend"><span>■ Answered</span><span>▢ Not answered</span><span style="color:var(--accent)">◻ Marked</span></div>
    <div class="pal">${t.qs.map((_, k) => `<button data-j="${k}" class="${t.answers[k] >= 0 ? "ans" : ""} ${t.marked[k] ? "mk" : ""} ${k === t.i ? "cur" : ""}">${k + 1}</button>`).join("")}</div>
    <button class="btn" id="sub2" style="width:100%">Submit test</button></div></div>`;
    view.querySelectorAll(".opt").forEach(b => b.onclick = () => { t.answers[t.i] = +b.dataset.k; save(); draw(); });
    $("#prev").onclick = () => go(t.i - 1); $("#next") && ($("#next").onclick = () => go(t.i + 1));
    $("#mark").onclick = () => { t.marked[t.i] = !t.marked[t.i]; save(); draw(); };
    $("#clr").onclick = () => { t.answers[t.i] = -1; save(); draw(); };
    $("#pal").onclick = () => { $("#sheet").hidden = false; $(".pal .cur")?.scrollIntoView({ block: "center" }); };
    $("#close").onclick = () => $("#sheet").hidden = true;
    $("#sheet").onclick = e => { if (e.target.id === "sheet") $("#sheet").hidden = true; };
    view.querySelectorAll(".pal button").forEach(b => b.onclick = () => go(+b.dataset.j));
    [$("#sub"), $("#sub2")].forEach(b => b && (b.onclick = () => {
      const left = t.answers.filter(x => x < 0).length, mk = t.marked.filter(Boolean).length;
      if (confirm(`Submit now?${left ? `\n${left} not answered.` : ""}${mk ? `\n${mk} marked for review.` : ""}`)) finish(t);
    }));
    clock();
  };
  const go = j => { t.i = Math.max(0, Math.min(t.qs.length - 1, j)); save(); draw(); scrollTo(0, 0); };
  const clock = () => { const s = (t.end - Date.now()) / 1000, el = $("#clock"); if (!el) return; el.textContent = fmt(s); el.classList.toggle("low", s < 300); if (s <= 0) finish(t); };
  clearInterval(tick); tick = setInterval(clock, 1000);
  document.onkeydown = e => { if (!store.get(CUR) || e.target.closest("select,input")) return;
    if (/^[1-4a-d]$/i.test(e.key)) { const k = isNaN(e.key) ? L.indexOf(e.key.toUpperCase()) : +e.key - 1; if (k < t.qs[t.i].o.length) { t.answers[t.i] = k; save(); draw(); } }
    else if (e.key === "ArrowRight") go(t.i + 1); else if (e.key === "ArrowLeft") go(t.i - 1); };
  draw();
}
function finish(t) {
  clearInterval(tick); document.onkeydown = null;
  let correct = 0, wrong = 0; const by = {};
  t.qs.forEach((q, k) => { const a = t.answers[k], s = by[q.s] ??= { n: 0, r: 0, w: 0 }; s.n++;
    if (a < 0) return; if (a === q.a) { correct++; s.r++; } else { wrong++; s.w++; } });
  const r = { pid: t.pid, title: t.title, date: Date.now(), used: Math.min(t.end, Date.now()) - t.start, neg: t.neg, max: t.qs.length,
    correct, wrong, skipped: t.qs.length - correct - wrong, score: Math.round((correct - wrong * t.neg) * 100) / 100, by, qs: t.qs, answers: t.answers };
  const hist = store.get(HIST, []); hist.unshift(r); store.set(HIST, hist.slice(0, 10)); store.del(CUR);
  location.hash = "#/result/0";
}

// ---------- result ----------
function result(i) {
  const r = store.get(HIST, [])[i]; if (!r) return home();
  const prev = store.get(HIST, []).slice(i + 1).find(h => h.pid === r.pid);
  const acc = r.correct + r.wrong ? Math.round(100 * r.correct / (r.correct + r.wrong)) : 0;
  const weak = Object.entries(r.by).map(([s, v]) => [s, v.n ? v.r / v.n : 0]).sort((a, b) => a[1] - b[1])[0];
  view.innerHTML = `<section class="hero"><p class="eyebrow"><a href="#/">Mock tests</a> / Result</p><h1>${esc(r.title)}</h1></section>
  <section class="card"><p class="score">${num(r.score)} <small>/ ${r.max}</small></p>
  ${prev ? `<p class="small">${r.score >= prev.score ? "Up" : "Down"} ${num(Math.abs(r.score - prev.score))} from your last attempt at this paper (${num(prev.score)}).</p>` : ""}
  <div class="stats"><div><b>${r.correct}</b><span>Right</span></div><div><b>${r.wrong}</b><span>Wrong${r.neg ? ` (−${num(r.wrong * r.neg)})` : ""}</span></div><div><b>${r.skipped}</b><span>Not answered</span></div><div><b>${acc}%</b><span>Accuracy · ${fmt(r.used / 1000)}</span></div></div>
  ${weak && weak[1] < 0.6 ? `<p>Weakest subject this time: <strong>${esc(weak[0])}</strong> (${Math.round(weak[1] * 100)}%). The AxomRank app has short lessons on it.</p>` : ""}
  <div class="row"><a class="btn" href="https://app.axomrank.com/?utm_source=mock&amp;utm_medium=result">Practise in the free app</a>${r.pid.startsWith("subject-") ? "" : `<a class="btn plain" href="#/paper/${r.pid}">Try again</a>`}</div></section>
  <section><h2>By subject</h2><table class="subj"><thead><tr><th>Subject</th><th>Right</th><th>Wrong</th><th></th></tr></thead><tbody>
  ${Object.entries(r.by).sort((a, b) => b[1].n - a[1].n).map(([s, v]) => `<tr><td>${esc(s)}</td><td>${v.r}/${v.n}</td><td>${v.w}</td><td><div class="bar"><i style="width:${Math.round(100 * v.r / v.n)}%"></i></div></td></tr>`).join("")}</tbody></table></section>
  <section><h2>Check your answers</h2><div class="chips" role="group" aria-label="Show">${[["wrong", "Wrong"], ["skip", "Not answered"], ["all", "All"]].map(([k, t], j) => `<button class="chip" data-f="${k}" aria-pressed="${!j}">${t}</button>`).join("")}</div><ul class="rev" id="rev"></ul></section>`;
  const show = f => { $("#rev").innerHTML = r.qs.map((q, k) => [q, k, r.answers[k]]).filter(([q, , a]) => f === "all" || (f === "skip" ? a < 0 : a >= 0 && a !== q.a)).map(([q, k, a]) => `
    <li class="card"><div class="qhead"><span>Question ${k + 1}</span><span class="tag">${esc(q.s)}</span></div>${q.c ? `<p class="ctx">${esc(q.c)}</p>` : ""}${q.img.map(src => `<img class="qimg" src="${esc(src)}" alt="Figure" loading="lazy">`).join("")}
    <p class="qtext">${esc(q.q)}</p><ul class="opts">${q.o.map((o, j) => `<li><div class="opt ${j === q.a ? "right" : j === a ? "wrong" : ""}"><span class="b">${L[j]}</span><span>${esc(o) || "Option " + L[j] + " in the figure"}</span></div></li>`).join("")}</ul>
    ${q.n ? `<p class="note">${esc(q.n)}</p>` : ""}</li>`).join("") || `<li class="muted">Nothing here.</li>`; };
  view.querySelectorAll(".chip").forEach(c => c.onclick = () => { view.querySelectorAll(".chip").forEach(x => x.setAttribute("aria-pressed", x === c)); show(c.dataset.f); });
  show("wrong");
}

// ---------- router ----------
function route() {
  clearInterval(tick); document.body.classList.remove("testing"); document.onkeydown = null;
  const [, page, arg] = location.hash.split("/");
  if (page === "paper") intro(arg); else if (page === "test") test(); else if (page === "result") result(+arg); else home();
  if (page !== "test") scrollTo(0, 0);
}
addEventListener("hashchange", route);
fetch("papers/index.json").then(r => r.json()).then(p => { papers = p; route(); }).catch(() => view.innerHTML = "<p>Could not load the papers. Check your connection and reload.</p>");
})();
