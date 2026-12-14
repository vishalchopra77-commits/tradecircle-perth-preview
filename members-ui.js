/* Members page makeover: stat cards, filter chips, sort, trade filter, table/cards view. Presentation only:
   it reads the rows the admin already draws and keeps every existing button (edit, suspend, delete, expand). */
(function () {
  "use strict";
  var st = { status: "all", trade: "", sort: "new", view: "table" };
  var busy = false;
  try { st.view = localStorage.getItem("rb_mem_view") || "table"; } catch (e) {}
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
    top.innerHTML =
      '<div class="mx-stats">' +
      statCard("sky", "Total members", total, "In the circle") +
      statCard("leaf", "Active", active, total ? Math.round(active * 100 / total) + "% of members" : "") +
      statCard("sun", "New this month", fresh, "Joined in the last 30 days") +
      statCard("coral", "Suspended", susp, susp ? "Needs a look" : "All good") +
      '<article class="mx-stat berry"><div class="mx-n">' + pct + '%</div><div class="mx-l">Watched the intro</div><div class="sl-progress"><i style="width:' + pct + '%"></i></div></article>' +
      "</div>" +
      '<div class="mx-bar">' +
      '<div class="mx-chips" role="group" aria-label="Filter by status">' +
      ["all|All|" + total, "active|Active|" + active, "suspended|Suspended|" + susp].map(function (c) {
        var p = c.split("|"); return '<button type="button" class="mx-chip" data-mx-status="' + p[0] + '">' + p[1] + ' <b>' + p[2] + "</b></button>";
      }).join("") + "</div>" +
      '<label class="mx-sel"><span>Trade</span><select id="mxTrade"><option value="">All trades</option>' +
      Object.keys(trades).sort().map(function (t) { return '<option value="' + esc(t) + '">' + esc(t) + " (" + trades[t] + ")</option>"; }).join("") + "</select></label>" +
      '<label class="mx-sel"><span>Sort by</span><select id="mxSort"><option value="new">Newest first</option><option value="old">Oldest first</option><option value="name">Name A to Z</option><option value="trade">Trade</option></select></label>' +
      '<div class="mx-view" role="group" aria-label="View"><button type="button" data-mx-view="table">Table</button><button type="button" data-mx-view="cards">Cards</button></div>' +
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
  function run() {
    if (busy) return; var page = document.getElementById("page"); if (!page) return;
    busy = true; try { enhance(page); } catch (e) { if (window.console) console.warn("members-ui", e); } busy = false;
  }
  document.addEventListener("click", function (e) {
    var page = document.getElementById("page"); if (!page) return;
    var s = e.target.closest && e.target.closest("[data-mx-status]"), v = e.target.closest && e.target.closest("[data-mx-view]");
    if (s) { st.status = s.getAttribute("data-mx-status"); apply(page); }
    if (v) { st.view = v.getAttribute("data-mx-view"); try { localStorage.setItem("rb_mem_view", st.view); } catch (x) {} page.classList.toggle("mx-cards", st.view === "cards"); apply(page); }
  });
  document.addEventListener("change", function (e) {
    var page = document.getElementById("page"); if (!page) return;
    if (e.target.id === "mxTrade") { st.trade = e.target.value; apply(page); }
    if (e.target.id === "mxSort") { st.sort = e.target.value; apply(page); }
  });
  function start() {
    var page = document.getElementById("page"); if (!page) return;
    new MutationObserver(function () { if (!busy) { page.classList.remove("mx-cards"); run(); } }).observe(page, { childList: true, subtree: false });
    run();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
