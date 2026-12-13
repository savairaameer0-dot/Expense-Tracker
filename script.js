// Expense Tracker. All data goes through `store` (top of file), so when your
// backend is ready you only replace store.get / store.set with API calls.
const $ = (id) => document.getElementById(id);
const USERS = "et:users", SESSION = "et:session", THEME = "et:theme";
const LEGACY = { exp: "expense-tracker:expenses", rec: "expense-tracker:recurring", set: "expense-tracker:settings" };
const keysFor = (id) => ({ exp: `et:${id}:expenses`, rec: `et:${id}:recurring`, set: `et:${id}:settings` });
let K = {}, user = null;
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { localStorage.setItem(k, JSON.stringify(v)); },
};

const CATS = ["Food", "Travel", "Accommodation", "Shopping", "Bills", "Entertainment", "Other"];
const COLOR = { Food: "#1F7A63", Travel: "#3B6E9E", Accommodation: "#6FC2A8", Shopping: "#7C8DA0", Bills: "#A9B3B8", Entertainment: "#4A6C8C", Other: "#C7CED2" };
const SYM = { USD: "$", PKR: "₨", EUR: "€", GBP: "£", INR: "₹" };
const RULES = {
  Food: "swiggy zomato restaurant cafe coffee pizza burger lunch dinner breakfast grocery groceries kfc mcdonalds food tea",
  Travel: "uber careem taxi fuel petrol bus train flight ticket toll airline ride",
  Accommodation: "hotel rent hostel airbnb stay lodge",
  Shopping: "amazon daraz mall store shop clothes shoes",
  Bills: "electricity gas water internet bill wifi phone recharge subscription",
  Entertainment: "movie cinema game spotify concert netflix",
};
const TITLES = { dashboard: "Dashboard", transactions: "Transactions", budgets: "Budgets", recurring: "Recurring", import: "Import", settings: "Settings" };

const defaults = () => ({ base: "USD", rates: { USD: 1, PKR: 280, EUR: 0.92, GBP: 0.79, INR: 83 }, budgets: {} });
let settings = defaults();

// ---------- helpers ----------
const r2 = (n) => Math.round(n * 100) / 100;
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : "id-" + Date.now() + Math.floor(Math.random() * 1e6));
const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const today = () => iso(new Date());
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fmt = (cur, n) => (SYM[cur] || cur + " ") + n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = (n) => fmt(settings.base, n);
const sum = (list) => r2(list.reduce((t, e) => t + e.base, 0));
// rates are "units per 1 USD", so convert through USD
function toBase(amount, cur) { return r2((amount / settings.rates[cur]) * settings.rates[settings.base]); }
const save = () => { store.set(K.exp, expenses); store.set(K.rec, recurring); store.set(K.set, settings); };
const inMonth = (m) => expenses.filter((e) => e.date.startsWith(m));
const opts = (arr) => arr.map((x) => `<option>${x}</option>`).join("");

// load saved data (after helpers, because the migration below uses them)
let expenses = [], recurring = [];
function loadState() {
  settings = Object.assign(defaults(), store.get(K.set, {}));
  expenses = store.get(K.exp, []).map((e) => {
    // old data used "$" and "₨" as the currency; map them to codes
    if (e.currency === "$") e.currency = "USD"; else if (e.currency === "₨") e.currency = "PKR";
    if (e.base == null) e.base = toBase(e.amount, e.currency);
    return e;
  });
  recurring = store.get(K.rec, []);
}
let editingId = null, catTouched = false, view = "dashboard", imp = null, items = [];

// ---------- auto-categorization: keyword rules first, then what you did before ----------
function guess(desc) {
  const w = desc.toLowerCase().split(/[^a-z0-9]+/).filter((x) => x.length > 2);
  if (!w.length) return null;
  for (const [c, k] of Object.entries(RULES)) if (w.some((x) => k.split(" ").includes(x))) return c;
  const votes = {};
  expenses.forEach((e) => {
    const ew = e.description.toLowerCase().split(/[^a-z0-9]+/);
    w.forEach((x) => { if (ew.includes(x)) votes[e.category] = (votes[e.category] || 0) + 1; });
  });
  const top = Object.entries(votes).sort((a, b) => b[1] - a[1])[0];
  return top ? top[0] : null;
}

