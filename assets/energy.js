/* Baseload AI Energy — shell (phase 1). Reads live data and the encrypted tier bundles from the current
   power-analytics repo (raw.githubusercontent.com sends Access-Control-Allow-Origin: *), so both sites run in
   parallel on the same data and the same access codes. No external libraries. */
(function () {
  "use strict";
  var SRC = "https://raw.githubusercontent.com/alibingul-dev/power-analytics/main/";
  var LEGACY = "https://alibingul-dev.github.io/power-analytics/";
  var WIND = "https://raw.githubusercontent.com/baseload-ai-company/wind-forecast-log-public/main/forecasts/index.json";
  var TIERS = ["custom", "ultra", "max", "pro"];
  var $ = function (id) { return document.getElementById(id); };
  var lang = "en";
  try { lang = localStorage.getItem("bae-lang") || "en"; } catch (e) {}

  var TR = {
    "nav.home": "Genel bakış", "nav.power": "Elektrik", "nav.tr": "Türkiye", "nav.trnet": "Net yük görünümü", "nav.trday": "Gün sonu karnesi",
    "nav.trnews": "Enerji haberleri", "nav.trarc": "Arşiv", "nav.gb": "Büyük Britanya (GB)", "nav.gbday": "Gün sonu analizi", "nav.gbout": "Yarının görünümü",
    "nav.sim": "Simülasyonlar", "nav.bess": "BESS senaryoları", "nav.fva": "Tahmin ve gerçekleşen", "nav.gas": "Gaz", "nav.carbon": "Karbon",
    "nav.access": "Erişim kodu", "soon": "Yakında",
    "h.eyebrow": "Elektrik · Gaz · Karbon — açık analiz", "h.t1": "Enerji piyasaları,", "h.t2": "sade bir dille.",
    "h.lead": "Her gün açık piyasa verisini ne olduğunu ve yarının neye benzediğini anlatan kısa, kontrol edilebilir bir okumaya çeviriyoruz — bugün Türkiye ve Büyük Britanya, sırada yeni piyasalar ve emtialar var.",
    "h.cta1": "Bugünün okumalarını aç", "h.cta2": "Erişim kodum var",
    "k.avg": "TR gün öncesi ortalama", "k.peak": "TR yarının net yük zirvesi", "k.swing": "TR yarının salınımı", "k.wind": "GB rüzgâr logu", "k.wind.n": "kilitli ertesi gün tahmini", "u.days": "gün",
    "p.title": "Ürünler", "p.tr": "Türkiye günlük", "p.tr.d": "EPİAŞ açık verisiyle yarının net yük görünümü, dünün gün sonu karnesi ve enerji haberleri.",
    "p.gb": "Büyük Britanya günlük", "p.gb.d": "Elexon ve NESO verisiyle kapanan günün fiyat ve üretimi, yarının rüzgâr görünümü.",
    "p.wl.d": "Yedi hava modeli, yirmi rüzgâr noktası; her sabah kilitlenir ve Elexon'un kendi tahminine karşı açıkta puanlanır.",
    "p.bess": "BESS senaryoları", "p.bess.d": "Yalnız açık kaynaklarla kurulmuş batarya strateji simülasyonu, tam kaynakçasıyla.",
    "p.gas": "Gaz piyasaları", "p.gas.d": "Hub fiyatları, akışlar ve depolama.", "p.carbon": "Karbon piyasaları", "p.carbon.d": "Emisyon izni fiyatları ve onları ne hareket ettiriyor.", "go": "Aç →",
    "a.title": "Erişim kodu", "a.lead": "Ücretli katmanlar ve özel ürünler bir kodla açılır. Kod içeriği tarayıcında açar; hiçbir sunucuya bir şey gönderilmez.",
    "a.btn": "Aç", "a.on": "Açık katman:", "a.off": "Kodu bu tarayıcıdan kaldır",
    "m.lead": "Bu sayfa Baseload AI Energy'ye taşınıyor. Burada yeniden kurulana kadar mevcut sitede yayında kalıyor.", "m.btn": "Mevcut sayfayı aç ↗",
    "f.t": "EPİAŞ, Elexon, NESO ve Open-Meteo açık verisi. Yatırım tavsiyesi değildir."
  };
  var EN = {};
  Array.prototype.forEach.call(document.querySelectorAll("[data-i]"), function (el) { EN[el.dataset.i] = el.textContent; });
  function t(k) { return (lang === "tr" ? TR[k] : EN[k]) || EN[k] || k; }
  function paintLang() {
    document.documentElement.lang = lang;
    Array.prototype.forEach.call(document.querySelectorAll("[data-i]"), function (el) { el.textContent = t(el.dataset.i); });
    $("lang").innerHTML = lang === "tr" ? "<b>EN</b> · TR" : "EN · <b>TR</b>";
    if (cur === "moving") route();
    paintLive();
  }

  // ---- routing ----
  var cur = "home";
  var NAMES = {};
  Array.prototype.forEach.call(document.querySelectorAll("nav a[href^='#']"), function (a) { NAMES[a.getAttribute("href").slice(1)] = a; });
  function route() {
    var id = location.hash.slice(1) || "home", view = $(id) ? id : "moving";
    Array.prototype.forEach.call(document.querySelectorAll(".view"), function (v) { v.classList.toggle("on", v.id === view); });
    Object.keys(NAMES).forEach(function (k) { NAMES[k].classList.toggle("active", k === id); });
    if (view === "moving") {
      $("mv-title").textContent = NAMES[id] ? NAMES[id].textContent : "";
      $("mv-link").href = LEGACY + "#" + id;
    }
    cur = view;
    $("nav").classList.remove("open"); $("burger").setAttribute("aria-expanded", "false");
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);

  // ---- live figures (units always shown) ----
  var live = {};
  function fmt(n) { return Math.round(n).toLocaleString("en-GB"); }
  function fmtDay(d) { return new Intl.DateTimeFormat(lang === "tr" ? "tr-TR" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(d + "T00:00:00Z")); }
  function paintLive() {
    var d = live.daily, o = live.outlook, w = live.wind;
    if (d) {
      var avg = (d.figures || []).filter(function (f) { return /average/i.test(f.k); })[0];
      if (avg) { $("k-avg").textContent = avg.v; $("k-avg-n").textContent = (lang === "tr" ? "teslim " : "delivery ") + fmtDay(d.date); }
    }
    if (o) {
      $("k-peak").textContent = fmt(o.v.peak_mwh); $("k-peak-n").textContent = fmtDay(o.k) + " · " + ("0" + o.v.peak_hour).slice(-2) + ":00";
      $("k-swing").textContent = fmt(o.v.peak_mwh - o.v.trough_mwh); $("k-swing-n").textContent = (lang === "tr" ? "dip " : "trough ") + fmt(o.v.trough_mwh) + " MWh";
    }
    if (w) $("k-wind").textContent = w;
  }
  function getJSON(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  getJSON(SRC + "daily.json").then(function (d) { live.daily = d; paintLive(); }).catch(function () {});
  getJSON(SRC + "outlooks.json").then(function (o) { var k = Object.keys(o).sort().pop(); live.outlook = { k: k, v: o[k] }; paintLive();
    $("updated").textContent = (lang === "tr" ? "Son veri: " : "Latest data: ") + new Date(o[k].published_at).toUTCString().slice(5, 22) + " UTC"; }).catch(function () {});
  getJSON(WIND).then(function (j) { live.wind = (j.days || []).filter(function (x) { return !x.test; }).length; paintLive(); }).catch(function () {});

  // ---- access code: same encrypted bundles and codes as the current site (PBKDF2 + AES-GCM, in the browser) ----
  var b64 = function (s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); };
  async function tierOf(code) {
    var te = new TextEncoder(), sub = crypto.subtle, wk = null, salt = null, any = false;
    for (var i = 0; i < TIERS.length; i++) {
      var B; try { B = await getJSON(SRC + TIERS[i] + ".bundle.json"); any = true; } catch (e) { continue; }
      if (!wk || salt !== B.kdf.salt) {
        salt = B.kdf.salt;
        var base = await sub.importKey("raw", te.encode(code), "PBKDF2", false, ["deriveKey"]);
        wk = await sub.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: b64(B.kdf.salt), iterations: B.kdf.iter }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
      }
      for (var j = 0; j < B.keys.length; j++) {
        try { await sub.decrypt({ name: "AES-GCM", iv: b64(B.keys[j].iv) }, wk, b64(B.keys[j].ct)); return TIERS[i]; } catch (e) {}
      }
    }
    if (!any) throw new Error("down");
    return null;
  }
  function paintTier(tr) {
    var n = tr ? tr.charAt(0).toUpperCase() + tr.slice(1) : "Free";
    $("tier").textContent = n; $("code-tier").textContent = n;
    document.documentElement.classList.toggle("has-code", !!tr);
    document.documentElement.dataset.tier = tr || "free";
  }
  try { paintTier(localStorage.getItem("bae-tier")); } catch (e) {}
  $("code-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var code = $("code").value.trim().toUpperCase(), msg = $("code-msg");
    if (!code) return;
    msg.className = "msg"; msg.textContent = lang === "tr" ? "Kontrol ediliyor…" : "Checking…";
    tierOf(code).then(function (tr) {
      if (!tr) { msg.textContent = lang === "tr" ? "Bu kod bir katman açmıyor." : "This code does not open a tier."; return; }
      try { localStorage.setItem("bae-code", code); localStorage.setItem("bae-tier", tr); } catch (e) {}
      msg.className = "msg ok"; msg.textContent = ""; paintTier(tr);
    }).catch(function () { msg.textContent = lang === "tr" ? "Şu an kontrol edilemiyor, sonra tekrar dene." : "Cannot check right now, try again later."; });
  });
  $("code-off").onclick = function () { try { localStorage.removeItem("bae-code"); localStorage.removeItem("bae-tier"); } catch (e) {} paintTier(null); $("code").value = ""; };

  // ---- menu + language ----
  $("burger").onclick = function () { var o = $("nav").classList.toggle("open"); this.setAttribute("aria-expanded", o); };
  $("lang").onclick = function () { lang = lang === "tr" ? "en" : "tr"; try { localStorage.setItem("bae-lang", lang); } catch (e) {} paintLang(); };
  route(); if (lang === "tr") paintLang(); else paintLive();
})();
