/* Admin: ALL automatic refreshing is switched off (live database listeners are blocked).
   Use the refresh icon in the top bar, or reload the page, to see new data. */
(function () {
  var s = window.supabase; if (!s || !s.createClient || s.__noLive) return; s.__noLive = true;
  var orig = s.createClient;
  function stubChannel() { var c = { on: function () { return c; }, subscribe: function () { return c; }, unsubscribe: function () { return Promise.resolve("ok"); }, send: function () { return Promise.resolve("ok"); } }; return c; }
  s.createClient = function () {
    var cl = orig.apply(this, arguments);
    try { cl.channel = stubChannel; cl.removeChannel = function () { return Promise.resolve("ok"); }; cl.removeAllChannels = function () { return Promise.resolve([]); }; } catch (e) {}
    return cl;
  };
})();
