/* Members page makeover: stat cards, filter chips, sort, trade filter, table/cards view. Presentation only:
   it reads the rows the admin already draws and keeps every existing button (edit, suspend, delete, expand). */
(function () {
  "use strict";
  var st = { status: "all", trade: "", sort: "new", view: "table" };
  var busy = false;
  try { st.view = localStorage.getItem("rb_mem_view3") || "table"; } catch (e) {}
  function txt(el) { return el ? el.textContent.replace(/\s+/g, " ").trim() : ""; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function cell(tr, label) { return tr.querySelector('td[data-label="' + label + '"]'); }
  function rows(tb) { return [].slice.call(tb.querySelectorAll("tr.mem-row")); }
  function info(tr) {
    var s = txt(cell(tr, "Status")).toLowerCase();
    return {
      name: txt(tr.querySelector(".who strong, .who b, td[data-label=Member] strong")) || txt(cell(tr, "Member")),
      trade: txt(cell(tr, "Trade")), status: s, joined: Date.parse(txt(cell(tr, "Joined"))) || 0,
      intro: txt(cell(tr, "Intro")).indexOf("✓") >= 0, text: tr.textContent.toLowerCase()
    };
  }
  function statCard(cls, label, n, sub) {
    return '<article class="mx-stat ' + cls + '"><div class="mx-n">' + n + '</div><div class="mx-l">' + label + '</div><div class="mx-s">' + sub + "</div></article>";
  }
  function enhance(page) {
    var table = page.querySelector("table");
    var search = page.querySelector("#memSearch");
    if (!table || !search || page.querySelector(".mx-top")) return;
    var tb = table.tBodies[0]; if (!tb) return;
    var all = rows(tb).map(function (tr) { return { tr: tr, i: info(tr) }; });
    var total = all.length, now = Date.now();
    var active = all.filter(function (r) { return r.i.status.indexOf("active") >= 0; }).length;
    var susp = all.filter(function (r) { return r.i.status.indexOf("suspend") >= 0; }).length;
    var fresh = all.filter(function (r) { return r.i.joined && now - r.i.joined < 30 * 864e5; }).length;
    var intro = all.filter(function (r) { return r.i.intro; }).length;
    var trades = {}; all.forEach(function (r) { if (r.i.trade) trades[r.i.trade] = (trades[r.i.trade] || 0) + 1; });
    var pct = total ? Math.round(intro * 100 / total) : 0;
    var top = document.createElement("div");
    top.className = "mx-top";
    var ICO = {"users": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/><path d=\"M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75\"/></svg>", "check": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/><path d=\"M17 11l2 2 4-4\"/></svg>", "pause": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M10 9v6M14 9v6\"/></svg>", "plus": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/><path d=\"M19 8v6M16 11h6\"/></svg>"};
    function kpi(c, ic, n, l) { return '<article class="mx-kpi"><span class="mx-ico ' + c + '">' + ICO[ic] + '</span><div><div class="mx-n">' + n + '</div><p class="mx-l">' + l + '</p></div></article>'; }
    top.innerHTML =
      '<div class="mx-kpis">' + kpi("", "users", total, "Total members") + kpi("green", "check", active, "Active members") + kpi(susp ? "red" : "amber", "pause", susp, "Suspended") + kpi("cyan", "plus", "+" + fresh, "New this month") + "</div>" +
      '<div class="mx-bar">' +
      '<div class="mx-chips" role="group" aria-label="Filter by status">' +
      ["all|All|" + total, "active|Active|" + active, "suspended|Suspended|" + susp].map(function (c) {
        var p = c.split("|"); return '<button type="button" class="mx-chip" data-mx-status="' + p[0] + '">' + p[1] + ' <b>' + p[2] + "</b></button>";
      }).join("") + "</div>" +
      '<label class="mx-sel"><span>Trade</span><select id="mxTrade"><option value="">All trades</option>' +
      Object.keys(trades).sort().map(function (t) { return '<option value="' + esc(t) + '">' + esc(t) + " (" + trades[t] + ")</option>"; }).join("") + "</select></label>" +
      '<label class="mx-sel"><span>Sort by</span><select id="mxSort"><option value="new">Newest first</option><option value="old">Oldest first</option><option value="name">Name A to Z</option><option value="trade">Trade</option></select></label>' +
      '<button type="button" class="mx-export" data-mx-export>Export CSV</button><div class="mx-view" role="group" aria-label="View"><button type="button" data-mx-view="table">Table</button><button type="button" data-mx-view="cards">Cards</button></div>' +
      "</div>" +
      '<p class="mx-count" id="mxCount" aria-live="polite"></p>';
    var bar = search.closest(".search");
    (bar || search).parentNode.insertBefore(top, bar || search);
    if (bar) bar.classList.add("mx-search");
    var sel = page.querySelector("#memFilter"); if (sel) sel.style.display = "none";
    /* friendlier cells */
    all.forEach(function (r) {
      var t = cell(r.tr, "Trade"); if (t && !t.querySelector(".sl-tag")) t.innerHTML = '<span class="sl-tag">' + esc(txt(t)) + "</span>";
      var a = cell(r.tr, "Areas");
      if (a && !a.querySelector(".mx-area")) a.innerHTML = txt(a).split(",").map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) { return '<span class="mx-area">' + esc(x) + "</span>"; }).join("");
      var n = cell(r.tr, "Intro");
      if (n && !n.querySelector(".mx-intro")) n.innerHTML = r.i.intro ? '<span class="mx-intro ok">Watched</span>' : '<span class="mx-intro">Not yet</span>';
    });
    page.classList.toggle("mx-cards", st.view === "cards");
    apply(page);
  }
  function apply(page) {
    var table = page.querySelector("table"); if (!table) return;
    var tb = table.tBodies[0], rs = rows(tb), shown = 0;
    page.querySelectorAll("[data-mx-status]").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-mx-status") === st.status); });
    page.querySelectorAll("[data-mx-view]").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-mx-view") === st.view); });
    var ts = page.querySelector("#mxTrade"); if (ts) ts.value = st.trade;
    var so = page.querySelector("#mxSort"); if (so) so.value = st.sort;
    var items = rs.map(function (tr) {
      var d = tr.nextElementSibling; if (d && d.classList.contains("mem-row")) d = null; if (d && d.hasAttribute("data-mem-row")) d = null;
      return { tr: tr, d: d, i: info(tr) };
    });
    items.sort(function (a, b) {
      if (st.sort === "name") return a.i.name.localeCompare(b.i.name);
      if (st.sort === "trade") return a.i.trade.localeCompare(b.i.trade) || a.i.name.localeCompare(b.i.name);
      if (st.sort === "old") return a.i.joined - b.i.joined;
      return b.i.joined - a.i.joined || a.i.name.localeCompare(b.i.name);
    });
    items.forEach(function (x) {
      var ok = (st.status === "all" || x.i.status.indexOf(st.status.slice(0, 6)) >= 0) && (!st.trade || x.i.trade === st.trade);
      x.tr.style.display = ok ? "" : "none"; if (x.d) x.d.style.display = ok ? "" : "none";
      if (ok) shown++;
      tb.appendChild(x.tr); if (x.d) tb.appendChild(x.d);
    });
    var c = page.querySelector("#mxCount"); if (c) c.textContent = "Showing " + shown + " of " + items.length + " members";
  }
  function exportCsv(page) {
    var out = [["Name", "Trade", "Areas", "Joined", "Status"]];
    rows(page.querySelector("table").tBodies[0]).forEach(function (tr) {
      if (tr.style.display === "none") return;
      var i = info(tr); out.push([i.name, i.trade, txt(cell(tr, "Areas")), txt(cell(tr, "Joined")), i.status]);
    });
    var csv = out.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(","); }).join("\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "rate-buddies-members.csv"; document.body.appendChild(a); a.click(); a.remove();
  }
  function run() {
    if (busy) return; var page = document.getElementById("page"); if (!page) return;
    busy = true; try { crumb(); welcome(page); enhance(page); } catch (e) { if (window.console) console.warn("members-ui", e); } busy = false;
  }
  document.addEventListener("click", function (e) {
    var page = document.getElementById("page"); if (!page) return;
    if (e.target.closest && e.target.closest("[data-mx-export]")) { exportCsv(page); return; }
    var s = e.target.closest && e.target.closest("[data-mx-status]"), v = e.target.closest && e.target.closest("[data-mx-view]");
    if (s) { st.status = s.getAttribute("data-mx-status"); apply(page); }
    if (v) { st.view = v.getAttribute("data-mx-view"); try { localStorage.setItem("rb_mem_view3", st.view); } catch (x) {} page.classList.toggle("mx-cards", st.view === "cards"); apply(page); }
  });
  document.addEventListener("change", function (e) {
    var page = document.getElementById("page"); if (!page) return;
    if (e.target.id === "mxTrade") { st.trade = e.target.value; apply(page); }
    if (e.target.id === "mxSort") { st.sort = e.target.value; apply(page); }
  });
  function crumb() {
    var t = document.getElementById("pageTitle"); if (!t) return;
    var nx = t.parentNode.querySelector(".mx-crumb");
    if (!nx) { nx = document.createElement("div"); nx.className = "mx-crumb"; t.insertAdjacentElement("afterend", nx); }
    nx.innerHTML = "<span>Home</span><i>/</i><b>" + esc(t.textContent) + "</b>";
  }
  function welcome(page) {
    var t = document.getElementById("pageTitle");
    if (!t || t.textContent.trim() !== "Dashboard" || page.querySelector(".mx-welcome")) return;
    var chip = document.querySelector(".admin-chip"), nm = chip ? (chip.getAttribute("title") || "Admin").split(" ")[0] : "Admin";
    var h = new Date().getHours(), hi = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
    var d = new Date().toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    var w = document.createElement("section"); w.className = "mx-welcome";
    w.innerHTML = "<div><small>" + hi + ",</small><h2>" + esc(nm) + "!</h2><p>" + d + " · Here is what is happening in the circle today.</p></div>" +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>';
    page.insertBefore(w, page.firstChild);
  }
  function start() {
    var page = document.getElementById("page"); if (!page) return;
    new MutationObserver(function () { if (!busy) { page.classList.remove("mx-cards"); run(); } }).observe(page, { childList: true, subtree: false });
    run();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
