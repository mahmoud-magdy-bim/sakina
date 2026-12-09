(function () {
'use strict';
var $ = function (s, r) { return (r || document).querySelector(s); };
var view = $('#view');
var store = {
  get: function (k, d) { try { var v = localStorage.getItem('sk_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: function (k, v) { try { localStorage.setItem('sk_' + k, JSON.stringify(v)); } catch (e) {} }
};
var AR = '٠١٢٣٤٥٦٧٨٩';
function n2a(n) { return String(n).replace(/\d/g, function (d) { return AR[d]; }); }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function toast(t) { var e = document.createElement('div'); e.className = 'toast'; e.textContent = t; document.body.appendChild(e); setTimeout(function () { e.remove(); }, 1800); }
function buzz(ms) { try { if (store.get('vib', true) && navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }

var cache = {};
function load(name) {
  if (cache[name]) return Promise.resolve(cache[name]);
  return fetch('' + name + '.json').then(function (r) { return r.json(); }).then(function (j) { cache[name] = j; return j; });
}

var timers = [];
function clearTimers() { timers.forEach(clearInterval); timers = []; removeCompass(); if (RCL.on || RCL.want || RCL.r) rclStop(true); ttsStop(); stAuStop(); }

/* ---------- prayer settings ---------- */
var CITIES = [
  ['القاهرة', 30.0444, 31.2357, 'Africa/Cairo', 'Egyptian'], ['الجيزة', 30.0131, 31.2089, 'Africa/Cairo', 'Egyptian'],
  ['الإسكندرية', 31.2001, 29.9187, 'Africa/Cairo', 'Egyptian'], ['أسوان', 24.0889, 32.8998, 'Africa/Cairo', 'Egyptian'],
  ['مكة المكرمة', 21.3891, 39.8579, 'Asia/Riyadh', 'UmmAlQura'], ['المدينة المنورة', 24.4672, 39.6111, 'Asia/Riyadh', 'UmmAlQura'],
  ['الرياض', 24.7136, 46.6753, 'Asia/Riyadh', 'UmmAlQura'], ['جدة', 21.4858, 39.1925, 'Asia/Riyadh', 'UmmAlQura'],
  ['دبي', 25.2048, 55.2708, 'Asia/Dubai', 'Dubai'], ['الكويت', 29.3759, 47.9774, 'Asia/Kuwait', 'Kuwait'],
  ['الدوحة', 25.2854, 51.531, 'Asia/Qatar', 'Qatar'], ['عمّان', 31.9454, 35.9284, 'Asia/Amman', 'MuslimWorldLeague'],
  ['بغداد', 33.3152, 44.3661, 'Asia/Baghdad', 'MuslimWorldLeague'], ['بيروت', 33.8938, 35.5018, 'Asia/Beirut', 'MuslimWorldLeague'],
  ['الدار البيضاء', 33.5731, -7.5898, 'Africa/Casablanca', 'MuslimWorldLeague'], ['تونس', 36.8065, 10.1815, 'Africa/Tunis', 'MuslimWorldLeague'],
  ['الجزائر', 36.7538, 3.0588, 'Africa/Algiers', 'MuslimWorldLeague'], ['الخرطوم', 15.5007, 32.5599, 'Africa/Khartoum', 'Egyptian'],
  ['إسطنبول', 41.0082, 28.9784, 'Europe/Istanbul', 'Turkey'], ['لندن', 51.5072, -0.1276, 'Europe/London', 'MuslimWorldLeague'],
  ['نيويورك', 40.7128, -74.006, 'America/New_York', 'NorthAmerica']
];
var METHODS = [['Egyptian', 'الهيئة المصرية العامة للمساحة'], ['UmmAlQura', 'أم القرى (مكة)'], ['MuslimWorldLeague', 'رابطة العالم الإسلامي'], ['Karachi', 'جامعة العلوم الإسلامية، كراتشي'], ['NorthAmerica', 'أمريكا الشمالية (ISNA)'], ['Kuwait', 'الكويت'], ['Qatar', 'قطر'], ['Dubai', 'دبي'], ['Turkey', 'تركيا (ديانت)']];
function loc() { return store.get('loc', { name: 'القاهرة', lat: 30.0444, lon: 31.2357, tz: 'Africa/Cairo', method: 'Egyptian', geo: false }); }
function timesFor(date) {
  var l = loc();
  var p = adhan.CalculationMethod[l.method] ? adhan.CalculationMethod[l.method]() : adhan.CalculationMethod.MuslimWorldLeague();
  return new adhan.PrayerTimes(new adhan.Coordinates(l.lat, l.lon), date, p);
}
function fmt(d) { var l = loc(); var o = { hour: 'numeric', minute: '2-digit' }; if (!l.geo) o.timeZone = l.tz; return d.toLocaleTimeString('ar-EG', o); }
var PN = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
function nextPrayer() {
  var now = new Date(), t = timesFor(now), list = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
  for (var i = 0; i < list.length; i++) if (t[list[i]] > now) return { k: list[i], at: t[list[i]] };
  var tm = timesFor(new Date(now.getTime() + 864e5));
  return { k: 'fajr', at: tm.fajr };
}
function cd(ms) { var s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return [h, m, x].map(function (v) { return n2a(String(v).padStart(2, '0')); }).join(':'); }
function hadj() { return store.get('hadj', 0); }
function dopt(o) { var l = loc(); if (!l.geo) o.timeZone = l.tz; return o; }
function hijri(d, full) { try { var x = new Date(d.getTime() + hadj() * 864e5); return x.toLocaleDateString('ar-EG-u-ca-islamic-umalqura', dopt(full ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long', year: 'numeric' })); } catch (e) { return ''; } }
function greg(d) { try { return d.toLocaleDateString('ar-EG-u-ca-gregory', dopt({ day: 'numeric', month: 'long', year: 'numeric' })); } catch (e) { return ''; } }

/* ---------- views ---------- */
var VERSION = '22 (7 ديسمبر 2026)';
var tab = 'home', arg = null;
function go(t, a) { clearTimers(); tab = t; arg = a || null; render(); window.scrollTo(0, 0); }
function render() {
  document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === (tab === 'about' ? '' : tab)); });
  var titles = { home: 'سكينة', azkar: 'الأذكار', tasbih: 'السبحة', prayer: 'المواقيت والقبلة', quran: 'القرآن الكريم', rec: 'تسميع القرآن', hajj: 'الحج والعمرة', books: 'الكتب الإسلامية', stories: 'قصص الأنبياء', about: 'عن التطبيق' };
  $('#title').textContent = titles[tab];
  ({ home: vHome, azkar: vAzkar, tasbih: vTasbih, prayer: vPrayer, quran: vQuran, rec: vRec, hajj: vHajj, books: vBooks, stories: vStories, about: vAbout })[tab]();
}

function isIOS() { var ua = navigator.userAgent || ''; return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
function isStandalone() { try { return navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches); } catch (e) { return false; } }
function iosHint() {
  if (!isIOS() || isStandalone() || store.get('ihint', 0)) return '';
  return '<div class="card inst"><b>ثبّت سكينة على الآيفون</b><p class="muted" style="margin:6px 0 8px">افتح الموقع في سفاري، اضغط زر المشاركة (مربع بسهم لفوق) ثم «إضافة إلى الشاشة الرئيسية». هتظهر أيقونة سكينة مع باقي التطبيقات.</p><button class="btn alt" id="ihok" style="padding:6px 14px">تمام، فهمت</button></div>';
}

function vHome() {
  var now = new Date(), h = now.getHours();
  var greet = h >= 4 && h < 12 ? 'صباح الخير' : h < 17 ? 'نهارك سعيد' : h < 20 ? 'مساء الخير' : 'مساء النور';
  var period = h >= 4 && h < 15 ? 'morning' : 'evening';
  var last = store.get('last', null);
  var ih = iosHint();
  view.innerHTML = ih +
    '<div class="card center" id="dcard"><div style="font:700 24px Amiri,serif;color:var(--pri2)">📅 ' + esc(hijri(now, true)) + '</div><div class="muted" style="margin-top:4px">' + esc(greg(now)) + '</div>' +
    '<div class="muted" style="margin-top:8px;font-size:12px">تعديل التاريخ الهجري حسب رؤية الهلال: <button class="btn alt" id="hm" style="padding:2px 10px">−</button> <b id="hv">' + (hadj() > 0 ? '+' : '') + n2a(hadj()) + '</b> <button class="btn alt" id="hp" style="padding:2px 10px">+</button></div></div>' +
    '<div class="card hero"><div class="sm">' + greet + ' | ' + esc(hijri(now)) + '</div>' +
    '<div class="sm" style="margin-top:8px">الصلاة القادمة</div><div class="big" id="hn"></div><div class="cd" id="hc"></div><div class="sm" id="ht"></div></div>' +
    '<div class="grid">' +
    '<button class="tile" data-go="azkar" data-a="' + period + '"><span class="e">' + (period === 'morning' ? '🌅' : '🌙') + '</span>' + (period === 'morning' ? 'أذكار الصباح' : 'أذكار المساء') + '<small>ابدأ الآن</small></button>' +
    '<button class="tile" data-go="tasbih"><span class="e">📿</span>السبحة<small>العدّاد: ' + n2a(store.get('total', 0)) + '</small></button>' +
    '<button class="tile" data-go="prayer"><span class="e">🧭</span>المواقيت والقبلة<small>' + esc(loc().name) + '</small></button>' +
    '<button class="tile" data-go="quran" ' + (last ? 'data-a="' + last.s + ':' + last.a + '"' : '') + '><span class="e">📖</span>القرآن الكريم<small>' + (last ? 'أكمل من آخر وقوف' : 'ابدأ القراءة') + '</small></button>' +
    '<button class="tile" data-go="hajj"><span class="e">🕋</span>الحج والعمرة<small>المناسك والفضل</small></button>' +
    '<button class="tile" data-go="rec"><span class="e">🎙️</span>تسميع القرآن<small>اسمع تلاوتك وراجعها</small></button>' +
    '<button class="tile" data-go="books"><span class="e">📚</span>الكتب الإسلامية<small>البخاري ومسلم والتفسير</small></button>' +
    '<button class="tile" data-go="stories"><span class="e">📜</span>قصص الأنبياء<small>' + (store.get('stpos', null) ? 'أكمل من آخر وقفة' : 'اسمع القصة') + '</small></button>' +
    '<button class="tile" data-go="quran" data-a="bm"><span class="e">🔖</span>علامات الوقوف<small>' + (bmAll().length ? n2a(bmAll().length) + ' علامة' : 'لا توجد بعد') + '</small></button>' +
    '</div><p class="muted center" style="margin-top:18px">﴿أَلَا بِذِكْرِ ٱللَّهِ تَطْمَئِنُّ ٱلْقُلُوبُ﴾ [الرعد: ٢٨]</p>';
  view.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { go(b.dataset.go, b.dataset.a); }; });
  var ihb = $('#ihok'); if (ihb) ihb.onclick = function () { store.set('ihint', 1); go('home'); };
  function tick() { var n = nextPrayer(); $('#hn').textContent = PN[n.k]; $('#hc').textContent = cd(n.at - new Date()); $('#ht').textContent = fmt(n.at); }
  function adj(v) { return function () { var n = Math.max(-1, Math.min(1, hadj() + v)); store.set('hadj', n); go('home'); }; }
  $('#hm').onclick = adj(-1); $('#hp').onclick = adj(1);
  tick(); timers.push(setInterval(tick, 1000));
}

function vAzkar() {
  var h = new Date().getHours();
  var per = arg || (h >= 4 && h < 15 ? 'morning' : 'evening');
  var PER = [['morning', '🌅 الصباح'], ['evening', '🌙 المساء'], ['after', '🕌 بعد الصلاة'], ['sleep', '😴 النوم']];
  view.innerHTML = '<div class="seg">' + PER.map(function (p) { return '<button data-p="' + p[0] + '" class="' + (per === p[0] ? 'on' : '') + '">' + p[1] + '</button>'; }).join('') + '</div><div id="zl"></div>';
  view.querySelectorAll('[data-p]').forEach(function (b) { b.onclick = function () { go('azkar', b.dataset.p); }; });
  var src = (per === 'morning' || per === 'evening') ? load('azkar').then(function (all) {
    var want = per === 'morning' ? [0, 1] : [0, 2];
    return all.map(function (z, i) { z.i = i; return z; }).filter(function (z) { return want.indexOf(z.t) > -1; });
  }) : load('azkar2').then(function (o) { return o[per].map(function (z, i) { z.i = i; return z; }); });
  src.then(function (items) {
    var key = 'z_' + per, st = store.get(key, { d: '', c: {} });
    if (st.d !== today()) st = { d: today(), c: {} };
    var box = $('#zl'), by = {};
    items.forEach(function (z) { by[z.i] = z; });
    function draw() {
      var doneN = items.filter(function (z) { return (st.c[z.i] || 0) >= z.n; }).length;
      var html = '<div class="prog"><i style="width:' + Math.round(doneN / items.length * 100) + '%"></i></div><p class="muted center">أتممت ' + n2a(doneN) + ' من ' + n2a(items.length) + '</p>';
      items.forEach(function (z) {
        var c = st.c[z.i] || 0, dn = c >= z.n;
        html += '<div class="card"><div class="zk">' + esc(z.c) + '</div>' +
          (z.f ? '<div class="zk-fadl">' + esc(z.f) + '</div>' : '') +
          '<div class="zk-meta">' + esc(z.s) + '</div>' +
          '<div class="counter"><button class="cbtn ' + (dn ? 'done' : '') + '" data-i="' + z.i + '">' + (dn ? '✓ تم' : n2a(c) + ' / ' + n2a(z.n) + (z.n > 1 ? ' (اضغط للعد)' : ' (اضغط عند الانتهاء)')) + '</button></div></div>';
      });
      html += '<div class="btns"><button class="btn alt" id="rz">إعادة العدّ من البداية</button></div>';
      box.innerHTML = html;
      box.querySelectorAll('[data-i]').forEach(function (b) {
        b.onclick = function () { var i = +b.dataset.i, z = by[i]; if ((st.c[i] || 0) < z.n) { st.c[i] = (st.c[i] || 0) + 1; buzz(15); store.set(key, st); var y = window.scrollY; draw(); window.scrollTo(0, y); } };
      });
      $('#rz').onclick = function () { st = { d: today(), c: {} }; store.set(key, st); draw(); };
    }
    draw();
  });
}

var DHIKR = ['سُبْحَانَ ٱللَّهِ', 'ٱلْحَمْدُ لِلَّهِ', 'ٱللَّهُ أَكْبَرُ', 'لَا إِلَٰهَ إِلَّا ٱللَّهُ', 'أَسْتَغْفِرُ ٱللَّهَ', 'ٱللَّهُمَّ صَلِّ وَسَلِّمْ عَلَىٰ نَبِيِّنَا مُحَمَّدٍ'];
function vTasbih() {
  var s = store.get('tas', { d: 0, c: 0, t: 33 });
  function draw() {
    view.innerHTML = '<div class="tas"><div class="chips">' + DHIKR.map(function (d, i) { return '<button class="chip ' + (i === s.d ? 'on' : '') + '" data-d="' + i + '">' + d.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '').replace('ٱ', 'ا') + '</button>'; }).join('') + '</div>' +
      '<div class="dhk">' + DHIKR[s.d] + '</div>' +
      '<button class="ring" id="ring"><b>' + n2a(s.c) + '</b><small>من ' + n2a(s.t) + '</small></button>' +
      '<div class="chips">' + [33, 100, 1000].map(function (t) { return '<button class="chip ' + (s.t === t ? 'on' : '') + '" data-t="' + t + '">' + n2a(t) + '</button>'; }).join('') + '</div>' +
      '<div class="muted">الإجمالي: ' + n2a(store.get('total', 0)) + ' تسبيحة</div>' +
      '<div class="btns"><button class="btn alt" id="rs">تصفير</button><button class="btn alt" id="vb">الاهتزاز: ' + (store.get('vib', true) ? 'يعمل' : 'متوقف') + '</button></div></div>';
    view.querySelectorAll('[data-d]').forEach(function (b) { b.onclick = function () { s.d = +b.dataset.d; s.c = 0; store.set('tas', s); draw(); }; });
    view.querySelectorAll('[data-t]').forEach(function (b) { b.onclick = function () { s.t = +b.dataset.t; store.set('tas', s); draw(); }; });
    $('#rs').onclick = function () { s.c = 0; store.set('tas', s); draw(); };
    $('#vb').onclick = function () { store.set('vib', !store.get('vib', true)); draw(); };
    $('#ring').onclick = function () {
      s.c++; store.set('total', store.get('total', 0) + 1);
      if (s.c >= s.t) { s.c = 0; buzz([60, 40, 60]); toast('أتممت ' + n2a(s.t) + ' ✓'); } else buzz(12);
      store.set('tas', s); var r = $('#ring'); r.querySelector('b').textContent = n2a(s.c); view.querySelector('.muted').textContent = 'الإجمالي: ' + n2a(store.get('total', 0)) + ' تسبيحة';
    };
  }
  draw();
}

var compassHandler = null;
function removeCompass() { if (compassHandler) { window.removeEventListener('deviceorientationabsolute', compassHandler, true); window.removeEventListener('deviceorientation', compassHandler, true); compassHandler = null; } }
function vPrayer() {
  var l = loc(), now = new Date(), t = timesFor(now), nx = nextPrayer(), q = adhan.Qibla(new adhan.Coordinates(l.lat, l.lon));
  var rows = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].map(function (k) { return '<div class="row ' + (k === nx.k ? 'next' : '') + '"><span>' + PN[k] + '</span><span class="t">' + fmt(t[k]) + '</span></div>'; }).join('');
  var cityIdx = CITIES.findIndex(function (c) { return c[0] === l.name; });
  view.innerHTML =
    '<div class="card"><div class="muted">📍 ' + esc(l.name) + (l.geo ? ' (موقعي)' : '') + ' | ' + esc(hijri(now)) + '</div>' + rows + '</div>' +
    '<div class="card"><h2>الموقع وطريقة الحساب</h2>' +
    '<div class="btns"><button class="btn" id="geo">📍 استخدم موقعي</button></div>' +
    '<p class="muted">أو اختر مدينة:</p><select id="city"><option value="">— اختر —</option>' + CITIES.map(function (c, i) { return '<option value="' + i + '"' + (i === cityIdx ? ' selected' : '') + '>' + c[0] + '</option>'; }).join('') + '</select>' +
    '<p class="muted">طريقة الحساب:</p><select id="meth">' + METHODS.map(function (m) { return '<option value="' + m[0] + '"' + (m[0] === l.method ? ' selected' : '') + '>' + m[1] + '</option>'; }).join('') + '</select>' +
    '<p class="muted">المواقيت محسوبة على جهازك بدون إنترنت، وقد تختلف دقيقة أو دقيقتين عن التقويم المحلي. الموقع لا يُرسل لأي جهة.</p></div>' +
    '<div class="card center"><h2>اتجاه القبلة</h2><div class="compass"><div class="dial" id="dial"><span class="n">ش</span></div><div class="needle" id="needle" style="transform:rotate(' + q + 'deg)"></div></div>' +
    '<div><b>' + n2a(Math.round(q)) + '°</b> من الشمال باتجاه عقارب الساعة</div>' +
    '<div class="btns" style="justify-content:center"><button class="btn" id="cmp">تشغيل البوصلة</button></div><p class="muted" id="cmsg">ضع الجهاز مسطحاً، ويفضّل الابتعاد عن المعادن. البوصلة تقريبية، والاتجاه بالدرجات أدقّ مرجع.</p></div>';
  $('#city').onchange = function () { var c = CITIES[+this.value]; if (!c) return; store.set('loc', { name: c[0], lat: c[1], lon: c[2], tz: c[3], method: c[4], geo: false }); go('prayer'); };
  $('#meth').onchange = function () { var x = loc(); x.method = this.value; store.set('loc', x); go('prayer'); };
  $('#geo').onclick = function () {
    if (!navigator.geolocation) { toast('المتصفح لا يدعم تحديد الموقع'); return; }
    toast('جارٍ تحديد الموقع...');
    navigator.geolocation.getCurrentPosition(function (p) { var x = loc(); store.set('loc', { name: 'موقعي', lat: p.coords.latitude, lon: p.coords.longitude, tz: '', method: x.method, geo: true }); go('prayer'); }, function () { toast('تعذّر تحديد الموقع، اختر مدينة'); }, { timeout: 12000 });
  };
  $('#cmp').onclick = function () {
    function start() {
      removeCompass();
      compassHandler = function (e) {
        var hd = e.webkitCompassHeading != null ? e.webkitCompassHeading : (e.absolute || e.type === 'deviceorientationabsolute') && e.alpha != null ? 360 - e.alpha : null;
        if (hd == null) return;
        $('#dial').style.transform = 'rotate(' + (-hd) + 'deg)';
        $('#needle').style.transform = 'rotate(' + (q - hd) + 'deg)';
      };
      window.addEventListener('deviceorientationabsolute', compassHandler, true);
      window.addEventListener('deviceorientation', compassHandler, true);
      $('#cmsg').textContent = 'البوصلة تعمل: أدِر الجهاز حتى تشير الكعبة لأعلى.';
    }
    if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().then(function (r) { if (r === 'granted') start(); else toast('لم يُسمح باستخدام البوصلة'); }).catch(function () { toast('تعذّر تشغيل البوصلة'); });
    } else if (window.DeviceOrientationEvent) start(); else toast('جهازك لا يدعم البوصلة');
  };
  timers.push(setInterval(function () { if (tab === 'prayer' && new Date() > nx.at) go('prayer'); }, 15000));
}

/* ---------- Quran ---------- */
function norm(s) { return s.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/[ٱأإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه'); }
function vQuran() {
  view.innerHTML = '<p class="muted center">جارٍ التحميل...</p>';
  Promise.all([load('quran'), load('pages')]).then(function (r) {
    var Q = r[0], P = r[1]; setupPages(Q, P);
    var a = arg ? String(arg).split(':') : null;
    if (a && a[0] === 'bm') listBm(Q);
    else if (a && a[0] === 'p') readPage(Q, P, +a[1] || 1, 0, 0);
    else if (a && a.length === 2) { var pp = pageOf(+a[0], +a[1] || 1); readPage(Q, P, pp, +a[0], +a[1] || 0); }
    else if (a && a.length === 1 && a[0] === 'juz') listIdx(Q, P, 'juz');
    else listIdx(Q, P, 'surah');
  }).catch(function () { view.innerHTML = '<div class="card center">تعذّر تحميل المصحف. تأكد من الاتصال بالإنترنت مرة واحدة ثم يعمل بدون إنترنت.</div>'; });
}
var SPG = null;
function setupPages(Q, P) {
  if (SPG) return; SPG = {};
  P.p.forEach(function (segs, i) { segs.forEach(function (g) { (SPG[g[0]] = SPG[g[0]] || []).push([g[1], g[2], i + 1]); }); });
}
function pageOf(s, a) { var L = SPG && SPG[s]; if (!L) return 1; for (var i = 0; i < L.length; i++) if (a >= L[i][0] && a <= L[i][1]) return L[i][2]; return L[0][2]; }
function surahPage(s) { return SPG[s][0][2]; }
function juzOf(p, P) { var j = 1; P.j.forEach(function (x, i) { if (p >= x) j = i + 1; }); return j; }
function listIdx(Q, P, mode) {
  var last = store.get('last', null);
  view.innerHTML = (last ? '<button class="tile" style="width:100%;margin-bottom:10px" id="cont">أكمل من حيث وقفت: صفحة ' + n2a(last.p || pageOf(last.s, last.a)) + ' | سورة ' + esc(Q[last.s - 1].a) + '</button>' : '') +
    '<div class="gop"><input type="number" inputmode="numeric" min="1" max="604" id="gp" placeholder="اذهب إلى صفحة (١ - ٦٠٤)"><button class="btn" id="gb">اذهب</button></div>' +
    '<button class="btn alt" id="sa" style="width:100%;margin-bottom:10px">حفظ كل صفحات المصحف للاستخدام بدون إنترنت (حوالي ١٠٠ ميجا)</button>' +
    '<div class="seg"><button data-m="surah" class="' + (mode === 'surah' ? 'on' : '') + '">السور</button><button data-m="juz" class="' + (mode === 'juz' ? 'on' : '') + '">الأجزاء</button><button data-m="bm">علامات الوقوف (' + n2a(bmAll().length) + ')</button></div>' +
    (mode === 'surah' ? '<input type="search" id="q" placeholder="ابحث عن سورة..." style="margin-bottom:8px">' : '') + '<div class="card" id="sl" style="padding:2px 10px"></div>';
  if (last) $('#cont').onclick = function () { go('quran', 'p:' + (last.p || pageOf(last.s, last.a))); };
  function jump() { var v = parseInt($('#gp').value, 10); if (v >= 1 && v <= 604) go('quran', 'p:' + v); else toast('اكتب رقم صفحة من ١ إلى ٦٠٤'); }
  $('#sa').onclick = function () { if (confirm('سيتم تحميل حوالي ١٠٠ ميجا من الإنترنت. متابعة؟')) saveAll(this); };
  $('#gb').onclick = jump; $('#gp').onkeydown = function (e) { if (e.key === 'Enter') jump(); };
  view.querySelectorAll('[data-m]').forEach(function (b) { b.onclick = function () { go('quran', b.dataset.m === 'surah' ? '' : b.dataset.m === 'juz' ? 'juz' : 'bm'); }; });
  if (mode === 'juz') {
    $('#sl').innerHTML = P.j.map(function (p, i) { return '<button class="sl" data-p="' + p + '"><span><span class="no">' + n2a(i + 1) + '</span>الجزء ' + n2a(i + 1) + '</span><small>صفحة ' + n2a(p) + '</small></button>'; }).join('');
    view.querySelectorAll('[data-p]').forEach(function (b) { b.onclick = function () { go('quran', 'p:' + b.dataset.p); }; });
    return;
  }
  function draw(f) {
    $('#sl').innerHTML = Q.filter(function (s) { return !f || norm(s.a).indexOf(f) > -1 || String(s.n) === f; }).map(function (s) {
      return '<button class="sl" data-p="' + surahPage(s.n) + '"><span><span class="no">' + n2a(s.n) + '</span>' + esc(s.a) + '</span><small>' + (s.t === 'Meccan' ? 'مكية' : 'مدنية') + ' | ' + n2a(s.v.length) + ' آية | ص ' + n2a(surahPage(s.n)) + '</small></button>';
    }).join('') || '<p class="center muted">لا نتائج</p>';
    $('#sl').querySelectorAll('[data-p]').forEach(function (b) { b.onclick = function () { go('quran', 'p:' + b.dataset.p); }; });
  }
  draw(''); $('#q').oninput = function () { draw(norm(this.value.trim())); };
}
function readPage(Q, P, pg, hs, ha) {
  var size = store.get('fs', 28), segs = P.p[pg - 1], first = segs[0], html = '', mode = store.get('pgm', 'img');
  segs.forEach(function (g) {
    var s = Q[g[0] - 1];
    if (g[1] === 1) html += '<div class="sname">سورة ' + esc(s.a) + '</div>' + (g[0] !== 1 && g[0] !== 9 ? '<div class="bsm">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>' : '');
    for (var a = g[1]; a <= g[2]; a++) html += '<span class="ay' + (isBm(g[0], a) ? ' mark' : '') + '" data-s="' + g[0] + '" data-a="' + a + '" id="a' + g[0] + '_' + a + '">' + esc(s.v[a - 1]) + '<span class="num">' + n2a(a) + '</span>' + (isBm(g[0], a) ? '<span class="stp">علامة وقوف</span>' : '') + '</span> ';
  });
  var pm = isPm(pg), jz = juzOf(pg, P);
  view.innerHTML = '<div class="rd-head"><button class="btn alt" id="bk">‹ الفهرس</button><span>' + (mode === 'img' ? '' : '<button class="btn alt" id="fm">أ−</button> <button class="btn alt" id="fp">أ+</button> ') + '<button class="btn alt" id="tg">' + (mode === 'img' ? 'عرض نصي' : 'صفحة المصحف') + '</button></span></div>' +
    '<div class="pginfo"><span>الجزء ' + n2a(jz) + '</span><span>سورة ' + esc(Q[first[0] - 1].a) + '</span><button class="btn ' + (pm ? '' : 'alt') + '" id="pm">' + (pm ? 'علامة وقوف في الصفحة ✓' : 'علامة وقوف في الصفحة') + '</button></div>' +
    playerHtml() +
    (mode === 'img' ? '<div class="mimg" id="mu"><p class="muted center" id="ml">جارٍ تحميل الصفحة...</p></div>' : '<div class="card mushaf" id="mu" style="font-size:' + size + 'px">' + html + '</div>') +
    '<div class="pnav"><button class="btn" id="nx"' + (pg >= 604 ? ' disabled' : '') + '>صفحة التالية ›</button><span class="pn">صفحة ' + n2a(pg) + ' من ' + n2a(604) + '</span><button class="btn alt" id="pv"' + (pg <= 1 ? ' disabled' : '') + '>‹ السابقة</button></div>' +
    '<p class="muted center">اسحب يمينًا للصفحة التالية ويسارًا للسابقة.' + (mode === 'img' ? '' : ' اضغط على أي آية لوضع علامة وقوف عندها.') + '</p><div class="bar" id="bar" hidden></div>';
  $('#bk').onclick = function () { go('quran'); };
  if ($('#fm')) { $('#fm').onclick = function () { size = Math.max(18, size - 2); store.set('fs', size); $('#mu').style.fontSize = size + 'px'; };
  $('#fp').onclick = function () { size = Math.min(52, size + 2); store.set('fs', size); $('#mu').style.fontSize = size + 'px'; }; }
  $('#tg').onclick = function () { store.set('pgm', mode === 'img' ? 'txt' : 'img'); go('quran', 'p:' + pg); };
  if (mode === 'img') pageImg(pg);
  playerInit(pg, segs, Q);
  $('#nx').onclick = function () { go('quran', 'p:' + (pg + 1)); };
  $('#pv').onclick = function () { go('quran', 'p:' + (pg - 1)); };
  $('#pm').onclick = function () { if (pm) { delPm(pg); toast('تمت إزالة علامة الصفحة'); } else { addPm(pg, first[0], first[1]); toast('تمت إضافة علامة وقوف في الصفحة'); } go('quran', 'p:' + pg); };
  var tx = 0, ty = 0, mu = $('#mu');
  view.ontouchstart = function (e) { tx = e.changedTouches[0].clientX; ty = e.changedTouches[0].clientY; };
  view.ontouchend = function (e) { var dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty; if (Math.abs(dx) > 70 && Math.abs(dy) < 45) { if (dx > 0 && pg < 604) go('quran', 'p:' + (pg + 1)); else if (dx < 0 && pg > 1) go('quran', 'p:' + (pg - 1)); } };
  if (mode !== 'img') mu.onclick = function (e) {
    var el = e.target.closest('.ay'); if (!el) return;
    var s = +el.dataset.s, a = +el.dataset.a, on = isBm(s, a), bar = $('#bar');
    view.querySelectorAll('.ay.sel').forEach(function (x) { x.classList.remove('sel'); });
    el.classList.add('sel'); bar.hidden = false;
    bar.innerHTML = '<span>آية ' + n2a(a) + '</span>' + (on ? '<button class="btn alt" id="bx">إزالة علامة الوقوف</button>' : '<button class="btn" id="bs">علامة وقوف هنا</button>') + '<button class="btn alt" id="bc">إغلاق</button>';
    $('#bc').onclick = function () { bar.hidden = true; el.classList.remove('sel'); };
    if ($('#bs')) $('#bs').onclick = function () { addBm(s, a, pg); toast('تمت إضافة علامة الوقوف'); go('quran', 'p:' + pg); };
    if ($('#bx')) $('#bx').onclick = function () { delBm(s, a); toast('تمت إزالة العلامة'); go('quran', 'p:' + pg); };
  };
  if (hs) { var t = $('#a' + hs + '_' + ha); if (t) { t.classList.add('sel'); setTimeout(function () { t.scrollIntoView({ block: 'center' }); }, 50); } }
}


/* ---------- audio (streamed from everyayah.com) ---------- */
var AUDB = 'https://everyayah.com/data/';
var RECS = [['Minshawy_Murattal_128kbps', 'محمد صديق المنشاوي (مرتّل)'], ['Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net', 'أحمد العجمي'], ['ar.abdulmunimabdulmubdi', 'عبد المنعم عبد المبدئ (سورة كاملة)', { b: 'https://cdn.islamic.network/quran/audio-surah/128/ar.abdulmunimabdulmubdi/', pad: 0 }], ['Saood_ash-Shuraym_128kbps', 'سعود الشريم'], ['Ali_Jaber_64kbps', 'علي جابر'], ['Ghamadi_40kbps', 'سعد الغامدي'], ['mq.hazza', 'هزاع البلوشي (سورة كاملة، ٩١ سورة)', { b: 'https://cdn.mp3quran.net/audio/hazza-balushi/r1/', pad: 1, only: [1,6,8,12,13,14,15,17,18,19,20,21,22,25,29,30,31,32,34,35,36,37,38,39,40,41,42,43,44,45,46,47,49,50,51,52,53,54,55,56,57,61,63,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,111,112,113,114] }]];
function recCur() { var c = store.get('rc', RECS[0][0]); return RECS.some(function (r) { return r[0] === c; }) ? c : RECS[0][0]; }
function recObj() { return RECS.filter(function (r) { return r[0] === recCur(); })[0]; }
function isSur() { return !!recObj()[2]; }
var PL = { au: new Audio(), list: [], i: 0, pg: 0, on: false, adv: false, Q: null };
PL.au.preload = 'auto'; window.PL = PL;
function z3(n) { return String(n).padStart(3, '0'); }
function audUrl(s, a) { if (isSur()) { var o = recObj()[2]; return o.b + (o.pad ? z3(s) : s) + '.mp3'; } return AUDB + recCur() + '/' + z3(s) + z3(a) + '.mp3'; }
function playerHtml() {
  var cur = recCur();
  return '<div class="card player"><div class="plrow"><label for="rc">القارئ:</label><select id="rc">' + RECS.map(function (r) { return '<option value="' + r[0] + '"' + (r[0] === cur ? ' selected' : '') + '>' + r[1] + '</option>'; }).join('') + '</select></div>' +
    '<div class="plrow"><button class="btn alt" id="pbk">⏮</button><button class="btn" id="pp">▶ استماع للصفحة</button><button class="btn alt" id="pfw">⏭</button></div>' +
    '<p class="muted center" id="pst">الصوت يُبَثّ من الإنترنت ولا يُحمَّل على جهازك.</p></div>';
}
function plLabel() {
  var it = PL.list[PL.i]; if (!it || !PL.Q) return '';
  return it.sur ? 'سورة ' + PL.Q[it.s - 1].a + ' (كاملة)' : it.bsm ? 'البسملة' : 'سورة ' + PL.Q[it.s - 1].a + ' ، آية ' + n2a(it.a);
}
function plUI() {
  var pp = $('#pp'); if (!pp) return;
  pp.textContent = PL.on ? '⏸ إيقاف مؤقت' : (PL.au.currentTime > 0 && PL.list.length ? '▶ متابعة' : '▶ استماع للصفحة');
  var st = $('#pst'); if (st && PL.on) st.textContent = 'يُقرأ الآن: ' + plLabel();
  view.querySelectorAll('.ay.sel').forEach(function (x) { x.classList.remove('sel'); });
  var it = PL.list[PL.i]; if (it && PL.on && !it.bsm) { var t = $('#a' + it.s + '_' + it.a); if (t) { t.classList.add('sel'); t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }
}
function plBuild(pg, segs) {
  var l = [];
  if (isSur()) { var o = recObj()[2]; if (o.only && o.only.indexOf(segs[0][0]) < 0) return [{ s: segs[0][0], a: 0, sur: true, na: true }]; return [{ s: segs[0][0], a: 0, sur: true }]; }
  segs.forEach(function (g) { for (var a = g[1]; a <= g[2]; a++) { if (a === 1 && g[0] !== 1 && g[0] !== 9) l.push({ s: 1, a: 1, bsm: true }); l.push({ s: g[0], a: a }); } });
  return l;
}
function plPlay() {
  var it = PL.list[PL.i]; if (!it) return;
  if (it.na) { PL.on = false; var st0 = $('#pst'); if (st0) st0.textContent = 'هذه السورة غير متوفرة بصوت هذا القارئ. اختر قارئًا آخر.'; plUI(); return; }
  PL.au.src = audUrl(it.s, it.a); PL.on = true;
  PL.au.play().catch(function () { plErr(); });
  plUI();
  var nx = PL.list[PL.i + 1]; if (nx && !nx.sur) { var pr = new Audio(); pr.preload = 'auto'; pr.src = audUrl(nx.s, nx.a); }
}
function plErr() { PL.on = false; var st = $('#pst'); if (st) st.textContent = 'تعذّر تشغيل الصوت. تأكد من الاتصال بالإنترنت وحاول مرة أخرى.'; plUI(); }
PL.au.onended = function () {
  var it = PL.list[PL.i];
  if (it && it.sur) { if (it.s < 114) { PL.adv = true; PL.nextS = it.s + 1; go('quran', 'p:' + surahPage(it.s + 1)); } else { PL.on = false; plUI(); } return; }
  if (PL.i + 1 < PL.list.length) { PL.i++; plPlay(); }
  else if (PL.pg < 604) { PL.adv = true; go('quran', 'p:' + (PL.pg + 1)); }
  else { PL.on = false; plUI(); }
};
PL.au.onerror = function () { if (PL.on) plErr(); };
function plPause() { PL.on = false; PL.au.pause(); plUI(); }
function playerInit(pg, segs, Q) {
  PL.Q = Q;
  if (PL.adv) { PL.adv = false; PL.pg = pg; PL.list = plBuild(pg, segs); if (PL.nextS && PL.list[0] && PL.list[0].sur) PL.list[0].s = PL.nextS; PL.nextS = 0; PL.i = 0; plPlay(); }
  else if (PL.pg !== pg) { PL.au.pause(); PL.on = false; PL.pg = pg; PL.list = plBuild(pg, segs); PL.i = 0; try { PL.au.removeAttribute('src'); } catch (e) {} }
  var pp = $('#pp'); if (!pp) return;
  $('#rc').onchange = function () { store.set('rc', this.value); var was = PL.on; PL.au.pause(); PL.on = false; PL.list = plBuild(pg, segs); PL.i = 0; if (was) plPlay(); else { PL.au.removeAttribute('src'); plUI(); } };
  pp.onclick = function () {
    if (PL.on) { plPause(); return; }
    if (PL.au.src && PL.au.currentTime > 0 && !PL.au.ended) { PL.on = true; PL.au.play().catch(plErr); plUI(); } else plPlay();
  };
  $('#pfw').onclick = function () { if (PL.list[PL.i] && PL.list[PL.i].sur) { if (PL.list[PL.i].s < 114) { PL.adv = true; PL.nextS = PL.list[PL.i].s + 1; go('quran', 'p:' + surahPage(PL.list[PL.i].s + 1)); } } else if (PL.i + 1 < PL.list.length) { PL.i++; plPlay(); } else if (PL.pg < 604) { PL.adv = true; go('quran', 'p:' + (PL.pg + 1)); } };
  $('#pbk').onclick = function () { if (PL.i > 0) PL.i--; plPlay(); };
  plUI();
}

var IMGB = 'https://cdn.jsdelivr.net/gh/batoulapps/quran-svg@main/svg/';
function imgUrl(p) { return IMGB + String(p).padStart(3, '0') + '.svg'; }
var curUrl = null;
function pageImg(pg) {
  var box = $('#mu');
  fetch(imgUrl(pg)).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) {
    if (!$('#mu') || $('#mu') !== box) return;
    if (curUrl) URL.revokeObjectURL(curUrl);
    curUrl = URL.createObjectURL(b);
    box.innerHTML = '<img width="510" height="729" decoding="sync" alt="صفحة ' + pg + ' من المصحف" src="' + curUrl + '">';
    [pg + 1, pg + 2].forEach(function (n) { if (n <= 604) fetch(imgUrl(n)).catch(function () {}); });
  }).catch(function () { if ($('#mu') === box) box.innerHTML = '<div class="card center">هذه الصفحة لم تُحفظ بعد. اتصل بالإنترنت لتحميلها (تُحفظ بعدها للقراءة بدون إنترنت)، أو اضغط "عرض نصي".</div>'; });
}
function saveAll(btn) {
  var i = 1, ok = 0; btn.disabled = true;
  function nx() {
    if (i > 604) { btn.textContent = 'تم حفظ ' + n2a(ok) + ' صفحة للاستخدام بدون إنترنت'; return; }
    btn.textContent = 'جارٍ الحفظ ' + n2a(i) + ' / ' + n2a(604);
    fetch(imgUrl(i)).then(function (r) { if (r.ok) { ok++; return r.arrayBuffer(); } }).catch(function () {}).then(function () { i++; nx(); });
  }
  nx();
}

/* ---------- bookmarks ---------- */
function bmList() { return store.get('bm', []); }
function pmList() { return store.get('pm', []); }
function bmAll() { return bmList().map(function (b) { return { s: b.s, a: b.a, p: b.p, t: b.t, k: 'a' }; }).concat(pmList().map(function (b) { return { s: b.s, a: b.a, p: b.p, t: b.t, k: 'p' }; })); }
function isBm(sn, a) { return bmList().some(function (b) { return b.s === sn && b.a === a; }); }
function isPm(p) { return pmList().some(function (b) { return b.p === p; }); }
function setLast() { var l = bmAll().sort(function (x, y) { return y.t - x.t; })[0]; store.set('last', l ? { s: l.s, a: l.a, p: l.p || pageOf(l.s, l.a) } : null); }
function addBm(sn, a, p) { var l = bmList().filter(function (b) { return !(b.s === sn && b.a === a); }); l.unshift({ s: sn, a: a, p: p, t: Date.now() }); store.set('bm', l); setLast(); }
function delBm(sn, a) { store.set('bm', bmList().filter(function (b) { return !(b.s === sn && b.a === a); })); setLast(); }
function addPm(p, s, a) { var l = pmList().filter(function (b) { return b.p !== p; }); l.unshift({ p: p, s: s, a: a, t: Date.now() }); store.set('pm', l); setLast(); }
function delPm(p) { store.set('pm', pmList().filter(function (b) { return b.p !== p; })); setLast(); }
function listBm(Q) {
  var l = bmAll().sort(function (x, y) { return y.t - x.t; });
  view.innerHTML = '<div class="rd-head"><button class="btn alt" id="bk">‹ الفهرس</button></div><div class="card" id="bl" style="padding:2px 10px"></div>';
  $('#bk').onclick = function () { go('quran'); };
  $('#bl').innerHTML = l.length ? l.map(function (b, i) {
    var d = new Date(b.t).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }), pg = b.p || pageOf(b.s, b.a);
    return '<div class="sl"><button class="lnk" data-o="' + i + '"><span><b>صفحة ' + n2a(pg) + '</b> | سورة ' + esc(Q[b.s - 1].a) + (b.k === 'p' ? ' | علامة صفحة' : ' | آية ' + n2a(b.a)) + '</span><small>' + esc(d) + '</small></button><button class="x" data-x="' + i + '" aria-label="إزالة">✕</button></div>';
  }).join('') : '<p class="center muted">لا توجد علامات وقوف بعد. افتح صفحة واضغط "علامة وقوف في الصفحة" أو اضغط على الآية التي وقفت عندها.</p>';
  view.querySelectorAll('[data-o]').forEach(function (b) { b.onclick = function () { var x = l[+b.dataset.o]; go('quran', 'p:' + (x.p || pageOf(x.s, x.a))); }; });
  view.querySelectorAll('[data-x]').forEach(function (b) { b.onclick = function () { var x = l[+b.dataset.x]; if (x.k === 'a') delBm(x.s, x.a); else delPm(x.p); go('quran', 'bm'); }; });
}

/* ---------- books ---------- */
var HCOL = [
  ['bukhari', 'صحيح البخاري', 'الإمام محمد بن إسماعيل البخاري', '٧٥٨٠ حديثًا | ١٫٤ ميجا'],
  ['muslim', 'صحيح مسلم', 'الإمام مسلم بن الحجاج النيسابوري', '٧٣٦٠ حديثًا | ١٫١ ميجا'],
  ['riyad', 'رياض الصالحين', 'الإمام يحيى بن شرف النووي', '١٨٩٦ حديثًا | ٠٫٢ ميجا'],
  ['abudawud', 'سنن أبي داود', 'الإمام أبو داود السجستاني', '٥٢٧٢ حديثًا | ٠٫٨ ميجا'],
  ['tirmidhi', 'جامع الترمذي', 'الإمام أبو عيسى الترمذي', '٣٩٢٤ حديثًا | ٠٫٨ ميجا'],
  ['nasai', 'سنن النسائي', 'الإمام أحمد بن شعيب النسائي', '٥٦٧٩ حديثًا | ٠٫٧ ميجا'],
  ['ibnmajah', 'سنن ابن ماجه', 'الإمام ابن ماجه القزويني', '٤٣٣٨ حديثًا | ٠٫٦ ميجا'],
  ['malik', 'موطأ الإمام مالك', 'الإمام مالك بن أنس', '١٨٢٩ حديثًا | ٠٫٣ ميجا'],
  ['nawawi', 'الأربعون النووية', 'الإمام النووي', '٤٢ حديثًا'],
  ['qudsi', 'الأربعون القدسية', 'الأحاديث القدسية الأربعون', '٤٠ حديثًا']
];
var TAF = [['muyassar', 'التفسير الميسر', 'نخبة من أساتذة التفسير (مجمع الملك فهد)', '٠٫٦ ميجا'], ['saadi', 'تفسير السعدي', 'الشيخ عبد الرحمن بن ناصر السعدي', '٤٫٢ ميجا'], ['tabari', 'جامع البيان (تفسير الطبري)', 'الإمام أبو جعفر محمد بن جرير الطبري', '٦٫٩ ميجا']];
var mem = {};
function loadGz(name) {
  if (mem[name]) return Promise.resolve(mem[name]);
  if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('nogz'));
  return fetch(name + '.json.gz').then(function (r) { if (!r.ok) throw new Error('http'); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json(); }).then(function (j) { mem[name] = j; return j; });
}
function bFail(e) { view.innerHTML = '<div class="card center">' + (e && e.message === 'nogz' ? 'متصفحك لا يدعم فتح هذا الكتاب. حدّث المتصفح.' : 'تعذّر تحميل الكتاب. اتصل بالإنترنت مرة واحدة ليُحفظ بعدها للاستخدام بدون إنترنت.') + '</div><div class="btns"><button class="btn alt" id="bk">‹ الكتب</button></div>'; $('#bk').onclick = function () { go('books'); }; }
/* ---------- كتاب: ما لا يسع المسلم جهله ---------- */
function mlIdx(D) {
  var idx = [];
  D.ch.forEach(function (c, ci) { c.s.forEach(function (s, si) { idx.push({ c: ci, s: si }); }); });
  return idx;
}
function mlList() {
  view.innerHTML = '<p class="muted center">جارٍ التحميل...</p>';
  load('malayas').then(function (D) {
    var h = '<div class="rd-head"><button class="btn alt" id="bk">‹ الكتب</button><b>ما لا يسع المسلم جهله</b></div>' +
      '<div class="card"><p style="margin:0 0 6px">' + esc(D.a) + '</p><p class="muted" style="margin:0">الناشر: موقع رسالة الحرمين (risala.prh.gov.sa). النص كما في الأصل دون تعديل، والهوامش في آخر الكتاب.</p></div>';
    D.ch.forEach(function (c, ci) {
      h += '<p class="muted center">' + esc(c.t) + '</p><div class="card" style="padding:2px 10px">' +
        c.s.map(function (s, si) { return '<button class="sl" data-c="' + ci + '" data-s="' + si + '"><span>' + esc(s.t || c.t) + '</span><small>' + n2a(s.p.length) + '</small></button>'; }).join('') + '</div>';
    });
    h += '<div class="card"><p style="margin:0 0 6px"><b>ملحق مستقل</b></p><p class="muted" style="margin:0 0 8px">فضل الصدقات والأعمال الخيرية بالآيات والأحاديث. أُضيف بطلبك وليس من نص الكتاب.</p><button class="btn alt" id="sdl">افتح الملحق</button></div>';
    view.innerHTML = h;
    $('#bk').onclick = function () { go('books'); };
    $('#sdl').onclick = function () { go('books', 'sd'); };
    view.querySelectorAll('[data-c]').forEach(function (b) { b.onclick = function () { go('books', 'm:' + b.dataset.c + ':' + b.dataset.s); }; });
  }).catch(bFail);
}
function mlRead(ci, si) {
  view.innerHTML = '<p class="muted center">جارٍ التحميل...</p>';
  load('malayas').then(function (D) {
    var c = D.ch[ci]; if (!c) { go('books', 'm'); return; }
    var s = c.s[si] || c.s[0];
    var idx = mlIdx(D), pos = 0, i;
    for (i = 0; i < idx.length; i++) { if (idx[i].c === ci && idx[i].s === si) { pos = i; break; } }
    var pv = pos > 0 ? idx[pos - 1] : null, nx = pos < idx.length - 1 ? idx[pos + 1] : null;
    var shown = 0, all = s.p;
    view.innerHTML = '<div class="rd-head"><button class="btn alt" id="bk">‹ الفهرس</button><b>' + esc(c.t) + '</b></div>' +
      (s.t && s.t !== c.t ? '<div class="sname" style="font-size:21px;line-height:1.6">' + esc(s.t) + '</div>' : '') +
      '<div id="ml"></div>' +
      '<div class="pnav">' + (pv ? '<button class="btn alt" id="pv">‹ السابق</button>' : '<span></span>') + (nx ? '<button class="btn" id="nx">التالي ›</button>' : '<span></span>') + '</div>';
    $('#bk').onclick = function () { go('books', 'm'); };
    if (pv) $('#pv').onclick = function () { go('books', 'm:' + pv.c + ':' + pv.s); };
    if (nx) $('#nx').onclick = function () { go('books', 'm:' + nx.c + ':' + nx.s); };
    function more() {
      var part = all.slice(shown, shown + 50); shown += part.length;
      var box = $('#ml');
      box.querySelectorAll('#mm').forEach(function (e) { e.remove(); });
      box.insertAdjacentHTML('beforeend', part.map(function (p) {
        return p[1] ? '<div class="hd"><div class="ayt">' + esc(p[0]) + '</div></div>' : '<div class="hd"><div class="ht">' + esc(p[0]) + '</div></div>';
      }).join(''));
      if (shown < all.length) { box.insertAdjacentHTML('beforeend', '<button class="btn alt" id="mm" style="width:100%">عرض المزيد (' + n2a(all.length - shown) + ')</button>'); $('#mm').onclick = more; }
    }
    more();
    window.scrollTo(0, 0);
  }).catch(bFail);
}

/* ---------- ملحق: فضل الصدقات والأعمال الخيرية ---------- */
function vSadaqat() {
  var A = [
    ['مَّثَلُ ٱلَّذِينَ يُنفِقُونَ أَمْوَٰلَهُمْ فِى سَبِيلِ ٱللَّهِ كَمَثَلِ حَبَّةٍ أَنۢبَتَتْ سَبْعَ سَنَابِلَ فِى كُلِّ سُنۢبُلَةٍۢ مِّا۟ئَةُ حَبَّةٍۢ ۗ وَٱللَّهُ يُضَٰعِفُ لِمَن يَشَآءُ ۗ وَٱللَّهُ وَٰسِعٌ عَلِيمٌ', 'البقرة: ٢٦١'],
    ['ٱلَّذِينَ يُنفِقُونَ أَمْوَٰلَهُم بِٱلَّيْلِ وَٱلنَّهَارِ سِرًّا وَعَلَانِيَةً فَلَهُمْ أَجْرُهُمْ عِندَ رَبِّهِمْ وَلَا خَوْفٌ عَلَيْهِمْ وَلَا هُمْ يَحْزَنُونَ', 'البقرة: ٢٧٤'],
    ['وَمَثَلُ ٱلَّذِينَ يُنفِقُونَ أَمْوَٰلَهُمُ ٱبْتِغَآءَ مَرْضَاتِ ٱللَّهِ وَتَثْبِيتًۭا مِّنْ أَنفُسِهِمْ كَمَثَلِ جَنَّةٍۭ بِرَبْوَةٍ أَصَابَهَا وَابِلٌۭ فَـَٔاتَتْ أُكُلَهَا ضِعْفَيْنِ فَإِن لَّمْ يُصِبْهَا وَابِلٌۭ فَطَلٌّۭ ۗ وَٱللَّهُ بِمَا تَعْمَلُونَ بَصِيرٌ', 'البقرة: ٢٦٥'],
    ['مَّن ذَا ٱلَّذِى يُقْرِضُ ٱللَّهَ قَرْضًا حَسَنًۭا فَيُضَٰعِفَهُۥ لَهُۥٓ أَضْعَافًۭا كَثِيرَةًۭ ۚ وَٱللَّهُ يَقْبِضُ وَيَبْصُۜطُ وَإِلَيْهِ تُرْجَعُونَ', 'البقرة: ٢٤٥'],
    ['إِنَّ ٱلْمُصَّدِّقِينَ وَٱلْمُصَّدِّقَٰتِ وَأَقْرَضُوا۟ ٱللَّهَ قَرْضًا حَسَنًۭا يُضَٰعَفُ لَهُمْ وَلَهُمْ أَجْرٌۭ كَرِيمٌۭ', 'الحديد: ١٨']
  ];
  var H = [
    ['«مَنْ تَصَدَّقَ بِعَدْلِ تَمْرَةٍ مِنْ كَسْبٍ طَيِّبٍ، وَلَا يَقْبَلُ اللَّهُ إِلَّا الطَّيِّبَ، وَإِنَّ اللَّهَ يَتَقَبَّلُهَا بِيَمِينِهِ، ثُمَّ يُرَبِّيهَا لِصَاحِبِهِ كَمَا يُرَبِّي أَحَدُكُمْ فَلُوَّهُ حَتَّى تَكُونَ مِثْلَ الْجَبَلِ»', 'صحيح البخاري: ١٤١٠'],
    ['«اتَّقُوا النَّارَ وَلَوْ بِشِقِّ تَمْرَةٍ»', 'صحيح البخاري: ١٤١٧'],
    ['«كُلُّ سُلَامَى مِنَ النَّاسِ عَلَيْهِ صَدَقَةٌ كُلَّ يَوْمٍ تَطْلُعُ فِيهِ الشَّمْسُ: يَعْدِلُ بَيْنَ الِاثْنَيْنِ صَدَقَةٌ، وَيُعِينُ الرَّجُلَ عَلَى دَابَّتِهِ فَيَحْمِلُ عَلَيْهَا أَوْ يَرْفَعُ عَلَيْهَا مَتَاعَهُ صَدَقَةٌ، وَالْكَلِمَةُ الطَّيِّبَةُ صَدَقَةٌ، وَكُلُّ خَطْوَةٍ يَخْطُوهَا إِلَى الصَّلَاةِ صَدَقَةٌ، وَيُمِيطُ الْأَذَى عَنِ الطَّرِيقِ صَدَقَةٌ»', 'صحيح البخاري: ٢٩٨٩'],
    ['«إِذَا مَاتَ الْإِنْسَانُ انْقَطَعَ عَنْهُ عَمَلُهُ إِلَّا مِنْ ثَلَاثَةٍ: إِلَّا مِنْ صَدَقَةٍ جَارِيَةٍ، أَوْ عِلْمٍ يُنْتَفَعُ بِهِ، أَوْ وَلَدٍ صَالِحٍ يَدْعُو لَهُ»', 'صحيح مسلم: ١٦٣١']
  ];
  var h = '<div class="rd-head"><button class="btn alt" id="sbk">‹ الكتب</button><b>فضل الصدقات</b></div>' +
    '<div class="card"><p class="muted" style="margin:0">ملحق مستقل أُضيف بطلبك. ليس من نص كتاب «ما لا يسع المسلم جهله» ولا يُنسب لمؤلفيه، ونص الكتاب الأصلي لم يُعدَّل.</p></div>' +
    '<div class="card"><h2>من القرآن</h2>' + A.map(function (a) { return '<p class="ayah">﴿' + a[0] + '﴾</p><p class="src center">' + a[1] + '</p>'; }).join('') + '</div>' +
    '<div class="card"><h2>من السنة</h2>' + H.map(function (x) { return '<div class="hd"><div class="ht">' + x[0] + '</div><p class="src">' + x[1] + '</p></div>'; }).join('') + '</div>' +
    '<div class="card"><h2>أبواب العمل الخيري</h2><ul class="steps">' +
    '<li><b>الصدقة نوعان:</b> زكاة مفروضة، وصدقة تطوع. الزكاة حق معلوم في المال، والتطوع بابُه واسع لا حدّ له.</li>' +
    '<li><b>القليل يُقبل:</b> «اتَّقُوا النَّارَ وَلَوْ بِشِقِّ تَمْرَةٍ»، فالمعوّل على صدق النية لا على كِبَر المبلغ.</li>' +
    '<li><b>الصدقة الجارية:</b> وقفٌ أو ماء أو علم أو مصحف أو ما ينفع الناس بعد موت صاحبه، وهي التي يبقى أجرها.</li>' +
    '<li><b>صدقة بغير المال:</b> العدل بين اثنين، وإعانة صاحب الدابة، والكلمة الطيبة، والخطوة إلى الصلاة، وإماطة الأذى عن الطريق.</li>' +
    '<li><b>إخفاؤها:</b> أفضل من إظهارها، ومن السبعة الذين يظلهم الله يوم القيامة رجلٌ تصدق بصدقة فأخفاها (صحيح مسلم: ١٠٣١).</li>' +
    '<li><b>الإنفاق في الشدة أعظم:</b> ﴿وَيُؤْثِرُونَ عَلَىٰٓ أَنفُسِهِمْ وَلَوْ كَانَ بِهِمْ خَصَاصَةٌۭ﴾ [الحشر: ٩].</li></ul></div>' +
    '<div class="card"><h2>المصادر</h2><ul class="steps">' +
    '<li>نصوص القرآن من مشروع <a href="https://tanzil.net" target="_blank" rel="noopener">Tanzil</a> (نص عثماني بدون تعديل).</li>' +
    '<li>الأحاديث من نفس بيانات التطبيق (صحيح البخاري وصحيح مسلم)، والمتن مذكور بدون السند.</li></ul>' +
    '<p class="muted">هذا ملحق للتذكير، وتفاصيل أحكام الصدقة والزكاة تُراجع مع أهل العلم.</p></div>';
  view.innerHTML = h;
  $('#sbk').onclick = function () { go('books'); };
}
/* ---------- كتاب المصلح والصاوي: تعريف ورابط المصدر ---------- */
function rqInfo() {
  view.innerHTML = '<div class="rd-head"><button class="btn alt" id="rbk">‹ الكتب</button><b>الرحيق المختوم</b></div>' +
    '<div class="card"><p style="margin:0 0 6px"><b>تأليف:</b> صفي الرحمن المباركفوري رحمه الله.</p>' +
    '<p class="muted" style="margin:0">بحث في السيرة النبوية فاز بالمركز الأول في مسابقة رابطة العالم الإسلامي للسيرة النبوية، وهو من أشهر كتب السيرة المعاصرة، يعرض الأحداث بترتيب زمني مع الاستدلال بالأحاديث. لم أنقله داخل التطبيق لأن حقوق إعادة النشر غير واضحة، فاقرأه من المصدر.</p></div>' +
    '<div class="card"><h2>اقرأه من المصدر</h2><ul class="steps">' +
    '<li><a href="https://d1.islamhouse.com/data/ar/ih_books/single_010/ar-alraheq-almakhtum.pdf" target="_blank" rel="noopener">النسخة الكاملة PDF من دار الإسلام (IslamHouse)</a></li>' +
    '<li><a href="https://www.islam.museum/ar/work/ar-rahiq-al-makhtum/" target="_blank" rel="noopener">نبذة عن الكتاب والجائزة</a></li></ul>' +
    '<p class="muted">الروابط تفتح في المتصفح وتحتاج إنترنت.</p></div>';
  $('#rbk').onclick = function () { go('books'); };
}
function msInfo() {
  view.innerHTML = '<div class="rd-head"><button class="btn alt" id="mbk">‹ الكتب</button><b>ما لا يسع المسلم جهله</b></div>' +
    '<div class="card"><p style="margin:0 0 6px"><b>تأليف:</b> عبد الله بن عبد العزيز المصلح، وصلاح بن عبد الله الصاوي.</p>' +
    '<p class="muted" style="margin:0">نسخة أخرى من الكتاب غير نسخة اللجنة العلمية بالحرمين الموجودة في التطبيق بنصها الكامل. هذه النسخة ٣٣٨ صفحة، ولا يوجد منها نصّ رقمي سليم يمكن نسخه بأمانة، ولم أجد فيها إذنًا صريحًا بإعادة النشر، فالمعروض هنا تعريف بها ورابط لقراءتها من مصدرها.</p></div>' +
    '<div class="card"><h2>اقرأها من المصدر</h2><ul class="steps">' +
    '<li><a href="https://ar.islamway.net/book/23668" target="_blank" rel="noopener">صفحة الكتاب على طريق الإسلام</a></li>' +
    '<li><a href="https://books.islamway.net/1/61/549_almoslim_alsawy.pdf" target="_blank" rel="noopener">النسخة الكاملة PDF (٣٣٨ صفحة)</a></li></ul>' +
    '<p class="muted">الرابطان يفتحان في المتصفح ويحتاجان إنترنت.</p></div>';
  $('#mbk').onclick = function () { go('books'); };
}

/* ---------- السيرة النبوية (ملخص بصياغة التطبيق) ---------- */
var SSEG = 'mk';
var SR_MK = [["نسبه وأسرته","هو محمد بن عبد الله بن عبد المطلب بن هاشم، من قريش، وقريش من ذرية إسماعيل بن إبراهيم عليهما السلام. كان بنو هاشم من أشرف بيوت قريش، وكان جده عبد المطلب سيد مكة والقائم على سقاية الحجيج. تزوج أبوه عبد الله آمنة بنت وهب من بني زهرة، ثم مات أبوه وهي حامل به، على المشهور."],["عام الفيل ومولده ﷺ","في هذا العام جاء أبرهة الحبشي بجيش فيه فيل ليهدم الكعبة، فأهلكه الله وجيشه، وسُمّي ذلك العام «عام الفيل»، وفيه وُلد النبي ﷺ يوم الاثنين من ربيع الأول بمكة، نحو سنة ٥٧٠م (وقيل ٥٧١م). والمشهور أن مولده في الثاني عشر من ربيع الأول، وفي ذلك خلاف بين أهل السير."],["الرضاعة في بني سعد","أرضعته أيامًا ثويبة مولاة أبي لهب، ثم دفعته آمنة إلى حليمة السعدية لترضعه في بادية بني سعد، كما كانت عادة العرب، فنشأ فيها بين الصحراء وفصاحة اللسان. وجاء في صحيح مسلم من حديث أنس أن جبريل عليه السلام شقّ صدره وهو صغير وأخرج منه حظ الشيطان ثم غسله بماء زمزم."],["وفاة أمه وكفالة جده وعمه","لما بلغ ست سنين ذهبت به أمه إلى المدينة لتزور أخوال أبيه، وفي طريق العودة ماتت بالأبواء ودُفنت هناك، فكفله جده عبد المطلب. ثم مات جده وهو في الثامنة، فضمّه عمه أبو طالب، فحاطه وأحسن إليه، وبقي يحميه بعد البعثة وإن لم يؤمن."],["رحلة الشام ولقاء الراهب","ذكر أهل السير أنه خرج مع عمه أبي طالب في تجارة إلى الشام وهو في نحو الثانية عشرة، فرآه الراهب بحيرى في بصرى وتوسّم فيه النبوة وحذّر عمه من اليهود. وفي ثبوت تفاصيل هذه القصة كلام عند أهل الحديث، فتُعرض خبرًا من أخبار السير لا أصلًا يُبنى عليه حكم."],["شبابه وصدقه وأمانته","رعى الغنم لأهل مكة على قراريط، وقد جاء ذلك في صحيح البخاري، وقال ﷺ إن ما من نبي إلا رعى الغنم. وشارك في حلف الفضول الذي تعاهدت فيه قبائل من قريش على نصرة المظلوم، وقال بعد النبوة إنه لو دُعي إلى مثله في الإسلام لأجاب. وعُرف في قومه بالصادق الأمين، وكانوا يودعون عنده أماناتهم."],["زواجه من خديجة رضي الله عنها","سمعت خديجة بنت خويلد بصدقه وأمانته فدفعت إليه مالًا يتاجر فيه إلى الشام مع غلامها ميسرة، فربح ربحًا حسنًا، فرغبت في الزواج منه وتم العقد وهو في الخامسة والعشرين، وكانت هي في نحو الأربعين على المشهور. وأنجبت له القاسم وعبد الله وزينب ورقية وأم كلثوم وفاطمة، أما إبراهيم فمن مارية القبطية بعد ذلك في المدينة. ولم يتزوج عليها حتى ماتت."],["تحكيمه في وضع الحجر الأسود","لما بلغ نحو خمس وثلاثين سنة جدّدت قريش بناء الكعبة، فلما بلغوا موضع الحجر الأسود اختلفوا فيمن يضعه حتى كادوا يقتتلون، ثم اتفقوا على أن يحكم بينهم أول داخل عليهم، فكان محمدًا ﷺ فقالوا هذا الأمين رضينا. فبسط رداءه ووضع الحجر فيه وأمر كل قبيلة أن تمسك بطرف الثوب، ثم وضعه بيده الشريفة في مكانه."],["الخلوة في غار حراء","حُبّب إليه الخلاء، فكان يخلو بغار حراء على جبل النور قرب مكة ليالي ذوات عدد يتعبد، وأول ما بُدئ به من الوحي الرؤيا الصادقة، فكان لا يرى رؤيا إلا جاءت مثل فلق الصبح، كما في حديث عائشة رضي الله عنها في صحيح البخاري."],["نزول الوحي","في رمضان، وهو في الأربعين، نحو سنة ٦١٠م، جاءه الملك في الغار فقال له اقرأ، فقال ما أنا بقارئ، فضمّه حتى بلغ منه الجهد ثلاث مرات ثم نزل ﴿ٱقْرَأْ بِٱسْمِ رَبِّكَ ٱلَّذِى خَلَقَ﴾ [العلق: ١]. رجع إلى خديجة يرجف فؤاده يقول زملوني زملوني، فطمأنته بقولها كلا والله لا يخزيك الله أبدًا، إنك لتصل الرحم وتحمل الكلّ وتكسب المعدوم وتقري الضيف وتعين على نوائب الحق. ثم ذهبت به إلى ابن عمها ورقة بن نوفل، فقال له هذا الناموس الذي أنزل الله على موسى، وإنه سيخرجك قومك. ثم فتر الوحي مدة ثم نزل مرة أخرى بالأمر بالإنذار."],["أوائل المسلمين","كانت خديجة أول من آمن به، ثم علي بن أبي طالب وكان صبيًّا في كفالة النبي ﷺ، ثم مولاه زيد بن حارثة، ثم صديقه أبو بكر الصديق رضي الله عنهم. ودعا أبو بكر من يثق بهم فأسلم على يده عثمان بن عفان والزبير بن العوام وعبد الرحمن بن عوف وسعد بن أبي وقاص وطلحة بن عبيد الله. وأسلم بلال وعمار وصهيب وخباب وغيرهم من المستضعفين."],["الدعوة السرية","استمرت الدعوة سرًّا نحو ثلاث سنين، يلقى فيها ﷺ من يثق به ويعلّمه الإسلام والقرآن، واتخذ دار الأرقم بن أبي الأرقم عند الصفا مكانًا للقاء المسلمين وتعليمهم سرًّا."],["الجهر بالدعوة","لما أُمر بإنذار عشيرته الأقربين صعد على جبل الصفا ونادى يا صباحاه، فاجتمعت إليه قريش، فقال لهم أرأيتكم لو أخبرتكم أن خيلًا بالوادي تريد أن تغير عليكم أكنتم مصدقيّ؟ قالوا نعم، قال فإني نذير لكم بين يدي عذاب شديد. فقال أبو لهب تبًّا لك ألهذا جمعتنا؟ والقصة في صحيحي البخاري ومسلم. ومن هنا بدأت المواجهة العلنية مع قريش."],["أذى قريش للمسلمين","اشتد أذى المشركين: كان أبو جهل وأبو لهب وعقبة بن أبي معيط وأمية بن خلف يؤذون النبي ﷺ وأصحابه بالسب والضرب والحصار. وعُذّب بلال بن رباح تحت الحر في رمضاء مكة وهو يقول أحد أحد، فاشتراه أبو بكر وأعتقه. وعُذّب آل ياسر، فاستشهدت سمية أم عمار وهي أول شهيدة في الإسلام، واستشهد ياسر زوجها. وصبر المسلمون ثباتًا على دينهم."],["إسلام حمزة وعمر","أسلم عمه حمزة بن عبد المطلب غضبًا حين علم أن أبا جهل آذى ابن أخيه، ثم ثبت على الإسلام عن اقتناع. وأسلم بعده عمر بن الخطاب رضي الله عنه، وكان شديدًا على المسلمين، فلما سمع القرآن في بيت أخته لان قلبه وأسلم. فعزّ المسلمون، وخرجوا يصلّون عند الكعبة علنًا، وقال ابن مسعود ما زلنا أعزة منذ أسلم عمر."],["الهجرة إلى الحبشة","لما اشتد الأذى أمر النبي ﷺ أصحابه بالهجرة إلى الحبشة حيث ملك لا يُظلم عنده أحد، فخرج أولًا نحو اثني عشر رجلًا وأربع نسوة، منهم عثمان بن عفان وزوجته رقية بنت النبي ﷺ، في رجب من السنة الخامسة للبعثة. ثم هاجرت جماعة أكبر نحو ثمانين رجلًا مع نساء، وفيهم جعفر بن أبي طالب. أرسلت قريش عمرو بن العاص وعبد الله بن أبي ربيعة بهدايا إلى النجاشي يطلبان إعادتهم، فسأل النجاشي جعفرًا عن دينهم فقرأ عليه صدر سورة مريم فبكى النجاشي وردّ الوفد خائبًا."],["المقاطعة وحصار الشِّعب","لما رأت قريش أن الإسلام ينتشر كتبت صحيفة تتعاهد فيها على مقاطعة بني هاشم وبني المطلب، لا يبيعونهم ولا يشترون منهم ولا يزوّجونهم، وعلّقوها في الكعبة، في محرم من السنة السابعة للبعثة. فحُصر بنو هاشم وبنو المطلب مسلمهم وكافرهم في شِعب أبي طالب نحو ثلاث سنين حتى بلغ بهم الجهد، ثم سعى جماعة من قريش في نقض الصحيفة وانتهى الحصار. وذكر أهل السير أن الأرضة أكلت ما فيها من ظلم إلا اسم الله."],["عام الحزن","في السنة العاشرة للبعثة، بعد الخروج من الشِّعب بنحو ستة أشهر، مات عمه أبو طالب الذي كان يحميه، وقد عرض عليه ﷺ الشهادة عند وفاته فأبى، كما في صحيح البخاري، وقال ﷺ لعله تنفعه شفاعتي فيُجعل في ضحضاح من النار. وماتت خديجة رضي الله عنها في رمضان من العام نفسه، وفي أيهما أسبق خلاف بين أهل السير. فسُمّي العام «عام الحزن»، واشتد أذى قريش بعد فقد من كان يحميه."],["رحلة الطائف","في شوال من السنة العاشرة خرج إلى الطائف ومعه زيد بن حارثة يدعو ثقيفًا ويلتمس نصرتهم، فلقي عظماءهم عبد ياليل ومسعودًا وحبيبًا فردّوا عليه ردًّا قبيحًا وسلّطوا عليه السفهاء والصبيان يرمونه بالحجارة حتى دميت قدماه. ولما رجع حزينًا عند قرن الثعالب جاءه جبريل ومعه ملك الجبال يستأذنه أن يُطبق عليهم الأخشبين، فقال ﷺ بل أرجو أن يخرج الله من أصلابهم من يعبد الله وحده لا يشرك به شيئًا، كما في الصحيحين. ثم رجع إلى مكة في جوار المطعم بن عدي."],["عرض نفسه على القبائل","كان ﷺ يخرج في مواسم الحج إلى منازل القبائل يعرض عليهم الإسلام ويطلب من يؤويه وينصره حتى يبلّغ رسالة ربه، وكان عمه أبو لهب يتبعه ويصدّ الناس عنه، فلم تستجب له قبيلة حتى جاء الله بأهل يثرب."],["الإسراء والمعراج","أُسري به ﷺ ليلًا من المسجد الحرام إلى المسجد الأقصى على البراق، ثم عُرج به إلى السماوات العلا فلقي الأنبياء في السماوات، ثم إلى سدرة المنتهى، وفُرضت عليه الصلوات الخمس بعد أن كانت خمسين، فراجع موسى عليه السلام ربّه حتى خُففت إلى خمس في العمل وخمسين في الأجر، كما في الصحيحين. وزمن الحادثة مختلف فيه بين أهل السير، ولا يصح تحديد ليلة بعينها، والمتفق عليه أنها قبل الهجرة."],["بيعة العقبة الأولى والثانية","في موسم الحج في السنة الحادية عشرة لقي ستة من الخزرج فأسلموا، ثم جاء في العام التالي اثنا عشر رجلًا فبايعوه عند العقبة بمنى (بيعة العقبة الأولى)، فبعث معهم مصعب بن عمير يقرئهم القرآن ويعلّمهم، فانتشر الإسلام في المدينة. وفي العام الذي بعده جاء نحو ثلاثة وسبعين رجلًا وامرأتين من الأوس والخزرج، فبايعوه ليلة من أوسط أيام التشريق على نصرته ومنعه مما يمنعون منه نساءهم وأبناءهم، واختار منهم اثني عشر نقيبًا. وحضر عمه العباس الاجتماع وهو على دين قومه ليتوثق لابن أخيه."],["مؤامرة قريش وأذن الهجرة","أمر ﷺ أصحابه بالهجرة إلى المدينة فخرجوا أفرادًا وجماعات، فلما رأت قريش ذلك اجتمعت في دار الندوة وتشاورت في أمره، واستقر رأيهم على أن يختاروا من كل قبيلة فتى شابًّا جلدًا ويضربوه ضربة رجل واحد فيتفرق دمه بين القبائل. فأخبره جبريل وأذن الله له في الهجرة."],["ليلة الهجرة وغار ثور","في الليلة التي أرادوا فيها قتله أمر عليًّا أن ينام في فراشه ويردّ الأمانات إلى أهلها، وخرج ﷺ من بين المحاصرين وقد ألقى الله عليهم النوم، فمضى إلى أبي بكر، وخرجا من باب خلفي لبيته نحو الجنوب إلى غار ثور، واختبآ فيه ثلاث ليال، وكانت أسماء بنت أبي بكر تحمل لهما الطعام وعبد الله بن أبي بكر يأتيهما بأخبار قريش وعامر بن فهيرة يمحو الأثر بغنمه. ولما اقترب الطلب قال أبو بكر لو نظر أحدهم تحت قدميه لرآنا، فقال ﷺ ما ظنك يا أبا بكر باثنين الله ثالثهما، كما في الصحيحين."],["الطريق إلى المدينة","استأجرا عبد الله بن أريقط دليلًا ماهرًا على دين قومه ومعه راحلتان، وسلكوا طريق الساحل. وجعلت قريش مائة ناقة لمن يردّه، فلحق بهما سراقة بن مالك فساخت قوائم فرسه في الأرض ثلاث مرات، فطلب الأمان وردّ الطلب عنهما، وقد ذكر القصة البخاري. ومرّوا بخيمة أم معبد الخزاعية، وفي قصتها ضعف عند المحدثين."],["الوصول إلى قباء والمدينة","وصلا قباء في ربيع الأول من السنة الأولى للهجرة (سبتمبر ٦٢٢م)، فنزل على بني عمرو بن عوف وأقام فيهم أيامًا وأسس مسجد قباء، وهو أول مسجد بُني في الإسلام. ثم خرج يوم الجمعة فصلى في وادي رانوناء في بني سالم أول جمعة، ثم دخل المدينة وقد استقبله أهلها بالفرح والإنشاد، وكل قبيلة تتمنى أن ينزل عندها فيقول خلّوا سبيلها فإنها مأمورة، حتى بركت ناقته عند موضع المسجد النبوي، فنزل عند أبي أيوب الأنصاري."]];
var SR_MD = [["بناء المسجد النبوي","اشترى الأرض التي بركت عندها الناقة، وكانت لغلامين يتيمين، وبنى المسجد بلبن وجذوع النخل وشاركهم في العمل بنفسه، وبُنيت بجواره بيوت أزواجه. فكان المسجد مكانًا للصلاة والعلم والقضاء والاجتماع، وفيه موضع للفقراء من المهاجرين عُرفوا بأهل الصفة."],["المؤاخاة بين المهاجرين والأنصار","آخى ﷺ بين المهاجرين والأنصار، فكان الأنصاري يشارك أخاه المهاجر ماله وداره، كما حدث بين سعد بن الربيع وعبد الرحمن بن عوف، فقال له عبد الرحمن بارك الله لك في أهلك ومالك دلّني على السوق، وفي ذلك قصة في صحيح البخاري. فتحولت المدينة إلى مجتمع متآخٍ تذوب فيه العصبيات القبلية."],["وثيقة المدينة","كتب ﷺ كتابًا نظّم فيه العلاقة بين المهاجرين والأنصار واليهود والمجتمع في المدينة على التعاون والدفاع المشترك وحرية الدين والمعاملات، وهي ما يعرفها الباحثون بوثيقة المدينة، وأوردها ابن إسحاق وغيره من أهل السير."],["الأذان وتحويل القبلة وفرض الصيام","شُرع الأذان في السنة الأولى بعد مشاورة الصحابة ورؤيا عبد الله بن زيد، وكان بلال أول من أذّن للنبي ﷺ. وكان المسلمون يصلون إلى بيت المقدس نحو ستة عشر أو سبعة عشر شهرًا، ثم حُوّلت القبلة إلى الكعبة في السنة الثانية في شعبان، كما في صحيح البخاري، وفُرض صيام رمضان في السنة نفسها."],["السرايا الأولى","بعث ﷺ سرايا صغيرة إلى جهة الساحل، منها سرية حمزة وسرية عبيدة بن الحارث وسرية سعد بن أبي وقاص، لترصد قوافل قريش وتُظهر قوة المسلمين وتؤمّن المدينة. وكانت قريش قد صادرت أموال المهاجرين وأخرجتهم من ديارهم."],["غزوة بدر (١٧ رمضان ٢هـ)","علم ﷺ بعير قريش القادمة من الشام بقيادة أبي سفيان فخرج ليعترضها، ولم يكن يريد القتال، فنجا أبو سفيان وأرسل يستنفر قريشًا فخرجت بنحو ألف مقاتل. وخرج المسلمون ثلاثمائة وبضعة عشر رجلًا كما في صحيح البخاري، ومعهم فرسان وسبعون بعيرًا يتعاقبون عليها. استشار الصحابة فأحسن المقداد وسعد بن معاذ وغيرهما، ونزل عند ماء بدر على رأي الحباب بن المنذر. وبات يدعو ربه حتى سقط رداؤه عن منكبيه، فنصرهم الله بالملائكة وانتصروا، وقُتل نحو سبعين من المشركين وفيهم أبو جهل، وأُسر نحو سبعين، واستشهد أربعة عشر من المسلمين. وسُمّي القرآن ذلك اليوم يوم الفرقان. وكان فداء الأسير الذي لا مال له أن يعلّم عشرة من صبيان المسلمين الكتابة."],["بنو قينقاع","بعد بدر نقض بنو قينقاع من يهود المدينة العهد، حين اعتدوا على امرأة مسلمة في سوقهم وقُتل مسلم أراد نصرتها، فحاصرهم ﷺ خمس عشرة ليلة ثم نزلوا على حكمه، فشفع فيهم عبد الله بن أبي فأُجلوا عن المدينة إلى الشام."],["غزوة أحد (شوال ٣هـ)","خرجت قريش بنحو ثلاثة آلاف طلبًا للثأر، وخرج ﷺ بنحو ألف، فانسحب عبد الله بن أبي بنحو ثلاثمائة فبقي نحو سبعمائة. وضع خمسين رجلًا من الرماة على جبل عند الشعب بقيادة عبد الله بن جبير وقال لهم لا تبرحوا مكانكم ولو رأيتمونا تخطفنا الطير، كما في صحيح البخاري. انتصر المسلمون أول النهار، فلما رأى أكثر الرماة الهزيمة نزلوا لجمع الغنائم وخالفوا الأمر، فالتف خالد بن الوليد بفرسان قريش من خلفهم فانقلب الأمر. شُجّ وجهه ﷺ وكُسرت رباعيته، واستشهد سبعون من الصحابة منهم عمه حمزة قتله وحشي، ومصعب بن عمير. ثم انصرفت قريش، وخرج ﷺ في اليوم التالي في غزوة حمراء الأسد يطاردها ليرهبها. ونزل في هذه الغزوة آيات من سورة آل عمران تعالج الأسباب والدروس."],["الرجيع وبئر معونة ثم بنو النضير","في السنة الرابعة غدر بعض القبائل بجماعات من القراء والدعاة أرسلهم ﷺ، فقُتلوا في الرجيع وفي بئر معونة، وحزن عليهم حزنًا شديدًا. ثم نقض بنو النضير من يهود المدينة العهد حين هموا بالغدر به، فحاصرهم أيامًا ثم أُجلوا إلى خيبر والشام، ونزلت في أمرهم سورة الحشر."],["غزوة بني المصطلق وحادثة الإفك","غزا ﷺ بني المصطلق عند ماء المريسيع (شعبان ٥هـ على ما ذكره صاحب الرحيق، وقيل ٦هـ)، ثم تزوج جويرية بنت الحارث فأعتق الصحابة أسرى قومها إكرامًا لأصهار رسول الله. وفي عودتها اتهم المنافقون بقيادة عبد الله بن أبي أم المؤمنين عائشة بالإفك، فتألم النبي ﷺ شهرًا حتى أنزل الله براءتها في سورة النور، وحديث الإفك في الصحيحين."],["غزوة الخندق (شوال ٥هـ، وقيل ٤هـ)","تحالف نحو عشرة آلاف من قريش وغطفان وغيرهم على استئصال المسلمين، فأشار سلمان الفارسي بحفر خندق شمال المدينة، وعمل ﷺ معهم ينقل التراب ويربط الحجر على بطنه من الجوع، وحُفر في نحو ستة أيام. ضُرب الحصار قرابة شهر، ونقض بنو قريظة عهدهم مع المسلمين، وأصاب المسلمين الخوف والجوع حتى بلغت القلوب الحناجر. ثم بعث الله ريحًا باردة شديدة في ليلة مظلمة وجنودًا لم يروها، فانصرف الأحزاب خائبين. وقال ﷺ الآن نغزوهم ولا يغزوننا."],["غزوة بني قريظة (ذو القعدة ٥هـ)","بعد انصراف الأحزاب خرج ﷺ إلى بني قريظة لأنهم نقضوا العهد وقت الشدة، فحاصرهم نحو خمس وعشرين ليلة، ثم نزلوا على حكم سعد بن معاذ فحكم فيهم أن تُقتل مقاتلتهم وتُسبى ذراريهم وتُقسم أموالهم، فقال ﷺ لقد حكمت فيهم بحكم الله، كما في صحيح البخاري."],["أمهات المؤمنين","كانت زوجاته ﷺ أمهات المؤمنين: خديجة التي مات عنها في مكة، ثم سودة بنت زمعة وعائشة بنت أبي بكر، ثم حفصة بنت عمر وزينب بنت خزيمة وأم سلمة وزينب بنت جحش وجويرية بنت الحارث وأم حبيبة بنت أبي سفيان وصفية بنت حيي وميمونة بنت الحارث، رضي الله عنهن، فتوفي عن تسع. وكانت لكل زواج حكمة من تأليف القلوب أو رعاية الأرامل أو نشر العلم، ومنهن من كنّ مصدرًا لتعليم النساء أحكام الدين."],["صلح الحديبية (ذو القعدة ٦هـ)","رأى ﷺ في المنام أنه يدخل المسجد الحرام، فخرج في ألف وأربعمائة من أصحابه معتمرين لا يريدون قتالًا، كما في صحيح البخاري عن جابر. ردّته قريش عند الحديبية، وبعث عثمان بن عفان إليهم، فأُشيع أنه قُتل فبايعه أصحابه تحت الشجرة بيعة الرضوان على القتال. ثم جاء سهيل بن عمرو من قريش فعُقد الصلح على: وضع الحرب عشر سنين، وأن يرجع المسلمون هذا العام ويعتمروا في العام القادم، وأن من جاء من قريش مسلمًا يُردّ إليهم ومن جاء من المسلمين لا يُردّ. تألم الصحابة وشقّ ذلك على عمر، لكنه ﷺ نحر هديه وحلق فتبعوه. وفي عودتهم نزلت سورة الفتح: ﴿إِنَّا فَتَحْنَا لَكَ فَتْحًۭا مُّبِينًۭا﴾ [الفتح: ١]، وكان الصلح بابًا للفتح، إذ دخل الناس في الإسلام بسببه أكثر مما قبله."],["رسائل النبي ﷺ إلى الملوك","في أواخر السنة السادسة وأوائل السابعة أرسل ﷺ رسائل إلى النجاشي وهرقل ملك الروم وكسرى ملك الفرس والمقوقس عظيم القبط وغيرهم يدعوهم إلى الإسلام. فقرأ هرقل كتابه وسأل أبا سفيان عنه وكان وقتئذ على الشرك، وحديث ذلك في صحيح البخاري، أما كسرى فمزّق الكتاب فدعا عليه ﷺ بأن يُمزّق ملكه."],["غزوة خيبر (المحرم ٧هـ، وقيل جمادى الأولى)","بعد الحديبية بنحو عشرين ليلة خرج ﷺ بنحو ألف وأربعمائة من أصحاب الحديبية إلى حصون خيبر شمال المدينة، وكانت يهود خيبر مركز التحريض والتآمر. فتحت حصون النطاة والشق ثم الكتيبة، وقال يوم خيبر لأعطين الراية غدًا رجلًا يحب الله ورسوله ويحبه الله ورسوله يفتح الله على يديه، فأعطاها عليًّا رضي الله عنه، والحديث في الصحيحين. وأُقرّ أهلها على زراعة الأرض بنصف الثمر. وتزوج صفية بنت حيي، وأهدت له امرأة يهودية شاة مسمومة فلم يُصبه منها ضرر حاسم. وفي العام نفسه قدم جعفر بن أبي طالب ومن معه من الحبشة."],["عمرة القضاء (ذو القعدة ٧هـ)","أدّى ﷺ في ذي القعدة من السنة السابعة العمرة التي فاتته في الحديبية، فدخل مكة في ألفين تقريبًا من أصحابه وأقام ثلاثة أيام وخرجت قريش إلى الجبال، وفيها تزوج ميمونة بنت الحارث رضي الله عنها."],["غزوة مؤتة (جمادى الأولى ٨هـ)","بعث ﷺ ثلاثة آلاف إلى الشام ردًّا على قتل رسوله الحارث بن عمير، وأمّر عليهم زيد بن حارثة، فإن قُتل فجعفر بن أبي طالب، فإن قُتل فعبد الله بن رواحة. تقابل الجيش عند مؤتة جنوب الأردن مع جموع هائلة من الروم وحلفائهم، فقُتل الأمراء الثلاثة واحدًا بعد آخر، وأخبر ﷺ بالمدينة بمقتلهم وعيناه تذرفان، فأخذ الراية خالد بن الوليد، وسمّاه ﷺ سيفًا من سيوف الله، كما في صحيح البخاري، ثم انحاز بالجيش وعاد به إلى المدينة."],["إسلام خالد وعمرو وعثمان بن طلحة","قبل فتح مكة، في أواخر السنة السابعة وأوائل الثامنة، أسلم خالد بن الوليد وعمرو بن العاص وعثمان بن طلحة حاجب الكعبة، فقويت صفوف المسلمين."],["فتح مكة (رمضان ٨هـ)","نقضت قريش صلح الحديبية بإعانة حلفائها بني بكر على خزاعة حليفة النبي ﷺ، وندمت وبعثت أبا سفيان إلى المدينة ليجدّد العهد فلم يُجبه أحد. فخرج ﷺ في عشرة آلاف نحو مكة وكتم وجهته، وعسكر بمر الظهران وأشعل الجنود عشرة آلاف نار، فخرج أبو سفيان يتجسس فأدركه العباس وأتى به النبي ﷺ فأسلم، وقال ﷺ من دخل دار أبي سفيان فهو آمن ومن أغلق بابه فهو آمن ومن دخل المسجد فهو آمن. دخل ﷺ مكة من أعلاها خاشعًا حاني الرأس على راحلته، حتى كاد جبينه يمس الرحل، تواضعًا لله. لم يقع قتال يُذكر إلا مناوشة قرب الخندمة. وطاف بالبيت وكسر الأصنام حول الكعبة وهي ثلاثمائة وستون صنمًا كما في صحيح البخاري، وهو يقول جاء الحق وزهق الباطل. ودخل الكعبة وصلى فيها، وأذّن بلال على ظهرها، وخطب في قريش وقال ما تظنون أني فاعل بكم؟ قالوا أخ كريم وابن أخ كريم، قال اذهبوا فأنتم الطلقاء. وأقام بمكة نحو تسعة عشر يومًا يعلّم ويدعو ويرسل السرايا لهدم الأصنام."],["غزوة حنين وحصار الطائف (شوال ٨هـ)","جمعت هوازن وثقيف جموعهم لقتال المسلمين، فخرج ﷺ في اثني عشر ألفًا، وقال بعضهم لن نُغلب اليوم من قلة، فأعجبتهم كثرتهم. باغتهم الكمين في مضيق وادي حنين فانهزم كثير منهم، وثبت ﷺ في مكانه ينادي أنا النبي لا كذب أنا ابن عبد المطلب، وناداهم العباس يا أصحاب السمرة، فعادوا وانتصروا. وفيها نزلت آيات من سورة التوبة تذكّر بنعمة الله. ثم حاصر الطائف نحو أسبوعين إلى أربعين ليلة على اختلاف الروايات، فلم يفتحها ورحل عنها ودعا لهم، وأسلمت ثقيف بعد ذلك."],["قسمة غنائم حنين","جمع الغنائم بالجعرانة وأعطى المؤلفة قلوبهم عطايا كثيرة لتأليفهم على الإسلام، فوجد بعض شباب الأنصار في أنفسهم، فجمعهم وخاطبهم وقال أما ترضون أن يذهب الناس بالشاة والبعير وتذهبون برسول الله إلى رحالكم؟ فبكوا حتى أخضلوا لحاهم وقالوا رضينا برسول الله قسمًا وحظًّا، والحديث في الصحيحين. ثم جاء وفد هوازن مسلمين يطلبون سباياهم فردّها إليهم، وأدّى عمرة من الجعرانة."],["عام الوفود (٩هـ)","في السنة التاسعة تتابعت الوفود على المدينة من القبائل تعلن إسلامها، منها وفد ثقيف في رمضان، فسُمّي هذا العام عام الوفود. وأمّر ﷺ أبا بكر على الحج، وأرسل علي بن أبي طالب بآيات من سورة براءة ينادي في الناس يوم النحر ألا يحج بعد العام مشرك ولا يطوف بالبيت عريان، كما في صحيح البخاري."],["غزوة تبوك (رجب ٩هـ)","بلغه ﷺ أن الروم يحشدون الجيوش في الشام، فاستنفر الناس على شدة الحر وقلة الزاد ويبس الثمار، وحثّ على الإنفاق، فجاء أبو بكر بماله كله وعمر بنصف ماله وجهّز عثمان جيش العسرة. خرج بنحو ثلاثين ألفًا، وعُرفت بغزوة العسرة، وقال الله فيها ﴿سَاعَةِ ٱلْعُسْرَةِ﴾ [التوبة: ١١٧]. لم يلقَ جيش الروم، فأقام نحو عشرين يومًا بتبوك وصالح أهل أيلة وجرباء وأذرح على الجزية. وتخلّف عن الغزوة ثلاثة من الصادقين، كعب بن مالك وصاحباه، فهجرهم الناس خمسين ليلة حتى أنزل الله توبتهم، وقصة كعب مشهورة في الصحيحين. وهدم ﷺ مسجد الضرار الذي بناه المنافقون."],["وفاة ابنه إبراهيم والكسوف","في السنة العاشرة مات ابنه إبراهيم وهو رضيع، فبكى ﷺ وقال إن العين تدمع والقلب يحزن ولا نقول إلا ما يرضي ربنا وإنا بفراقك يا إبراهيم لمحزونون. وكسفت الشمس يومئذ فقال الناس كسفت لموت إبراهيم، فقال إن الشمس والقمر آيتان من آيات الله لا ينكسفان لموت أحد ولا لحياته، كما في صحيح البخاري."],["حجة الوداع (١٠هـ)","خرج ﷺ للحج في ذي القعدة من السنة العاشرة في جمع كبير يُقدّر بعشرات الآلاف، وأحرم من ذي الحليفة، ووصل مكة وطاف وسعى، وقال خذوا عني مناسككم. ووقف بعرفة على ناقته القصواء وخطب خطبته الجامعة، فأعلن حرمة الدماء والأموال والأعراض، ووضع ربا الجاهلية ودماءها، وأوصى بالنساء خيرًا، وقال إني تركت فيكم ما لن تضلوا بعده إن اعتصمتم به كتاب الله، ثم سألهم هل بلّغت فأشهدهم. ونزل في عرفة قوله تعالى ﴿ٱلْيَوْمَ أَكْمَلْتُ لَكُمْ دِينَكُمْ﴾ [المائدة: ٣]. ونحر بيده ثلاثًا وستين بدنة ثم رمى وحلق. وسُميت حجة الوداع لأنه ودّع الناس فيها."],["بعث أسامة وظهور المتنبئين","جهّز ﷺ في أواخر حياته جيشًا إلى الشام بقيادة أسامة بن زيد، فأنفذه أبو بكر بعد وفاته. وظهر في اليمن واليمامة من ادّعى النبوة كالأسود العنسي ومسيلمة الكذاب، فقاتلهم المسلمون بعد وفاته."],["مرضه ووفاته ﷺ","ابتدأ مرضه في أواخر صفر من السنة الحادية عشرة، فاستأذن أزواجه أن يُمرَّض في بيت عائشة فأذنّ له. واشتد به الوجع فأمر أبا بكر أن يصلي بالناس، كما في الصحيحين، وكان آخر ما أوصى به الصلاة وما ملكت أيمانكم. وكشف ستر حجرة عائشة فنظر إلى المسلمين وهم صفوف في صلاة الفجر فتبسم. وتوفي ضحى يوم الاثنين من ربيع الأول سنة ١١هـ (٦٣٢م)، المشهور أنه الثاني عشر منه وقيل الثاني، وله ثلاث وستون سنة على الأشهر. فلم يصدّق عمر الخبر حتى جاء أبو بكر وقال من كان يعبد محمدًا فإن محمدًا قد مات ومن كان يعبد الله فإن الله حي لا يموت، وتلا الآية [آل عمران: ١٤٤]، فتجلّى الأمر."],["غسله ودفنه وما ترك","غسّله أهل بيته وكفّنوه في ثلاثة أثواب بيض، وصلّى عليه المسلمون أفرادًا، ودُفن ليلة الأربعاء في حجرة عائشة حيث توفي. وما ترك إلا بغلته البيضاء وسلاحه وأرضًا جعلها صدقة، كما في صحيح البخاري، ولم يترك دينارًا ولا درهمًا."],["من أخلاقه وشمائله","قال الله تعالى فيه ﴿وَإِنَّكَ لَعَلَىٰ خُلُقٍ عَظِيمٍۢ﴾ [القلم: ٤]. وسُئلت عائشة عن خلقه فقالت كان خلقه القرآن، رواه مسلم. وقال أنس خدمت النبي ﷺ عشر سنين فما قال لي أفٍّ قط ولا قال لشيء فعلته لِمَ فعلته ولا لشيء لم أفعله ألا فعلت كذا، كما في الصحيحين. كان أحسن الناس خُلقًا وأشجعهم وأجودهم، يخيط ثوبه ويخصف نعله ويخدم أهله، ويأكل مع الخادم ويزور المريض ويقبل الهدية، ويحب الأطفال والضعفاء."]];
function vSeerah() {
  var seg = [['mk', 'مكة'], ['md', 'المدينة']];
  var L = SSEG === 'mk' ? SR_MK : SR_MD;
  var h = '<div class="rd-head"><button class="btn alt" id="srb">‹ الكتب</button><b>السيرة النبوية</b></div>' +
    '<div class="card"><p class="ayah">﴿لَّقَدْ كَانَ لَكُمْ فِى رَسُولِ ٱللَّهِ أُسْوَةٌ حَسَنَةٌۭ لِّمَن كَانَ يَرْجُوا۟ ٱللَّهَ وَٱلْيَوْمَ ٱلْءَاخِرَ وَذَكَرَ ٱللَّهَ كَثِيرًۭا﴾</p><p class="src center">الأحزاب: ٢١</p>' +
    '<p class="muted" style="margin:0">سيرة مفصّلة لحياته ﷺ من المولد إلى الوفاة، بصياغة التطبيق على كتب السيرة المعتمدة، وليست نصًّا منقولًا من كتاب. المصادر في آخر الصفحة.</p></div>' +
    '<div class="seg">' + seg.map(function (s) { return '<button data-s="' + s[0] + '" class="' + (SSEG === s[0] ? 'on' : '') + '">' + s[1] + '</button>'; }).join('') + '</div>' +
    '<div class="card"><h2>' + (SSEG === 'mk' ? 'من المولد إلى الهجرة' : 'من الهجرة إلى الوفاة') + '</h2><ol class="steps">' +
    L.map(function (x) { return '<li><b>' + x[0] + ':</b> ' + x[1] + '</li>'; }).join('') + '</ol></div>' +
    '<div class="card"><h2>المصادر</h2><ul class="steps">' +
    '<li>مراجعة التواريخ على: <a href="https://www.islamweb.net/ar/library/content/200/17836/%D8%AA%D8%A7%D8%B1%D9%8A%D8%AE-%D9%88%D9%81%D8%A7%D8%A9-%D8%A7%D9%84%D9%86%D8%A8%D9%8A-%D8%B5%D9%84%D9%89-%D8%A7%D9%84%D9%84%D9%87-%D8%B9%D9%84%D9%8A%D9%87-%D9%88%D8%B3%D9%84%D9%85" target="_blank" rel="noopener">موسوعة السيرة (إسلام ويب)</a>، و«البداية والنهاية» لابن كثير، و«سير أعلام النبلاء» للذهبي، و«الرحيق المختوم».</li>' +
    '<li>ترتيب الأحداث والتواريخ على «السيرة النبوية» لابن هشام و«الرحيق المختوم» للمباركفوري، كما يعرضها <a href="https://makkahlive.org/seerah/timeline" target="_blank" rel="noopener">الخط الزمني للسيرة النبوية</a>، وعرض المصادر في <a href="https://turath.space/sira.html" target="_blank" rel="noopener">السيرة النبوية — تُراث</a>.</li>' +
    '<li>الأحاديث المشار إليها مذكورة بمعناها، ومرجعها صحيح البخاري وصحيح مسلم كما هو مبين في موضعه، وما كان من أخبار السير دون ذلك نُبّه عليه.</li><li>الآيات من مشروع <a href="https://tanzil.net" target="_blank" rel="noopener">Tanzil</a>.</li></ul>' +
    '<p class="muted">هذا عرض مفصل لكنه ليس بديلًا عن كتب السيرة وأهل العلم. تواريخ ما قبل البعثة تقريبية، وبعض الأحداث مختلف في تاريخها (الإسراء، وعام الميلاد، وترتيب وفاة أبي طالب وخديجة، والخندق، ويوم الوفاة من الشهر). للتوسع اقرأ كتب السيرة المعتمدة أو اسأل أهل العلم.</p></div>';
  view.innerHTML = h;
  $('#srb').onclick = function () { go('books'); };
  view.querySelectorAll('[data-s]').forEach(function (b) { b.onclick = function () { SSEG = b.dataset.s; vSeerah(); window.scrollTo(0, 0); }; });
}

function vBooks() {
  var a = arg ? String(arg).split(':') : [];
  if (a[0] === 'h' && a[2] !== undefined && a[2] !== '') return hBook(a[1], +a[2], +a[3] || 0);
  if (a[0] === 'h') return hColl(a[1]);
  if (a[0] === 'sy' && a[1] && a[2] !== undefined) return vSiyarBio(+a[1], +a[2]);
  if (a[0] === 'sy' && a[1]) return vSiyarVol(+a[1]);
  if (a[0] === 'sy') return vSiyar();
  if (a[0] === 'th' && a[1] && a[2] !== undefined) return vTarikhSec(+a[1], +a[2]);
  if (a[0] === 'th' && a[1]) return vTarikhVol(+a[1]);
  if (a[0] === 'th') return vTarikh();
  if (a[0] === 't' && a[2]) return tSurah(a[1], +a[2]);
  if (a[0] === 'd' && a[1]) return dItem(+a[1]);
  if (a[0] === 'd') return dList();
  if (a[0] === 'm' && a[1] !== undefined && a[2] !== undefined) return mlRead(+a[1], +a[2]);
  if (a[0] === 'm') return mlList();
  if (a[0] === 'ms') return msInfo();
  if (a[0] === 'rq') return rqInfo();
  if (a[0] === 'sd') return vSadaqat();
  if (a[0] === 'sr') return vSeerah();
  if (a[0] === 't') return tList(a[1]);
  view.innerHTML = '<p class="muted center">كتب الحديث</p><div class="card" style="padding:2px 10px">' + HCOL.map(function (c) { return '<button class="sl bk" data-g="h:' + c[0] + '"><span><b>' + c[1] + '</b><small>' + c[2] + '</small></span><small>' + c[3] + '</small></button>'; }).join('') + '</div>' +
    '<p class="muted center">التفسير</p><div class="card" style="padding:2px 10px">' + TAF.map(function (c) { return '<button class="sl bk" data-g="t:' + c[0] + '"><span><b>' + c[1] + '</b><small>' + c[2] + '</small></span><small>' + c[3] + '</small></button>'; }).join('') + '</div>' +
    '<p class="muted center">التاريخ</p><div class="card" style="padding:2px 10px"><button class="sl bk" data-g="th"><span><b>تاريخ الطبري</b><small>تاريخ الرسل والملوك — الإمام أبو جعفر محمد بن جرير الطبري — النص الكامل في عشرة أجزاء</small></span><small>٣٫٥ ميجا</small></button></div>' +
    '<p class="muted center">التراجم</p><div class="card" style="padding:2px 10px"><button class="sl bk" data-g="sy"><span><b>سير أعلام النبلاء</b><small>الإمام الذهبي — طبعة مؤسسة الرسالة بتحقيق شعيب الأرناؤوط — كل ترجمة بقسم مستقل وبحث داخل الكتاب</small></span><small>جديد</small></button></div>' +
    '<p class="muted center">الرد على الشبهات</p><div class="card" style="padding:2px 10px"><button class="sl bk" data-g="d"><span><b>الرد على الشبهات</b><small>قاموس الأسئلة الشائعة حول الإسلام، ٢٢٢ سؤالًا وجوابًا (مركز رواد الترجمة، IslamHouse)</small></span><small>٠٫٣ ميجا</small></button></div>' +
    '<p class="muted center">العقيدة وأحكام الإسلام</p><div class="card" style="padding:2px 10px">' +
    '<button class="sl bk" data-g="m"><span><b>ما لا يسع المسلم جهله</b><small>اللجنة العلمية برئاسة الشؤون الدينية بالمسجد الحرام والمسجد النبوي — النص الكامل داخل التطبيق</small></span><small>٠٫١٦ ميجا</small></button>' +
    '<button class="sl bk" data-g="ms"><span><b>ما لا يسع المسلم جهله</b><small>عبد الله بن عبد العزيز المصلح وصلاح بن عبد الله الصاوي — تعريف ورابط للمصدر (٣٣٨ صفحة)</small></span><small>رابط</small></button></div>' +
    '<p class="muted center">ملاحق</p><div class="card" style="padding:2px 10px"><button class="sl bk" data-g="sr"><span><b>السيرة النبوية</b><small>سيرة مفصلة بالأحداث والتواريخ من المولد إلى الوفاة، مع المصادر</small></span><small>جديد</small></button><button class="sl bk" data-g="rq"><span><b>الرحيق المختوم</b><small>كتاب السيرة الفائز بجائزة رابطة العالم الإسلامي، برابط القراءة من المصدر</small></span><small>رابط</small></button><button class="sl bk" data-g="sd"><span><b>فضل الصدقات والأعمال الخيرية</b><small>ملحق مستقل بالآيات والأحاديث، ليس من نص أي كتاب</small></span><small>جديد</small></button></div>'
    '<p class="muted center">حصن المسلم</p><div class="card" style="padding:2px 10px"><button class="sl bk" data-g="az"><span><b>حصن المسلم</b><small>أذكار الصباح والمساء وبعد الصلاة والنوم، في تبويب الأذكار</small></span></button></div>' +
    '<p class="muted center">يُحمَّل كل كتاب عند أول فتح ثم يعمل بدون إنترنت.</p>';
  view.querySelectorAll('[data-g]').forEach(function (b) { b.onclick = function () { var g = b.dataset.g; if (g === 'az') go('azkar'); else go('books', g); }; });
}
var SYV = { 1: 4, 2: 4, 3: 4, 4: 4, 5: 3, 6: 3, 7: 3, 8: 3, 9: 4, 10: 4, 11: 4, 12: 4, 13: 4, 14: 4, 15: 3, 16: 3, 17: 4, 18: 4, 19: 4, 20: 4, 21: 3, 22: 3, 23: 5 };
function syKeys() { return Object.keys(SYV).map(Number).sort(function (x, y) { return x - y; }); }
function syVol(v) {
  var key = 'siyar-' + v;
  if (mem[key]) return Promise.resolve(mem[key]);
  if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('nogz'));
  var ps = [], i;
  for (i = 0; i < SYV[v]; i++) ps.push(fetch(key + '.' + i + '.txt').then(function (r) { if (!r.ok) throw new Error('http'); return r.text(); }));
  return Promise.all(ps).then(function (a) {
    var bin = atob(a.join('').replace(/\s+/g, '')), u = new Uint8Array(bin.length), k;
    for (k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
    return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  }).then(function (j) { mem[key] = j; return j; });
}
function syIdx() { return Promise.all(syKeys().map(function (v) { return load('siyar-idx-' + v); })).then(function (a) { var I = {}; syKeys().forEach(function (v, i) { I[v] = a[i]; }); return I; }); }
function syTx(s) { return esc(String(s).replace(/\u200c/g, '').replace(/\s+/g, ' ').trim()); }
function vSiyar() {
  view.innerHTML = '<p class="muted center">جارٍ التحميل...</p>';
  syIdx().then(function (I) {
    
    view.innerHTML = '<div class="rd-head"><button class="btn alt" id="bk">‹ الكتب</button><b>سير أعلام النبلاء</b></div>' +
      '<div class="card"><p style="margin:0 0 8px"><b>سير أعلام النبلاء</b></p><p class="muted" style="margin:0">للإمام شمس الدين أبي عبد الله محمد بن أحمد الذهبي (٦٧٣–٧٤٨هـ). كل ترجمة في صفحة مستقلة برقمها واسمها، ويمكن البحث في أسماء التراجم وفي نصوصها. يُحمَّل كل مجلد عند فتحه ثم يعمل بعدها بدون إنترنت.</p></div>' +
      '<input type="search" id="q" placeholder="ابحث عن اسم في كل المجلدات المتاحة..." style="margin-bottom:8px"><div id="res"></div>' +
      '<div class="card" id="bl" style="padding:2px 10px">' + syKeys().map(function (v) {
        var L = (I[v] || []).filter(function (b) { return b[0]; });
        return '<button class="sl" data-v="' + v + '"><span><span class="no">' + n2a(v) + '</span>المجلد ' + n2a(v) + '</span><small>' + n2a(L.length) + ' ترجمة (' + n2a(L[0][0]) + '–' + n2a(L[L.length - 1][0]) + ')</small></button>';
      }).join('') + '</div>' +
      '<p class="muted center">النص من نسخة المكتبة الشاملة لطبعة مؤسسة الرسالة (الثالثة، ١٤٠٥هـ/١٩٨٥م) بتحقيق شعيب الأرناؤوط وآخرين، وترقيم الصفحات موافق للمطبوع، والهوامش محفوظة. رؤوس التراجم وأرقامها في هذه النسخة الإلكترونية ليست من أصل المطبوع. المتاح الآن: ' + n2a(syKeys().length) + ' من ٢٣ مجلدًا، والبقية تُضاف تباعًا.</p>';
    $('#bk').onclick = function () { go('books'); };
    view.querySelectorAll('[data-v]').forEach(function (b) { b.onclick = function () { go('books', 'sy:' + b.dataset.v); }; });
    var NI = null;
    $('#q').oninput = function () {
      var q = norm(this.value.trim()), box = $('#res'), list = $('#bl');
      box.innerHTML = '';
      if (!q) { list.hidden = false; return; }
      list.hidden = true;
      if (!NI) { NI = []; syKeys().forEach(function (v) { (I[v] || []).forEach(function (b, i) { if (b[0]) NI.push([v, i, b[0], b[1], norm(b[1])]); }); }); }
      var ws = q.split(/\s+/), hits = NI.filter(function (x) { return ws.every(function (w) { return x[4].indexOf(w) > -1; }); });
      box.innerHTML = '<p class="muted center">' + (hits.length ? 'النتائج: ' + n2a(hits.length) : 'لا نتائج في أسماء التراجم، افتح مجلدًا للبحث في النص') + '</p>' + hits.slice(0, 60).map(function (x) {
        return '<button class="sl" data-h="' + x[0] + ':' + x[1] + '"><span><span class="no">' + n2a(x[2]) + '</span>' + syTx(x[3]) + '</span><small>م ' + n2a(x[0]) + '</small></button>';
      }).join('');
      box.querySelectorAll('[data-h]').forEach(function (b) { b.onclick = function () { go('books', 'sy:' + b.dataset.h); }; });
    };
  }).catch(bFail);
}
function vSiyarVol(v) {
  view.innerHTML = '<p class="muted center">جارٍ التحميل...</p>';
  syVol(v).then(function (D) {
    view.innerHTML = '<div class="rd-head"><button class="btn alt" id="bk">‹ المجلدات</button><b>سير أعلام النبلاء، المجلد ' + n2a(v) + '</b></div>' +
      '<input type="search" id="q" placeholder="ابحث في اسم الترجمة أو نصها في هذا المجلد، أو اكتب رقمها..." style="margin-bottom:8px"><div id="res"></div>' +
      '<div class="card" id="bl" style="padding:2px 10px">' + D.map(function (b, i) {
        return '<button class="sl" data-i="' + i + '"><span><span class="no">' + (b[0] ? n2a(b[0]) : '·') + '</span>' + syTx(b[1]) + '</span><small>ص ' + n2a(b[2]) + '</small></button>';
      }).join('') + '</div>';
    $('#bk').onclick = function () { go('books', 'sy'); };
    view.querySelectorAll('[data-i]').forEach(function (b) { b.onclick = function () { go('books', 'sy:' + v + ':' + b.dataset.i); }; });
    var NT = null;
    $('#q').oninput = function () {
      var q = norm(this.value.trim()), box = $('#res'), list = $('#bl');
      box.innerHTML = '';
      if (!q) { list.hidden = false; return; }
      list.hidden = true;
      var hits = [], ws, num = /^\d+$/.test(q);
      if (num) { D.forEach(function (b, i) { if (String(b[0]) === q) hits.push(i); }); ws = [q]; }
      else {
        if (!NT) NT = D.map(function (b) { return norm(b[1] + ' ' + b[3].map(function (s) { return s[1]; }).join(' ')); });
        ws = q.split(/\s+/);
        NT.forEach(function (t, i) { if (ws.every(function (w) { return t.indexOf(w) > -1; })) hits.push(i); });
      }
      box.innerHTML = '<p class="muted center">' + (hits.length ? 'النتائج: ' + n2a(hits.length) : 'لا نتائج') + '</p>' + hits.slice(0, 60).map(function (i) {
        var b = D[i], sn = '';
        if (!num) { b[3].some(function (s) { var t = norm(s[1]); if (ws.every(function (w) { return t.indexOf(w) > -1; })) { var k = Math.max(0, t.indexOf(ws[0]) - 40); sn = '…' + s[1].replace(/\u200c/g, '').slice(k, k + 100); return true; } return false; }); }
        return '<button class="sl" data-h="' + i + '"><span><span class="no">' + (b[0] ? n2a(b[0]) : '·') + '</span>' + syTx(b[1]) + '</span><small>' + esc(sn) + '</small></button>';
      }).join('');
      box.querySelectorAll('[data-h]').forEach(function (x) { x.onclick = function () { go('books', 'sy:' + v + ':' + x.dataset.h); }; });
    };
  }).catch(bFail);
}
function vSiyarBio(v, i) {
  view.innerHTML = '<p class="muted center">جارٍ التحميل...</p>';
  syVol(v).then(function (D) {
    var b = D[i]; if (!b) { go('books', 'sy:' + v); return; }
    var pv = D[i - 1], nx = D[i + 1];
    view.innerHTML = '<div class="rd-head"><button class="btn alt" id="bk">‹ التراجم</button><b>م ' + n2a(v) + (b[0] ? ' · ترجمة ' + n2a(b[0]) : '') + '</b></div>' +
      '<div class="card"><h2 style="margin:0 0 6px;font-size:20px">' + syTx(b[1]) + '</h2><p class="muted" style="margin:0">المجلد ' + n2a(v) + '، من الصفحة ' + n2a(b[2]) + (b[3].length ? ' إلى ' + n2a(b[3][b[3].length - 1][0]) : '') + '</p></div>' +
      '<div class="card">' + b[3].map(function (s) { return '<p class="pg">ص ' + n2a(s[0]) + '</p><p class="tx">' + syTx(s[1]) + '</p>'; }).join('') + '</div>' +
      (b[4].length ? '<div class="card"><p class="muted" style="margin:0 0 6px"><b>الهوامش</b></p>' + b[4].map(function (f) { return '<p class="tx" style="font-size:15px"><small class="muted">ص ' + n2a(f[0]) + '</small> ' + syTx(f[1]) + '</p>'; }).join('') + '</div>' : '') +
      '<div class="pnav">' + (pv ? '<button class="btn alt" id="pv">‹ السابق</button>' : '<span></span>') + (nx ? '<button class="btn alt" id="nx">التالي ›</button>' : '<span></span>') + '</div>';
    $('#bk').onclick = function () { go('books', 'sy:' + v); };
    if (pv) $('#pv').onclick = function () { go('books', 'sy:' + v + ':' + (i - 1)); };
    if (nx) $('#nx').onclick = function () { go('books', 'sy:' + v + ':' + (i + 1)); };
  }).catch(bFail);
}
function hMeta(id) { return HCOL.filter(function (c) { return c[0] === id; })[0]; }
function hCard(h, bn) { return '<div class="hd"><div class="hn">' + (h[0] === '' ? 'حديث' : 'حديث رقم ' + n2a(h[0])) + (bn ? ' <small>| ' + esc(bn) + '</small>' : '') + '</div><div class="ht">' + esc(h[2]) + '</div></div>'; }
function hColl(id) {
  var m = hMeta(id); view.innerHTML = '<p class="muted center">جارٍ التحميل...</p>';
  loadGz(id).then(function (D) {
    var bk = {}; D.books.forEach(function (b) { bk[b.n] = b; });
    if (D.books.length === 1) return hBook(id, D.books[0].n, 0);
    var cnt = {}; D.h.forEach(function (x) { cnt[x[1]] = (cnt[x[1]] || 0) + 1; });
    view.innerHTML = '<div class="rd-head"><button class="btn alt" id="bk">‹ الكتب</button><b>' + m[1] + '</b></div>' +
      '<input type="search" id="q" placeholder="ابحث في النص أو اكتب رقم الحديث..." style="margin-bottom:8px"><div id="res"></div>' +
      '<div class="card" id="bl" style="padding:2px 10px">' + D.books.map(function (b) { return '<button class="sl" data-b="' + b.n + '"><span><span class="no">' + n2a(b.n) + '</span>' + esc(b.ar || b.en) + '</span><small>' + n2a(cnt[b.n] || 0) + '</small></button>'; }).join('') + '</div>';
    $('#bk').onclick = function () { go('books'); };
    view.querySelectorAll('[data-b]').forEach(function (b) { b.onclick = function () { go('books', 'h:' + id + ':' + b.dataset.b); }; });
    var NH = null, shown = 0, hits = [];
    function more() {
      var part = hits.slice(shown, shown + 30); shown += part.length;
      var box = $('#res'); box.querySelectorAll('#mr').forEach(function (e) { e.remove(); });
      box.insertAdjacentHTML('beforeend', part.map(function (i) { var h = D.h[i], b = bk[h[1]]; return hCard(h, b ? (b.ar || b.en) : ''); }).join(''));
      if (shown < hits.length) { box.insertAdjacentHTML('beforeend', '<button class="btn alt" id="mr" style="width:100%">عرض المزيد</button>'); $('#mr').onclick = more; }
    }
    $('#q').oninput = function () {
      var q = norm(this.value.trim()), box = $('#res'); box.innerHTML = ''; shown = 0; hits = [];
      $('#bl').hidden = !!q;
      if (!q) return;
      if (/^[0-9٠-٩]+$/.test(q)) { var num = +q.replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }); D.h.forEach(function (h, i) { if (String(h[0]).split('.')[0] === String(num)) hits.push(i); }); }
      else {
        if (!NH) NH = D.h.map(function (h) { return norm(h[2]); });
        var ws = q.split(/\s+/); NH.forEach(function (t, i) { if (ws.every(function (w) { return t.indexOf(w) > -1; })) hits.push(i); });
      }
      box.innerHTML = '<p class="muted center">' + (hits.length ? 'النتائج: ' + n2a(hits.length) : 'لا نتائج') + '</p>'; more();
    };
  }).catch(bFail);
}
function hBook(id, bn, from) {
  view.innerHTML = '<p class="muted center">جارٍ التحميل...</p>';
  loadGz(id).then(function (D) {
    var b = D.books.filter(function (x) { return x.n === bn; })[0] || D.books[0], list = D.h.filter(function (h) { return h[1] === b.n; }), shown = 0, one = D.books.length === 1;
    view.innerHTML = '<div class="rd-head"><button class="btn alt" id="bk">‹ ' + (one ? 'الكتب' : 'الأبواب') + '</button><b>' + esc(b.ar || b.en) + '</b></div><div id="hl"></div>';
    $('#bk').onclick = function () { go('books', one ? '' : 'h:' + id); };
    function more() { var p = list.slice(shown, shown + 25); shown += p.length; var box = $('#hl'); box.querySelectorAll('#mr').forEach(function (e) { e.remove(); }); box.insertAdjacentHTML('beforeend', p.map(function (h) { return hCard(h); }).join('')); if (shown < list.length) { box.insertAdjacentHTML('beforeend', '<button class="btn alt" id="mr" style="width:100%">عرض المزيد (' + n2a(list.length - shown) + ')</button>'); $('#mr').onclick = more; } }
    more();
  }).catch(bFail);
}

