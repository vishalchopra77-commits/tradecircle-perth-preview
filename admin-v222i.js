/* Rate Buddies v2.2.2 build 16 — web admin fixes from the QA sweep (live test project only; Demo (offline) shows empty states).
   #2 chat moderation actions (Hide/Unhide, Open conversation, Suspend sender), #3 Google Reviews + swaps page,
   #4 full member page, #19 Sign out, #20 Facebook friends page, #23 sidebar unread/new counts, #24 Vouches page
   (Accept / Not found override), #41 tutorials watched per member, #46 placeholders on Add video. */
(function (root) {
  "use strict";
  function A() { return root.TCAdmin || {}; }
  function live() { return !!(root.RB && !RB.isDemo() && RB.session && RB.isAdmin && RB.client); }
  function db() { return RB.client; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); }
  function when(iso) { if (!iso) return ""; try { return new Date(iso).toLocaleString("en-AU", { timeZone: "Australia/Perth", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }); } catch (e) { return ""; } }
  function day(iso) { if (!iso) return ""; try { return new Date(iso).toLocaleDateString("en-AU", { timeZone: "Australia/Perth", day: "numeric", month: "short", year: "numeric" }); } catch (e) { return ""; } }
  function perthDay(d) { return new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Perth", year: "numeric", month: "2-digit", day: "2-digit" }).format(d); }
  function ago(iso) {
    if (!iso) return "Never";
    var s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 120) return "Online now"; if (s < 3600) return Math.round(s / 60) + " min ago";
    if (s < 86400) return Math.round(s / 3600) + " h ago"; return day(iso);
  }
  var D = { loaded: false, profiles: [], byId: {}, reviews: [], swaps: [], friends: [], vouches: [], presence: {}, watched: [], queue: [], audit: [], counts: {}, filter: "all", loading: false };
  function nm(id) { var p = D.byId[id]; return p ? (((p.first_name || "") + " " + (p.last_name || "")).trim() || p.email || "A member") : "A member"; }
  function tr(id) { var p = D.byId[id]; return (p && p.trade) || ""; }
  function who(id, sub) { return A().who ? A().who(nm(id), sub != null ? sub : tr(id)) : esc(nm(id)); }

  async function load() {
    if (!live() || D.loading) return;
    D.loading = true;
    try {
      var r = await Promise.all([
        db().from("profiles").select("id,first_name,last_name,trade,business,status,role,created_at,approved_at,country,state,city,suburb,regions,bio,available_for_swap,reviews_received_count,reviews_given_count"),
        db().from("google_reviews").select("id,from_member_id,to_member_id,status,swap_id,created_at,done_at").order("created_at", { ascending: false }).limit(500),
        db().from("review_swaps").select("id,requester_id,recipient_id,mode,note,status,created_at,updated_at").order("created_at", { ascending: false }).limit(500),
        db().from("facebook_friends").select("id,from_member_id,to_member_id,status,created_at,updated_at").order("updated_at", { ascending: false }).limit(500),
        db().from("facebook_vouches").select("id,from_member_id,to_member_id,request_id,post_url,trade,status,created_at,updated_at").order("created_at", { ascending: false }).limit(500),
        db().from("member_presence").select("member_id,last_seen_at"),
        db().from("tutorial_watched").select("member_id,video_id,watched_at"),
        db().from("facebook_queue").select("member_id,place,status").in("status", ["waiting", "scheduled"]).order("place"),
        db().from("admin_audit").select("action,target,created_at").order("created_at", { ascending: false }).limit(300),
        db().from("support_messages").select("id", { count: "exact", head: true }).eq("from_admin", false).eq("read_by_admin", false),
        db().from("member_reports").select("id", { count: "exact", head: true }).eq("status", "open"),
        db().from("feature_requests").select("id", { count: "exact", head: true }).eq("status", "under_review"),
        db().from("facebook_vouches").select("id", { count: "exact", head: true }).eq("status", "pending")
      ]);
      D.profiles = r[0].data || []; D.byId = {}; D.profiles.forEach(function (p) { D.byId[p.id] = p; });
      D.reviews = r[1].data || []; D.swaps = r[2].data || []; D.friends = r[3].data || []; D.vouches = r[4].data || [];
      D.presence = {}; (r[5].data || []).forEach(function (x) { D.presence[x.member_id] = x.last_seen_at; });
      D.watched = r[6].data || []; D.queue = r[7].data || []; D.audit = r[8].data || [];
      D.counts = { support: r[9].count || 0, reports: r[10].count || 0, features: r[11].count || 0, vouches: r[12].count || 0 };
      D.loaded = true;
    } catch (e) { console.warn("admin v222i load", e); }
    finally { D.loading = false; }
    var pg = A().page ? A().page() : "";
    if (["google-reviews", "vouches", "fb-friends", "member-detail"].indexOf(pg) >= 0 || true) repaintKeep();
  }
  function repaintKeep() {
    var ae = document.activeElement, id = ae && ae.id, pos = ae && ae.selectionStart;
    if (A().paint) A().paint();
    if (id) { var el = document.getElementById(id); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) {} } }
  }

  /* ---------- #23 sidebar counts ---------- */
  function navCount(id) {
    if (!live() || !D.loaded) return 0;
    if (id === "support") return D.counts.support;
    if (id === "reports") return D.counts.reports;
    if (id === "features") return D.counts.features;
    if (id === "vouches") return D.counts.vouches;
    if (id === "fb-friends") return D.friends.filter(function (f) { return f.status === "requested"; }).length;
    return 0;
  }

  function table(head, rows, emptyT, emptyS) {
    if (!rows.length) return A().empty ? A().empty(emptyT, emptyS) : "<p>" + esc(emptyT) + "</p>";
    return '<table><thead><tr>' + head.map(function (h) { return "<th>" + h + "</th>"; }).join("") + "</tr></thead><tbody>" + rows.join("") + "</tbody></table>";
  }
  function td(label, html) { return '<td data-label="' + label + '">' + html + "</td>"; }
  function pill(t, cls) { return '<span class="badge ' + (cls || "b-info") + '">' + esc(t) + "</span>"; }
  var SW = { pending: ["Pending", "b-wait"], accepted: ["Accepted", "b-info"], recipient_done: ["One side done", "b-info"], swapped: ["Swapped", "b-ok"], not_now: ["Not now", "b-no"], cancelled: ["Cancelled", "b-no"] };
  var VO = { pending: ["Pending", "b-wait"], confirmed: ["Accepted", "b-ok"], "not-found": ["Not found", "b-no"] };
  var FR = { requested: ["Requested", "b-wait"], added: ["Friends", "b-ok"], dismissed: ["Not now", "b-no"] };
  function needLive(title) {
    var panel = A().panel || function (t, s, e, b) { return b; };
    return panel(title, "Sign in to the live admin to see this page.", "", A().empty ? A().empty("Live data only", "This page reads the test database. Demo (offline) has no sample rows for it.") : "");
  }

  /* ---------- #3 Google Reviews + swaps ---------- */
  function reviewsPage() {
    var panel = A().panel;
    if (!live()) return needLive("Google Reviews and swaps");
    if (!D.loaded) { load(); return panel("Google Reviews and swaps", "Loading…", "", ""); }
    var f = D.filter, today = perthDay(new Date());
    var tabs = '<div class="rb-cm-tabs" role="tablist">' + [["all", "Everything"], ["reviews", "Reviews"], ["pending", "Pending swaps"], ["swapped", "Swapped"], ["notnow", "Not now"]].map(function (t) {
      return '<button type="button" role="tab" class="rb-cm-tab' + (f === t[0] ? " on" : "") + '" aria-selected="' + (f === t[0]) + '" data-rb-grf="' + t[0] + '">' + t[1] + "</button>";
    }).join("") + "</div>";
    var cap = 3; try { cap = JSON.parse(localStorage.getItem("tc_review_daily_limit") || "3") || 3; } catch (e) {}
    var tot = {};
    function T(id) { return tot[id] || (tot[id] = { given: 0, rec: 0, today: 0, swaps: 0 }); }
    D.reviews.forEach(function (r) { if (r.status !== "done") return; T(r.from_member_id).given++; T(r.to_member_id).rec++; if (r.done_at && perthDay(new Date(r.done_at)) === today) T(r.to_member_id).today++; });
    D.swaps.forEach(function (s) { T(s.requester_id).swaps++; });
    var parts = [];
    if (f === "all" || f === "reviews") {
      parts.push(panel("Google Reviews", D.reviews.length + " marked by members (live)", "", table(["From", "To", "Status", "When", "Swap"], D.reviews.map(function (r) {
        return "<tr>" + td("From", who(r.from_member_id)) + td("To", who(r.to_member_id)) + td("Status", pill(r.status === "done" ? "Left" : r.status, r.status === "done" ? "b-ok" : "b-wait")) + td("When", esc(when(r.done_at || r.created_at))) + td("Swap", r.swap_id ? pill("Part of a swap") : "\u2014") + "</tr>";
      }), "No Google Reviews yet", "When a member taps 'Done, I left this review', it shows here.")));
    }
    if (f !== "reviews") {
      var list = D.swaps.filter(function (s) { return f === "all" || (f === "pending" && (s.status === "pending" || s.status === "accepted" || s.status === "recipient_done")) || (f === "swapped" && s.status === "swapped") || (f === "notnow" && s.status === "not_now"); });
      parts.push(panel("Review swap requests", list.length + " shown", "", table(["From", "To", "How", "Status", "Note", "When"], list.map(function (s) {
        var st = SW[s.status] || [s.status, "b-info"];
        return "<tr>" + td("From", who(s.requester_id)) + td("To", who(s.recipient_id)) + td("How", esc(s.mode === "send" ? "Sent a review idea" : "Own words")) + td("Status", pill(st[0], st[1])) + td("Note", esc(s.note || "")) + td("When", esc(when(s.created_at))) + "</tr>";
      }), "No swap requests", "Swap requests between members show here.")));
    }
    var mem = D.profiles.filter(function (p) { return p.role !== "admin" && p.status === "approved"; });
    mem.sort(function (a, b) { return (T(b.id).rec - T(a.id).rec) || nm(a.id).localeCompare(nm(b.id)); });
    parts.push(panel("Per member", "Totals from the database. Today = Perth calendar day; the daily cap is " + cap + ".", "", table(["Member", "Given", "Received", "Received today", "Swap requests sent"], mem.map(function (p) {
      var t = T(p.id);
      return "<tr>" + td("Member", who(p.id)) + td("Given", String(t.given)) + td("Received", String(t.rec)) + td("Received today", t.today + " of " + cap + (t.today >= cap ? " " + pill("At the cap", "b-no") : "")) + td("Swap requests sent", String(t.swaps)) + "</tr>";
    }), "No members", "")));
    return '<div class="rb-gr-head">' + tabs + "</div>" + parts.join("");
  }

  /* ---------- #24 vouches ---------- */
  function vouchesPage() {
    var panel = A().panel;
    if (!live()) return needLive("Facebook vouches");
    if (!D.loaded) { load(); return panel("Facebook vouches", "Loading…", "", ""); }
    return panel("Facebook vouches", "Vouches count towards badges and the promotion queue. Accept or mark Not found to override the member's answer.", "",
      table(["From", "For", "Trade", "Post", "Status", "When", ""], D.vouches.map(function (v) {
        var st = VO[v.status] || [v.status, "b-info"];
        return "<tr>" + td("From", who(v.from_member_id)) + td("For", who(v.to_member_id)) + td("Trade", esc(v.trade || "")) +
          td("Post", v.post_url ? '<a href="' + esc(v.post_url) + '" target="_blank" rel="noopener">Open post</a>' : "\u2014") + td("Status", pill(st[0], st[1])) + td("When", esc(when(v.created_at))) +
          td("", '<div class="row-actions">' + (v.status !== "confirmed" ? '<button type="button" class="btn btn-ok btn-sm" data-rb-vouch="confirmed" data-id="' + v.id + '">Accept</button>' : "") +
            (v.status !== "not-found" ? '<button type="button" class="btn btn-danger btn-sm" data-rb-vouch="not-found" data-id="' + v.id + '">Not found</button>' : "") + "</div>") + "</tr>";
      }), "No vouches yet", "When a member vouches for another on a Facebook post, it shows here."));
  }

  /* ---------- #20 Facebook friends ---------- */
  function friendsPage() {
    var panel = A().panel;
    if (!live()) return needLive("Facebook friends");
    if (!D.loaded) { load(); return panel("Facebook friends", "Loading…", "", ""); }
    var waiting = D.friends.filter(function (f) { return f.status === "requested"; }).length;
    return panel("Facebook friend requests", D.friends.length + " rows · " + waiting + " waiting for the other member to confirm", "",
      table(["Sent by", "To", "Status", "Requested", "Updated"], D.friends.map(function (f) {
        var st = FR[f.status] || [f.status, "b-info"];
        return "<tr>" + td("Sent by", who(f.from_member_id)) + td("To", who(f.to_member_id)) + td("Status", pill(st[0], st[1])) + td("Requested", esc(when(f.created_at))) + td("Updated", esc(when(f.updated_at))) + "</tr>";
      }), "No friend requests yet", "When a member taps Add friend, the request shows here."));
  }

  /* ---------- #4 full member page ---------- */
  function memberPage(sel) {
    var panel = A().panel, mems = A().members || [];
    var m = mems.filter(function (x) { return x.id === sel; })[0] || mems[0];
    if (!m || !m.raw) return null; /* demo: the original page */
    if (!D.loaded) load();
    var p = m.raw, ex = p.extras || {};
    function row(k, v) { return '<div class="rb-md-row"><div class="k">' + esc(k) + '</div><div class="v">' + (v || '<span class="panel-sub">\u2014</span>') + "</div></div>"; }
    function list(a) { return (a || []).length ? a.map(function (x) { return '<span class="badge b-info">' + esc(x) + "</span>"; }).join(" ") : ""; }
    function link(u) { return u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(u) + "</a>" : ""; }
    var given = D.reviews.filter(function (r) { return r.from_member_id === m.id && r.status === "done"; }).length;
    var rec = D.reviews.filter(function (r) { return r.to_member_id === m.id && r.status === "done"; }).length;
    var swS = D.swaps.filter(function (s) { return s.requester_id === m.id; }).length, swR = D.swaps.filter(function (s) { return s.recipient_id === m.id; }).length;
    var vG = D.vouches.filter(function (v) { return v.from_member_id === m.id; }).length, vR = D.vouches.filter(function (v) { return v.to_member_id === m.id && v.status === "confirmed"; }).length;
    var fr = D.friends.filter(function (f) { return (f.from_member_id === m.id || f.to_member_id === m.id) && f.status === "added"; }).length;
    var q = D.queue.map(function (x) { return x.member_id; }).indexOf(m.id);
    var tut = D.watched.filter(function (w) { return w.member_id === m.id; }).length;
    var hist = D.audit.filter(function (a) { return a.target && a.target.indexOf(p.name) === 0 && /member/i.test(a.action); });
    var stat = { approved: "Active", pending: "Waiting for approval", rejected: "Declined", suspended: "Suspended" }[p.status] || p.status;
    var linkField = function (key, label, val) { return '<div class="field"><label>' + label + '</label><input data-link="' + key + '" value="' + esc(val || "") + '" inputmode="url" placeholder="https://"></div>'; };
    var profileHtml =
      row("Name", esc(p.name)) + row("Business", esc(p.business)) + row("Trade", esc(p.trade)) +
      row("Email", p.email ? '<a href="mailto:' + esc(p.email) + '">' + esc(p.email) + "</a>" : "") + row("Phone", esc(p.phone)) +
      row("ABN", ex.abn ? esc(ex.abn) + ' <a href="https://abr.business.gov.au/ABN/View?abn=' + encodeURIComponent(String(ex.abn).replace(/\s+/g, "")) + '" target="_blank" rel="noopener">ABN Lookup</a>' : "") +
      row("Areas", list(p.regions)) + row("State / city", esc([String(p.state || "").toUpperCase(), p.city].filter(Boolean).join(" · "))) +
      row("Tagline", esc(p.tagline)) + row("Bio", esc(p.bio)) + row("About the business", esc(ex.about || "")) + row("Goal", esc(p.goal)) +
      row("Services", list(p.services)) + row("Ideal referral partners", list(p.referralPartners)) + row("Years in business", p.years != null ? esc(p.years) : "") + row("Licences", esc(p.licences)) +
      row("Facebook", link(p.facebook)) + row("Google Business Profile", link(p.googleBusinessUrl)) +
      row("Job photos", (ex.gallery || []).filter(function (g) { return g && g.url; }).map(function (g) { return '<a href="' + esc(g.url) + '" target="_blank" rel="noopener"><img class="rb-md-thumb" src="' + esc(g.url) + '" alt="Job photo"></a>'; }).join("") || "");
    var actHtml =
      row("Status", pill(stat, p.status === "approved" ? "b-ok" : p.status === "suspended" ? "b-no" : "b-wait") + (ex.suspension && ex.suspension.reason ? ' <span class="panel-sub">Reason: ' + esc(ex.suspension.reason) + "</span>" : "")) +
      row("Signed up", esc(day(p.created_at))) + row("Approved", esc(day(p.approved_at))) + row("Last active", esc(ago(D.presence[m.id]))) +
      row("Intro video watched", p.intro_watched ? "Yes" : "No") + row("Tutorials watched", String(tut)) +
      row("Google Reviews", given + " given · " + rec + " received") + row("Review swaps", swS + " sent · " + swR + " received") +
      row("Facebook vouches", vG + " given · " + vR + " accepted for them") + row("Facebook friends", String(fr)) +
      row("Promotion queue", q >= 0 ? "#" + (q + 1) + " of " + D.queue.length : "Not in the queue") +
      row("Status history", hist.length ? hist.map(function (a) { return esc(when(a.created_at) + " · " + a.action + (a.target.indexOf("reason:") > -1 ? " (" + a.target.split("reason:")[1].trim() + ")" : "")); }).join("<br>") : "");
    return panel(esc(p.name), esc(p.business || "") + " · read-only profile (live)", '<button class="btn btn-ghost btn-sm" data-page="members">Back to members</button>',
      '<div class="rb-md-grid"><div><h3 class="rb-md-h">Profile</h3>' + profileHtml + '</div><div><h3 class="rb-md-h">Activity</h3>' + actHtml +
      '<h3 class="rb-md-h" style="margin-top:16px">Links (editable)</h3>' + linkField("facebook", "Facebook personal profile link", p.facebook) + linkField("google", "Google Business Profile link", p.googleBusinessUrl) +
      '<button class="btn btn-primary" data-action="save-mem" data-id="' + esc(m.id) + '" style="margin-top:12px">Save links</button></div></div>');
  }

  function pageHTML(page, sel) {
    if (page === "google-reviews") return reviewsPage();
    if (page === "vouches") return vouchesPage();
    if (page === "fb-friends") return friendsPage();
    if (page === "member-detail" && live()) return memberPage(sel);
    return null;
  }

  /* ---------- actions ---------- */
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-rb-grf], [data-rb-vouch], [data-rb-cm], [data-rb-signout]");
    if (!t) return;
    e.preventDefault(); e.stopPropagation();
    if (t.hasAttribute("data-rb-signout")) { signOut(); return; }
    if (t.hasAttribute("data-rb-grf")) { D.filter = t.getAttribute("data-rb-grf"); repaintKeep(); return; }
    if (!live()) return;
    var rowTxt = (function () { var tr = t.closest("tr"); if (!tr) return ""; var c = tr.querySelectorAll("td"); var f = function (i) { return c[i] ? String(c[i].innerText || "").split("\n").filter(function (x) { return x.trim() && x.trim().length > 2; })[0] || "" : ""; }; return (f(0) + (f(1) ? " \u2192 " + f(1) : "")).trim(); })();
    if (t.hasAttribute("data-rb-vouch")) {
      var st = t.getAttribute("data-rb-vouch"), id = t.getAttribute("data-id");
      db().from("facebook_vouches").update({ status: st, updated_at: new Date().toISOString() }).eq("id", id).then(function (r) {
        if (r.error) return root.alert(r.error.message);
        db().from("admin_audit").insert({ admin_id: RB.session.user.id, action: st === "confirmed" ? "Accepted a vouch (override)" : "Marked a vouch Not found (override)", target: rowTxt }).then(function () {});
        load();
      });
      return;
    }
    var act = t.getAttribute("data-rb-cm");
    if (act === "hide" || act === "unhide") {
      db().from("chat_messages").update({ hidden: act === "hide" }).eq("id", t.getAttribute("data-id")).then(function (r) {
        if (r.error) return root.alert(r.error.message);
        db().from("admin_audit").insert({ admin_id: RB.session.user.id, action: act === "hide" ? "Hid a chat message" : "Unhid a chat message", target: rowTxt }).then(function () {});
        if (root.RBAdminLive2 && RBAdminLive2.refresh) RBAdminLive2.refresh(); else if (root.RBAdmin && RBAdmin.hydrate) RBAdmin.hydrate();
      });
    }
    if (act === "open") {
      var conv = t.getAttribute("data-conv"), cmv = root.__rbAdminConv || (root.__rbAdminConv = { tab: "messages", q: "", list: null, sel: null, msgs: [], more: false });
      cmv.tab = "conversations"; cmv.sel = conv;
      var opener = root.RBAdminLive2 && (RBAdminLive2.loadThread || RBAdminLive2.openConv);
      if (root.RBAdminLive2 && RBAdminLive2.loadConvs) RBAdminLive2.loadConvs().then(function () { if (RBAdminLive2.loadThread) RBAdminLive2.loadThread(conv); });
      else if (opener) opener(conv);
      repaintKeep();
    }
    if (act === "suspend") {
      var mid = t.getAttribute("data-id"), name = t.getAttribute("data-name") || "this member";
      var reason = root.prompt("Suspend " + name + "?\n\nThey are signed out and can't use Rate Buddies until you reactivate them. They will see the reason you type here.\n\nReason:", "Inappropriate chat message");
      if (reason === null) return;
      if (!String(reason).trim()) { root.alert("Please type a short reason. The member sees it."); return; }
      db().rpc("admin_set_member_status_v2", { target: mid, new_status: "suspended", reason: String(reason).trim().slice(0, 280) }).then(function (r) {
        if (r.error) return root.alert(r.error.message);
        root.alert(name + " is suspended.");
        if (root.RBAdminLive2 && RBAdminLive2.refresh) RBAdminLive2.refresh(); else if (root.RBAdmin && RBAdmin.hydrate) RBAdmin.hydrate();
      });
    }
  }, true);

  /* ---------- #19 sign out ---------- */
  async function signOut() {
    try { if (root.RB && RB.logout) await RB.logout(); } catch (e) {}
    var lv = document.getElementById("loginView"), av = document.getElementById("appView");
    if (av) av.classList.add("hidden"); if (lv) lv.classList.remove("hidden");
    var pw = document.querySelector("#loginForm [name='password']"); if (pw) pw.value = "";
    D.loaded = false;
  }
  function chipMenu() {
    var chip = document.querySelector(".admin-chip");
    if (!chip || chip.querySelector(".rb-signout")) return;
    chip.insertAdjacentHTML("beforeend", '<button type="button" class="rb-signout" data-rb-signout="1" aria-label="Sign out of the admin">Sign out</button>');
  }

  /* ---------- #46 placeholders on the tutorials Add video form ---------- */
  function placeholders() {
    document.querySelectorAll("#page input, #page textarea").forEach(function (el) {
      if (el.placeholder) return;
      var lab = el.closest(".field") && el.closest(".field").querySelector("label");
      var l = (lab ? lab.textContent : el.name || el.id || "").toLowerCase();
      if (/^title|video title/.test(l)) el.placeholder = "e.g. How to ask for a review swap";
      else if (/description/.test(l)) el.placeholder = "One line about what it shows";
    });
  }

  setInterval(function () { chipMenu(); placeholders(); }, 700);
  /* data: first load after sign-in, realtime kicks, and every 30 s */
  var subscribed = false, last = 0;
  setInterval(function () {
    if (!live()) return;
    if (!subscribed) {
      subscribed = true;
      ["google_reviews", "review_swaps", "facebook_friends", "facebook_vouches", "support_messages", "member_reports", "feature_requests"].forEach(function (tbl) {
        RB.client.channel("rb-admin-v222i-" + tbl + "-" + Date.now()).on("postgres_changes", { event: "*", schema: "public", table: tbl }, function () { /* auto refresh off */ }).subscribe();
      });
    }
    if (!D.loaded) { last = Date.now(); load(); } /* auto refresh off: use the refresh icon */
  }, 1500);


  /* ---------- members page: country + expandable activity ---------- */
  var AU = { wa: 1, nsw: 1, vic: 1, qld: 1, sa: 1, tas: 1, act: 1, nt: 1 };
  function country(id) {
    var p = D.byId[id]; if (!p) return D.loaded ? "" : "…";
    if (p.country) return p.country;
    var s = String(p.state || "").toLowerCase().trim();
    if (!s) return "Not set";
    if (AU[s]) return "Australia";
    return "Overseas (" + s.toUpperCase() + ")";
  }
  function memberInfo(id) {
    var p = D.byId[id] || {}, n = function (arr) { return arr.length; };
    var gGiven = D.reviews.filter(function (r) { return r.from_member_id === id; }), gGot = D.reviews.filter(function (r) { return r.to_member_id === id; });
    var done = function (arr) { return arr.filter(function (r) { return r.status === "done"; }); }, open = function (arr) { return arr.filter(function (r) { return r.status === "requested"; }); };
    var swSent = D.swaps.filter(function (s) { return s.requester_id === id; }), swGot = D.swaps.filter(function (s) { return s.recipient_id === id; });
    var vOut = D.vouches.filter(function (x) { return x.from_member_id === id; }), vIn = D.vouches.filter(function (x) { return x.to_member_id === id; });
    var fr = D.friends.filter(function (x) { return (x.from_member_id === id || x.to_member_id === id) && x.status === "accepted"; });
    var watched = D.watched.filter(function (x) { return x.member_id === id; });
    var q = D.queue.filter(function (x) { return x.member_id === id; })[0];
    var ev = [];
    gGiven.forEach(function (r) { ev.push({ t: r.done_at || r.created_at, text: (r.status === "done" ? "Left a Google review for " : r.status === "skipped" ? "Skipped a review for " : "Asked to review ") + nm(r.to_member_id) }); });
    gGot.forEach(function (r) { ev.push({ t: r.done_at || r.created_at, text: (r.status === "done" ? "Got a Google review from " : r.status === "skipped" ? nm(r.from_member_id) + " skipped a review" : "Waiting on a review from ") + (r.status === "skipped" ? "" : nm(r.from_member_id)) }); });
    swSent.forEach(function (s) { ev.push({ t: s.updated_at || s.created_at, text: "Asked " + nm(s.recipient_id) + " for a swap (" + String(s.status || "").replace(/_/g, " ") + ")" }); });
    swGot.forEach(function (s) { ev.push({ t: s.updated_at || s.created_at, text: nm(s.requester_id) + " asked them for a swap (" + String(s.status || "").replace(/_/g, " ") + ")" }); });
    ev.sort(function (a, b) { return new Date(b.t) - new Date(a.t); });
    var lastAct = ev[0] ? ev[0].t : null;
    function tile(num, label, hint) { return '<div class="mi-tile"><b>' + num + '</b><span>' + label + "</span>" + (hint ? "<em>" + hint + "</em>" : "") + "</div>"; }
    var regions = (p.regions || []).join(", ");
    var where = [p.suburb || p.city, p.state ? String(p.state).toUpperCase() : "", country(id)].filter(function (x) { return x && x !== "…"; }).join(" · ");
    var rec = ev.slice(0, 5).map(function (e) { return "<li><span>" + when(e.t) + "</span>" + esc(e.text) + "</li>"; }).join("");
    return '<div class="mi">' +
      '<div class="mi-top"><div><h4>Where</h4><p>' + esc(where || "Not set") + (regions ? "<br><small>Areas: " + esc(regions) + "</small>" : "") + "</p></div>" +
      '<div><h4>Activity</h4><p>Last seen: <b>' + esc(ago(D.presence[id])) + "</b><br>Last action: <b>" + (lastAct ? esc(when(lastAct)) : "None yet") + '</b></p></div>' +
      '<div><h4>Joined</h4><p>' + esc(day(p.created_at)) + (p.approved_at ? "<br><small>Approved " + esc(day(p.approved_at)) + "</small>" : "") + "</p></div></div>" +
      '<div class="mi-tiles">' +
        tile(n(done(gGiven)), "Reviews given", n(open(gGiven)) ? n(open(gGiven)) + " still to do" : "") +
        tile(n(done(gGot)), "Reviews received", n(open(gGot)) ? n(open(gGot)) + " waiting" : "") +
        tile(n(swSent) + n(swGot), "Swap requests", n(swSent) + " sent · " + n(swGot) + " received") +
        tile(n(vOut) + n(vIn), "Facebook vouches", n(vOut) + " given · " + n(vIn) + " received") +
        tile(n(fr), "Facebook friends", "") +
        tile(n(watched), "Tutorials watched", q ? "Promotion queue place " + q.place : "") +
      "</div>" +
      '<h4>Recent activity</h4>' + (rec ? '<ul class="mi-list">' + rec + "</ul>" : '<p class="mi-none">No reviews or swaps yet.</p>') +
      '<p class="mi-foot">Counts cover the latest 500 records. Use the refresh icon for the newest.</p></div>';
  }
  document.addEventListener("click", async function (e) {
    var b = e.target.closest && e.target.closest("[data-mem-toggle]"); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var id = b.getAttribute("data-mem-toggle"), tr = b.closest("tr"), next = tr && tr.nextElementSibling;
    if (next && next.classList.contains("mem-detail")) { next.remove(); b.setAttribute("aria-expanded", "false"); tr.classList.remove("open"); return; }
    if (!D.loaded && live()) { b.disabled = true; await load(); b.disabled = false; tr = document.querySelector('[data-mem-toggle="' + id + '"]'); tr = tr && tr.closest("tr"); b = tr && tr.querySelector("[data-mem-toggle]"); if (!tr) return; }
    var cols = tr.children.length, row = document.createElement("tr");
    row.className = "mem-detail"; row.innerHTML = '<td colspan="' + cols + '">' + (live() ? memberInfo(id) : '<p class="mi-none">Activity is shown for live members only.</p>') + "</td>";
    tr.parentNode.insertBefore(row, tr.nextSibling); b.setAttribute("aria-expanded", "true"); tr.classList.add("open");
  }, true);

  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-cf-k],[data-cf-reset]"); if (!b) return;
    var F = root.__rbChartF = root.__rbChartF || { range: "6w", group: "week", trade: "" };
    if (b.hasAttribute("data-cf-reset")) { F.range = "6w"; F.group = "week"; F.trade = ""; } else F[b.getAttribute("data-cf-k")] = b.getAttribute("data-cf-v");
    if (A().paint) A().paint();
  });
  document.addEventListener("change", function (e) {
    if (!e.target || e.target.id !== "cfTrade") return;
    var F = root.__rbChartF = root.__rbChartF || { range: "6w", group: "week", trade: "" }; F.trade = e.target.value; if (A().paint) A().paint();
  });
  root.TC222iAdmin = { country: country, memberInfo: memberInfo, pageHTML: pageHTML, navCount: navCount, when: when, load: load, data: D };
})(window);

