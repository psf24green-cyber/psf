/* Daily Report: PSF Report (getFullDailyReportData) อ่านจากสำเนาใน Supabase
   วิธีทำ: รันโค้ดฝั่งเซิร์ฟเวอร์เดิม "ตัวจริง" (เก็บใน Supabase: app_code 'daily_fr_v1') บนเบราว์เซอร์
   โดยจำลอง SpreadsheetApp ให้อ่านจากสำเนาชีต (dpr_rows ทุก 5 นาที) → ผลลัพธ์ควรตรงของเดิม (เทียบด้วยหน้า ?cmp=1 ก่อนเปิดใช้)
   ถ้าผิดพลาด → ผู้เรียกถอยไปใช้ Apps Script ตามเดิม */
(function (G) {
  var CODE_KEY = 'daily_fr_v1';
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  var RX_D = /^(\d{4})-(\d{2})-(\d{2})$/, RX_DT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?$/;
  function cell(v) {
    if (typeof v !== 'string') return v === undefined || v === null ? '' : v;
    var m = RX_D.exec(v); if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    m = RX_DT.exec(v); if (m) return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6], m[7] ? +((m[7] + '00').slice(0, 3)) : 0);
    return v;
  }
  function formatDate(d, tz, f) {
    if (!(d instanceof Date)) d = new Date(d);
    var out = '', i = 0;
    while (i < f.length) {
      var c = f[i];
      if (c === "'") { var j = f.indexOf("'", i + 1); if (j < 0) j = f.length; out += f.slice(i + 1, j); i = j + 1; continue; }
      var k = i; while (k < f.length && f[k] === c) k++; var n = k - i, t = f.slice(i, k);
      switch (c) {
        case 'y': out += n === 2 ? String(d.getFullYear()).slice(2) : d.getFullYear(); break;
        case 'M': out += n >= 2 ? pad(d.getMonth() + 1) : (d.getMonth() + 1); break;
        case 'd': out += n >= 2 ? pad(d.getDate()) : d.getDate(); break;
        case 'H': out += n >= 2 ? pad(d.getHours()) : d.getHours(); break;
        case 'm': out += n >= 2 ? pad(d.getMinutes()) : d.getMinutes(); break;
        case 's': out += n >= 2 ? pad(d.getSeconds()) : d.getSeconds(); break;
        case 'S': out += ('00' + d.getMilliseconds()).slice(-3).slice(0, n); break;
        default: out += t;
      }
      i = k;
    }
    return out;
  }
  function makeSheet(name, idx, info, ssRef) {
    var h = info ? info.h : [], W = h.length, N = info ? Math.max(info.n || 1, 1) : 0;
    var rows = []; if (info) { rows.length = N; rows[0] = h.slice(); for (var i = 1; i < N; i++) rows[i] = null;
      info.r.forEach(function (x) { var rn = x[0], d = x[1] || {}; if (rn >= 2 && rn <= N) rows[rn - 1] = h.map(function (k) { return cell(d[k]); }); }); }
    function row(i) { var r = rows[i]; if (!r) { r = []; for (var c = 0; c < W; c++) r.push(''); rows[i] = r; } return r; }
    function rng(r1, c1, nr, nc) {
      nr = nr || 1; nc = nc || 1;
      var vals = function () { var o = []; for (var i = 0; i < nr; i++) { var src = (r1 - 1 + i) < N ? row(r1 - 1 + i) : []; var a = []; for (var c = 0; c < nc; c++) { var v = src[c1 - 1 + c]; a.push(v === undefined ? '' : v); } o.push(a); } return o; };
      return {
        getValues: vals, getDisplayValues: function () { return vals().map(function (a) { return a.map(function (v) { return v instanceof Date ? formatDate(v, '', 'd/M/yyyy') : String(v); }); }); },
        getRow: function () { return r1; }, getColumn: function () { return c1; }, getNumRows: function () { return nr; },
        createTextFinder: function (t) {
          var whole = false, api = { matchEntireCell: function (b) { whole = !!b; return api; }, matchCase: function () { return api; },
            findAll: function () { var out = []; vals().forEach(function (a, i) { a.forEach(function (v) { var s = v instanceof Date ? '' : String(v); if (whole ? s === String(t) : s.indexOf(String(t)) >= 0) out.push({ getRow: function () { return r1 + i; } }); }); }); return out; },
            findNext: function () { var a = api.findAll(); return a[0] || null; } };
          return api;
        },
        setValue: function () { return this; }, setValues: function () { return this; }
      };
    }
    return {
      getName: function () { return name; }, getSheetId: function () { return idx; }, getParent: function () { return ssRef; },
      getLastRow: function () { return info ? N : 0; }, getLastColumn: function () { return W; }, getMaxColumns: function () { return W; }, getMaxRows: function () { return N; },
      getRange: function (r, c, nr, nc) { return rng(r, c, nr, nc); }, getDataRange: function () { return rng(1, 1, N, W); },
      appendRow: function () { }, insertRowAfter: function () { }, deleteRow: function () { }
    };
  }
  var dataP = null, dataAt = 0, dataKey = '', codeP = null;
  function shift(ds, n) { var d = new Date(+ds.slice(0, 4), +ds.slice(5, 7) - 1, +ds.slice(8, 10)); d.setDate(d.getDate() + n); return ymd(d); }
  function load(rpc, date) {
    var mon = date.slice(0, 7), from = shift(mon + '-01', -40), to = shift(date, 3), key = from + '|' + to;
    if (dataP && dataKey === key && Date.now() - dataAt < 60000) return dataP;
    dataKey = key; dataAt = Date.now();
    dataP = rpc('dpr_sheets_raw', { p_sheets: null, p_from: from, p_to: to }).catch(function (e) { dataP = null; throw e; });
    return dataP;
  }
  function engine(rpc) {
    if (!codeP) codeP = rpc('app_code_get', { p_k: CODE_KEY }).then(function (src) {
      if (!src) throw new Error('ไม่มีโค้ด PSF Report');
      var box = { ss: null }, ENV = { live: {}, elec: {} };
      var SpreadsheetApp = { openById: function () { return box.ss; }, getActiveSpreadsheet: function () { return box.ss; } };
      var Utilities = { formatDate: formatDate, getUuid: function () { return String(Date.now()); } };
      var Session = { getScriptTimeZone: function () { return 'Asia/Bangkok'; }, getActiveUser: function () { return { getEmail: function () { return ''; } }; }, getEffectiveUser: function () { return { getEmail: function () { return ''; } }; } };
      var CacheService = { getScriptCache: function () { return { get: function () { return null; }, getAll: function () { return {}; }, put: function () { }, putAll: function () { }, remove: function () { }, removeAll: function () { } }; } };
      var PropertiesService = { getScriptProperties: function () { return { getProperty: function () { return null; }, getProperties: function () { return {}; } }; } };
      var LockService = { getScriptLock: function () { return { tryLock: function () { return true; }, waitLock: function () { }, releaseLock: function () { } }; } };
      var PSFUtility = {};
      var fns = new Function('SpreadsheetApp', 'Utilities', 'Session', 'CacheService', 'PropertiesService', 'LockService', 'PSFUtility', '__ENV__',
        src + '\nreturn { run: function (l, d) { MAIN_MEMO_ = null; MAIN_MEMO_DEPTH_ = 0; EN_LIVE_MEMO_ = null; return getFullDailyReportData_(l, d); }, TAB: TAB, HEADERS: HEADERS, ID: TARGET_SPREADSHEET_ID };')(
        SpreadsheetApp, Utilities, Session, CacheService, PropertiesService, LockService, PSFUtility, ENV);
      return { box: box, ENV: ENV, fns: fns };
    }).catch(function (e) { codeP = null; throw e; });
    return codeP;
  }
  function build(eng, raw) {
    var names = Object.keys(raw), sheets = {}, ss = {};
    ss.getId = function () { return eng.fns.ID; };
    ss.getSheetByName = function (n) { return sheets[n] || null; };
    ss.getSheets = function () { return names.filter(function (n) { return !/_Live$|^Data_Main_Elec$/.test(n); }).map(function (n) { return sheets[n]; }); };
    ss.insertSheet = function (n) { return sheets[n] = makeSheet(n, 9999, null, ss); };
    names.forEach(function (n, i) { sheets[n] = makeSheet(n, i + 1, raw[n], ss); });
    // ข้อมูลพลังงานจาก PSF Energy (ชีตเสมือน *_Live) → รูปแบบเดียวกับ energyLiveRows_
    var T = eng.fns.TAB, H = eng.fns.HEADERS, live = {};
    [['ENERGY', 'ENERGY'], ['ENERGY_RATIO', 'ENERGY_RATIO'], ['ENERGY_ALLOC', 'ENERGY_ALLOC']].forEach(function (p) {
      var info = raw[T[p[0]] + '_Live'], hh = H[p[1]];
      live[T[p[0]]] = info ? info.r.map(function (x) { var d = x[1] || {}; return hh.map(function (k) { return cell(d[k]); }); }) : [];
    });
    var elec = {}, ei = raw['Data_Main_Elec'];
    if (ei) ei.r.forEach(function (x) { var d = x[1] || {}; elec[String(d.RecordID)] = [d.ElectricitySummaryUnit === undefined ? '' : d.ElectricitySummaryUnit, d.ElectricitySpinningUnit === undefined ? '' : d.ElectricitySpinningUnit]; });
    eng.ENV.live = live; eng.ENV.elec = elec; eng.box.ss = ss;
  }
  G.DPR_FR = function (rpc) {
    return {
      getFullDailyReportData: function (lineKey, date) {
        return Promise.all([engine(rpc), load(rpc, date)]).then(function (a) {
          build(a[0], a[1]);
          var r = a[0].fns.run(lineKey, date);
          return JSON.parse(JSON.stringify(r, function (k, x) { return x instanceof Date ? x.toISOString() : x; }));
        });
      }
    };
  };
})(typeof window !== 'undefined' ? window : this);