function dList() {
  view.innerHTML = '<p class="muted center">جارٍ التحميل...</p>';
  loadGz('shubuhat').then(function (D) {
    view.innerHTML = '<div class="rd-head"><button class="btn alt" id="bk">‹ الكتب</button><b>الرد على الشبهات</b></div>' +
      '<input type="search" id="q" placeholder="ابحث في الأسئلة والأجوبة..." style="margin-bottom:8px"><div class="card" id="dl" style="padding:2px 10px"></div>' +
      '<p class="muted center">المصدر: «قاموس الأسئلة الشائعة حول الإسلام» (المسودة الثانية ١٤٤٢هـ)، مركز رواد الترجمة عبر IslamHouse.com. النص كامل دون تغيير في المحتوى العلمي، والتفاصيل في شاشة «حول التطبيق».</p>';
    $('#bk').onclick = function () { go('books'); };
    var N = D.items.map(function (x) { return norm(x.q + ' ' + x.a.join(' ')); });
    function draw(f) {
      var ws = f ? f.split(/\s+/) : [];
      $('#dl').innerHTML = D.items.map(function (x, i) { return ws.every(function (w) { return N[i].indexOf(w) > -1; }) ? '<button class="sl" data-i="' + (i + 1) + '"><span><span class="no">' + n2a(i + 1) + '</span>' + esc(x.q) + '</span></button>' : ''; }).join('') || '<p class="center muted">لا نتائج</p>';
      $('#dl').querySelectorAll('[data-i]').forEach(function (b) { b.onclick = function () { go('books', 'd:' + b.dataset.i); }; });
    }
    draw(''); $('#q').oninput = function () { draw(norm(this.value.trim())); };
  }).catch(bFail);
}
function dItem(n) {
  view.innerHTML = '<p class="muted center">جارٍ التحميل...</p>';
  loadGz('shubuhat').then(function (D) {
    var x = D.items[n - 1]; if (!x) return go('books', 'd');
    view.innerHTML = '<div class="rd-head"><button class="btn alt" id="bk">‹ الأسئلة</button><b>سؤال ' + n2a(n) + ' من ' + n2a(D.items.length) + '</b></div>' +
      '<div class="card"><h2 style="margin-top:0">' + esc(x.q) + '</h2>' + x.a.map(function (t) { return '<p class="ht">' + esc(t) + '</p>'; }).join('') + '</div>' +
      '<div class="pnav"><button class="btn" id="nx"' + (n >= D.items.length ? ' disabled' : '') + '>السؤال التالي ›</button><span class="pn"></span><button class="btn alt" id="pv"' + (n <= 1 ? ' disabled' : '') + '>‹ السابق</button></div>';
    $('#bk').onclick = function () { go('books', 'd'); };
    $('#nx').onclick = function () { go('books', 'd:' + (n + 1)); };
    $('#pv').onclick = function () { go('books', 'd:' + (n - 1)); };
    window.scrollTo(0, 0);
  }).catch(bFail);
}
var TMAP = null;
function tIndex() {
  if (TMAP) return Promise.resolve(TMAP);
  return fetch('tf-index.json').then(function (r) { return r.json(); }).then(function (j) { TMAP = j; return j; });
}
function tChunks(id, sn) {
  return tIndex().then(function (m) {
    var v = m[id];
    if (!v) return [];
    if (id === 'tabari') return v[sn] || [];
    return v[sn - 1] ? [[v[sn - 1]]] : [];
  });
}
function tList(id) {
  var m = TAF.filter(function (c) { return c[0] === id; })[0];
  load('quran').then(function (Q) {
    view.innerHTML = '<div class="rd-head"><button class="btn alt" id="bk">‹ الكتب</button><b>' + m[1] + '</b></div><div class="card" id="sl" style="padding:2px 10px">' + Q.map(function (s) { return '<button class="sl" data-s="' + s.n + '"><span><span class="no">' + n2a(s.n) + '</span>' + esc(s.a) + '</span><small>' + n2a(s.v.length) + ' آية</small></button>'; }).join('') + '</div>';
    $('#bk').onclick = function () { go('books'); };
    view.querySelectorAll('[data-s]').forEach(function (b) { b.onclick = function () { go('books', 't:' + id + ':' + b.dataset.s); }; });
  });
}
function tSurah(id, sn) {
  view.innerHTML = '<p class="muted center">جارٍ التحميل...</p>';
  var m = TAF.filter(function (c) { return c[0] === id; })[0];
  Promise.all([load('quran'), tChunks(id, sn)]).then(function (r) {
    var Q = r[0], CH = r[1], s = Q[sn - 1], shown = 0;
    if (!CH.length) { view.innerHTML = '<div class="card center">لا يوجد تفسير محفوظ لهذه السورة.</div>'; return; }
    view.innerHTML = '<div class="rd-head"><button class="btn alt" id="bk">‹ السور</button><b>' + m[1] + '</b></div><div class="sname">سورة ' + esc(s.a) + '</div>' +
      '<div id="tl"></div>' +
      '<div class="btns" style="justify-content:space-between">' + (sn < 114 ? '<button class="btn" id="nx">السورة التالية ›</button>' : '<span></span>') + (sn > 1 ? '<button class="btn alt" id="pv">‹ السابقة</button>' : '') + '</div>';
    $('#bk').onclick = function () { go('books', 't:' + id); };
    if ($('#nx')) $('#nx').onclick = function () { go('books', 't:' + id + ':' + (sn + 1)); };
    if ($('#pv')) $('#pv').onclick = function () { go('books', 't:' + id + ':' + (sn - 1)); };
    function more() {
      var c = CH[shown]; shown++;
      loadGz('tf-' + id + '-' + c[0]).then(function (P) {
        var E = id === 'tabari' ? P : P[String(sn)], box = $('#tl'), b = $('#tm');
        if (b) b.remove();
        box.insertAdjacentHTML('beforeend', E.map(function (e) {
          return '<div class="hd"><div class="hn">الآية ' + n2a(e[0]) + '</div>' + (id === 'muyassar' && s.v[e[0] - 1] ? '<div class="ayt">' + esc(s.v[e[0] - 1]) + '</div>' : '') + '<div class="ht">' + esc(e[1]) + '</div></div>';
        }).join(''));
        if (shown < CH.length) {
          box.insertAdjacentHTML('beforeend', '<button class="btn alt" id="tm" style="width:100%">عرض المزيد (الآيات ' + n2a(CH[shown][1]) + '–' + n2a(CH[shown][2]) + ')</button>');
          $('#tm').onclick = more;
        }
      }).catch(bFail);
    }
    more();
  }).catch(bFail);
}

