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

  function make(rpc, bridge) {
    var sheet = function (s, f, t) { return rpc('dpr_sheet', { p_sheet: s, p_from: f || null, p_to: t || null }); };
    var ids = function (s) { return rpc('dpr_ids', { p_sheet: s }); };

    var EL = ['PSF1', 'PSF2', 'PSF3', 'PSF4', 'PSF5', 'PSF9'];
    var MEDIUMS = [["FreshWater","FRESH WATER","M3/d"],["SoftWater","SOFT WATER","M3/d"],["DeminWater","DEMIN WATER","M3/d"],["CoolingWater","COOLING WATER","M3/d"],["ChilledWater","CHILLED WATER","M3/d"],["CompressedAir1","COMPRESSED AIR (1)","Nm3/d"],["CompressedAir2","COMPRESSED AIR (2)","Nm3/d"],["InstrumentAir","INSTRUMENT AIR","Nm3/d"],["Nitrogen","NITROGEN","Nm3/d"],["SteamFuelOil","STEAM (FUEL OIL)","Ton/d"],["SteamGas","STEAM (GAS)","Ton/d"],["FuelOil","FUEL OIL","lt/d"],["LngGas","LNG GAS","kg/d"],["WasteWater","WASTE WATER","M3/d"]];
    var r2 = function (n) { return Math.round((n + Number.EPSILON) * 100) / 100; };
    var eDay = function (v) { if (!v) return ''; var d = new Date(v); if (isNaN(d)) return ''; return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
    var energyAll = function () { return Promise.all(['Data_Energy_Live', 'Data_EnergyRatio_Live', 'Data_EnergyAlloc_Live'].map(function (s) { return rpc('dpr_sheet_all', { p_sheet: s }); })).then(function (x) { return { e: x[0], r: x[1], a: x[2] }; }); };
    var allocOf = function (A) { var out = {}; A.forEach(function (r) { var rec = out[r.RecordID] = out[r.RecordID] || {}, o = { head: {}, tail: {} }; EL.forEach(function (k) { o.head[k] = Number(r['Head_' + k] === undefined ? '' : r['Head_' + k]) || 0; o.tail[k] = Number(r['Tail_' + k] === undefined ? '' : r['Tail_' + k]) || 0; }); rec[r.MediumKey] = o; }); return out; };
    var shares = function (al, mk, ra) { var a = al && al[mk], out = {}; if (a) { var t = 0; EL.forEach(function (k) { t += (a.head[k] || 0) + (a.tail[k] || 0); }); if (t > 0) { EL.forEach(function (k) { out[k] = ((a.head[k] || 0) + (a.tail[k] || 0)) / t; }); return out; } } EL.forEach(function (k) { out[k] = ((ra && Number(ra[k])) || 0) / 100; }); return out; };
    var monthData = function (E, ym) {
      var r = {}, t = {}, a = {}, al = allocOf(E.a);
      E.r.forEach(function (row) { var d = eDay(row.Date); if (!d || d.slice(0, 7) !== ym) return; var o = {}; EL.forEach(function (k) { o[k] = parseFloat(row['Ratio_' + k]) || 0; }); r[d] = o; });
      E.e.forEach(function (row) { var d = eDay(row.Date); if (!d || d.slice(0, 7) !== ym) return; t[d] = t[d] || {}; t[d][row.MediumKey] = parseFloat(row.TODAY) || 0; });
      Object.keys(t).forEach(function (d) { if (al['ENERGY_' + d]) a[d] = al['ENERGY_' + d]; });
      return { r: r, t: t, a: a };
    };

    var ymd = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
    var reportData = function (params) {
      var dF = params.dateFrom || null, dT = params.dateTo || null;
      var inR = function (d) { if (!d) return false; var s = ymd(d); if (dF && s < dF) return false; if (dT && s > dT) return false; return true; };
      var keys = (params.lineKeys && params.lineKeys.length) ? params.lineKeys : Object.keys(LINES);
      return Promise.all([sheet('Data_Main', dF, dT), rpc('dpr_sheet_all', { p_sheet: 'Data_Spinning' }), rpc('dpr_sheet_all', { p_sheet: 'Data_Waste' })]).then(function (res) {
        var main = res[0], spin = res[1], waste = res[2], result = { lines: [], byDate: {}, raw: [] };
        var WT = ['SolidWaste', 'FreeFall', 'SpunYarn', 'SpunTow', 'UndrawWaste', 'DrawWaste'];
        keys.forEach(function (key) {
          if (!LINES[key]) return;
          var rc = 0, pt = 0, byRec = {};
          main.forEach(function (r) {
            if (r.Line !== LINES[key]) return;
            var d = r.Date ? new Date(r.Date) : null;
            if (d && !isNaN(d) && inR(d)) { rc++; pt += Number(r.PolymerConsumptionTons === undefined ? '' : r.PolymerConsumptionTons) || 0; byRec[r.RecordID] = d;
              var k = ymd(d); result.byDate[k] = result.byDate[k] || {}; result.byDate[k][key] = result.byDate[k][key] || { productionTons: 0, wasteKg: 0 }; }
          });
          var prod = 0;
          spin.forEach(function (r) { var d = byRec[r.RecordID]; if (!d) return; var t = Number(r.Tons === undefined ? '' : r.Tons) || 0; prod += t;
            var k = ymd(d); result.byDate[k] = result.byDate[k] || {}; result.byDate[k][key] = result.byDate[k][key] || { productionTons: 0, wasteKg: 0 }; result.byDate[k][key].productionTons += t; });
          var wt = 0;
          waste.forEach(function (r) { var d = byRec[r.RecordID]; if (!d) return; var kg = 0; WT.forEach(function (h) { kg += Number(r[h] === undefined ? '' : r[h]) || 0; }); wt += kg;
            var k = ymd(d); result.byDate[k] = result.byDate[k] || {}; result.byDate[k][key] = result.byDate[k][key] || { productionTons: 0, wasteKg: 0 }; result.byDate[k][key].wasteKg += kg; });
          result.lines.push({ key: key, label: LINES[key], records: rc, polymerTons: r2(pt), productionTons: r2(prod), wasteKg: r2(wt) });
        });
        return result;
      });
    };
    var otTotal = function (lineKey, dateStr) {
      if (!LINES[lineKey] || !dateStr) return Promise.resolve({ engTech: 0, operator: 0 });
      var m = /^\d{4}-\d{2}/.test(String(dateStr)) ? String(dateStr).slice(0, 7) : null;
      return sheet('Data_Main', m ? m + '-01' : null, m ? m + '-31' : null).then(function (rows) {
        var tg = new Date(dateStr), ty = tg.getFullYear(), tm = tg.getMonth(), e = 0, o = 0, n = function (r, k) { return Number(r[k] === undefined ? '' : r[k]) || 0; };
        rows.forEach(function (r) {
          if (r.Line !== LINES[lineKey]) return; var d = new Date(r.Date); if (isNaN(d.getTime())) return;
          if (d.getFullYear() !== ty || d.getMonth() !== tm) return;
          e += n(r, 'ShiftA_EngTech') + n(r, 'ShiftB_EngTech') + n(r, 'DayTime_EngTech'); o += n(r, 'ShiftA_Operator') + n(r, 'ShiftB_Operator') + n(r, 'DayTime_Operator');
        });
        return { engTech: r2(e), operator: r2(o) };
      });
    };

    var FRH = { CONFIG: ["Line","Target_FLTotal_First","Target_FLTotal_Final","Target_AGrade_First","Target_AGrade_Final","Target_NonAGrade_First","Target_NonAGrade_Final","Target_Waste_First","Target_Waste_Final","Target_FibreProd_First","Target_FibreProd_Final","Cal_1_2den_LineA","Cal_1_2den_LineB","Cal_1_2den_FL1","Cal_1_2den_FL2","Cal_1_4den_LineA","Cal_1_4den_LineB","Cal_1_4den_FL1","Cal_1_4den_FL2","Cal_1_0den_LineA","Cal_1_0den_LineB","Cal_1_0den_FL1","Cal_1_0den_FL2","WIP_MonthStart_Spinning","Throughput_1_2den","Throughput_1_4den","Throughput_1_0den","WIP_Position","ProductGroups","FiberLines","Cal_Spinning_Line"],
      EXTRA: ["RecordID","Date","Line","Reporter","Timestamp","Req_Oakite","Cons_Oakite","Req_NaOH","Cons_NaOH","Req_Gasket","Cons_Gasket","Req_Seasand","Cons_Seasand","Req_MetalSand","Cons_MetalSand","Req_Filter","Cons_Filter","Req_BaleCover","Cons_BaleCover","Req_SteelWire","Cons_SteelWire","Req_Strap16","Cons_Strap16","Req_Strap19","Cons_Strap19","Req_LabelPaper","Cons_LabelPaper","WIP_InPipeLine_Ton","WIP_TowCanTraverse_Bale","WIP_TowCanTraverse_Ton","PT_A1_Bales","PT_A1_Ton","PT_B_Bales","PT_B_Ton","PT_C_Bales","PT_C_Ton","PT_D_Bales","PT_D_Ton","MP_Manager_Plan","MP_Manager_Present","MP_AsstManager_Plan","MP_AsstManager_Present","MP_Day_LT_Plan","MP_Day_LT_Present","MP_Day_LT_Holiday","MP_Day_LT_Leave","MP_Day_LT_OT_Hr","MP_Day_LT_OT_Baht","MP_Day_Op_Plan","MP_Day_Op_Present","MP_Day_Op_Holiday","MP_Day_Op_Leave","MP_Day_Op_OT_Hr","MP_Day_Op_OT_Baht","MP_TeamA_LT_Plan","MP_TeamA_LT_Present","MP_TeamA_LT_Holiday","MP_TeamA_LT_Leave","MP_TeamA_LT_OT_Hr","MP_TeamA_LT_OT_Baht","MP_TeamA_Op_Plan","MP_TeamA_Op_Present","MP_TeamA_Op_Holiday","MP_TeamA_Op_Leave","MP_TeamA_Op_OT_Hr","MP_TeamA_Op_OT_Baht","MP_TeamB_LT_Plan","MP_TeamB_LT_Present","MP_TeamB_LT_Holiday","MP_TeamB_LT_Leave","MP_TeamB_LT_OT_Hr","MP_TeamB_LT_OT_Baht","MP_TeamB_Op_Plan","MP_TeamB_Op_Present","MP_TeamB_Op_Holiday","MP_TeamB_Op_Leave","MP_TeamB_Op_OT_Hr","MP_TeamB_Op_OT_Baht"],
      MATERIAL: ["RecordID","Date","Line","MaterialName","Unit","Requisition","Consumption","Adjustment","Group"],
      WIP_FL2: ["RecordID","Date","Line","FiberLine","ProcessedCan_Bale","ProcessedCan_Ton","TowInDryer_Ton","StandbyCan_Bale","StandbyCan_Ton","NonTransferBale_Bale","NonTransferBale_Ton"] };
    var frRows = function (sheetName, hdr, lineKey, date) {
      return rpc('dpr_rec', { p_id: 'FRX_' + lineKey + '_' + date }).then(function (S) {
        return (S[sheetName] || []).map(function (r) { var o = {}; hdr.forEach(function (h) { var v = r[h]; o[h] = clean(v === undefined || v === null ? '' : v); }); return o; });
      });
    };
    var this_ = {
      /* ===== หน้า PSF Daily Report ===== */
      getFullReportLineOptions: function () { return Promise.resolve(['PSF1', 'PSF3', 'PSF2', 'PSF4', 'PSF5', 'PSF9'].map(function (k) { return { key: k, label: LINES[k] || k }; })); },

      getFrMaterialNamesForDay1: function (lineKey, date) {
        return frRows('Data_FR_Material', FRH.MATERIAL, lineKey, String(date).slice(0, 8) + '01').then(function (rows) { return rows.map(function (r) { return { name: r.MaterialName, unit: r.Unit }; }); });
      },
      getFrMaterialNamesForPrevMonth: function (lineKey, date) {
        if (!LINES[lineKey]) return null;
        var d = new Date(date + 'T00:00:00'); d.setDate(0); var pm = d.getFullYear() + '-' + pad(d.getMonth() + 1);
        return rpc('dpr_sheet_all', { p_sheet: 'Data_FR_Material' }).then(function (rows) { var seen = {}, out = [];
          rows.forEach(function (r) { if (r.Line !== LINES[lineKey]) return; if (String(clean(r.Date === undefined ? '' : r.Date)).slice(0, 7) !== pm) return;
            var n = r.MaterialName; if (!n || seen[n]) return; seen[n] = true; out.push({ name: n, unit: r.Unit === undefined ? '' : r.Unit }); });
          return out; });
      },
      getFrMaterialCategoryMap: function (lineKey, month) {
        if (!LINES[lineKey]) return null;
        return rpc('dpr_sheet_all', { p_sheet: 'Data_FR_MaterialMonthStart' }).then(function (rows) {
          var v = function (r, k) { var x = r[k]; return x === undefined || x === null ? '' : x; }, mo = function (r) { var m = String(v(r, 'Month')).trim(); return /^\d{4}-\d{2}-\d{2}/.test(m) ? m.slice(0, 7) : m; };
          var out = {}, cur = {}, label = LINES[lineKey];
          rows.forEach(function (r) { if (String(v(r, 'Line')).trim() === label && mo(r) === String(month).trim()) { var nm = String(v(r, 'MaterialName')).trim(); out[nm] = String(v(r, 'Category')).trim() === 'RM' ? 'RM' : ''; cur[nm] = true; } });
          var p = String(month).split('-'), y = Number(p[0]), m = Number(p[1]);
          if (y && m) { var pm = (m === 1 ? y - 1 : y) + '-' + pad(m === 1 ? 12 : m - 1);
            rows.forEach(function (r) { var nm = String(v(r, 'MaterialName')).trim(); if (String(v(r, 'Line')).trim() === label && mo(r) === pm && !cur[nm]) out[nm] = String(v(r, 'Category')).trim() === 'RM' ? 'RM' : ''; }); }
          return out; });
      },
      getFrProcLineNos: function (lineKey, date) {
        if (!LINES[lineKey] || !date) return Promise.resolve([]);
        var out = [], idx = {};
        var add = function (no, can) { var nos = String(no == null ? '' : no).split('/'), cans = String(can == null ? '' : can).split('/');
          nos.forEach(function (x, i) { x = x.trim(); if (!x) return; var n = Number(String(cans.length === nos.length ? cans[i] : (nos.length === 1 ? can : '')).trim());
            if (idx[x] === undefined) { idx[x] = out.length; out.push({ no: x, can: '' }); }
            if (isFinite(n) && String(cans[i] == null ? '' : cans[i]).trim() !== '') out[idx[x]].can = (Number(out[idx[x]].can) || 0) + n; }); };
        return this_.getRecordsForDate(lineKey, date).then(function (recs) {
          return Promise.all(recs.map(function (r) { return this_.getRecordFull(lineKey, r.recordId); })).then(function (fulls) {
            fulls.forEach(function (f) { if (f.error) return; var pl = f.processLines || []; if (pl.length) pl.forEach(function (p) { add(p.LineNo, p.Can); }); else if (f.main) add(f.main.ProcessLine_LineNo, f.main.ProcessLine_Can); });
            return out; });
        });
      },
      getFullReportConfig: function (lineKey) {
        return rpc('dpr_sheet_all', { p_sheet: 'Data_FR_Config' }).then(function (rows) {
          var r = rows.filter(function (x) { return x.Line === lineKey; })[0]; if (!r) return Promise.reject(new Error('no config'));   /* ไม่มีแถว → ใช้ค่าเริ่มต้นของเดิม */
          var o = {}; FRH.CONFIG.forEach(function (h) { o[h] = r[h] === undefined ? '' : r[h]; }); return o;
        });
      },
      getFullReportExtra: function (lineKey, date) {
        var id = 'FRX_' + lineKey + '_' + date;
        return rpc('dpr_rec', { p_id: id }).then(function (S) {
          var rows = S.Data_FR_Extra || []; if (!rows.length) return null;
          var raw = rows[rows.length - 1], src = rows[0], o = {};
          FRH.EXTRA.forEach(function (h) { var v = src[h]; o[h] = clean(v === undefined || v === null ? '' : v); });
          o._tsMs = raw.Timestamp ? (new Date(raw.Timestamp).getTime() || 0) : 0;
          if (o._tsMs || o.Timestamp) { var d = o._tsMs ? new Date(o._tsMs) : new Date(o.Timestamp); o.TimestampDisplay = isNaN(d) ? '' : pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
          return o;
        });
      },
      getFullReportMaterials: function (lineKey, date) {
        return frRows('Data_FR_Material', FRH.MATERIAL, lineKey, date).then(function (rows) { return rows.map(function (r) { return { name: r.MaterialName, unit: r.Unit, requisition: r.Requisition, consumption: r.Consumption, adjustment: r.Adjustment, group: r.Group || '' }; }); });
      },
      getFrWipFL2Lines: function (lineKey, date) {
        return frRows('Data_FR_WipFL2Lines', FRH.WIP_FL2, lineKey, date).then(function (rows) { return rows.map(function (r) {
          return { fiberLine: r.FiberLine, processedCanBale: r.ProcessedCan_Bale, processedCanTon: r.ProcessedCan_Ton, towInDryerTon: r.TowInDryer_Ton, standbyCanBale: r.StandbyCan_Bale, standbyCanTon: r.StandbyCan_Ton, nonTransferBaleBale: r.NonTransferBale_Bale, nonTransferBaleTon: r.NonTransferBale_Ton }; }); });
      },
      getFrThroughputExtra: function (lineKey) {
        if (!LINES[lineKey]) return null;
        return rpc('dpr_sheet_all', { p_sheet: 'Data_FR_ThroughputExtra' }).then(function (rows) { var out = [];
          rows.forEach(function (r) { if (r.Line === LINES[lineKey]) out.push({ name: r.Name === undefined ? '' : r.Name, refBase: r.RefBase === undefined ? '' : r.RefBase, value: Number(r.Value === undefined ? '' : r.Value) || 0 }); }); return out; });
      },
      getFrWipMonthStartLines: function (lineKey) {
        if (!LINES[lineKey]) return null;
        return rpc('dpr_sheet_all', { p_sheet: 'Data_FR_WipMonthStartLines' }).then(function (rows) { var out = {};
          rows.forEach(function (r) { if (r.Line === LINES[lineKey]) out[r.FiberLineName === undefined ? '' : r.FiberLineName] = Number(r.Value === undefined ? '' : r.Value) || 0; }); return out; });
      },
      getFrOperativeMaterialByGroup: function (lineKey, date) {
        return frRows('Data_FR_Material', FRH.MATERIAL, lineKey, date).then(function (rows) {
          var all = {}; rows.forEach(function (r) { var n = r.MaterialName, g = r.Group || ''; if (!all[n]) all[n] = {};
            all[n][g] = { requisition: Number(r.Requisition) || 0, consumption: Number(r.Consumption) || 0, adjustment: Number(r.Adjustment) || 0, unit: r.Unit }; });
          var out = {}; ['DE 6429', 'DE 9785', 'DE 9832', 'Despumol PM', 'Silicone Spray'].forEach(function (n) { out[n] = all[n] || {}; }); return out;
        });
      },
      getFrGroupProduction: function (lineKey, date) {
        return rpc('dpr_sheet_all', { p_sheet: 'Data_FRGroupProduction' }).then(function (rows) { var out = {}, label = LINES[lineKey] || null;
          rows.forEach(function (r) { if (r.Line !== label) return; if (String(r.Date === undefined ? '' : r.Date).trim().slice(0, 10) !== date) return; out[r.Group === undefined ? '' : r.Group] = Number(r.Tons === undefined ? '' : r.Tons) || 0; }); return out; });
      },
      getFrMaterialMonthStart: function (lineKey, month) {
        if (!LINES[lineKey]) return null;
        return rpc('dpr_sheet_all', { p_sheet: 'Data_FR_MaterialMonthStart' }).then(function (rows) { var out = {};
          rows.forEach(function (r) { var m = String(r.Month === undefined ? '' : r.Month).trim(); if (/^\d{4}-\d{2}-\d{2}/.test(m)) m = m.slice(0, 7);
            if (String(r.Line === undefined ? '' : r.Line).trim() === LINES[lineKey] && m === String(month).trim()) out[String(r.MaterialName === undefined ? '' : r.MaterialName).trim()] = Number(r.LastInventoryMonthStart === undefined ? '' : r.LastInventoryMonthStart) || 0; });
          return out; });
      },



      /* หน้าตรวจข้อมูล: คำนวณจาก Supabase · ค่าตั้งเกณฑ์ + สุขภาพระบบ ขอจาก Apps Script (dprCheckMeta) พร้อมกัน */
      getDataCheck: function (dateFrom, dateTo, skipHealth) {
        if (!bridge) return null;
        var t0 = Date.now(), re = /^\d{4}-\d{2}-\d{2}$/;
        if (!re.test(String(dateFrom || '')) || !re.test(String(dateTo || ''))) return Promise.reject(new Error('กรุณาเลือกช่วงวันที่'));
        if (dateFrom > dateTo) { var sw = dateFrom; dateFrom = dateTo; dateTo = sw; }
        var add = function (ds, n) { var p = ds.split('-').map(Number), d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); };
        var HAS_RM = { PSF2: 1, PSF4: 1, PSF5: 1 };
        return bridge('dprCheckMeta', [!!skipHealth]).then(function (meta) {
          var cfg = meta.settings;
          var span = Math.round((new Date(dateTo + 'T00:00:00Z') - new Date(dateFrom + 'T00:00:00Z')) / 86400000) + 1;
          if (span > cfg.MAX_RANGE_DAYS) throw new Error('ช่วงวันที่ยาวเกิน ' + cfg.MAX_RANGE_DAYS + ' วัน — เลือกช่วงให้สั้นลง (ตั้งได้ที่ชีต ' + meta.settingsSheet + ')');
          return Promise.all([this_.getHistoryRows('', add(dateFrom, -14), dateTo, false), sheet('Data_Main', add(dateFrom, -15), add(dateTo, 1)), rpc('dpr_sheet', { p_sheet: 'Data_Main_Elec' }),
            rpc('dpr_sheet_all', { p_sheet: 'Data_Energy_Live' }), rpc('dpr_sheet_all', { p_sheet: 'Data_FR_Extra' })]).then(function (res) {
            var hist = res[0], el = {}, extra = {}, n = new Date(), today = ymd(n), yesterday = add(today, -1);
            res[2].forEach(function (e) { el[e.RecordID] = e; });
            res[1].forEach(function (r) { var e = el[r.RecordID], ev = e && e.ElectricitySummaryUnit !== undefined ? e.ElectricitySummaryUnit : r.ElectricitySummaryUnit;
              extra[r.RecordID] = { elec: ev === undefined ? '' : ev, mix: r.RMMix_Tons === undefined ? '' : r.RMMix_Tons, tsMs: r.Timestamp ? new Date(r.Timestamp).getTime() || 0 : 0 }; });
            var inRange = hist.filter(function (h) { return h.date >= dateFrom && h.date <= dateTo; });
            var groups = {}; inRange.forEach(function (h) { var k = h.lineKey + '|' + h.date; (groups[k] = groups[k] || []).push(h); });
            var sec = ['วัตถุดิบ', 'ไฟฟ้า', 'Bale', 'PCK', 'WIP', 'RM', 'Waste', 'OT'];
            var dups = Object.keys(groups).filter(function (k) { return groups[k].length > 1; }).map(function (k) {
              var g = groups[k];
              var recs = g.map(function (h) { var x = extra[h.recordId] || {};
                return { recordId: h.recordId, reporter: h.reporter, savedAt: h.savedAt, tsMs: x.tsMs || 0, polymer: h.polymer, prod: h.prod,
                  elec: (x.elec === '' || x.elec == null) ? null : Number(x.elec), mix: (x.mix === '' || x.mix == null) ? null : Number(x.mix),
                  sections: h.sections, filled: h.sections.map(function (v, i) { return v ? sec[i] : null; }).filter(Boolean) }; }).sort(function (a, b) { return a.tsMs - b.tsMs; });
              return { lineKey: g[0].lineKey, label: g[0].label, date: g[0].date, records: recs };
            }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
            var have = {}; inRange.forEach(function (h) { have[h.lineKey + '|' + h.date] = true; });
            var lastDay = dateTo < yesterday ? dateTo : yesterday, missing = [];
            Object.keys(LINES).forEach(function (key) { var days = []; for (var d = dateFrom; d <= lastDay; d = add(d, 1)) if (!have[key + '|' + d]) days.push(d); if (days.length) missing.push({ lineKey: key, label: LINES[key], dates: days }); });
            var odd = [], byLine = {};
            hist.forEach(function (h) { if (h.polymer === null) return; var L = byLine[h.lineKey] = byLine[h.lineKey] || {}, ts = (extra[h.recordId] || {}).tsMs || 0;
              if (!L[h.date] || ts >= L[h.date].ts) L[h.date] = { v: h.polymer, ts: ts, label: h.label, recordId: h.recordId }; });
            Object.keys(byLine).forEach(function (key) { var L = byLine[key], dates = Object.keys(L).sort();
              dates.forEach(function (d, idx) { if (d < dateFrom || d > dateTo) return;
                var prev = dates.slice(0, idx).filter(function (p) { return p >= add(d, -14); }).slice(-7).map(function (p) { return L[p].v; }).filter(function (v) { return v > 0; });
                if (prev.length < 3) return; var avg = prev.reduce(function (a, v) { return a + v; }, 0) / prev.length, pct = (L[d].v - avg) / avg * 100;
                if (Math.abs(pct) > cfg.POLYMER_DEV_PCT) odd.push({ type: 'polymer', lineKey: key, label: L[d].label, date: d, value: r2(L[d].v), ref: r2(avg), pct: r2(pct),
                  msg: 'Polymer ' + r2(L[d].v) + ' ตัน ต่างจากค่าเฉลี่ย ' + prev.length + ' วันก่อนหน้า (' + r2(avg) + ' ตัน)' }); }); });
            inRange.forEach(function (h) { var x = extra[h.recordId] || {}; if (!LINES[h.lineKey] || !HAS_RM[h.lineKey]) return;
              if (h.polymer === null || x.mix === '' || x.mix == null || isNaN(Number(x.mix))) return; var diff = Number(x.mix) - h.polymer;
              if (Math.abs(diff) > cfg.RMMIX_DIFF_TON) odd.push({ type: 'rmmix', lineKey: h.lineKey, label: h.label, date: h.date, value: r2(Number(x.mix)), ref: h.polymer, pct: null,
                msg: 'RM Mix ' + r2(Number(x.mix)) + ' ตัน ต่างจาก Polymer ' + h.polymer + ' ตัน (' + (diff > 0 ? '+' : '') + r2(diff) + ' ตัน)' }); });
            /* หมายเหตุ: ของเดิมส่วนเทียบพลังงาน (TODAY เทียบ AVR) ไม่เคยพบรายการจริง — คงผลให้ตรงของเดิมไว้ก่อน */
            odd.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
            var frDups = [], cnt = {};
            res[4].forEach(function (r) { var dd = r.Date ? new Date(r.Date) : null; if (!dd || isNaN(dd)) return; var d = ymd(dd); if (d < dateFrom || d > dateTo) return;
              var k = r.RecordID === undefined ? '' : r.RecordID; cnt[k] = cnt[k] || { n: 0, label: r.Line === undefined ? '' : r.Line, date: d }; cnt[k].n++; });
            Object.keys(cnt).forEach(function (k) { if (cnt[k].n > 1) frDups.push({ recordId: k, label: cnt[k].label, date: cnt[k].date, n: cnt[k].n }); });
            return { from: dateFrom, to: dateTo, lastMissingDay: lastDay, settings: cfg, settingsSheet: meta.settingsSheet, dups: dups, missing: missing, odd: odd, frDups: frDups,
              health: skipHealth ? null : meta.health, checkedAt: pad(n.getDate()) + '/' + pad(n.getMonth() + 1) + '/' + n.getFullYear() + ' ' + pad(n.getHours()) + ':' + pad(n.getMinutes()), serverMs: Date.now() - t0 };
          });
        });
      },

      /* ค่าคงที่ของระบบ (ไม่ต้องอ่านชีต) */
      getLineOptions: function () {
        var F = { PSF1: [false, false, true, true, 1], PSF2: [true, false, true, false, 1], PSF3: [false, false, true, true, 2], PSF4: [true, false, true, false, 1], PSF5: [true, false, true, false, 1], PSF9: [false, true, true, false, 1] };
        return Promise.resolve(Object.keys(LINES).map(function (k) { var f = F[k]; return { key: k, label: LINES[k], hasRM: f[0], hasBobbin: f[1], hasPCK: f[2], hasAccumulated: f[3], finalProductSets: f[4] }; }));
      },
      getEnergyMediums: function () {
        var FL = ['FL1', 'FL2', 'FL3', 'FL4', 'FL5', 'FL9'];
        return Promise.resolve({ mediums: MEDIUMS.map(function (m) { return { key: m[0], label: m[1], unit: m[2] }; }), lines: EL.map(function (k) { return { key: k, label: LINES[k] || k }; }),
          flLines: FL.map(function (k, i) { return { key: k, label: k.replace('FL', 'FL-'), pairedWith: EL[i] }; }) });
      },
      getMainOperativeMaterialFields: function (lineKey, date) {
        var out = { fields: { usedDE6429: 0, withdrawDE6429: 0, usedDE9785: 0, withdrawDE9785: 0, usedDE9832: 0, withdrawDE9832: 0, usedAntifoam: 0, withdrawAntifoam: 0, usedSiliconeKg: 0, withdrawSiliconeKg: 0 }, hasRecord: false, multipleRecords: false };
        if (!LINES[lineKey] || !date) return Promise.resolve(out);
        var ok = /^\d{4}-\d{2}-\d{2}$/.test(String(date));
        return sheet('Data_Main', ok ? date : null, ok ? date : null).then(function (rows) {
          var m = rows.filter(function (r) { if (r.Line !== LINES[lineKey]) return false; var d = r.Date ? new Date(r.Date) : null; return d && !isNaN(d) && ymd(d) === date; });
          if (m.length > 1) { out.multipleRecords = true; return out; }
          if (m.length === 1) { var r = m[0], n = function (k) { return Number(r[k] === undefined ? '' : r[k]) || 0; }; out.hasRecord = true;
            out.fields = { usedDE6429: n('Used_DE6429_Kg'), withdrawDE6429: n('Withdraw_DE6429_Kg'), usedDE9785: n('Used_DE9785_Kg'), withdrawDE9785: n('Withdraw_DE9785_Kg'), usedDE9832: n('Used_DE9832_Kg'), withdrawDE9832: n('Withdraw_DE9832_Kg'),
              usedAntifoam: n('Used_Antifoam_Kg'), withdrawAntifoam: n('Withdraw_Antifoam_Kg'), usedSiliconeKg: n('Used_SiliconeSpray_Kg'), withdrawSiliconeKg: n('Withdraw_SiliconeSpray_Kg') }; }
          return out;
        });
      },
      getBaleTransferGradeToday: function (lineKey, date) {
        if (!LINES[lineKey]) return null;
        return rpc('dpr_sheet_all', { p_sheet: 'Data_BaleTransfer' }).then(function (rows) {
          var out = { A1: { bale: 0, tons: 0 }, B: { bale: 0, tons: 0 }, C: { bale: 0, tons: 0 }, D: { bale: 0, tons: 0 } };
          rows.forEach(function (r) { if (r.Line !== LINES[lineKey]) return; if (String(clean(r.Date === undefined ? '' : r.Date)) !== date) return; var p = r.Pos; if (!out[p]) return;
            out[p].bale += Number(r.Bale === undefined ? '' : r.Bale) || 0; out[p].tons += Number(r.Tons === undefined ? '' : r.Tons) || 0; });
          return out;
        });
      },
      getPckLineSummary: function (date) {
        return rpc('pck_get', { p_date: date }).then(function (data) {
          var s = { A: { bale: 0, weight: 0 }, B: { bale: 0, weight: 0 }, C: { bale: 0, weight: 0 }, D: { bale: 0, weight: 0 }, E: { bale: 0, weight: 0 } }, g = { bale: 0, weight: 0 };
          if (data) data.rows.forEach(function (r) { var k = String(r.pckLine || '').trim().toUpperCase(), b = Number(r.totalBale) || 0, w = Number(r.weight) || 0;
            if (s[k]) { s[k].bale += b; s[k].weight = r2(s[k].weight + w); } g.bale += b; g.weight = r2(g.weight + w); });
          s.TOTAL = g; return s;
        });
      },
      getPckLineLotSummary: function (date) {
        return rpc('pck_get', { p_date: date }).then(function (data) {
          var out = [], map = {};
          if (data) data.rows.forEach(function (r) { var pl = String(r.pckLine || '').trim().toUpperCase(); if (!pl) return; var lot = String(r.lot || '').trim(), k = pl + '|' + lot.toUpperCase();
            if (!map[k]) { map[k] = { pckLine: pl, lot: lot, bale: 0, weight: 0 }; out.push(map[k]); } map[k].bale += Number(r.totalBale) || 0; map[k].weight = r2(map[k].weight + (Number(r.weight) || 0)); });
          return out;
        });
      },
      getProductionTonsForDate: function (date) {
        var out = {}; EL.forEach(function (k) { out[k] = 0; });
        if (!date) return Promise.resolve(out);
        return Promise.all([sheet('Data_Main', date, date), rpc('dpr_sheet_all', { p_sheet: 'Data_ProductSummary' })]).then(function (res) {
          var rec = {};
          res[0].forEach(function (r) { var d = r.Date ? new Date(r.Date) : null; if (!d || isNaN(d) || ymd(d) !== date) return; var k = KEY[r.Line]; if (k) rec[r.RecordID] = k; });
          if (!Object.keys(rec).length) return out;
          res[1].forEach(function (r) { var k = rec[r.RecordID]; if (!k || !(k in out)) return; out[k] += Number(r.Tons === undefined ? '' : r.Tons) || 0; });
          Object.keys(out).forEach(function (k) { out[k] = r2(out[k]); });
          return out;
        });
      },
      getLineBaseline: function (lineKey, date) {
        if (!LINES[lineKey] || !/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) return Promise.resolve({ n: 0 });
        return rpc('dpr_sheet_all', { p_sheet: 'Data_DailySummary' }).then(function (rows) {
          if (!rows.length) return { n: 0 };
          var med = function (arr) { if (!arr.length) return null; var a = arr.slice().sort(function (x, y) { return x - y; }), m = Math.floor(a.length / 2); return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
          var list = [];
          rows.forEach(function (r) {
            if (r.Line !== lineKey) return; var d = String(r.Date === undefined ? '' : r.Date).trim(); if (!d || d >= date) return;
            var poly = Number(r.PolymerTons === undefined ? '' : r.PolymerTons) || 0; if (poly <= 0) return;
            var agg = {}; try { agg = r.AggJSON ? JSON.parse(r.AggJSON) : {}; } catch (e) { agg = {}; }
            var prod = 0; Object.keys(agg.prodByDenier || {}).forEach(function (k) { prod += Number(agg.prodByDenier[k]) || 0; });
            var waste = 0; Object.keys(agg.wasteTotals || {}).forEach(function (k) { waste += Number(agg.wasteTotals[k]) || 0; });
            list.push({ date: d, poly: poly, prod: prod, waste: waste });
          });
          list.sort(function (a, b) { return a.date < b.date ? 1 : -1; }); list = list.slice(0, 14);
          var out = { n: list.length, from: list.length ? list[list.length - 1].date : '', to: list.length ? list[0].date : '' };
          out.polymer = med(list.map(function (x) { return x.poly; }));
          var p = list.map(function (x) { return x.prod; }).filter(function (v) { return v > 0; }), w = list.map(function (x) { return x.waste; }).filter(function (v) { return v > 0; });
          out.prod = p.length >= 5 ? med(p) : null; out.waste = w.length >= 5 ? med(w) : null;
          return out;
        });
      },
      getMonthCompleteness: function (m) {
        return rpc('dpr_home', { p_month: m || null }).then(function (h) { var c = h.completeness;
          return { month: c.month, days: c.days, lines: c.lines.map(function (l) { return { key: l.key, label: l.label, hasFrReport: l.hasFrReport, df: l.df, fr: l.fr }; }) }; });
      },
      getReportData: function (params) { return reportData(params || {}); },
      getOtMonthlyTotal: function (lineKey, dateStr) { return otTotal(lineKey, dateStr); },
      getMonthlySummaryReport: function (monthStr, lineKeys) {
        if (!monthStr) return Promise.reject(new Error('กรุณาเลือกเดือน'));
        var p = monthStr.split('-'), y = parseInt(p[0], 10), mo = parseInt(p[1], 10);
        if (!y || !mo) return Promise.reject(new Error('รูปแบบเดือนไม่ถูกต้อง'));
        var dFrom = y + '-' + pad(mo) + '-01', last = new Date(y, mo, 0), dTo = y + '-' + pad(mo) + '-' + pad(last.getDate());
        var keys = (lineKeys && lineKeys.length) ? lineKeys : Object.keys(LINES);
        return Promise.all([reportData({ dateFrom: dFrom, dateTo: dTo, lineKeys: lineKeys })].concat(keys.map(function (k) { return LINES[k] ? otTotal(k, dTo) : null; }))).then(function (res) {
          var result = res[0];
          keys.forEach(function (k, i) { var ot = res[i + 1]; if (!ot) return; var line = result.lines.filter(function (l) { return l.key === k; })[0]; if (line) { line.otEngTech = ot.engTech; line.otOperator = ot.operator; } });
          result.dateFrom = dFrom; result.dateTo = dTo; return result;
        });
      },
      getEnergyReport: function (dateFrom, dateTo) {
        return energyAll().then(function (E) {
          var empty = { rows: [], summaryByMedium: {}, summaryByLine: {}, grandTotalCost: 0, dayCount: 0 };
          if (!E.e.length) return empty;
          var inR = function (d) { if (!d) return false; if (dateFrom && d < dateFrom) return false; if (dateTo && d > dateTo) return false; return true; };
          var ratiosByRecord = {}; E.r.forEach(function (row) { var o = {}; EL.forEach(function (k) { o[k] = parseFloat(row['Ratio_' + k]) || 0; }); ratiosByRecord[row.RecordID] = o; });
          var allocByRec = allocOf(E.a);
          var rows = [], sm = {}, sl = {}, gt = 0, ud = {};
          EL.forEach(function (k) { sl[k] = { cost: 0 }; });
          E.e.forEach(function (row) {
            var dStr = eDay(row.Date); if (!dStr || !inR(dStr)) return;
            var mk = row.MediumKey, ml = row.MediumLabel, unit = row.Unit;
            var avr = parseFloat(row.AVR) || 0, yest = parseFloat(row.YEST) || 0, today = parseFloat(row.TODAY) || 0, acc = parseFloat(row.ACC) || 0, up = parseFloat(row.UnitPrice) || 0;
            var u = row.UtCostB, ut = (u === '' || u === null || u === undefined) ? NaN : parseFloat(String(u).replace(/,/g, ''));
            var tc = isNaN(ut) ? r2(today * up) : r2(ut);
            rows.push({ date: dStr, reporter: row.Reporter || '', mediumKey: mk, mediumLabel: ml, unit: unit, avr: avr, yest: yest, today: today, acc: acc, unitPrice: up, totalCost: tc });
            if (!sm[mk]) sm[mk] = { mediumLabel: ml, unit: unit, sumToday: 0, sumCost: 0 };
            sm[mk].sumToday = r2(sm[mk].sumToday + today); sm[mk].sumCost = r2(sm[mk].sumCost + tc);
            var shr = shares(allocByRec[row.RecordID], mk, ratiosByRecord[row.RecordID] || {});
            EL.forEach(function (k) { sl[k].cost = r2(sl[k].cost + tc * shr[k]); });
            gt = r2(gt + tc); ud[dStr] = true;
          });
          rows.sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
          return { rows: rows, summaryByMedium: sm, summaryByLine: sl, grandTotalCost: gt, dayCount: Object.keys(ud).length };
        });
      },
      getEnergySteamAccountingReport: function (ym) {
        if (!ym) return Promise.reject(new Error('กรุณาเลือกเดือน'));
        return energyAll().then(function (E) {
          var md = monthData(E, ym), fo = {}, gs = {};
          EL.forEach(function (k) { fo[k] = 0; gs[k] = 0; });
          Object.keys(md.t).forEach(function (d) {
            var ra = md.r[d], al = md.a[d]; if (!ra && !al) return;
            var m = md.t[d], f = m.SteamFuelOil || 0, g = m.SteamGas || 0, sF = shares(al, 'SteamFuelOil', ra), sG = shares(al, 'SteamGas', ra);
            EL.forEach(function (k) { fo[k] = r2(fo[k] + f * sF[k]); gs[k] = r2(gs[k] + g * sG[k]); });
          });
          var rows = EL.map(function (k) { return { lineKey: k, lineLabel: LINES[k], fuelOilTons: fo[k], lngGasTons: gs[k] }; });
          var gF = r2(EL.reduce(function (s, k) { return s + fo[k]; }, 0)), gG = r2(EL.reduce(function (s, k) { return s + gs[k]; }, 0));
          return { yearMonth: ym, rows: rows, grandFuelOil: gF, grandGas: gG, grandTotal: r2(gF + gG) };
        });
      },
      getEnergyMonthlyLineDetail: function (ym, lineKey) {
        if (!ym) return Promise.reject(new Error('กรุณาเลือกเดือน'));
        if (!LINES[lineKey]) return Promise.reject(new Error('ไม่พบไลน์นี้: ' + lineKey));
        return energyAll().then(function (E) {
          var md = monthData(E, ym), ds = {};
          Object.keys(md.t).forEach(function (d) { ds[Number(d.slice(8, 10))] = true; });
          var days = Object.keys(ds).map(Number).sort(function (a, b) { return a - b; });
          var rows = MEDIUMS.map(function (m) {
            var vb = {}, tot = 0;
            days.forEach(function (day) {
              var d = ym + '-' + (day < 10 ? '0' + day : day), ra = md.r[d], today = (md.t[d] || {})[m[0]] || 0;
              var pct = (ra || md.a[d]) ? shares(md.a[d], m[0], ra)[lineKey] : 0, v = r2(today * pct);
              vb[day] = v; tot = r2(tot + v);
            });
            return { mediumKey: m[0], mediumLabel: m[1], unit: m[2], valuesByDay: vb, monthTotal: tot };
          });
          return { yearMonth: ym, lineKey: lineKey, lineLabel: LINES[lineKey], days: days, rows: rows };
        });
      },
      /* พลังงาน: อ่านจากชีตเสมือน *_Live (ข้อมูลจาก PSF Energy ที่หน้าจอเดิมใช้จริง) */
      getEnergyHistoryDates: function (dateFrom, dateTo) {
        return rpc('dpr_sheet_all', { p_sheet: 'Data_Energy_Live' }).then(function (rows) {
          var out = {};
          rows.forEach(function (r) {
            var d = String(r.Date === undefined ? '' : r.Date); if (/^\d{4}-\d{2}-\d{2}/.test(d)) d = d.slice(0, 10);
            if (dateFrom && d < dateFrom) return; if (dateTo && d > dateTo) return;
            if (!out[d]) out[d] = { date: d, reporter: r.Reporter || '', count: 0 };
            out[d].count++;
          });
          return Object.keys(out).map(function (d) { return out[d]; }).sort(function (a, b) { return a.date < b.date ? 1 : (a.date > b.date ? -1 : 0); });
        });
      },
      getEnergyByDate: function (date) {
        if (!date) return Promise.reject(new Error('กรุณาเลือกวันที่'));
        var rid = 'ENERGY_' + date, L = ['PSF1', 'PSF2', 'PSF3', 'PSF4', 'PSF5', 'PSF9'], F = ['FL1', 'FL2', 'FL3', 'FL4', 'FL5', 'FL9'];
        var v = function (r, k) { var x = r[k]; return x === undefined || x === null ? '' : x; };
        return Promise.all(['Data_Energy_Live', 'Data_EnergyRatio_Live', 'Data_EnergyAlloc_Live'].map(function (s) { return rpc('dpr_sheet_all', { p_sheet: s }); })).then(function (res) {
          var rows = [], reporter = '', ratios = {}, flTons = {}, alloc = null;
          res[0].forEach(function (r) { if (r.RecordID === rid) { reporter = v(r, 'Reporter') || reporter;
            rows.push({ mediumKey: v(r, 'MediumKey'), mediumLabel: v(r, 'MediumLabel'), unit: v(r, 'Unit'), avr: v(r, 'AVR'), yest: v(r, 'YEST'), today: v(r, 'TODAY'), acc: v(r, 'ACC'), unitPrice: v(r, 'UnitPrice'), utPct: v(r, 'UtPct'), utCostB: v(r, 'UtCostB') }); } });
          for (var i = 0; i < res[1].length; i++) { var q = res[1][i]; if (q.RecordID === rid) { reporter = v(q, 'Reporter') || reporter;
            L.forEach(function (k) { ratios[k] = v(q, 'Ratio_' + k); }); F.forEach(function (k, j) { flTons[k] = v(q, 'FLTons_' + ['1', '2', '3', '4', '5', '9'][j]); }); break; } }
          if (rows.length === 0 && Object.keys(ratios).length === 0) return null;
          res[2].forEach(function (a) { if (a.RecordID !== rid) return; alloc = alloc || {}; var o = { head: {}, tail: {} };
            L.forEach(function (k) { o.head[k] = Number(v(a, 'Head_' + k)) || 0; o.tail[k] = Number(v(a, 'Tail_' + k)) || 0; }); alloc[v(a, 'MediumKey')] = o; });
          return { date: date, reporter: reporter, rows: rows, ratios: ratios, flTons: flTons, alloc: alloc };
        });
      },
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
    return this_;
  }
  G.DPR_READ2 = make;
})(typeof window !== 'undefined' ? window : this);
