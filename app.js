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
function clearTimers() { timers.forEach(clearInterval); timers = []; removeCompass(); }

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
function hijri(d) { try { return d.toLocaleDateString('ar-EG-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return ''; } }

/* ---------- views ---------- */
var tab = 'home', arg = null;
function go(t, a) { clearTimers(); tab = t; arg = a || null; render(); window.scrollTo(0, 0); }
function render() {
  document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === (tab === 'about' ? '' : tab)); });
  var titles = { home: 'سكينة', azkar: 'الأذكار', tasbih: 'السبحة', prayer: 'المواقيت والقبلة', quran: 'القرآن الكريم', about: 'عن التطبيق' };
  $('#title').textContent = titles[tab];
  ({ home: vHome, azkar: vAzkar, tasbih: vTasbih, prayer: vPrayer, quran: vQuran, about: vAbout })[tab]();
}

function vHome() {
  var now = new Date(), h = now.getHours();
  var greet = h >= 4 && h < 12 ? 'صباح الخير' : h < 17 ? 'نهارك سعيد' : h < 20 ? 'مساء الخير' : 'مساء النور';
  var period = h >= 4 && h < 15 ? 'morning' : 'evening';
  var last = store.get('last', null);
  view.innerHTML =
    '<div class="card hero"><div class="sm">' + greet + ' | ' + esc(hijri(now)) + '</div>' +
    '<div class="sm" style="margin-top:8px">الصلاة القادمة</div><div class="big" id="hn"></div><div class="cd" id="hc"></div><div class="sm" id="ht"></div></div>' +
    '<div class="grid">' +
    '<button class="tile" data-go="azkar" data-a="' + period + '"><span class="e">' + (period === 'morning' ? '🌅' : '🌙') + '</span>' + (period === 'morning' ? 'أذكار الصباح' : 'أذكار المساء') + '<small>ابدأ الآن</small></button>' +
    '<button class="tile" data-go="tasbih"><span class="e">📿</span>السبحة<small>العدّاد: ' + n2a(store.get('total', 0)) + '</small></button>' +
    '<button class="tile" data-go="prayer"><span class="e">🧭</span>المواقيت والقبلة<small>' + esc(loc().name) + '</small></button>' +
    '<button class="tile" data-go="quran" ' + (last ? 'data-a="' + last.s + ':' + last.a + '"' : '') + '><span class="e">📖</span>القرآن الكريم<small>' + (last ? 'أكمل من آخر موضع' : 'ابدأ القراءة') + '</small></button>' +
    '</div><p class="muted center" style="margin-top:18px">﴿أَلَا بِذِكْرِ ٱللَّهِ تَطْمَئِنُّ ٱلْقُلُوبُ﴾ [الرعد: ٢٨]</p>';
  view.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { go(b.dataset.go, b.dataset.a); }; });
  function tick() { var n = nextPrayer(); $('#hn').textContent = PN[n.k]; $('#hc').textContent = cd(n.at - new Date()); $('#ht').textContent = fmt(n.at); }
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
  load('quran').then(function (Q) {
    var a = arg ? String(arg).split(':') : null;
    if (a) { readSurah(Q, +a[0], +a[1] || 0); } else listSurahs(Q);
  }).catch(function () { view.innerHTML = '<div class="card center">تعذّر تحميل المصحف. تأكد من الاتصال بالإنترنت مرة واحدة ثم يعمل بدون إنترنت.</div>'; });
}
function listSurahs(Q) {
  var last = store.get('last', null);
  view.innerHTML = (last ? '<button class="tile" style="width:100%;margin-bottom:10px" id="cont">أكمل القراءة: سورة ' + esc(Q[last.s - 1].a) + ' | آية ' + n2a(last.a) + '</button>' : '') +
    '<input type="search" id="q" placeholder="ابحث عن سورة..." style="margin-bottom:8px"><div class="card" id="sl" style="padding:2px 10px"></div>';
  if (last) $('#cont').onclick = function () { go('quran', last.s + ':' + last.a); };
  function draw(f) {
    $('#sl').innerHTML = Q.filter(function (s) { return !f || norm(s.a).indexOf(f) > -1 || String(s.n) === f; }).map(function (s) {
      return '<button class="sl" data-s="' + s.n + '"><span><span class="no">' + n2a(s.n) + '</span>' + esc(s.a) + '</span><small>' + (s.t === 'Meccan' ? 'مكية' : 'مدنية') + ' | ' + n2a(s.v.length) + ' آية</small></button>';
    }).join('') || '<p class="center muted">لا نتائج</p>';
    $('#sl').querySelectorAll('[data-s]').forEach(function (b) { b.onclick = function () { go('quran', b.dataset.s + ':0'); }; });
  }
  draw(''); $('#q').oninput = function () { draw(norm(this.value.trim())); };
}
function readSurah(Q, n, from) {
  var s = Q[n - 1], size = store.get('fs', 28), last = store.get('last', null);
  var html = '<div class="rd-head"><button class="btn alt" id="bk">‹ السور</button><span><button class="btn alt" id="fm">أ−</button> <button class="btn alt" id="fp">أ+</button></span></div>' +
    '<div class="sname">سورة ' + esc(s.a) + '</div>' + (n !== 1 && n !== 9 ? '<div class="bsm">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>' : '') +
    '<div class="card mushaf" id="mu" style="font-size:' + size + 'px">' +
    s.v.map(function (t, i) { return '<span class="ay' + (last && last.s === n && last.a === i + 1 ? ' mark' : '') + '" data-a="' + (i + 1) + '" id="a' + (i + 1) + '">' + esc(t) + '<span class="num">' + n2a(i + 1) + '</span></span> '; }).join('') + '</div>' +
    '<div class="btns" style="justify-content:space-between">' + (n < 114 ? '<button class="btn" id="nx">السورة التالية ›</button>' : '<span></span>') + (n > 1 ? '<button class="btn alt" id="pv">‹ السابقة</button>' : '') + '</div>' +
    '<p class="muted center">اضغط على أي آية لتحديدها كآخر موضع قراءة.</p>';
  view.innerHTML = html;
  $('#bk').onclick = function () { go('quran'); };
  $('#fm').onclick = function () { size = Math.max(18, size - 2); store.set('fs', size); $('#mu').style.fontSize = size + 'px'; };
  $('#fp').onclick = function () { size = Math.min(52, size + 2); store.set('fs', size); $('#mu').style.fontSize = size + 'px'; };
  if ($('#nx')) $('#nx').onclick = function () { go('quran', (n + 1) + ':0'); };
  if ($('#pv')) $('#pv').onclick = function () { go('quran', (n - 1) + ':0'); };
  $('#mu').onclick = function (e) {
    var el = e.target.closest('.ay'); if (!el) return;
    store.set('last', { s: n, a: +el.dataset.a });
    view.querySelectorAll('.ay.mark').forEach(function (x) { x.classList.remove('mark'); });
    el.classList.add('mark'); toast('تم حفظ موضع القراءة');
  };
  if (from > 0) { var t = $('#a' + from); if (t) setTimeout(function () { t.scrollIntoView({ block: 'center' }); }, 50); }
}