// ---------- rendering ----------
function render() {
  $("who").textContent = user.name;
  $("email").textContent = user.email;
  $("acct").innerHTML = `Signed in as <b>${esc(user.name)}</b> (${esc(user.email)})`;
  setTitle();
  renderDashboard(); renderTable(); renderBudgets(); renderRecurring(); renderRates();
}

function setTitle() {
  const h = new Date().getHours(), name = (user ? user.name : "").split(" ")[0];
  $("title").textContent = view === "dashboard" ? `Good ${h < 12 ? "morning" : h < 18 ? "afternoon" : "evening"}${name ? ", " + name : ""}` : TITLES[view];
  $("today").textContent = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

function amountCell(e) {
  const b = money(e.base);
  return e.currency === settings.base ? b : `${fmt(e.currency, e.amount)}<small>${b}</small>`;
}
const dot = (c) => `<span class="dot" style="background:${COLOR[c] || COLOR.Other}"></span>`;

function renderDashboard() {
  const m = today().slice(0, 7), mo = inMonth(m), spent = sum(mo), ob = settings.budgets.Overall;
  $("stats").innerHTML = [["Spent this month", money(spent)], ["All time", money(sum(expenses))], ["Transactions", expenses.length], ["Overall budget used", ob ? Math.round((spent / ob) * 100) + "%" : "Not set"]]
    .map(([a, b]) => `<div class="stat"><span>${a}</span><b>${b}</b></div>`).join("");

  // budget alerts at 80% and 100%
  const warn = Object.entries(settings.budgets).filter(([, l]) => l > 0).map(([k, l]) => {
    const p = (sum(mo.filter((e) => k === "Overall" || e.category === k)) / l) * 100;
    return p >= 100 ? `${k} is over its monthly budget.` : p >= 80 ? `${k} has used ${Math.round(p)}% of its monthly budget.` : null;
  }).filter(Boolean);
  $("alerts").innerHTML = warn.length ? `<div class="card">${warn.join("<br>")}</div>` : "";

  // donut
  const by = {};
  mo.forEach((e) => (by[e.category] = (by[e.category] || 0) + e.base));
  const cats = Object.entries(by).sort((a, b) => b[1] - a[1]);
  let acc = 0;
  const stops = cats.map(([c, v]) => { const s = acc; acc += (v / spent) * 360; return `${COLOR[c] || COLOR.Other} ${s}deg ${acc}deg`; });
  $("donut").style.background = cats.length ? `conic-gradient(${stops.join(",")})` : "";
  $("donut-total").textContent = cats.length ? money(spent) : "No spending yet";
  $("legend").innerHTML = cats.map(([c, v]) => `<li><span>${dot(c)}${c}</span><span>${Math.round((v / spent) * 100)}%</span></li>`).join("");

  // last 6 months
  const ms = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); ms.push([iso(d).slice(0, 7), d.toLocaleString("en", { month: "short" })]); }
  const tot = ms.map(([k]) => sum(inMonth(k))), max = Math.max(...tot, 1);
  $("bars").innerHTML = ms.map(([, l], i) => `<div title="${money(tot[i])}"><i style="height:${(tot[i] / max) * 100}%"></i>${l}</div>`).join("");

  const recent = [...expenses].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5);
  $("recent").innerHTML = recent.length
    ? recent.map((e) => `<tr><td>${esc(e.description)}</td><td>${dot(e.category)}${e.category}</td><td>${e.date}</td><td class="num">${amountCell(e)}</td></tr>`).join("")
    : `<tr><td class="empty">No transactions yet. Use "Add transaction" to start.</td></tr>`;
}

