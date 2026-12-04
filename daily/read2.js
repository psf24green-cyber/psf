/* Daily Report รอบ 2 — คำสั่งอ่านที่ย้ายมาอ่านจาก Supabase (แปลงจากโค้ดเดิมใน Code.gs ทีละบรรทัด) */
(function (G) {
  var LINES = { PSF1: 'PSF-1', PSF2: 'PSF-2', PSF3: 'PSF-3', PSF4: 'PSF-4', PSF5: 'PSF-5', PSF9: 'PSF-9 Bobbin' };
  var KEY = {}; Object.keys(LINES).forEach(function (k) { KEY[LINES[k]] = k; });
  var HOME_FIELDS = [
    ['PolymerConsumptionTons', 'PolymerAccumulatedTons', 'PercentBlueChip', 'PercentTio2', 'PercentMB', 'RMMix_Tons'],
    ['ElectricitySummaryUnit', 'ElectricitySpinningUnit'], [],
    ['TotalPCK_Bale', 'TotalPCK_Ton', 'PCKLine_Bale', 'PCKLine_Ton'],
    ['ProcessLine_LineNo', 'ProcessLine_Creel', 'ProcessLine_Can', 'ProcessLine_DoffTime', 'StandbyCan_Creel', 'StandbyCan_Can', 'StandbyCan_DoffTime',
      'Used_DE6429_Kg', 'Used_DE9785_Kg', 'Used_DE9832_Kg', 'Used_Antifoam_Kg', 'Used_SiliconeSpray_Can', 'Withdraw_DE6429_Kg', 'Withdraw_DE9785_Kg', 'Withdraw_DE9832_Kg',
      'Withdraw_Antifoam_Kg', 'Withdraw_SiliconeSpray_Can', 'PackAssembly_Pcs'],
    [], [], ['ShiftA_EngTech', 'ShiftA_Operator', 'ShiftB_EngTech', 'ShiftB_Operator', 'DayTime_EngTech', 'DayTime_Operator']];
  var H = {MAIN:["RecordID","Timestamp","Date","Line","Shift","PolymerConsumptionTons","PolymerAccumulatedTons","ElectricitySummaryUnit","ElectricitySpinningUnit","ProcessLine_LineNo","ProcessLine_Creel","ProcessLine_Can","ProcessLine_DoffTime","StandbyCan_Creel","StandbyCan_Can","StandbyCan_DoffTime","Used_DE6429_Kg","Used_DE9785_Kg","Used_DE9832_Kg","Used_Antifoam_Kg","Used_SiliconeSpray_Can","Withdraw_DE6429_Kg","Withdraw_DE9785_Kg","Withdraw_DE9832_Kg","Withdraw_Antifoam_Kg","Withdraw_SiliconeSpray_Can","PackAssembly_Pcs","PCKLine_Bale","PCKLine_Ton","TotalPCK_Bale","TotalPCK_Ton","OT_SpinningLine","OT_LineNo","ShiftA_EngTech","ShiftA_Operator","ShiftB_EngTech","ShiftB_Operator","DayTime_EngTech","DayTime_Operator","TankBefore0800","Reporter","Note","Remark","PercentBlueChip","PercentTio2","PercentMB","RMMix_Tons","ProductTons_D12","ProductTons_D10","ProductTons_D13","ProductTons_D14","NoteFiberLine","Used_SiliconeSpray_Kg","Withdraw_SiliconeSpray_Kg","OT_MonthEngTechTotal","OT_MonthOperatorTotal"],SPINNING:["RecordID","Date","Line","SetIndex","Side","Lot","LineNo","Denier","Cut","Pos","Bale","Tons","Bobbin"],BALE_TRANSFER:["RecordID","Date","Line","Side","Lot","LineNo","Denier","Cut","Pos","Bale","Tons"],WASTE:["RecordID","Date","Line","Group","GroupLineNo","SolidWaste","FreeFall","SpunYarn","SpunTow","UndrawWaste","DrawWaste"],RM:["RecordID","Date","Line","Material","InputType","InputValue","LoadPercent","WithdrawTonsEst"],RM_MIX:["RecordID","Date","Line","Material","Ratio","ActualRatioPercent","Tons"],BOBBIN:["RecordID","Date","Line","Type","Grade","WithdrawKg","ProducedKg","BaleKg","ReceivedKg","Denier"],PCK:["RecordID","Date","Line","PCKLine","Lot","TotalBale","Weight"],STANDBY:["RecordID","Date","Line","Creel","Can","DoffTime"],PROCLINE:["RecordID","Date","Line","LineNo","Creel","Can","DoffTime"],PCK_LINE_SUMMARY:["RecordID","Date","Line","PCKLine","Bale","Ton"],PRODSUM:["RecordID","Date","Line","Denier","Tons"],ISSUE:["RecordID","Date","Line","IssueGroup","IssueImpact"],WASTE_TONS:["RecordID","Date","Line","WasteSetupTons","WasteDrainPolymerSolidTons"]};
  var pad = function (n) { return n < 10 ? '0' + n : '' + n; };
  /* เหมือน cleanValue_: วันที่ → yyyy-MM-dd, เวลาอย่างเดียว (1899-12-30) → HH:mm */
  function clean(v) {
    if (typeof v !== 'string') return v;
    var m = /^1899-12-30T(\d\d:\d\d)/.exec(v); if (m) return m[1];
    if (/^\d{4}-\d{2}-\d{2}T/.test(v)) return v.slice(0, 10);
    return v;
  }
  function day(v) { if (v === undefined || v === null || v === '') return ''; return String(v).slice(0, 10); }
  function dmyhm(v) { if (!v) return ''; var d = new Date(v); if (isNaN(d)) return ''; return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  var filled = function (v) { return v !== '' && v !== null && v !== undefined; };

  function make(rpc) {
    var sheet = function (s, f, t) { return rpc('dpr_sheet', { p_sheet: s, p_from: f || null, p_to: t || null }); };
    var ids = function (s) { return rpc('dpr_ids', { p_sheet: s }); };
    return {
      getRecordFull: function (lineKey, recordId) {
        if (!LINES[lineKey]) return Promise.resolve({ error: 'ไม่พบไลน์การผลิตนี้: ' + lineKey });
        return rpc('dpr_rec', { p_id: String(recordId || '') }).then(function (S) {
          var objs = function (tab, h) { return (S[tab] || []).map(function (r) { var o = {}; h.forEach(function (k) { var v = r[k]; o[k] = clean(v === undefined || v === null ? '' : v); }); return o; }); };
          var m = objs('Data_Main', H.MAIN);
          if (!m.length) return { error: 'ไม่พบข้อมูลนี้ อาจถูกลบไปแล้ว (RecordID: ' + recordId + ')' };
          var raw = S.Data_Main[0], main = m[0];
          return rpc('dpr_sheet', { p_sheet: 'Data_Main_Elec' }).then(function (el) {
            el.forEach(function (e) { if (e.RecordID === recordId) { if (e.ElectricitySummaryUnit !== undefined) main.ElectricitySummaryUnit = e.ElectricitySummaryUnit; if (e.ElectricitySpinningUnit !== undefined) main.ElectricitySpinningUnit = e.ElectricitySpinningUnit; } });
            main._tsMs = raw.Timestamp ? (new Date(raw.Timestamp).getTime() || 0) : 0;
            return { main: main, spinning: objs('Data_Spinning', H.SPINNING), baleTransfer: objs('Data_BaleTransfer', H.BALE_TRANSFER), waste: objs('Data_Waste', H.WASTE),
              rm: objs('Data_RM', H.RM), bobbin: objs('Data_Bobbin', H.BOBBIN), pck: objs('Data_PCK', H.PCK), rmMix: objs('Data_RMMix', H.RM_MIX),
              standbyCan: objs('Data_StandbyCan', H.STANDBY), processLines: objs('Data_ProcessLine', H.PROCLINE),
              pckLineSummary: objs('Data_PckLineSummary', H.PCK_LINE_SUMMARY), productSummary: objs('Data_ProductSummary', H.PRODSUM),
              issue: objs('Data_DailyIssue', H.ISSUE)[0] || null, wasteTons: objs('Data_WasteTons', H.WASTE_TONS)[0] || null };
          });
        });
      },
      getFrHistory: function (lineKey, dateFrom, dateTo) {
        var label = lineKey ? LINES[lineKey] : null;
        return rpc('dpr_sheet_all', { p_sheet: 'Data_FR_Extra' }).then(function (rows) {
          var out = [];
          rows.forEach(function (r) {
            var d = String(clean(r.Date === undefined ? '' : r.Date));
            if (dateFrom && d < dateFrom) return; if (dateTo && d > dateTo) return;
            if (label && r.Line !== label) return;
            var p = String(r.RecordID === undefined ? '' : r.RecordID).split('_');
            out.push({ date: d, line: r.Line === undefined ? '' : r.Line, lineKey: p.length >= 2 ? p[1] : '', reporter: r.Reporter || '' });
          });
          out.sort(function (a, b) { return a.date < b.date ? 1 : (a.date > b.date ? -1 : 0); });
          return out;
        });
      },
      getKnownReporters: function () {
        return Promise.all(['Data_Main', 'Data_PCKCount', 'Data_Energy', 'Data_FR_Extra'].map(function (s) { return rpc('dpr_sheet_all', { p_sheet: s }); })).then(function (res) {
          var n = {}; res.forEach(function (rows) { rows.forEach(function (r) { var v = String(r.Reporter || '').trim(); if (v) n[v] = true; }); });
          return Object.keys(n).sort();
        });
      },
      getRecordsForDate: function (lineKey, date) {
        if (!LINES[lineKey]) return Promise.reject(new Error('ไม่พบไลน์การผลิตนี้: ' + lineKey));
        var d0 = day(date);
        return sheet('Data_Main', d0, d0).then(function (rows) {
          return rows.filter(function (r) { return r.Line === LINES[lineKey] && day(r.Date) === d0; })
            .map(function (r) { return { recordId: r.RecordID, shift: r.Shift === undefined ? '' : r.Shift, timestamp: dmyhm(r.Timestamp), tsMs: r.Timestamp ? new Date(r.Timestamp).getTime() || 0 : 0 }; });
        });
      },
      getMonthActivityDays: function (type, month, lineKey) {
        if (!month) return Promise.reject(new Error('กรุณาระบุเดือน'));
        var spec = { pck: ['Data_PCKCount', null], dailyform: ['Data_Main', 'Line'], fr: ['Data_FR_Extra', 'Line'] }[type];
        if (!spec) return null;   // energy → ใช้ของเดิม
        if (type !== 'pck' && !lineKey) return Promise.reject(new Error('กรุณาเลือกไลน์'));
        var label = lineKey ? LINES[lineKey] : null;
        return sheet(spec[0], month + '-01', month + '-31').then(function (rows) {
          var counts = {};
          rows.forEach(function (r) {
            var d = String(clean(r.Date === undefined ? '' : r.Date));
            if (d.slice(0, 7) !== month) return;
            if (label && spec[1] && r[spec[1]] !== label) return;
            counts[d] = (counts[d] || 0) + 1;
          });
          var t = new Date(), today = t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate());
          return Object.keys(counts).map(function (d) { return { date: d, count: counts[d], isToday: d === today }; })
            .sort(function (a, b) { return a.date < b.date ? 1 : (a.date > b.date ? -1 : 0); });
        });
      },
      getPckHistory: function (lineKey, dateFrom, dateTo) {
        var label = lineKey ? LINES[lineKey] : null;
        return Promise.all([rpc('dpr_sheet_all', { p_sheet: 'Data_PCK' }), rpc('pck_report', { p_from: dateFrom || null, p_to: dateTo || null })]).then(function (res) {
          var out = [];
          res[0].forEach(function (o) {
            var d = String(clean(o.Date === undefined ? '' : o.Date));
            if (dateFrom && d < dateFrom) return; if (dateTo && d > dateTo) return;
            if (label && o.Line !== label) return;
            out.push({ date: d, line: o.Line, pckLine: o.PCKLine, lot: o.Lot, totalBale: o.TotalBale, weight: o.Weight, source: 'PCK Line A–E' });
          });
          res[1].rows.forEach(function (o) { out.push({ date: o.date, line: '-', pckLine: o.pckLine, lot: o.lot, totalBale: o.totalBale, weight: o.weight, source: 'นับ PCK' }); });
          out.sort(function (a, b) { return a.date < b.date ? 1 : (a.date > b.date ? -1 : 0); });
          return out;
        });
      },
      getHistoryRows: function (lineKey, dateFrom, dateTo, includeArchive) {
        if (includeArchive) return null;   // ไฟล์ archive → ใช้ของเดิม
        if (lineKey && !LINES[lineKey]) return Promise.reject(new Error('ไม่พบไลน์การผลิตนี้: ' + lineKey));
        var names = ['Data_BaleTransfer', 'Data_Waste', 'Data_RM', 'Data_RMMix', 'Data_Bobbin', 'Data_PCK', 'Data_PckLineSummary', 'Data_StandbyCan', 'Data_ProcessLine', 'Data_FR_Material'];
        return Promise.all([sheet('Data_Main', dateFrom, dateTo), rpc('dpr_sheet', { p_sheet: 'Data_ProductSummary' }), rpc('dpr_sheet', { p_sheet: 'Data_Main_Elec' })].concat(names.map(ids))).then(function (res) {
          var main = res[0], prod = res[1], S = {}, elec = {};
          res[2].forEach(function (e) { elec[e.RecordID] = e; });
          main.forEach(function (r) { var e = elec[r.RecordID] || {}; r.ElectricitySummaryUnit = e.ElectricitySummaryUnit; r.ElectricitySpinningUnit = e.ElectricitySpinningUnit; });  /* ค่าไฟจาก PSF Energy (เหมือน elecLiveApplyRows_) */
          names.forEach(function (n, i) { S[n] = res[i + 3]; });
          var prodTons = {}; prod.forEach(function (r) { prodTons[r.RecordID] = (prodTons[r.RecordID] || 0) + (Number(r.Tons) || 0); });
          var out = [];
          main.forEach(function (r) {
            var key = KEY[r.Line]; if (!key) return;
            if (lineKey && key !== lineKey) return;
            var date = day(r.Date); if (!date) return;
            if (dateFrom && date < dateFrom) return; if (dateTo && date > dateTo) return;
            var id = r.RecordID;
            var has = function (i) { return HOME_FIELDS[i].some(function (n) { return filled(r[n]); }); };
            var sec = [(has(0) || S.Data_RM[id] || S.Data_RMMix[id] || S.Data_Bobbin[id]) ? 1 : 0, has(1) ? 1 : 0, S.Data_BaleTransfer[id] ? 1 : 0,
              (has(3) || S.Data_PCK[id] || S.Data_PckLineSummary[id]) ? 1 : 0, (has(4) || S.Data_StandbyCan[id] || S.Data_ProcessLine[id]) ? 1 : 0,
              S.Data_FR_Material['FRX_' + key + '_' + date] ? 1 : 0, S.Data_Waste[id] ? 1 : 0, has(7) ? 1 : 0];
            var p = r.PolymerConsumptionTons;
            out.push({ recordId: id, lineKey: key, label: r.Line, date: date, reporter: r.Reporter || '',
              polymer: (filled(p) && !isNaN(Number(p))) ? Number(p) : null, prod: prodTons[id] > 0 ? prodTons[id] : null, sections: sec, savedAt: dmyhm(r.Timestamp) });
          });
          out.sort(function (a, b) { return a.date < b.date ? 1 : (a.date > b.date ? -1 : (a.label < b.label ? -1 : 1)); });
          return out;
        });
      }
    };
  }
  G.DPR_READ2 = make;
})(typeof window !== 'undefined' ? window : this);