function vAbout() {
  view.innerHTML = '<div class="card"><h2>سكينة</h2><p>تطبيق مجاني بدون إعلانات ولا حسابات. يعمل بدون إنترنت بعد أول فتح، ويمكن تثبيته على شاشة الهاتف.</p>' +
    '<p>بياناتك (العدّادات وموضع القراءة والموقع) تبقى على جهازك فقط.</p></div>' +
    '<div class="card"><h2>المصادر والتراخيص</h2><ul style="padding-inline-start:18px">' +
    '<li><b>القرآن الكريم:</b> النص العثماني من مشروع <a href="https://tanzil.net" target="_blank" rel="noopener">Tanzil</a> (رخصة CC BY 3.0، النص بدون تعديل)، عبر واجهة <a href="https://alquran.cloud" target="_blank" rel="noopener">Al Quran Cloud</a>. حُذفت البسملة من بداية متن السور وعُرضت كعنوان مستقل، وهو ما يتبع المصحف.</li>' +
    '<li><b>أذكار الصباح والمساء:</b> قاعدة بيانات <a href="https://github.com/Seen-Arabic/Morning-And-Evening-Adhkar-DB" target="_blank" rel="noopener">Morning and Evening Adhkar DB</a> (رخصة MIT) المبنية على «حصن المسلم»، ومع كل ذكر مصدره من كتب الحديث كما في القاعدة.</li>' +
    '<li><b>أذكار بعد الصلاة وأذكار النوم:</b> مشروع <a href="https://github.com/asellam/HisnElMuslim" target="_blank" rel="noopener">HisnElMuslim</a> (رخصة MIT)، نص كتاب «حصن المسلم» بمصادر الأحاديث كما هي في المشروع.</li>' +
    '<li><b>مواقيت الصلاة:</b> مكتبة <a href="https://github.com/batoulapps/adhan-js" target="_blank" rel="noopener">Adhan</a> (رخصة MIT).</li>' +
    '<li><b>الخط:</b> Amiri و Amiri Quran (رخصة SIL OFL).</li></ul>' +
    '<p class="muted">يُرجى الرجوع إلى أهل العلم في الأحكام. المواقيت والقبلة حسابات تقريبية.</p></div>';
}

$('#tabs').onclick = function (e) { var b = e.target.closest('button'); if (b) go(b.dataset.tab); };
$('#aboutBtn').onclick = function () { go('about'); };
render();
if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) navigator.serviceWorker.register('sw.js').catch(function () {});
})();
