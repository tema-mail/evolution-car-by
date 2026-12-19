/* EvolutionCar site lead attribution 20261216. No network, no new cookies. */
(function ecCapture(w, service) {
  'use strict';
  var params = ['utm_source','utm_medium','utm_campaign','utm_term','utm_content','utm_id',
    'utm_referer','gclid','fbclid','yclid','gbraid','wbraid','utm_adgroup','utm_keyword','utm_campaign_id','utm_adset','utm_ad'];
  var ymNumber = service ? 97350250 : 98499004;
  var stream = service ? 'G-XMPNCJPL5Y' : 'G-TGNJ6VM7TQ';
  var ids = {}, touch = {}, saved = null, now = Date.now();
  function analytics() {
    try { if (typeof w.ym === 'function') w.ym(ymNumber,'getClientID',function(id) {
      if (/^[0-9]{5,32}$/.test(String(id))) ids.ymid = String(id);
    }); } catch (_) {}
    try { if (typeof w.gtag === 'function') w.gtag('get',stream,'client_id',function(id) {
      if (/^[0-9]{1,24}\.[0-9]{1,16}$/.test(String(id))) ids.gaid = String(id);
    }); } catch (_) {}
  }
  function clean(raw) {
    var m = {};
    params.forEach(function (k) {
      if (raw && typeof raw[k] === 'string' && raw[k]) m[k] = Array.from(raw[k]).slice(0,512).join('');
    });
    return m;
  }
  function valid(t) { return t && t.at <= Date.now() && Date.now() - t.at < 2592000000; }
  function serviceTouch() {
    var raw = {}, ref = '';
    try { new URLSearchParams(location.search).forEach(function(v,k){raw[k.toLowerCase()] = v;}); } catch (_) {}
    try {
      var u = new URL(document.referrer);
      if (u.hostname.replace(/^www\./,'') !== location.hostname.replace(/^www\./,''))
        ref = (u.origin + u.pathname).slice(0,400);
    } catch (_) {}
    try { saved = JSON.parse(w.localStorage.getItem('evm-source-v1')); } catch (_) {}
    var marks = clean(raw);
    if (valid(saved) && !Object.keys(marks).length && (!ref || Object.keys(saved.marks || {}).length)) return saved;
    var active = {at:now,marks:marks,referrer:ref};
    try { w.localStorage.setItem('evm-source-v1',JSON.stringify(active)); } catch (_) {}
    return active;
  }
  if (service) touch = serviceTouch();
  analytics();
  w.addEventListener('load',analytics,{once:true});
  document.addEventListener('focusin', analytics,{once:true,capture:true});
  w.ecLeadCapture = function (marks) {
    analytics();
    var found = service ? (valid(touch) ? touch.marks : {}) : marks;
    var m = clean(found);
    if (service) {
      var q = new URLSearchParams();
      Object.keys(m).forEach(function (key) { q.set(key, m[key]); });
      return {utm:q.toString(),referrer:valid(touch) ? touch.referrer : '',ec:Object.assign({},ids)};
    }
    return Object.assign(m,ids);
  };
})(window, false);