/* ---------- تاريخ الطبري ---------- */
var THM = null;
function thIndex() {
  if (THM) return Promise.resolve(THM);
  return fetch('th-index.json').then(function (r) { return r.json(); }).then(function (j) { THM = j; return j; });
}
function thVol(vn) { return loadGz('th-' + vn); }
function thEnd(D, i) {
  var lv = D.n[i].l, j;
  for (j = i + 1; j < D.n.length; j++) if (D.n[j].l <= lv) break;
  return j;
}
function thKids(D, i) {
  var lv = D.n[i].l, out = [], j;
  for (j = i + 1; j < D.n.length; j++) { if (D.n[j].l <= lv) break; if (D.n[j].l === lv + 1) out.push(j); }
  return out;
}
function thTop(D) {
  var c = {}, i;
  D.n.forEach(function (n) { c[n.l] = (c[n.l] || 0) + 1; });
  var ks = Object.keys(c).map(Number).sort(function (a, b) { return a - b; });
  for (i = 0; i < ks.length; i++) if (c[ks[i]] >= 5) return ks[i];
  return ks.length ? ks[ks.length - 1] : 1;
}
function thSnip(n, ws) {
  var i, k;
  for (i = 0; i < n.p.length; i++) {
    var raw = n.p[i];
    if (raw.charAt(0) === '\u0002') continue;
    var t = norm(raw);
    if (ws.every(function (w) { return t.indexOf(w) > -1; })) { k = Math.max(0, t.indexOf(ws[0]) - 40); return '…' + raw.replace(/^~/, '').replace(/\n/g, ' ').slice(k, k + 120); }
  }
  return '';
}
function thP(p) {
  if (p.charAt(0) === '\u0002') return '<p class="pg">ص ' + n2a(p.slice(1)) + '</p>';
  if (p.charAt(0) === '~') return '<p class="poem">' + esc(p.slice(1)) + '</p>';
  return '<p class="tx">' + esc(p) + '</p>';
}
function vTarikh() {
  view.innerHTML = '<p class="muted center">جارٍ التحميل...</p>';
  thIndex().then(function (I) {
    view.innerHTML = '<div class="rd-head"><button class="btn alt" id="bk">‹ الكتب</button><b>تاريخ الطبري</b></div>' +
      '<div class="card"><p style="margin:0 0 8px"><b>تاريخ الرسل والملوك</b></p><p class="muted" style="margin:0">للإمام أبي جعفر محمد بن جرير الطبري (٢٢٤–٣١٠هـ)، على ترتيب السنين من ابتداء الخلق إلى آخر ما بلغ إليه الكتاب. النص كامل في عشرة أجزاء، ويُحمَّل كل جزء عند فتحه ثم يعمل بعدها بدون إنترنت.</p></div>' +
      '<div class="card" style="padding:2px 10px">' + I.v.map(function (x) {
        return '<button class="sl" data-v="' + x.n + '"><span><span class="no">' + n2a(x.n) + '</span>' + esc(x.t) + '</span><small>' + n2a(x.s) + ' عنوانًا</small></button>';
      }).join('') + '</div>' +
      '<p class="muted center">النص من نسخة المكتبة الشاملة المقابلة لطبعة دار المعارف المصرية بتحقيق محمد أبي الفضل إبراهيم، عبر مشروع OpenITI، والهوامش والفهارس محذوفة، وأرقام صفحات المطبوع مذكورة في مواضعها. الجزء الحادي عشر في المطبوع (صلة تاريخ الطبري لأريب) غير مشمول.</p>';
    $('#bk').onclick = function () { go('books'); };
    view.querySelectorAll('[data-v]').forEach(function (b) { b.onclick = function () { go('books', 'th:' + b.dataset.v); }; });
  }).catch(bFail);
}
function vTarikhVol(vn) {
  view.innerHTML = '<p class="muted center">جارٍ التحميل...</p>';
  thVol(vn).then(function (D) {
    var tops = [], topLv = thTop(D);
    D.n.forEach(function (n, i) { if (n.l === topLv) tops.push(i); });
    view.innerHTML = '<div class="rd-head"><button class="btn alt" id="bk">‹ الأجزاء</button><b>' + esc(D.t) + '</b></div>' +
      '<input type="search" id="q" placeholder="ابحث في عنوان أو نص هذا الجزء..." style="margin-bottom:8px"><div id="res"></div>' +
      '<div class="card" id="bl" style="padding:2px 10px">' + tops.map(function (i) {
        var k = thKids(D, i).length;
        return '<button class="sl" data-i="' + i + '"><span>' + esc(D.n[i].t) + '</span><small>' + (k ? n2a(k) + ' فصلًا' : '') + '</small></button>';
      }).join('') + '</div>';
    $('#bk').onclick = function () { go('books', 'th'); };
    view.querySelectorAll('[data-i]').forEach(function (b) { b.onclick = function () { go('books', 'th:' + vn + ':' + b.dataset.i); }; });
    var NT = null;
    $('#q').oninput = function () {
      var q = norm(this.value.trim()), box = $('#res'), list = $('#bl');
      box.innerHTML = '';
      if (!q) { list.hidden = false; return; }
      list.hidden = true;
      if (!NT) NT = D.n.map(function (n) { return norm(n.t + ' ' + n.p.join(' ')); });
      var ws = q.split(/\s+/), hits = [];
      NT.forEach(function (t, i) { if (ws.every(function (w) { return t.indexOf(w) > -1; })) hits.push(i); });
      box.innerHTML = '<p class="muted center">' + (hits.length ? 'النتائج: ' + n2a(hits.length) : 'لا نتائج') + '</p>' + hits.slice(0, 40).map(function (i) {
        return '<button class="sl" data-h="' + i + '"><span>' + esc(D.n[i].t) + '</span><small>' + esc(thSnip(D.n[i], ws)) + '</small></button>';
      }).join('');
      box.querySelectorAll('[data-h]').forEach(function (b) { b.onclick = function () { go('books', 'th:' + vn + ':' + b.dataset.h); }; });
    };
  }).catch(bFail);
}
function vTarikhSec(vn, i) {
  view.innerHTML = '<p class="muted center">جارٍ التحميل...</p>';
  thVol(vn).then(function (D) {
    var n = D.n[i];
    if (!n) { go('books', 'th:' + vn); return; }
    var kids = thKids(D, i), crumbs = [], lv = n.l, j, k;
    for (j = i - 1; j >= 0 && lv > 1; j--) { if (D.n[j].l < lv) { crumbs.unshift(D.n[j].t); lv = D.n[j].l; } }
    var p = -1;
    for (k = i - 1; k >= 0; k--) { if (D.n[k].l < n.l) { p = k; break; } }
    var from = p + 1, to = p >= 0 ? thEnd(D, p) : D.n.length, sibs = [];
    for (k = from; k < to; k++) if (D.n[k].l === n.l) sibs.push(k);
    var pos = sibs.indexOf(i), pv = pos > 0 ? sibs[pos - 1] : null, nx = pos > -1 && pos < sibs.length - 1 ? sibs[pos + 1] : null;
    var shown = 0, PG = 25;
    view.innerHTML = '<div class="rd-head"><button class="btn alt" id="bk">‹ ' + esc(D.t) + '</button><b>تاريخ الطبري</b></div>' +
      (crumbs.length ? '<p class="muted center" style="margin:0 0 6px">' + crumbs.map(esc).join(' › ') + '</p>' : '') +
      '<div class="sname" style="font-size:22px;line-height:1.5">' + esc(n.t) + '</div>' +
      '<div id="tx"></div><div id="kd"></div>' +
      '<div class="pnav"><button class="btn alt" id="pv"' + (pv === null ? ' disabled' : '') + '>‹ السابق</button><span class="pn">' + n2a(pos + 1) + ' / ' + n2a(sibs.length) + '</span><button class="btn" id="nx"' + (nx === null ? ' disabled' : '') + '>التالي ›</button></div>';
    function more() {
      var part = n.p.slice(shown, shown + PG); shown += part.length;
      var box = $('#tx');
      box.querySelectorAll('#tm').forEach(function (e) { e.remove(); });
      box.insertAdjacentHTML('beforeend', part.map(thP).join(''));
      if (shown < n.p.length) {
        box.insertAdjacentHTML('beforeend', '<button class="btn alt" id="tm" style="width:100%">عرض المزيد (' + n2a(n.p.length - shown) + ')</button>');
        $('#tm').onclick = more;
      }
    }
    more();
    if (kids.length) {
      $('#kd').innerHTML = '<p class="muted center">الفصول</p><div class="card" style="padding:2px 10px">' + kids.map(function (kk) {
        var kc = thKids(D, kk).length;
        return '<button class="sl" data-k="' + kk + '"><span>' + esc(D.n[kk].t) + '</span><small>' + (kc ? n2a(kc) : '') + '</small></button>';
      }).join('') + '</div>';
      $('#kd').querySelectorAll('[data-k]').forEach(function (b) { b.onclick = function () { go('books', 'th:' + vn + ':' + b.dataset.k); }; });
    }
    $('#bk').onclick = function () { go('books', 'th:' + vn); };
    if (pv !== null) $('#pv').onclick = function () { go('books', 'th:' + vn + ':' + pv); };
    if (nx !== null) $('#nx').onclick = function () { go('books', 'th:' + vn + ':' + nx); };
  }).catch(bFail);
}

