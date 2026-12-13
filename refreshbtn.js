/* Admin: manual refresh button, placed just before the notification bell. */
(function () {
  function css() {
    if (document.getElementById("rbRefreshCss")) return;
    var st = document.createElement("style"); st.id = "rbRefreshCss";
    st.textContent = "#refreshBtn{margin-right:8px}#refreshBtn.spin svg{animation:rbspin .8s linear infinite}@keyframes rbspin{to{transform:rotate(360deg)}}";
    document.head.appendChild(st);
  }
  function run(b) {
    b.classList.add("spin"); b.disabled = true;
    var jobs = [];
    try { if (window.__rbSoftHydrate) jobs.push(window.__rbSoftHydrate()); } catch (e) {}
    try { if (window.RBAdminLive2 && RBAdminLive2.refresh) jobs.push(RBAdminLive2.refresh()); } catch (e) {}
    try { if (window.TC222iAdmin && TC222iAdmin.load) jobs.push(TC222iAdmin.load()); } catch (e) {}
    Promise.all(jobs).catch(function () {}).then(function () { setTimeout(function () { b.classList.remove("spin"); b.disabled = false; }, 900); });
  }
  function add() {
    var bell = document.getElementById("notifBtn");
    if (!bell || document.getElementById("refreshBtn")) return;
    css();
    var b = document.createElement("button");
    b.id = "refreshBtn"; b.type = "button"; b.className = "icon-btn"; b.title = "Refresh data"; b.setAttribute("aria-label", "Refresh data");
    b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>';
    b.onclick = function () { run(b); };
    bell.parentNode.insertBefore(b, bell);
  }
  var n = 0, t = setInterval(function () { add(); if (document.getElementById("refreshBtn") || ++n > 600) clearInterval(t); }, 300);
})();