/* v2.2.2 b16 (Vishal approved 22 Nov) QA #42: the "Fictional data" chip only shows in Demo (offline) mode. */
(function () {
  "use strict";
  setInterval(function () {
    var live = !!(window.RB && RB.session && !RB.isDemo());
    document.querySelectorAll(".mock").forEach(function (c) { if (/fictional data/i.test(c.textContent)) c.style.display = live ? "none" : ""; });
  }, 500);
})();

/* v2.2.2 b16 QA #44 (Vishal: "make everything working"): Devi automation + AI integrations are live.
   Devi: the real webhook URL (devi-webhook Edge Function, token checked in the database), New token, Send a test alert.
   AI: shows which server keys are set (ai-assist), the Allow toggles are saved (rb-admin-live2), and phone push
   (push-send: FCM status + the push_enabled switch). Demo (offline) keeps the old pages. */
(function () {
  "use strict";
  var FN = "https://gbkammdluulczowcergu.supabase.co/functions/v1/";
  function live() { return !!(window.RB && !RB.isDemo() && RB.session && RB.client); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); }
  function when(iso) { try { return new Date(iso).toLocaleString("en-AU", { timeZone: "Australia/Perth", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) + " (Perth)"; } catch (e) { return ""; } }
  async function audit(action, target) { try { await RB.client.from("admin_audit").insert({ admin_id: RB.session.user.id, action: action, target: target || "" }); } catch (e) {} }
  var tokenUrl = "", aiStat = null, pushStat = null, pushOn = null, lastAlert = undefined, busyP = false;

  async function loadDevi(rotate) {
    var r = await RB.client.rpc("admin_devi_token", { rotate: !!rotate });
    if (!r.error) tokenUrl = FN + "devi-webhook?token=" + r.data;
    var s = await RB.client.from("app_settings").select("value").eq("key", "devi_last_alert").maybeSingle();
    lastAlert = s.data ? s.data.value : null;
  }
  function paintDevi(pg) {
    var inp = document.getElementById("deviWebhook"); if (!inp) return;
    if (!tokenUrl) { if (!pg.dataset.rbDeviLoading) { pg.dataset.rbDeviLoading = 1; loadDevi(false).then(function () { delete pg.dataset.rbDeviLoading; }); } return; }
    if (inp.value !== tokenUrl) inp.value = tokenUrl;
    pg.querySelectorAll(".devi-status p").forEach(function (p) { if (/prototype only|Last alert received/.test(p.textContent) && !p.dataset.rb) { p.dataset.rb = 1; } if (p.dataset.rb) p.textContent = lastAlert ? "Last alert received " + when(lastAlert) : "No alerts received yet. Paste the webhook URL into Devi, or send a test alert."; });
    pg.querySelectorAll(".devi-status h3").forEach(function (h) { if (/Connected to Devi/.test(h.textContent)) h.textContent = lastAlert ? "Webhook live \u00b7 receiving alerts" : "Webhook live \u00b7 waiting for Devi"; });
    pg.querySelectorAll(".devi-note").forEach(function (n) {
      if (/placeholder address/.test(n.textContent)) n.innerHTML = "Devi sends a POST with JSON: <code>post_link</code> (a facebook.com link), <code>group_name</code>, <code>snippet</code>, <code>trade</code>, <code>suburb</code>, <code>city</code>, <code>confidence</code>. Each post lands once in Incoming requests for you to approve. Keep this URL private: it contains the token.";
      if (/signed one-tap link/.test(n.textContent)) n.textContent = "Approve or dismiss each match in Incoming requests. Nothing is sent to members until you approve it.";
    });
    var wrap = inp.closest(".devi-webhook");
    if (wrap && !wrap.querySelector("[data-rb-devi]")) wrap.insertAdjacentHTML("beforeend", '<button class="btn btn-ghost" type="button" data-rb-devi="rotate">New token</button>');
    pg.querySelectorAll('[data-action="devi-simulate"]').forEach(function (b) { if (!b.dataset.rbLive) { b.dataset.rbLive = 1; b.textContent = "Send a test alert"; b.setAttribute("data-rb-devi", "test"); } });
  }

  async function loadAi() {
    try { var r = await RB.client.functions.invoke("ai-assist", { body: { ping: true } }); aiStat = (r.data && r.data.status) || {}; } catch (e) { aiStat = {}; }
    try { var p = await fetch(FN + "push-send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ping: true }) }); pushStat = await p.json(); } catch (e2) { pushStat = { fcm: "unreachable" }; }
    var s = await RB.client.from("app_settings").select("value").eq("key", "push_enabled").maybeSingle();
    pushOn = !!(s.data && s.data.value === true);
  }
  function paintAi(pg) {
    var h = [].filter.call(pg.querySelectorAll(".panel h2"), function (x) { return x.textContent.trim() === "AI integrations"; })[0]; if (!h) return;
    var panel = h.closest(".panel"), sub = panel.querySelector(".panel-sub");
    if (sub && /prototype/.test(sub.textContent)) sub.textContent = "Members can ask the assistant about their requests, reviews, messages, queue and alerts with no key. For other questions they connect their own key in the app (kept on their phone), or use a server key you set.";
    panel.querySelectorAll(".setting-row .panel-sub").forEach(function (d) { if (/mock option/.test(d.textContent)) d.textContent = "Members can connect their own key for this assistant in the app."; });
    if (aiStat === null) { if (!busyP) { busyP = true; loadAi().then(function () { busyP = false; }); } return; }
    var box = panel.querySelector(".rb-ai-status");
    var nm = { grok: "Grok (XAI_API_KEY)", chatgpt: "ChatGPT (OPENAI_API_KEY)", claude: "Claude (ANTHROPIC_API_KEY)" };
    var html = '<h3 style="margin:16px 0 6px;font-size:15px">Server keys (Supabase Edge Function secrets)</h3><ul style="margin:0 0 8px 18px;padding:0">' +
      Object.keys(nm).map(function (k) { var s = aiStat[k] || {}; return "<li>" + esc(nm[k]) + ": " + (s.key ? "<b>set</b>" : "<b>needs key</b>") + "</li>"; }).join("") + "</ul>" +
      '<p class="panel-sub">Without a server key, members without their own key see \u201cNeeds an AI key\u201d for free-form questions.</p>' +
      '<h3 style="margin:16px 0 6px;font-size:15px">Browser push notifications</h3>' +
      "<p class=\"panel-sub\">Web push: " + esc(pushStat && pushStat.webpush === "ok" ? "ready (keys are created automatically)" : (pushStat && pushStat.fcm) || "checking") + " \u00b7 Push is <b>" + (pushOn ? "on" : "off") + "</b>. Members\u2019 notification toggles and quiet hours are respected.</p>" +
      '<button class="btn ' + (pushOn ? "btn-ghost" : "btn-primary") + ' btn-sm" type="button" data-rb-push="' + (pushOn ? "off" : "on") + '" style="width:auto"' + (!pushOn && !(pushStat && pushStat.webpush === "ok") ? " disabled" : "") + ">" + (pushOn ? "Turn push off" : "Turn push on") + "</button>";
    if (!box) { panel.insertAdjacentHTML("beforeend", '<div class="rb-ai-status">' + html + "</div>"); }
    else if (box.dataset.h !== html) { box.innerHTML = html; }
    (box || panel.querySelector(".rb-ai-status")).dataset.h = html;
  }
  setInterval(function () {
    if (!live()) return;
    var pg = document.getElementById("page"); if (!pg) return;
    paintDevi(pg); paintAi(pg);
  }, 600);
  document.addEventListener("click", async function (e) {
    if (!live()) return;
    var b = e.target.closest && e.target.closest("[data-rb-devi], [data-rb-push]"); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (b.getAttribute("data-rb-devi") === "rotate") {
      if (!confirm("Make a new webhook token? The old URL stops working, so paste the new one into Devi.")) return;
      await loadDevi(true); audit("Made a new Devi webhook token", ""); alert("New webhook URL ready. Copy it into Devi.");
      return;
    }
    if (b.getAttribute("data-rb-devi") === "test") {
      b.disabled = true;
      try {
        var r = await fetch(tokenUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ post_link: "https://www.facebook.com/groups/ratebuddies.test/posts/" + Date.now(), group_name: "Rate Buddies test group", snippet: "Test alert from the admin: can anyone recommend a good electrician?", trade: "Electrician", suburb: "Midland", city: "Perth", confidence: 90 }) });
        var j = await r.json();
        if (!r.ok) throw new Error(j.error || r.status);
        await loadDevi(false); audit("Sent a Devi test alert", "");
        alert("Test alert received. It is in Incoming requests. Dismiss it when you're done.");
      } catch (err) { alert("Test failed: " + (err.message || err)); }
      b.disabled = false; return;
    }
    var to = b.getAttribute("data-rb-push");
    if (to) {
      var on = to === "on";
      if (!confirm(on ? "Turn on browser push notifications for all members?" : "Turn off browser push notifications?")) return;
      var w = await RB.client.from("app_settings").upsert({ key: "push_enabled", value: on, updated_at: new Date().toISOString() });
      if (w.error) { alert("Not saved: " + w.error.message); return; }
      audit(on ? "Turned browser push on" : "Turned browser push off", ""); pushOn = on;
    }
  }, true);
})();
