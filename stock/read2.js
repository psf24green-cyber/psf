/* คลังสินค้า: คำสั่งอ่านข้อมูลจาก Supabase (สำเนาชีต ส่งทุก 5 นาที) แทน Apps Script — เร็วกว่า
   วิธีทำ: รันโค้ดฝั่งเซิร์ฟเวอร์เดิม "ตัวจริง" (เก็บใน Supabase: app_code 'stock_read_v2') บนเบราว์เซอร์
   โดยจำลอง SpreadsheetApp ให้อ่านจากสำเนา (ค่าตามที่แสดงในชีต = getDisplayValues) → ผลลัพธ์ตรงของเดิม
   ถ้าสำเนาไม่พร้อม/ผิดพลาด → ถอยไปเรียก Apps Script ตามเดิม (index.html จัดการ)                         */
(function (G) {
  const SB = 'https://vjobjzbyagodjvazwlgt.supabase.co', KEY = 'sb_publishable_Jwyofot7LIHM6VpkhRY-6g_ic0DmA82';
  async function rpc(name, body) {
    const tok = G.__dprToken ? await G.__dprToken() : KEY;
    const r = await fetch(SB + '/rest/v1/rpc/' + name, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    const j = await r.json(); if (!r.ok) throw new Error(j && j.message || ('Supabase ' + r.status)); return j;
  }
  const NEED = ['รายการสินค้า', 'รับเข้า', 'จ่ายออก', 'ปรับปรุงสินค้า', 'ประวัติแก้ไขสินค้า', 'แผนก'];
  const OPT = ['สรุปประวัติปีเก่า', '__props'];   // มีหรือไม่มีก็ได้
  const RM_ID = '1Ff-OoWIqAGmMclxFlUaeMoDUG4De0KsLjwiJmhaBlGs', RM_MAIN_GID = 2066493822;
  let cache = null, cacheAt = 0, codeP = null, names = null, rmCache = null, rmAt = 0;
  async function loadRm() {   // ไฟล์ Load RM_PSF (สำเนาชื่อขึ้นต้น "RM:") — โหลดเฉพาะตอนเรียกรายงาน RM
    if (rmCache && Date.now() - rmAt < 60000) return rmCache;
    const st = await rpc('stk_status');
    const rn = st.map(s => s.sheet).filter(n => n.indexOf('RM:') === 0);
    if (rn.indexOf('RM:#main') < 0) throw new Error('สำเนา RM ยังไม่พร้อม');
    rmCache = await rpc('stk_sheets', { p_names: rn }); rmAt = Date.now(); return rmCache;
  }
  async function load() {
    if (cache && Date.now() - cacheAt < 60000) return cache;
    const [rows, st] = await Promise.all([rpc('stk_sheets', { p_names: NEED.concat(OPT) }), rpc('stk_status')]);
    for (const n of NEED) if (!rows[n] || !rows[n].length || !Array.isArray(rows[n][0].a)) throw new Error('สำเนา ' + n + ' ยังไม่พร้อม');
    names = st.map(s => s.sheet).filter(n => n !== '__props' && n.indexOf('RM:') !== 0); cache = rows; cacheAt = Date.now(); codeP = null; return cache;
  }
  function fakeSS(data, rm) {
    function sheet(n) {
      const key = rm ? (n === '#main' ? 'RM:#main' : 'RM:' + n) : n;
      const rows = data[key]; if (!rows) return null;
      const disp = () => rows.map(r => r.a.slice());
      return {
        getName: () => (rm && n === '#main') ? 'Load RM_PSF' : n,
        getSheetId: () => (rm && n === '#main') ? RM_MAIN_GID : 0,
        getDataRange: () => ({ getDisplayValues: disp, getValues: disp }),
        getLastRow: () => rows.length, getLastColumn: () => (rows[0] ? rows[0].a.length : 0),
        getRange: (r1, c1, nr, nc) => ({
          getValues: () => rows.slice(r1 - 1, r1 - 1 + nr).map(r => (c1 === 2 && nc === 1 && r.q !== undefined) ? [r.q] : r.a.slice(c1 - 1, c1 - 1 + nc)),
          getDisplayValues: () => rows.slice(r1 - 1, r1 - 1 + nr).map(r => r.a.slice(c1 - 1, c1 - 1 + nc))
        })
      };
    }
    if (rm) return { getSheetByName: n => (n === '#main' ? null : sheet(n)),
      getSheets: () => Object.keys(data).filter(k => k.indexOf('RM:') === 0).map(k => sheet(k === 'RM:#main' ? '#main' : k.slice(3))),
      insertSheet: () => { throw new Error('อ่านอย่างเดียว'); } };
    return { getSheetByName: sheet, getSheets: () => (names || Object.keys(data)).map(n => ({ getName: () => n })),
      insertSheet: () => { throw new Error('อ่านอย่างเดียว'); } };
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  const Utilities = { DigestAlgorithm: { MD5: 'MD5' }, Charset: { UTF_8: 'UTF_8' },
    computeDigest: (a, s) => { let h = 0; s = String(s); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return [h]; },
    base64Encode: b => String(b), base64EncodeWebSafe: b => String(b),
    formatDate: (d, tz, f) => f.replace(/yyyy|MM|dd|HH|mm|ss|M|d/g, t => ({ yyyy: d.getFullYear(), MM: pad(d.getMonth() + 1), dd: pad(d.getDate()), HH: pad(d.getHours()), mm: pad(d.getMinutes()), ss: pad(d.getSeconds()), M: d.getMonth() + 1, d: d.getDate() }[t])) };
  async function engine() {
    if (!codeP) codeP = rpc('app_code_get', { p_k: 'stock_read_v3' }).then(src => {
      if (!src) throw new Error('ไม่มีโค้ดอ่าน');
      const box = { ss: null, rm: null };
      const SpreadsheetApp = { openById: id => (id === RM_ID ? box.rm : box.ss) };
      const PropertiesService = { getScriptProperties: () => ({ getProperty: k => {
        const p = (cache && cache['__props']) || []; const r = p.find(x => x.a && x.a[0] === k); return r ? (r.a[1] || null) : null; } }) };
      const LockService = { getScriptLock: () => ({ tryLock: () => true, waitLock: () => {}, releaseLock: () => {} }) };
      const Session = { getActiveUser: () => ({ getEmail: () => '' }), getScriptTimeZone: () => 'Asia/Bangkok' };
      const CacheService = { getScriptCache: () => ({ get: () => null, put: () => {} }) };
      const fns = new Function('SpreadsheetApp', 'Utilities', 'PropertiesService', 'CacheService', 'LockService', 'Session',
        src + '\nreturn { getRecentActivity, getWithdrawHistory, getAdjustHistory, getItemHistory, getUsageReport, getHomeBundle: getHomeBundle_, getInventory, ' +
        'getRmLoadDashboard, getRmLoadList, getRmLoadMeta, getRmStockSummary, getRmArchiveStatus, getRmMonthlyComparison, getRmLoadPct, getRmStdRatio };')(SpreadsheetApp, Utilities, PropertiesService, CacheService, LockService, Session);
      return { box, fns };
    }).catch(e => { codeP = null; throw e; });
    return codeP;
  }
  const API = {};
  const RM_FNS = ['getRmLoadDashboard', 'getRmLoadList', 'getRmLoadMeta', 'getRmStockSummary', 'getRmArchiveStatus', 'getRmMonthlyComparison', 'getRmLoadPct', 'getRmStdRatio'];
  ['getRecentActivity', 'getWithdrawHistory', 'getAdjustHistory', 'getItemHistory', 'getUsageReport', 'getHomeBundle', 'getInventory'].concat(RM_FNS).forEach(fn => {
    API[fn] = async function () {
      const data = await load(); const eng = await engine();
      eng.box.ss = fakeSS(data);
      if (RM_FNS.indexOf(fn) >= 0) eng.box.rm = fakeSS(await loadRm(), true);
      return JSON.parse(JSON.stringify(eng.fns[fn].apply(null, arguments)));
    };
  });
  /* เปิดใช้จริงเฉพาะคำสั่งที่ตรวจแล้วว่าผลตรงของเดิม · ตัวใหม่ทดสอบได้ด้วย localStorage stk_r2_test = 1 */
  const VERIFIED = ['getRecentActivity', 'getWithdrawHistory', 'getAdjustHistory', 'getItemHistory', 'getUsageReport', 'getHomeBundle', 'getInventory',
    // RM (7/12/2026 เทียบแล้วตรง Apps Script ทุกตัว)
    'getRmLoadMeta', 'getRmStockSummary', 'getRmArchiveStatus', 'getRmLoadList', 'getRmLoadDashboard', 'getRmMonthlyComparison', 'getRmStdRatio', 'getRmLoadPct'];
  let test = false; try { test = localStorage.getItem('stk_r2_test') === '1'; } catch (e) {}
  G.__STK_R2_ALL = API;
  G.__STK_R2_PRELOAD = () => load().then(engine).catch(e => console.warn('STK R2 preload:', e.message));   // เริ่มโหลดสำเนาตั้งแต่ตอนเปิดหน้า
  G.__STK_R2 = test ? API : VERIFIED.reduce((o, k) => (o[k] = API[k], o), {});
})(window);