function renderTable() {
  const q = $("search").value.trim().toLowerCase(), c = $("filter-category").value;
  const rows = expenses.filter((e) => (c === "all" || e.category === c) && e.description.toLowerCase().includes(q)).sort((a, b) => (a.date < b.date ? 1 : -1));
  $("tx").innerHTML = rows.length
    ? rows.map((e) => `<tr><td>${esc(e.description)}${e.receiptName ? ` <span title="Receipt: ${esc(e.receiptName)}">📎</span>` : ""}${e.recurring ? " <small>recurring</small>" : ""}</td>
        <td>${dot(e.category)}${e.category}</td><td>${e.date}</td><td class="num">${amountCell(e)}</td>
        <td class="num"><button class="edit" data-id="${e.id}">Edit</button> <button class="del" data-id="${e.id}">Delete</button></td></tr>`).join("")
    : `<tr><td colspan="5" class="empty">${expenses.length ? "Nothing matches your search." : "No transactions yet. Use \"Add transaction\" to start."}</td></tr>`;
}

function renderBudgets() {
  const n = new Date(), mo = inMonth(today().slice(0, 7));
  const pace = (n.getDate() / new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate()) * 100;
  $("budgets").innerHTML = ["Overall", ...CATS].map((k) => {
    const lim = settings.budgets[k] || 0, sp = sum(mo.filter((e) => k === "Overall" || e.category === k)), pct = lim ? (sp / lim) * 100 : 0;
    let fill = "", badge = "", label = "No limit";
    if (lim) {
      if (pct >= 100) { fill = "bad"; badge = "bad"; label = "Over budget"; }
      else if (pct >= 80) { fill = "warn"; badge = "warn"; label = "Near limit"; }
      else if (pct > pace) { badge = "warn"; label = "Ahead of pace"; }
      else label = "On track";
    }
    return `<div class="card b"><h2>${k === "Overall" ? "Overall" : dot(k) + k}<span class="badge ${badge}">${label}</span></h2>
      <big>${money(sp)}</big> <small>${lim ? "of " + money(lim) : ""}</small>
      <div class="track"><div class="fill ${fill}" style="width:${Math.min(pct, 100)}%"></div>${lim ? `<span class="pace" style="left:${pace}%"></span>` : ""}</div>
      <div class="st"><span>${lim ? (lim - sp >= 0 ? money(lim - sp) + " left" : money(sp - lim) + " over") : ""}</span><span>${lim ? Math.round(pct) + "%" : ""}</span></div>
      <input type="number" min="0" step="1" data-b="${k}" value="${lim || ""}" placeholder="Monthly limit (${settings.base})" aria-label="${k} monthly limit"></div>`;
  }).join("");
}

function renderRecurring() {
  $("rec-list").innerHTML = recurring.length
    ? recurring.map((r) => `<tr><td>${dot(r.category)}${esc(r.description)}</td><td>${r.freq}</td><td>${r.next}</td><td class="num">${fmt(r.currency, r.amount)}</td><td class="num"><button class="del" data-rdel="${r.id}">Delete</button></td></tr>`).join("")
    : `<tr><td colspan="5" class="empty">No rules yet. Add rent, salary or subscriptions above and they post themselves.</td></tr>`;
}

function renderRates() {
  $("base").value = settings.base;
  if ($("rates").children.length === 0)
    $("rates").innerHTML = Object.keys(SYM).map((c) => `<label>${c} per 1 USD<input type="number" min="0.0001" step="any" data-rate="${c}" value="${settings.rates[c]}"></label>`).join("");
}

// ---------- recurring rules ----------
function addPeriod(s, freq) {
  const d = new Date(s + "T00:00:00");
  if (freq === "weekly") d.setDate(d.getDate() + 7);
  else { const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + 1); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); }
  return iso(d);
}
function processRecurring() {
  let added = 0;
  recurring.forEach((r) => {
    for (let i = 0; r.next <= today() && i < 500; i++) {
      expenses.push({ id: uid(), description: r.description, amount: r.amount, currency: r.currency, date: r.next, category: r.category, receiptName: "", base: toBase(r.amount, r.currency), recurring: true });
      r.next = addPeriod(r.next, r.freq); added++;
    }
  });
  if (added) save();
}