function vAbout() {
  view.innerHTML = '<div class="card"><h2>سكينة</h2><p>تطبيق مجاني بدون إعلانات ولا حسابات. يعمل بدون إنترنت بعد أول فتح، ويمكن تثبيته على شاشة الهاتف.</p>' +
    '<p>بياناتك (العدّادات وموضع القراءة والموقع) تبقى على جهازك فقط.</p><p class="muted">رقم الإصدار: ' + VERSION + '</p></div>' +
    '<div class="card"><h2>تثبيت التطبيق على الهاتف</h2>' +
    '<p><b>الآيفون (سفاري):</b> افتح الرابط في سفاري، اضغط زر المشاركة (مربع بسهم لفوق)، ثم «إضافة إلى الشاشة الرئيسية». لو ظهر مفتاح «Open as Web App» سيبه مفتوح. هتظهر أيقونة سكينة مع باقي التطبيقات وتفتح على طول بدون شريط العنوان.</p>' +
    '<p><b>الأندرويد (كروم):</b> من قائمة ⋮ اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».</p>' +
    '<p class="muted">مجاني بدون حساب، ويعمل بدون إنترنت بعد أول فتح.</p></div>' +
    '<div class="card"><h2>المصادر والتراخيص</h2><ul style="padding-inline-start:18px">' +
    '<li><b>القرآن الكريم:</b> النص العثماني من مشروع <a href="https://tanzil.net" target="_blank" rel="noopener">Tanzil</a> (رخصة CC BY 3.0، النص بدون تعديل)، عبر واجهة <a href="https://alquran.cloud" target="_blank" rel="noopener">Al Quran Cloud</a>. حُذفت البسملة من بداية متن السور وعُرضت كعنوان مستقل، وهو ما يتبع المصحف.</li>' +
    '<li><b>أذكار الصباح والمساء:</b> قاعدة بيانات <a href="https://github.com/Seen-Arabic/Morning-And-Evening-Adhkar-DB" target="_blank" rel="noopener">Morning and Evening Adhkar DB</a> (رخصة MIT) المبنية على «حصن المسلم»، ومع كل ذكر مصدره من كتب الحديث كما في القاعدة.</li>' +
    '<li><b>أذكار بعد الصلاة وأذكار النوم:</b> مشروع <a href="https://github.com/asellam/HisnElMuslim" target="_blank" rel="noopener">HisnElMuslim</a> (رخصة MIT)، نص كتاب «حصن المسلم» بمصادر الأحاديث كما هي في المشروع.</li>' +
    '<li><b>الرد على الشبهات:</b> نص «قاموس الأسئلة الشائعة حول الإسلام» (مركز رواد الترجمة، جمعية الدعوة والإرشاد بالربوة، المسودة الثانية 1442هـ) من موقع <a href="https://islamhouse.com/ar/books/2829544" target="_blank" rel="noopener">IslamHouse.com</a>، الذي يذكر أن محتواه يمكن نشره دون تغيير في المحتوى العلمي مع نسبته لمصدره. النص معروض كاملًا كما في الأصل: الآيات القرآنية (وكانت مشفّرة بخطوط خاصة في الملف) كُتبت بنص قرآني قياسي مطابق لنص المصحف المطبوع (مصدر النص: Tanzil.net)، وأرقام الآيات وأسماء السور كما في الأصل، والألفاظ الشرفية (مثل ﷺ ورضي الله عنه وسبحانه وتعالى) كُتبت نصًّا كما دلّت عليها رموز الملف، والأسئلة الخمسة المدموجة فُصلت إلى ٢٢٢ سؤالًا كما في ترتيب الكتاب. تصحيح واحد: في سؤال ١٧٧ صُحِّح خطأ مطبعي في رقم الآية من «النساء: ١١، ١١٢» إلى «النساء: ١١١، ١١٢» وفق المسودة الأولى للناشر والآية المقتبسة في الموضع نفسه. المحتوى العلمي لم يُعدَّل.</li>' +
    '<li><b>ما لا يسع المسلم جهله:</b> نص الكتاب الصادر عن اللجنة العلمية برئاسة الشؤون الدينية بالمسجد الحرام والمسجد النبوي، من موقع <a href="https://risala.prh.gov.sa/ar/content/251" target="_blank" rel="noopener">رسالة الحرمين</a> التابع لرئاسة الشؤون الدينية بالمسجد الحرام والمسجد النبوي، وهو منشور هناك للقراءة والتحميل مجانًا، وينشره كذلك <a href="https://islamhouse.com/ar/books/2842433" target="_blank" rel="noopener">IslamHouse.com</a>. النص معروض بدون تعديل، والهوامش كما في الأصل في آخر الكتاب، وعلامات التخريج المرقّمة داخل المتن بقيت كما هي.</li>' +
    '<li><b>ملحق فضل الصدقات والأعمال الخيرية:</b> ملحق مستقل أُضيف بطلب من صاحب التطبيق، آياته من مشروع Tanzil وأحاديثه من بيانات التطبيق نفسها، وليس من نص أي كتاب ولا يُنسب لمؤلفيه.</li>' +
    '<li><b>السيرة النبوية:</b> عرض مفصل كتبه التطبيق بصياغته من كتب السيرة المعتمدة، على ترتيب وتواريخ «السيرة النبوية» لابن هشام و«الرحيق المختوم» كما يعرضها <a href="https://makkahlive.org/seerah/timeline" target="_blank" rel="noopener">makkahlive.org</a>، ولم يُنقل نص كتاب. الآيات من Tanzil.</li>' +
    '<li><b>قصص الأنبياء:</b> عرض كتبه التطبيق بصياغته من القرآن، والآيات من مشروع <a href="https://tanzil.net" target="_blank" rel="noopener">Tanzil</a> كما هي في المصحف، والمعاني مستعان عليها بتفسيري الميسّر والسعدي الموجودين في التطبيق. لم يُنقل نص كتاب، وبعض الحلقات مضمّنة بتعليق صوتي مسجّل يعمل بدون إنترنت، والباقي يُقرأ بصوت المتصفح.</li>' +
    '<li><b>صحيح البخاري، صحيح مسلم، سنن أبي داود، جامع الترمذي، سنن النسائي، سنن ابن ماجه، موطأ مالك، الأربعون النووية، الأربعون القدسية:</b> نصوص عربية من مشروع <a href="https://github.com/fawazahmed0/hadith-api" target="_blank" rel="noopener">hadith-api</a> (رخصة Unlicense، ملك عام)، بدون تعديل على النص. أسماء الكتب بالعربية من مشروع HadithsJSONFormat (رخصة MIT) المأخوذ من sunnah.com. أرقام الأحاديث بترقيم المصدر (ترقيم فؤاد عبد الباقي لمسلم، وقد تظهر أرقام فرعية مثل ٨٫٠١ كما في المصدر).</li>' +
    '<li><b>رياض الصالحين:</b> من مشروع <a href="https://github.com/CheeseWithSauce/HadithsJSONFormat" target="_blank" rel="noopener">HadithsJSONFormat</a> (رخصة MIT)، المأخوذ من sunnah.com، بدون تعديل. أرقام الأحاديث بترقيم المصدر.</li>' +
    '<li><b>التفسير الميسر وتفسير السعدي وجامع البيان (تفسير الطبري):</b> من <a href="https://github.com/spa5k/tafsir_api" target="_blank" rel="noopener">tafsir_api</a> (رخصة الكود MIT)، والنصوص من منصة <a href="https://qul.tarteel.ai" target="_blank" rel="noopener">Tarteel QUL</a>. الكتب من التراث المنشور، ولم نجد رخصة صريحة لنص المنصة، والنص يُعرض بدون تعديل، وحُذفت من جامع البيان هوامش المحقق الموضوعة بين قوسين مزدوجين ليبقى كلام الطبري وحده.</li>' +
    '<li><b>تاريخ الطبري (تاريخ الرسل والملوك):</b> النص من نسخة <a href="https://shamela.ws/book/9783" target="_blank" rel="noopener">المكتبة الشاملة</a> المقابلة لطبعة دار المعارف المصرية بتحقيق محمد أبي الفضل إبراهيم، مأخوذة من <a href="https://github.com/OpenITI" target="_blank" rel="noopener">مشروع OpenITI</a> لنصوص التراث المحوسبة، مع حذف الهوامش والفهارس. والكتاب من تراث القرن الرابع الهجري، وأرقام صفحات المطبوع مذكورة في مواضعها. المطبوع أحد عشر جزءًا، والجزء الحادي عشر (صلة تاريخ الطبري) غير مشمول.</li>' +
    '<li><b>التلاوات الصوتية:</b> تُبَثّ من الإنترنت ولا تُحمَّل ولا تُحفظ على الموقع. المنشاوي والعجمي والشريم وعلي جابر وسعد الغامدي آية بآية من <a href="https://everyayah.com" target="_blank" rel="noopener">EveryAyah.com</a>. عبد المنعم عبد المبدئ (سورة كاملة) من شبكة Islamic Network (<a href="https://alquran.cloud" target="_blank" rel="noopener">alquran.cloud</a>). هزاع البلوشي (سورة كاملة) من <a href="https://mp3quran.net" target="_blank" rel="noopener">MP3Quran.net</a>. حقوق التلاوات لأصحابها من القرّاء، ويمكن إزالة أي تلاوة بطلب منهم.</li>' +
    '<li><b>صفحات المصحف:</b> نسخة مصحف المدينة النبوية الرقمية (برواية حفص) من <a href="https://qurancomplex.gov.sa/mushaf-printing" target="_blank" rel="noopener">مجمع الملك فهد لطباعة المصحف الشريف</a>، الذي أتاح نشرها لعموم المسلمين مجانًا في التطبيقات والمواقع. الصور بصيغة SVG محوّلة من ملفات المجمع بواسطة مشروع <a href="https://github.com/batoulapps/quran-svg" target="_blank" rel="noopener">quran-svg</a> (رخصة MIT)، وتُحمَّل من شبكة jsDelivr ولا تُعدَّل.</li>' +
    '<li><b>مواقيت الصلاة:</b> مكتبة <a href="https://github.com/batoulapps/adhan-js" target="_blank" rel="noopener">Adhan</a> (رخصة MIT).</li>' +
    '<li><b>الخط:</b> Amiri و Amiri Quran (رخصة SIL OFL).</li></ul>' +
    '<p class="muted">يُرجى الرجوع إلى أهل العلم في الأحكام. المواقيت والقبلة حسابات تقريبية.</p></div>';
}

