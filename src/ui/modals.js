/**
 * Modals Manager: Official Campus Plan Reference, PDPA Consent (RBAC) & Executive Feasibility Report
 */

import { DATA_URLS } from "../config/mapConfig.js";
import { state, dataStore } from "../state/store.js";

export function initPlanModal({ onSyncPlanOrient }) {
  const img = document.getElementById("officialPlanImg");
  if (img) img.src = DATA_URLS.officialPlanImage;

  document.getElementById("btnOpenPlanRef").addEventListener("click", () => {
    document.getElementById("planModal").classList.remove("hidden");
  });

  document.getElementById("btnClosePlanModal").addEventListener("click", () => {
    document.getElementById("planModal").classList.add("hidden");
  });

  document.getElementById("btnSyncPlanOrient").addEventListener("click", () => {
    document.getElementById("planModal").classList.add("hidden");
    if (onSyncPlanOrient) onSyncPlanOrient();
  });
}

export function initPdpaModal({ onSwitchBackToTab, onRenderApiTab, onRenderPublicCards }) {
  document.getElementById("selectRole").addEventListener("change", (e) => {
    state.role = e.target.value;
    if (state.role === "EndUser") {
      document.getElementById("pdpaModal").classList.remove("hidden");
    } else {
      document.getElementById("tabBar").classList.remove("hidden");
      document.getElementById("publicEndUserView").classList.add("hidden");
      if (onSwitchBackToTab) onSwitchBackToTab(state.activeTab);
      if (onRenderApiTab) onRenderApiTab();
    }
  });

  document.getElementById("btnPdpaDecline").addEventListener("click", () => {
    document.getElementById("pdpaModal").classList.add("hidden");
    document.getElementById("selectRole").value = "Executive";
    state.role = "Executive";
  });

  document.getElementById("btnPdpaAccept").addEventListener("click", () => {
    if (!document.getElementById("chkPdpaAgree").checked) {
      alert("กรุณาติ๊กยินยอมตามเงื่อนไข PDPA");
      return;
    }
    document.getElementById("pdpaModal").classList.add("hidden");
    document.getElementById("tabBar").classList.add("hidden");
    document.querySelectorAll(".tab-pane").forEach(p => p.classList.add("hidden"));
    document.getElementById("publicEndUserView").classList.remove("hidden");
    if (onRenderPublicCards) onRenderPublicCards();
  });
}

export function openExecutiveReport() {
  const ft = dataStore.buildingByOsm[state.selectedOsmId];
  if (!ft || !state.lastSpatial || !state.lastFinancial) return;
  const p = ft.properties;
  const sp = state.lastSpatial;
  const f = state.lastFinancial;

  document.getElementById("reportBody").innerHTML = `
    <div class="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-900/70 border border-slate-800">
      <div><span class="text-slate-400">พื้นที่เป้าหมาย:</span> <b class="text-white">${state.selectedVacantId || p.building_id}</b></div>
      <div><span class="text-slate-400">อาคาร (QGIS/OSM):</span> <b class="text-sky-300">${p.plan_no ? "#" + p.plan_no + " " : ""}${p.name_th}</b></div>
      <div><span class="text-slate-400">ขนาดพื้นที่เช่า:</span> <b class="text-white">${f.area} ตร.ม.</b></div>
      <div><span class="text-slate-400">ธุรกิจแนะนำ (MCDA):</span> <b class="text-amber-300">${f.biz.name} (${f.biz.suitability}/100)</b></div>
    </div>
    <div class="grid grid-cols-4 gap-2 text-center">
      <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800"><span class="text-[10px] text-slate-400 block">อุปสงค์สุทธิ D_eff</span><b class="text-sky-400 text-sm">${sp.weightedDemand.toLocaleString()} คน</b></div>
      <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800"><span class="text-[10px] text-slate-400 block">NOI สุทธิ/ปี</span><b class="text-emerald-400 text-sm">${f.noi.toLocaleString()} บ.</b></div>
      <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800"><span class="text-[10px] text-slate-400 block">ระยะเวลาคืนทุน</span><b class="text-amber-300 text-sm">${isFinite(f.payback) ? f.payback.toFixed(2) + " ปี" : "-"}</b></div>
      <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800"><span class="text-[10px] text-slate-400 block">NPV (${f.termYr} ปี)</span><b class="text-emerald-300 text-sm">${f.npv.toLocaleString()} บ.</b></div>
    </div>
    <div class="p-3 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
      <div class="font-bold text-slate-200 mb-1">รายละเอียดโครงสร้างรายได้-ต้นทุน และสมมติฐาน</div>
      <div class="flex justify-between"><span>รายได้ค่าเช่าสุทธิต่อปี (EGI @ ${f.rent} บ./ตร.ม., Occ ${f.occPct}%)</span><b class="font-mono">${f.egi.toLocaleString()} บาท</b></div>
      <div class="flex justify-between"><span>ค่าใช้จ่ายดำเนินงานปันส่วน (OPEX: ภาษี ${f.allocTax.toLocaleString()} + บำรุงรักษา ${f.allocMaint.toLocaleString()} + ประกัน ${f.allocIns.toLocaleString()})</span><b class="font-mono">-${f.opex.toLocaleString()} บาท</b></div>
      <div class="flex justify-between"><span>งบลงทุนปรับปรุง (CAPEX)</span><b class="font-mono">${f.capex.toLocaleString()} บาท</b></div>
      <div class="flex justify-between"><span>ค่าเช่าจุดคุ้มทุน (Break-even Rent) / Asset Rental Yield</span><b class="font-mono">${Math.round(f.breakEvenRent)} บ./ตร.ม. | ${f.assetYield.toFixed(2)}%</b></div>
    </div>
  `;
  document.getElementById("reportModal").classList.remove("hidden");
}

export function initReportModal() {
  document.getElementById("btnOpenReport").addEventListener("click", openExecutiveReport);
  document.getElementById("btnPrintFromFin").addEventListener("click", openExecutiveReport);
  document.getElementById("btnCloseReport").addEventListener("click", () => {
    document.getElementById("reportModal").classList.add("hidden");
  });
}