// ---------- add / edit dialog ----------
function closeDlg() { $("dlg").close ? $("dlg").close() : $("dlg").removeAttribute("open"); }
function openDlg(id) {
  editingId = id || null; catTouched = !!id; $("auto").textContent = "";
  const e = id && expenses.find((x) => x.id === id);
  $("expense-form").reset();
  $("description").value = e ? e.description : "";
  $("amount").value = e ? e.amount : "";
  $("currency").value = e ? e.currency : settings.base;
  $("date").value = e ? e.date : today();
  $("category").value = e ? e.category : "Other";
  $("dlg-title").textContent = $("submit-btn").textContent = e ? "Update transaction" : "Add transaction";
  $("dlg").showModal ? $("dlg").showModal() : $("dlg").setAttribute("open", "");
}
$("description").addEventListener("input", () => {
  if (catTouched) return;
  const g = guess($("description").value);
  if (g) { $("category").value = g; $("auto").textContent = "Category suggested from your description."; } else $("auto").textContent = "";
});
$("category").addEventListener("change", () => { catTouched = true; $("auto").textContent = ""; });
$("add").onclick = () => openDlg();
$("cancel").onclick = () => closeDlg();
$("expense-form").onsubmit = (ev) => {
  ev.preventDefault();
  const f = $("receipt").files[0], old = editingId && expenses.find((x) => x.id === editingId);
  const e = { id: editingId || uid(), description: $("description").value.trim(), amount: r2(+$("amount").value), currency: $("currency").value, date: $("date").value, category: $("category").value, receiptName: f ? f.name : old ? old.receiptName : "" };
  if (!e.description || !(e.amount > 0)) return;
  e.base = toBase(e.amount, e.currency);
  if (old) expenses[expenses.indexOf(old)] = e; else expenses.push(e);
  save(); render(); closeDlg();
};

$("tx").addEventListener("click", (ev) => {
  const id = ev.target.dataset.id;
  if (!id) return;
  if (ev.target.classList.contains("del")) { expenses = expenses.filter((e) => e.id !== id); save(); render(); }
  else openDlg(id);
});
$("search").addEventListener("input", renderTable);
$("filter-category").addEventListener("change", renderTable);

// ---------- budgets, recurring form ----------
$("budgets").addEventListener("change", (ev) => {
  const k = ev.target.dataset.b;
  if (!k) return;
  const v = +ev.target.value;
  if (v > 0) settings.budgets[k] = v; else delete settings.budgets[k];
  save(); render();
});
$("rec-form").onsubmit = (ev) => {
  ev.preventDefault();
  recurring.push({ id: uid(), description: $("rec-desc").value.trim(), amount: r2(+$("rec-amount").value), currency: $("rec-cur").value, category: $("rec-cat").value, freq: $("rec-freq").value, next: $("rec-start").value });
  processRecurring(); save(); render(); $("rec-form").reset(); $("rec-start").value = today();
};
$("rec-desc").addEventListener("input", () => { const g = guess($("rec-desc").value); if (g) $("rec-cat").value = g; });
$("rec-list").addEventListener("click", (ev) => {
  const id = ev.target.dataset.rdel;
  if (id) { recurring = recurring.filter((r) => r.id !== id); save(); render(); }
});

// ---------- CSV import ----------
function parseCSV(t) {
  const rows = []; let r = [], c = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true;
    else if (ch === ",") { r.push(c); c = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && t[i + 1] === "\n") i++; r.push(c); c = ""; if (r.some((x) => x.trim())) rows.push(r); r = []; }
    else c += ch;
  }
  r.push(c); if (r.some((x) => x.trim())) rows.push(r);
  return rows;
}
function parseDate(s) {
  s = String(s || "").trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/); // day/month/year
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : null;
}
const parseNum = (s) => Number(String(s || "").replace(/[^0-9.\-]/g, ""));

$("csv").onchange = async (ev) => {
  const f = ev.target.files[0];
  if (!f) return;
  const rows = parseCSV(await f.text());
  if (rows.length < 2) { $("imp-msg").textContent = "That file has no data rows. Check that it is a CSV export with a header row."; return; }
  imp = { head: rows[0].map((h) => h.trim()), rows: rows.slice(1) };
  const o = ['<option value="-1">None</option>', ...imp.head.map((h, i) => `<option value="${i}">${esc(h)}</option>`)].join("");
  const find = (re, not) => imp.head.findIndex((h) => re.test(h) && !(not && not.test(h)));
  const guessCol = { "m-date": find(/date/i), "m-desc": find(/desc|narr|detail|memo|payee/i), "m-amt": find(/amount|amt/i, /debit|credit|withdraw|deposit/i), "m-debit": find(/debit|withdraw/i) };
  $("map").hidden = false;
  $("map").innerHTML = [["Date", "m-date"], ["Description", "m-desc"], ["Amount", "m-amt"], ["Debit (optional)", "m-debit"]].map(([l, id]) => `<label>${l}<select id="${id}">${o}</select></label>`).join("")
    + `<label>Currency<select id="m-cur">${opts(Object.keys(SYM))}</select></label><label class="inline"><input type="checkbox" id="m-pos" style="width:auto"> Positive amounts are expenses</label>`;
  Object.entries(guessCol).forEach(([id, i]) => ($(id).value = i));
  $("m-cur").value = settings.base;
  previewImport();
};
$("map").onchange = () => previewImport();