/* ---------- الحج والعمرة ---------- */
var HSEG = 'fadl';
function vHajj() {
  var seg = [['fadl', 'الفضل'], ['umrah', 'العمرة'], ['hajj', 'الحج']];
  var h = '<div class="rd-head"><button class="btn alt" id="hbk">‹ الرئيسية</button><b>الحج والعمرة</b></div>' +
    '<div class="seg">' + seg.map(function (s) { return '<button data-h="' + s[0] + '" class="' + (HSEG === s[0] ? 'on' : '') + '">' + s[1] + '</button>'; }).join('') + '</div>' +
    (HSEG === 'fadl' ? hFadl() : HSEG === 'umrah' ? hUmrah() : hHajjDays()) +
    '<div class="card"><h2>المصادر</h2><ul class="steps">' +
    '<li><a href="https://awkafonline.gov.eg/events-and-seasons-articles/241/10401/" target="_blank" rel="noopener">دليل أداء مناسك الحج والعمرة</a> — وزارة الأوقاف المصرية.</li>' +
    '<li><a href="https://risala.prh.gov.sa/ar/content/63" target="_blank" rel="noopener">صفة العمرة</a> — الشيخ عبد العزيز بن باز، رسالة الحرمين.</li>' +
    '<li><a href="https://binbaz.org.sa/fatwas/11982" target="_blank" rel="noopener">صفة العمرة</a> و<a href="https://binbaz.org.sa/fatwas/6887" target="_blank" rel="noopener">أنساك الحج الثلاثة</a> — موقع الشيخ ابن باز.</li>' +
    '<li>نصوص القرآن من مشروع <a href="https://tanzil.net" target="_blank" rel="noopener">Tanzil</a>، والأحاديث من مصادر التطبيق نفسها (صحيح البخاري وسنن ابن ماجه).</li></ul>' +
    '<p class="muted">هذا ملخص، وتفاصيل الفقه تختلف بين المذاهب. اتبع ما يوضحه لك شيخك أو مشرف الحملة.</p></div>';
  view.innerHTML = h;
  $('#hbk').onclick = function () { go('home'); };
  view.querySelectorAll('[data-h]').forEach(function (b) { b.onclick = function () { HSEG = b.dataset.h; vHajj(); window.scrollTo(0, 0); }; });
}
function hFadl() {
  return '<div class="card"><h2>فضل الحج والعمرة</h2>' +
    '<p class="ayah">﴿وَلِلَّهِ عَلَى ٱلنَّاسِ حِجُّ ٱلْبَيْتِ مَنِ ٱسْتَطَاعَ إِلَيْهِ سَبِيلًا﴾</p><p class="src center">آل عمران: ٩٧</p>' +
    '<p class="ayah">﴿وَأَتِمُّوا۟ ٱلْحَجَّ وَٱلْعُمْرَةَ لِلَّهِ﴾</p><p class="src center">البقرة: ١٩٦</p>' +
    '<p class="ayah">﴿فَمَن فَرَضَ فِيهِنَّ ٱلْحَجَّ فَلَا رَفَثَ وَلَا فُسُوقَ وَلَا جِدَالَ فِى ٱلْحَجِّ﴾</p><p class="src center">البقرة: ١٩٧</p></div>' +
    '<div class="card"><h2>من السنة</h2>' +
    '<div class="hd"><div class="ht">«مَنْ حَجَّ لِلَّهِ فَلَمْ يَرْفُثْ وَلَمْ يَفْسُقْ رَجَعَ كَيَوْمِ وَلَدَتْهُ أُمُّهُ»</div><p class="src">صحيح البخاري: ١٥٢١</p></div>' +
    '<div class="hd"><div class="ht">«الْعُمْرَةُ إِلَى الْعُمْرَةِ كَفَّارَةٌ لِمَا بَيْنَهُمَا، وَالْحَجُّ الْمَبْرُورُ لَيْسَ لَهُ جَزَاءٌ إِلَّا الْجَنَّةُ»</div><p class="src">صحيح البخاري: ١٧٧٣</p></div>' +
    '<div class="hd"><div class="ht">«الْحُجَّاجُ وَالْعُمَّارُ وَفْدُ اللَّهِ، إِنْ دَعَوْهُ أَجَابَهُمْ، وَإِنِ اسْتَغْفَرُوهُ غَفَرَ لَهُمْ»</div><p class="src">سنن ابن ماجه: ٢٨٩٢</p></div></div>' +
    '<div class="card"><h2>شروط وجوب الحج</h2><p>الإسلام، والبلوغ، والعقل، والاستطاعة بدنًا ومالًا. ويُستحب المبادرة بالحج متى توفرت الاستطاعة.</p>' +
    '<p class="muted">الحج ركن من أركان الإسلام الخمسة، وهو واجب مرة في العمر على المستطيع.</p></div>';
}
function hUmrah() {
  return '<div class="card"><h2>مناسك العمرة</h2><ol class="steps">' +
    '<li><b>الإحرام:</b> عند الميقات تغتسل وتتنظف وتتطيب في بدنك قبل النية، ثم يلبس الرجل إزارًا ورداءً وتلبس المرأة ملابسها الساترة غير اللافتة. تنوي بقلبك وتقول: «لبيك اللهم عمرة»، ثم تُكثر من التلبية: «لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ، لَبَّيْكَ لَا شَرِيكَ لَكَ لَبَّيْكَ، إِنَّ الْحَمْدَ وَالنِّعْمَةَ لَكَ وَالْمُلْكَ، لَا شَرِيكَ لَكَ».</li>' +
    '<li><b>دخول المسجد الحرام:</b> تقدّم رجلك اليمنى وتدعو بدعاء دخول المسجد، وتكبّر عند رؤية الكعبة.</li>' +
    '<li><b>الطواف:</b> سبعة أشواط تبدأ من الحجر الأسود وتنتهي عنده، والكعبة عن يسارك. تستلم الحجر وتكبّر إن تيسّر، وإلا أشرت إليه من بعيد. وتدعو وتذكر الله، ومن أفضل الدعاء: ﴿رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ﴾.</li>' +
    '<li><b>ركعتان</b> بعد الطواف خلف مقام إبراهيم إن تيسّر، وإلا في أي مكان في المسجد الحرام.</li>' +
    '<li><b>السعي:</b> سبعة أشواط من الصفا إلى المروة، تبدأ بالصفا وتختم بالمروة، وتقف على كل منهما مستقبلًا القبلة تدعو وتكبّر.</li>' +
    '<li><b>الحلق أو التقصير:</b> يحلق الرجل أو يقصّر، والتقصير أفضل في العمرة حتى يبقى الحلق للحج، والمرأة تقصّر من أطراف شعرها ولا تحلق.</li></ol>' +
    '<p class="muted">بهذا تمّت العمرة، وحلّ لك كل ما كان محرمًا عليك بالإحرام.</p>' +
    '<p class="src">المصدر: كتيّب «صفة العمرة» للشيخ عبد العزيز بن باز، و«دليل أداء مناسك الحج والعمرة» لوزارة الأوقاف المصرية.</p></div>' +
    '<div class="card"><h2>محظورات الإحرام</h2><ul class="steps">' +
    '<li>تغطية الرأس للرجل، وحلق الشعر، وتقليم الأظافر.</li>' +
    '<li>الطيب في البدن أو الثوب.</li>' +
    '<li>لبس المخيط للرجل (القميص والبنطال ونحوهما).</li>' +
    '<li>الجماع ومقدماته.</li>' +
    '<li>صيد البر وقطع شجر الحرم.</li>' +
    '<li>للمرأة: النقاب والقفازان.</li></ul>' +
    '<p class="muted">من فعل شيئًا منها فعليه فدية على التفصيل المذكور في كتب الفقه، والجماع قبل التحلل الأول يفسد الحج. والنسيان والجهل لا يُسقطان الفدية عند جمهور أهل العلم.</p></div>';
}
function hHajjDays() {
  return '<div class="card"><h2>أنواع النسك</h2>' +
    '<div class="hd"><div class="hn">التمتع</div><div class="ht">عمرة كاملة ثم تحلل، ثم إحرام بالحج يوم التروية، وعليه هدي.</div></div>' +
    '<div class="hd"><div class="hn">القران</div><div class="ht">إحرام بالحج والعمرة معًا، ويبقى محرمًا حتى يوم النحر، وعليه هدي.</div></div>' +
    '<div class="hd"><div class="hn">الإفراد</div><div class="ht">إحرام بالحج وحده.</div></div>' +
    '<p class="muted">الأنساك الثلاثة جائزة، والأفضل التمتع لمن لم يسق الهدي.</p></div>' +
    '<div class="card"><h2>أيام الحج</h2><ol class="steps">' +
    '<li><b>يوم ٨ ذو الحجة (التروية):</b> المتمتع يُحرم بالحج من مكانه بمكة ويُلبّي، ثم يتوجه إلى منى فيصلي بها الظهر ويبيت ليلته. والمبيت بمنى سنة، فلو ذهب إلى عرفة مباشرة فحجه صحيح.</li>' +
    '<li><b>يوم ٩ (عرفة):</b> الوقوف بعرفة هو الركن الأعظم، قال ﷺ: «الْحَجُّ عَرَفَةُ». ووقته من طلوع فجر التاسع إلى طلوع فجر يوم النحر، وأقله لحظة، والأكمل الجمع بين النهار والليل. وتُصلى الظهر والعصر قصرًا وجمع تقديم، ويُكثر من الدعاء.</li>' +
    '<li><b>ليلة ١٠ (مزدلفة):</b> بعد غروب الشمس تفيض إلى مزدلفة، فتصلي المغرب والعشاء جمع تأخير، وتبيت وتصلي الفجر، وتجمع حصى الجمرات.</li>' +
    '<li><b>يوم ١٠ (النحر):</b> رمي جمرة العقبة بسبع حصيات تكبيرًا مع كل حصاة، ثم الهدي للمتمتع، ثم الحلق أو التقصير (التحلل الأول: يحل الطيب ولبس المخيط)، ثم طواف الإفاضة والسعي (التحلل الأكبر).</li>' +
    '<li><b>أيام ١١ و١٢ و١٣ (التشريق):</b> المبيت بمنى، ورمي الجمرات الثلاث كل يوم: الصغرى ثم الوسطى ثم العقبة، كل جمرة بسبع حصيات. ومن تعجّل خرج بعد رمي اليوم الثاني عشر قبل الغروب.</li>' +
    '<li><b>طواف الوداع:</b> آخر عهدك بالبيت قبل السفر، وهو سنة عند جمهور أهل العلم.</li></ol></div>' +
    '<div class="card"><h2>لو قدّمت أو أخّرت</h2><p>لو قدّم الحاج أو أخّر بين أعمال يوم النحر (الرمي والهدي والحلق والطواف) فحجه صحيح؛ فقد سأل النبي ﷺ رجالٌ في حجة الوداع عن التقديم والتأخير فقال: «افْعَلْ وَلَا حَرَجَ».</p>' +
    '<p class="src">المصدر: «دليل أداء مناسك الحج والعمرة» لوزارة الأوقاف المصرية، ومناسك الشيخ ابن باز.</p></div>';
}
/* ---------- تسميع القرآن (مراجعة تقريبية بالصوت) ---------- */
var RCL = { s: 1, a: 1, on: false, want: false, fin: '', itr: '', exp: [], raw: [], restarts: 0, r: null };
function rclSR() { return window.SpeechRecognition || window.webkitSpeechRecognition || null; }
function rclSave() { store.set('rcl', { s: RCL.s, a: RCL.a }); }
function normW(t) {
  return String(t).replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[ٱأإآٲٳ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[^\u0621-\u064A\s]/g, ' ').replace(/\s+/g, ' ').trim();
}
function lev(a, b) {
  var m = a.length, n = b.length, i, j, prev = [], cur;
  if (Math.abs(m - n) > 2) return 9;
  for (j = 0; j <= n; j++) prev[j] = j;
  for (i = 1; i <= m; i++) {
    cur = [i];
    for (j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
function wSame(a, b) { if (a === b) return true; if (a.length < 4 || b.length < 4 || a.charAt(0) !== b.charAt(0)) return false; return lev(a, b) <= 1; }
function rclAlign(exp, heard) {
  var n = exp.length, m = heard.length, i, j, dp = [], hit = [], sc;
  for (i = 0; i <= n; i++) { dp[i] = []; for (j = 0; j <= m; j++) dp[i][j] = 0; }
  for (i = 1; i <= n; i++) for (j = 1; j <= m; j++) {
    sc = wSame(exp[i - 1], heard[j - 1]) ? 1 : 0;
    dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1] + sc);
  }
  i = n; j = m;
  while (i > 0 && j > 0) {
    if (wSame(exp[i - 1], heard[j - 1]) && dp[i][j] === dp[i - 1][j - 1] + 1) { hit[i - 1] = true; i--; j--; }
    else if (dp[i - 1][j] >= dp[i][j - 1]) i--; else j--;
  }
  return hit;
}
function rclText() { return (RCL.fin + ' ' + RCL.itr).replace(/\s+/g, ' ').trim(); }
function rclPaint() {
  var t = rclText(), ht = $('#rht');
  if (ht) { ht.hidden = !t; ht.textContent = t ? 'سمعت: ' + t : ''; }
  var box = $('#ray'); if (!box) return;
  var hit = rclAlign(RCL.exp, normW(t).split(' ').filter(Boolean));
  box.querySelectorAll('.rw').forEach(function (w) { w.classList.toggle('ok', !!hit[+w.dataset.i]); w.classList.remove('miss'); });
  var st = $('#rst');
  if (st && RCL.on) st.textContent = 'جارٍ الاستماع... اتلُ الآية، ولما تخلص اضغط «إيقاف».';
}
function rclCheck() {
  var t = rclText(), st = $('#rst'), box = $('#ray');
  if (!box) return;
  if (!t) { if (st) st.textContent = 'ما سمعتش حاجة. جرّب تاني واتكلم بصوت أوضح.'; return; }
  var hit = rclAlign(RCL.exp, normW(t).split(' ').filter(Boolean)), ok = 0, miss = [];
  box.querySelectorAll('.rw').forEach(function (w) {
    var i = +w.dataset.i, h = !!hit[i];
    w.classList.toggle('ok', h); w.classList.toggle('miss', !h);
    if (h) ok++; else miss.push(RCL.raw[i]);
  });
  if (st) st.textContent = 'سمعت ' + n2a(ok) + ' من ' + n2a(RCL.exp.length) + ' كلمة.' + (miss.length ? ' الكلمات اللي بالأحمر ما اتعرفش عليها: ' + miss.join('، ') + '. راجعها، ولو متأكد إن تلاوتك صح فده غالبًا خطأ في التعرف على الصوت.' : ' ما شاء الله، الآية كاملة.');
}
function rclUI() {
  var b = $('#rmic'); if (!b) return;
  b.textContent = RCL.on ? '⏹ إيقاف' : '🎙 ابدأ التسميع';
  b.classList.toggle('alt', RCL.on);
}
function rclStop(silent) {
  RCL.want = false;
  if (RCL.r) { try { RCL.r.onend = null; RCL.r.stop(); } catch (e) {} RCL.r = null; }
  RCL.on = false;
  if (!silent) { rclUI(); rclCheck(); }
}
function rclListen() {
  var SR = rclSR(); if (!SR) return;
  var r = new SR();
  r.lang = 'ar-SA'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
  r.onstart = function () { RCL.on = true; rclUI(); rclPaint(); };
  r.onresult = function (e) {
    var f = '', it = '';
    for (var i = e.resultIndex; i < e.results.length; i++) { var x = e.results[i]; if (x.isFinal) f += x[0].transcript + ' '; else it += x[0].transcript + ' '; }
    if (f) RCL.fin += f;
    RCL.itr = it;
    rclPaint();
  };
  r.onerror = function (e) {
    var c = e && e.error;
    if (c === 'not-allowed' || c === 'service-not-allowed') { RCL.want = false; toast('لم يُسمح باستخدام الميكروفون'); }
    else if (c === 'audio-capture') { RCL.want = false; toast('تعذّر الوصول للميكروفون'); }
  };
  r.onend = function () {
    RCL.on = false;
    if (RCL.want && RCL.restarts < 40) { RCL.restarts++; setTimeout(function () { if (RCL.want) { try { rclListen(); } catch (e) {} } }, 250); }
    else { RCL.want = false; rclUI(); rclCheck(); }
  };
  RCL.r = r;
  try { r.start(); } catch (e) { RCL.on = false; RCL.want = false; toast('تعذّر تشغيل الاستماع'); rclUI(); }
}
function rclStart() {
  if (!rclSR()) { toast('الاستماع للتلاوة غير مدعوم في هذا المتصفح'); return; }
  if (RCL.on) { rclStop(); return; }
  RCL.fin = ''; RCL.itr = ''; RCL.restarts = 0; RCL.want = true;
  var st = $('#rst'); if (st) st.textContent = 'جارٍ الاستماع...';
  var ht = $('#rht'); if (ht) { ht.hidden = true; ht.textContent = ''; }
  var box = $('#ray'); if (box) box.querySelectorAll('.rw').forEach(function (w) { w.classList.remove('ok', 'miss'); });
  buzz(20);
  rclListen();
}
var RCLA = null;
function rclPlay() {
  if (RCLA) { try { RCLA.pause(); } catch (e) {} }
  RCLA = new Audio(AUDB + 'Minshawy_Murattal_128kbps/' + z3(RCL.s) + z3(RCL.a) + '.mp3');
  RCLA.play().catch(function () { toast('تعذّر تشغيل الصوت، تأكد من الإنترنت'); });
}
function vRec() {
  var mm = arg ? String(arg).match(/^(\d+):(\d+)$/) : null;
  if (mm) { RCL.s = +mm[1]; RCL.a = +mm[2]; }
  else { var p = store.get('rcl', null); if (p && p.s >= 1) { RCL.s = p.s; RCL.a = p.a || 1; } }
  view.innerHTML = '<p class="muted center">جارٍ التحميل...</p>';
  load('quran').then(function (Q) {
    var s = Q[RCL.s - 1] || Q[0];
    RCL.s = s.n;
    if (!(RCL.a >= 1 && RCL.a <= s.v.length)) RCL.a = 1;
    rclSave();
    RCL.raw = s.v[RCL.a - 1].split(/\s+/);
    RCL.exp = normW(s.v[RCL.a - 1]).split(' ').filter(Boolean);
    view.innerHTML =
      '<div class="card"><select id="rs">' + Q.map(function (x) { return '<option value="' + x.n + '"' + (x.n === RCL.s ? ' selected' : '') + '>سورة ' + esc(x.a) + '</option>'; }).join('') + '</select>' +
      '<div class="pnav" style="margin:10px 0 0"><button class="btn alt" id="rpv"' + (RCL.a <= 1 ? ' disabled' : '') + '>‹ السابقة</button><span class="pn">الآية ' + n2a(RCL.a) + ' من ' + n2a(s.v.length) + '</span><button class="btn alt" id="rnx"' + (RCL.a >= s.v.length ? ' disabled' : '') + '>التالية ›</button></div></div>' +
      '<div class="card"><div class="rec-ay" id="ray">' + RCL.raw.map(function (w, i) { return '<span class="rw" data-i="' + i + '">' + esc(w) + '</span>'; }).join(' ') + '</div></div>' +
      '<div class="card"><div class="btns" style="margin:0"><button class="btn" id="rmic">🎙 ابدأ التسميع</button><button class="btn alt" id="rply">🔊 اسمع الآية</button></div>' +
      '<p class="muted" id="rst" style="margin:8px 0 0">اضغط «ابدأ التسميع» واتلُ الآية بصوت واضح، ولما تخلص اضغط «إيقاف».</p>' +
      '<p class="rec-heard" id="rht" hidden></p></div>' +
      '<div class="card"><p class="muted" style="margin:0">المراجعة تقريبية: التطبيق يسمع تلاوتك ويقارنها بنص الآية. الكلمة اللي بالأحمر معناها إن التطبيق ما اتعرفش عليها، والسبب ممكن يكون خطأ في التلاوة أو خطأ في التعرف على الصوت نفسه. التطبيق ما بيحكمش على التجويد، وما يغنيش عن التصحيح مع شيخ. والاستماع محتاج إنترنت.</p></div>';
    $('#rs').onchange = function () { go('rec', this.value + ':1'); };
    $('#rpv').onclick = function () { go('rec', RCL.s + ':' + (RCL.a - 1)); };
    $('#rnx').onclick = function () { go('rec', RCL.s + ':' + (RCL.a + 1)); };
    $('#rply').onclick = rclPlay;
    $('#rmic').onclick = rclStart;
    if (!rclSR()) { var b = $('#rmic'); if (b) { b.disabled = true; b.textContent = '🎙 غير مدعوم'; } var st0 = $('#rst'); if (st0) st0.textContent = 'المتصفح ده ما بيدعمش الاستماع. تقدر تسمع الآية وتتلوها بنفسك.'; }
  }).catch(function () { view.innerHTML = '<div class="card center">تعذّر تحميل نص القرآن. اتصل بالإنترنت مرة واحدة ثم يعمل بعدها.</div>'; });
}

/* ---------- قصص الأنبياء ---------- */
var TTS = { on: false, i: 0, list: [], p: null };
function ttsSupported() { try { return !!(window.speechSynthesis && window.SpeechSynthesisUtterance); } catch (e) { return false; } }
function ttsVoice() {
  try {
    var vs = window.speechSynthesis.getVoices() || [];
    var ar = vs.filter(function (v) { return /^ar/i.test(v.lang || ''); });
    if (!ar.length) return null;
    var pref = ['maged', 'majed', 'laila', 'zeina', 'hoda', 'tarik', 'mariam', 'amany'];
    for (var i = 0; i < pref.length; i++) {
      for (var j = 0; j < ar.length; j++) if ((ar[j].name || '').toLowerCase().indexOf(pref[i]) > -1) return ar[j];
    }
    return ar[0];
  } catch (e) { return null; }
}
function ttsStop() {
  if (!TTS.on && !TTS.p) return;
  TTS.on = false;
  try { window.speechSynthesis.cancel(); } catch (e) {}
  if (TTS.p && TTS.p.classList) TTS.p.classList.remove('st-hl');
  TTS.p = null;
  var b = $('#stplay'); if (b) b.textContent = '▶ اسمع الحلقة';
  var s = $('#ststat'); if (s) s.textContent = '';
}
function ttsSplit(t) {
  var out = [], cur = '';
  String(t).replace(/([.!؟:])\s+/g, '$1\u0001').split('\u0001').forEach(function (s) {
    if ((cur + ' ' + s).length > 180 && cur) { out.push(cur); cur = s; }
    else cur = cur ? cur + ' ' + s : s;
  });
  if (cur) out.push(cur);
  return out;
}
function ttsPlay(paras) {
  if (TTS.on) { ttsStop(); return; }
  if (!ttsSupported()) { toast('المتصفح ده ما بيدعمش القراءة الصوتية'); return; }
  var synth = window.speechSynthesis, btn = $('#stplay'), stat = $('#ststat');
  var q = [];
  paras.forEach(function (p) { ttsSplit(p.text).forEach(function (t) { q.push({ el: p.el, text: t }); }); });
  TTS.on = true; TTS.i = 0; TTS.list = q;
  if (btn) btn.textContent = '⏸ إيقاف';
  function step() {
    if (!TTS.on) return;
    if (TTS.i >= TTS.list.length) { ttsStop(); return; }
    var it = TTS.list[TTS.i];
    if (TTS.p && TTS.p.classList) TTS.p.classList.remove('st-hl');
    TTS.p = it.el; if (it.el && it.el.classList) it.el.classList.add('st-hl');
    if (it.el && it.el.scrollIntoView) { try { it.el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} }
    var v = ttsVoice();
    var u = new SpeechSynthesisUtterance(it.text);
    u.lang = v ? v.lang : 'ar-EG';
    if (v) u.voice = v;
    u.rate = 0.95;
    u.onend = function () { if (!TTS.on) return; TTS.i++; step(); };
    u.onerror = function () { if (!TTS.on) return; ttsStop(); var s2 = $('#ststat'); if (s2) s2.textContent = 'الصوت العربي مش متاح على الجهاز. ثبّت صوت عربي من إعدادات الجهاز وجرّب تاني.'; toast('تعذّر تشغيل الصوت'); };
    if (stat) stat.textContent = 'جارٍ القراءة · ' + n2a(TTS.i + 1) + ' من ' + n2a(TTS.list.length);
    try { synth.speak(u); } catch (e) { ttsStop(); toast('تعذّر تشغيل الصوت، جرّب تاني'); }
  }
  step();
}
var STAU = { el: null, src: '', key: '' };
function stAuBlobUrl(key) {
  var b64 = (window.SKAU && window.SKAU[key]) || '';
  if (!b64) return '';
  try {
    var bin = atob(b64), n = bin.length, arr = new Uint8Array(n);
    for (var i = 0; i < n; i++) arr[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([arr], { type: 'audio/mpeg' }));
  } catch (e) { return ''; }
}
function stAuLoadParts(list, cb) {
  var i = 0;
  (function next() {
    if (i >= list.length) { cb(''); return; }
    var s = document.createElement('script');
    s.src = list[i++];
    s.onload = next;
    s.onerror = function () { cb('err'); };
    document.head.appendChild(s);
  })();
}
function stAuStop() {
  var b = $('#stplay'), s = $('#ststat');
  if (STAU.el) { try { STAU.el.pause(); } catch (e) {} try { STAU.el.removeAttribute('src'); } catch (e) {} }
  if (STAU.src && STAU.src.indexOf('blob:') === 0) { try { URL.revokeObjectURL(STAU.src); } catch (e) {} }
  STAU.el = null; STAU.src = ''; STAU.key = '';
  if (b) b.textContent = '\u25B6 \u0627\u0633\u0645\u0639 \u0627\u0644\u062d\u0644\u0642\u0629';
  if (s) s.textContent = '';
}
function stAuFallback(paras) {
  var s = $('#ststat'); if (s) s.textContent = '\u0627\u0644\u062a\u0639\u0644\u064a\u0642 \u0627\u0644\u0645\u0633\u062c\u0651\u0644 \u0645\u0634 \u0645\u062a\u0627\u062d\u060c \u0648\u0647\u0646\u0642\u0631\u0623 \u0627\u0644\u062d\u0644\u0642\u0629 \u0628\u0635\u0648\u062a \u0627\u0644\u0645\u062a\u0635\u0641\u062d.';
  if (paras && paras.length && !TTS.on) ttsPlay(paras);
}
function stAuClock(a) {
  var t = Math.floor(a.currentTime || 0), d = Math.floor(a.duration || 0);
  function mm(x) { return n2a(Math.floor(x / 60)) + ':' + ('0' + n2a(Math.floor(x % 60))).slice(-2); }
  return d ? mm(t) + ' / ' + mm(d) : mm(t);
}
function stAuPlay(src, paras, key) {
  var btn = $('#stplay'), stat = $('#ststat');
  if (STAU.el && (key ? STAU.key === key : STAU.src === src)) {
    if (STAU.el.paused) { STAU.el.play().catch(function () { stAuStop(); stAuFallback(paras); }); }
    else { STAU.el.pause(); }
    return;
  }
  if (Array.isArray(src)) {
    stAuStop(); ttsStop();
    if (btn) btn.textContent = '\u2026 \u062c\u0627\u0631\u064d \u0627\u0644\u062a\u062d\u0645\u064a\u0644';
    if (stat) stat.textContent = '\u0628\u0646\u062d\u0645\u0651\u0644 \u0627\u0644\u062a\u0639\u0644\u064a\u0642 \u0627\u0644\u0635\u0648\u062a\u064a\u2026';
    stAuLoadParts(src, function (err) {
      var url = err ? '' : stAuBlobUrl(key);
      if (!url) { stAuStop(); stAuFallback(paras); return; }
      stAuPlay(url, paras, key);
    });
    return;
  }
  stAuStop(); ttsStop();
  var a = new Audio();
  a.preload = 'auto';
  a.src = src;
  STAU.el = a; STAU.src = src; STAU.key = key || '';
  a.onended = function () { stAuStop(); };
  a.onerror = function () { stAuStop(); stAuFallback(paras); };
  a.onplay = function () { if (btn) btn.textContent = '\u23F8 \u0625\u064a\u0642\u0627\u0641'; };
  a.onpause = function () { if (btn && !a.ended) btn.textContent = '\u25B6 \u0645\u062a\u0627\u0628\u0639\u0629 \u0627\u0644\u062d\u0644\u0642\u0629'; };
  a.ontimeupdate = function () { if (stat) stat.textContent = '\u0627\u0644\u062a\u0639\u0644\u064a\u0642 \u0627\u0644\u0635\u0648\u062a\u064a \u00b7 ' + stAuClock(a); };
  if (btn) btn.textContent = '\u2026 \u062c\u0627\u0631\u064d \u0627\u0644\u062a\u062d\u0645\u064a\u0644';
  a.play().catch(function () { stAuStop(); stAuFallback(paras); });
}
function stPos() { return store.get('stpos', null); }
function stSave(id, ep) { store.set('stpos', { id: id, ep: ep, t: Date.now() }); }
function stList() {
  var pos = stPos();
  view.innerHTML = '<p class="muted center">جارٍ التحميل...</p>';
  load('stories').then(function (S) {
    var cur = pos ? S.prophets.filter(function (p) { return p.id === pos.id; })[0] : null;
    var auMap = S.audio || {};
    function recN(p) { return p.eps.filter(function (e) { return auMap[p.id + ':' + e.n]; }).length; }
    var h = '<div class="card"><p class="muted" style="margin:0">قصص ' + n2a(S.prophets.filter(function (p) { return p.eps.length; }).length) + ' نبيًّا، كل قصة بصياغة مبسطة مبنية على القرآن، والآيات مكتوبة كما هي في المصحف. اضغط «اسمع الحلقة» في أي قصة لتسمعها. الحلقات اللي جنبها علامة سماعة مسجّلة بتعليق صوتي، والباقي بصوت المتصفح.</p></div>';
    if (cur) {
      var e = cur.eps[Math.min(pos.ep, cur.eps.length) - 1];
      h += '<button class="card st-resume" data-go="' + cur.id + ':' + e.n + '"><span class="st-re">▶</span><span><b>أكمل من آخر وقفة</b><small>' + esc(cur.n) + ' · ' + esc(e.t) + '</small></span></button>';
    }
    h += '<div class="card" style="padding:2px 10px">' + S.prophets.map(function (p) {
      if (p.link) {
        return '<button class="sl st-item" data-bk="' + p.link + '"><span><b>' + esc(p.n) + '</b> <small>' + esc(p.t) + '</small><small class="st-meta">' + esc(p.meta) + '</small></span><small>السيرة ›</small></button>';
      }
      return '<button class="sl st-item" data-go="' + p.id + '"><span><b>' + esc(p.n) + '</b> <small>' + esc(p.t) + '</small><small class="st-meta">' + esc(p.meta) + '</small></span><small>' + (p.eps.length > 1 ? n2a(p.eps.length) + ' حلقات' : 'حلقة') + (recN(p) ? ' · \uD83C\uDFA7 ' + n2a(recN(p)) : '') + '</small></button>';
    }).join('') + '</div>';
    if (S.soon && S.soon.length) {
      h += '<p class="muted center">قريبًا</p><div class="card st-soon" style="padding:2px 10px">' + S.soon.map(function (x) {
        return '<div class="sl st-so"><span><b>' + esc(x.n) + '</b> <small>' + esc(x.d) + '</small></span><small>قريبًا</small></div>';
      }).join('') + '</div>';
    }
    h += '<div class="card"><p class="muted" style="margin:0">الصياغة من عمل التطبيق وليست نصًّا منقولًا من كتاب. الآيات من مشروع <a href="https://tanzil.net" target="_blank" rel="noopener">Tanzil</a> كما هي في المصحف، والمعاني مستعان عليها بتفسيري الميسّر والسعدي الموجودين في التطبيق. القصص للعبرة والتذكير، وليست بديلًا عن كتب التفسير والسيرة وأهل العلم.</p></div>';
    view.innerHTML = h;
    view.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { go('stories', b.dataset.go); }; });
    view.querySelectorAll('[data-bk]').forEach(function (b) { b.onclick = function () { var x = b.dataset.bk.split(':'); go(x[0], x[1] || ''); }; });
  }).catch(function () {
    view.innerHTML = '<div class="card center">تعذّر تحميل القصص. اتصل بالإنترنت مرة واحدة ثم تعمل بعدها.</div>';
  });
}
function stStory() {
  var a = arg ? String(arg).split(':') : [];
  var id = a[0], epn = +a[1] || 1;
  view.innerHTML = '<p class="muted center">جارٍ التحميل...</p>';
  load('stories').then(function (S) {
    var p = S.prophets.filter(function (x) { return x.id === id; })[0];
    if (!p || !p.eps.length) { return stList(); }
    if (!(epn >= 1 && epn <= p.eps.length)) epn = 1;
    var ep = p.eps[epn - 1];
    stSave(p.id, ep.n);
    var au = (S.audio && S.audio[p.id + ':' + ep.n]) || '';
    var body = ep.blocks.map(function (b, i) {
      if (b.p) return '<p class="st-p" data-i="' + i + '">' + esc(b.p) + '</p>';
      return '<p class="ayah st-ay">' + esc(b.v) + '</p><p class="src center">' + esc(b.r) + '</p>';
    }).join('');
    var chips = p.eps.length > 1 ? '<div class="seg st-seg">' + p.eps.map(function (e) {
      return '<button data-ep="' + e.n + '" class="' + (e.n === ep.n ? 'on' : '') + '">حلقة ' + n2a(e.n) + '</button>';
    }).join('') + '</div>' : '';
    view.innerHTML =
      '<div class="rd-head"><button class="btn alt" id="stback">‹ القصص</button><b>' + esc(p.n) + '</b></div>' +
      chips +
      '<div class="card st-player"><div class="st-prow"><button class="btn" id="stplay">▶ اسمع الحلقة</button><span class="muted" id="ststat"></span></div>' +
      '<p class="muted st-note">الحلقة ' + n2a(ep.n) + ' من ' + n2a(p.eps.length) + ' · ' + esc(ep.t) + ' · نحو ' + n2a(Math.max(1, Math.round(ep.w / 140))) + ' دقيقة. ' + (au ? 'الحلقة مسجّلة بتعليق صوتي واضح، وتعمل من غير إنترنت بعد أول مرة.' : 'الصوت آلي من متصفحك، ولو ما سمعتش صوت عربي ثبّت صوتًا عربيًا من إعدادات الجهاز.') + '</p></div>' +
      '<div class="card">' + body + '</div>' +
      '<div class="btns st-nav"><button class="btn alt" id="stprev"' + (ep.n <= 1 ? ' disabled' : '') + '>‹ السابقة</button><button class="btn alt" id="stnext"' + (ep.n >= p.eps.length ? ' disabled' : '') + '>التالية ›</button></div>' +
      '<div class="card"><p class="muted" style="margin:0">الصياغة من عمل التطبيق، والآيات من نص المصحف (Tanzil)، والمعاني بتفسيري الميسّر والسعدي. القصة للعبرة، وليست بديلًا عن كتب التفسير وأهل العلم.</p></div>';
    $('#stback').onclick = function () { go('stories'); };
    var pv = $('#stprev'), nx = $('#stnext');
    if (pv) pv.onclick = function () { go('stories', p.id + ':' + (ep.n - 1)); };
    if (nx) nx.onclick = function () { go('stories', p.id + ':' + (ep.n + 1)); };
    view.querySelectorAll('[data-ep]').forEach(function (b) { b.onclick = function () { go('stories', p.id + ':' + b.dataset.ep); }; });
    var paras = [];
    view.querySelectorAll('.st-p').forEach(function (el) { paras.push({ el: el, text: el.textContent }); });
    $('#stplay').onclick = function () { if (au) stAuPlay(au, paras, p.id + ':' + ep.n); else ttsPlay(paras); };
  }).catch(function () {
    view.innerHTML = '<div class="card center">تعذّر تحميل القصة. اتصل بالإنترنت مرة واحدة ثم تعمل بعدها.</div>';
  });
}
function vStories() {
  var a = arg ? String(arg).split(':') : [];
  if (a[0]) return stStory();
  return stList();
}

$('#tabs').onclick = function (e) { var b = e.target.closest('button'); if (b) go(b.dataset.tab); };
$('#aboutBtn').onclick = function () { go('about'); };
render();
if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
  var hadCtl = !!navigator.serviceWorker.controller, reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', function () { if (hadCtl && !reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js').then(function (r) { r.update(); }).catch(function () {});
}
})();