function previewImport() {
  const g = (id) => +$(id).value, cur = $("m-cur").value, pos = $("m-pos").checked;
  items = imp.rows.map((r) => {
    const date = parseDate(r[g("m-date")]), desc = (r[g("m-desc")] || "").trim();
    let v = NaN;
    if (g("m-debit") >= 0) { v = parseNum(r[g("m-debit")]); }
    else if (g("m-amt") >= 0) { const n = parseNum(r[g("m-amt")]); v = pos ? n : -n; }
    if (!date || !desc || !(v > 0)) return null;
    const amount = r2(v);
    return { date, description: desc, amount, currency: cur, category: guess(desc) || "Other", dup: expenses.some((e) => e.date === date && e.amount === amount && e.description.toLowerCase() === desc.toLowerCase()) };
  }).filter(Boolean);
  const fresh = items.filter((i) => !i.dup).length;
  $("imp-msg").textContent = `${items.length} expense rows found, ${items.length - fresh} duplicates will be skipped, ${imp.rows.length - items.length} rows ignored (income or unreadable).`;
  $("preview").hidden = !items.length;
  $("preview").tBodies[0].innerHTML = items.slice(0, 8).map((i) => `<tr><td>${i.date}</td><td>${esc(i.description)}</td><td>${i.dup ? "Duplicate" : i.category}</td><td class="num">${fmt(i.currency, i.amount)}</td></tr>`).join("");
  $("imp-go").hidden = !fresh;
  $("imp-go").textContent = `Import ${fresh} rows`;
}
$("imp-go").onclick = () => {
  const fresh = items.filter((i) => !i.dup);
  fresh.forEach((i) => expenses.push({ id: uid(), description: i.description, amount: i.amount, currency: i.currency, date: i.date, category: i.category, receiptName: "", base: toBase(i.amount, i.currency) }));
  save(); render();
  $("imp-msg").textContent = `Imported ${fresh.length} transactions.`;
  $("preview").hidden = $("imp-go").hidden = $("map").hidden = true; $("csv").value = "";
};

// ---------- settings ----------
function reconvert() { expenses.forEach((e) => (e.base = toBase(e.amount, e.currency))); save(); render(); }
$("base").onchange = () => { settings.base = $("base").value; reconvert(); };
$("rates").addEventListener("change", (ev) => {
  const c = ev.target.dataset.rate;
  if (c && +ev.target.value > 0) { settings.rates[c] = +ev.target.value; reconvert(); }
});

// ---------- navigation + theme ----------
function setView(v) {
  view = v;
  document.querySelectorAll("[data-view]").forEach((s) => (s.hidden = s.dataset.view !== v));
  document.querySelectorAll("#nav button").forEach((b) => b.classList.toggle("on", b.dataset.nav === v));
  setTitle();
}
$("nav").addEventListener("click", (ev) => ev.target.dataset.nav && setView(ev.target.dataset.nav));
function setTheme(t) { document.documentElement.dataset.theme = t; store.set(THEME, t); $("theme").textContent = t === "dark" ? "Light mode" : "Dark mode"; }
$("theme").onclick = () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");

// ---------- boot ----------
["currency", "rec-cur", "base"].forEach((id) => ($(id).innerHTML = opts(Object.keys(SYM))));
["category", "rec-cat"].forEach((id) => ($(id).innerHTML = opts(CATS)));
$("filter-category").innerHTML = '<option value="all">All categories</option>' + opts(CATS);
$("rec-start").value = today();
setTheme(store.get(THEME, matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));

// ---------- recurring quick start, export, sample ----------
$("chips").addEventListener("click", (ev) => {
  const d = ev.target.dataset.chip;
  if (!d) return;
  $("rec-desc").value = d; const g = guess(d); if (g) $("rec-cat").value = g; $("rec-amount").focus();
});
function download(name, text) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const q = (x) => `"${String(x).replace(/"/g, '""')}"`;
$("sample").onclick = () => download("sample-statement.csv", "Date,Description,Amount\n2026-12-01,UBER TRIP,-450.00\n2026-12-02,FOODPANDA ORDER,-1200.50\n2026-12-03,SALARY CREDIT,85000.00\n");
$("export").onclick = () => download("my-transactions.csv", "Date,Description,Category,Currency,Amount,Amount in " + settings.base + "\n"
  + expenses.map((e) => [e.date, q(e.description), e.category, e.currency, e.amount, e.base].join(",")).join("\n"));

// ---------- sign up / log in ----------
async function hash(s) {
  if (window.crypto && crypto.subtle) {
    const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
    return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
  }
  let h = 5381; for (const ch of s) h = ((h << 5) + h + ch.charCodeAt(0)) | 0;
  return "x" + h;
}
let mode = "signup";
function setMode(m) {
  mode = m; $("a-err").textContent = "";
  document.querySelectorAll(".seg button").forEach((b) => b.classList.toggle("on", b.dataset.mode === m));
  $("a-name-l").hidden = m === "login";
  $("auth-title").textContent = m === "login" ? "Welcome back" : "Create your account";
  $("auth-sub").textContent = m === "login" ? "Log in to see your expenses." : "Sign up to start tracking your spending.";
  $("a-submit").textContent = m === "login" ? "Log in" : "Sign up";
  $("a-pass").autocomplete = m === "login" ? "current-password" : "new-password";
}
document.querySelector(".seg").addEventListener("click", (ev) => ev.target.dataset.mode && setMode(ev.target.dataset.mode));
$("auth-form").onsubmit = async (ev) => {
  ev.preventDefault();
  const email = $("a-email").value.trim().toLowerCase(), pw = $("a-pass").value, name = $("a-name").value.trim(), users = store.get(USERS, []);
  const fail = (m) => ($("a-err").textContent = m);
  if (!/^\S+@\S+\.\S+$/.test(email)) return fail("Enter a valid email address.");
  if (mode === "signup") {
    if (!name) return fail("Enter your name.");
    if (pw.length < 6) return fail("Password must be at least 6 characters.");
    if (users.some((u) => u.email === email)) return fail("An account with this email already exists. Log in instead.");
    const salt = uid(), u = { id: uid(), name, email, salt, hash: await hash(salt + pw) };
    users.push(u); store.set(USERS, users);
    if (users.length === 1) { // first account adopts data saved by the old version
      const k = keysFor(u.id);
      for (const f of ["exp", "rec", "set"]) { const v = localStorage.getItem(LEGACY[f]); if (v !== null) localStorage.setItem(k[f], v); }
    }
    enterApp(u);
  } else {
    const u = users.find((x) => x.email === email);
    if (!u || u.hash !== (await hash(u.salt + pw))) return fail("Email or password is incorrect.");
    enterApp(u);
  }
};
function enterApp(u) {
  user = u; K = keysFor(u.id); store.set(SESSION, u.id);
  loadState();
  $("rates").innerHTML = ""; $("search").value = ""; $("filter-category").value = "all";
  $("a-pass").value = ""; $("auth").hidden = true; $("app").hidden = false;
  processRecurring(); render(); setView("dashboard");
}
document.querySelectorAll("[data-logout]").forEach((b) => (b.onclick = () => {
  store.set(SESSION, null); user = null;
  $("app").hidden = true; $("auth").hidden = false; setMode("login");
}));

// ---------- boot ----------
const sessionUser = store.get(USERS, []).find((x) => x.id === store.get(SESSION, null));
if (sessionUser) enterApp(sessionUser);
else { setMode(store.get(USERS, []).length ? "login" : "signup"); $("auth").hidden = false; }
