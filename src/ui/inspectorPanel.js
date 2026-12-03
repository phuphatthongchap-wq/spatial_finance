/**
 * Right Inspector UI: Target Header, Asset/Floor/Room Tab, Spatial/MCDA Tab,
 * Financial Feasibility Simulator Tab, API & TOR Tab, and Public End-User View
 */

import { BUSINESS_RULES, CATEGORY_COLORS } from "../config/mapConfig.js";
import { state, dataStore } from "../state/store.js";
import { generateBuildingRooms, runSpatialAnalysis } from "../analysis/spatialEngine.js";
import { runFinancialModel } from "../analysis/financialEngine.js";

let competitorChartInstance = null;
let cashflowChartInstance = null;

export function switchTab(tabName) {
  state.activeTab = tabName;
  document.querySelectorAll(".tab-btn").forEach(b => {
    const active = b.getAttribute("data-tab") === tabName;
    b.classList.toggle("active", active);
    b.classList.toggle("text-slate-400", !active);
  });
  document.querySelectorAll(".tab-pane").forEach(p => p.classList.add("hidden"));
  const pane = document.getElementById(`tab-${tabName}`);
  if (pane) pane.classList.remove("hidden");
}

export function renderTargetHeader(p, vac) {
  const catInfo = CATEGORY_COLORS[p.category] || { label: "ทั่วไป", color: "#64748b" };
  document.getElementById("targetHeader").innerHTML = `
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <div class="flex items-center gap-1.5 flex-wrap mb-0.5">
          ${p.plan_no ? `<span class="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono text-[10px] font-bold">แปลน #${p.plan_no}</span>` : ""}
          <span class="px-1.5 py-0.5 rounded text-[10px] font-semibold" style="background:${catInfo.color}25; color:${catInfo.color}; border:1px solid ${catInfo.color}50">${catInfo.label}</span>
          <span class="text-[10px] font-mono text-slate-400">OSM:${p.osm_id}</span>
        </div>
        <h2 class="text-sm font-bold text-white truncate" title="${p.name_th}">${p.name_th}</h2>
        ${p.name_en ? `<p class="text-[11px] text-slate-400 truncate">${p.name_en}</p>` : ""}
      </div>
      ${
        vac
          ? `<span class="shrink-0 px-2 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-bold text-right">🟢 ห้องว่าง<br><span class="font-mono">${vac.room_id}</span></span>`
          : `<span class="shrink-0 px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-semibold">โหมดอาคาร<br><span class="font-mono">${p.building_id}</span></span>`
      }
    </div>
  `;
}

export function renderAssetTab(p, vac, { onFloorChange, onOpenVacantFeasibility }) {
  document.getElementById("assetKpiGrid").innerHTML = `
    <div class="bento-card p-2.5">
      <span class="text-[10px] text-slate-400 flex items-center gap-1"><i class="fa-solid fa-vector-square text-slate-500 text-[9px]"></i>ฐานอาคาร</span>
      <span class="font-bold text-white text-xs mt-0.5 block">${p.footprint_sqm.toLocaleString()} <span class="text-[10px] font-normal text-slate-400">ตร.ม.</span></span>
    </div>
    <div class="bento-card p-2.5">
      <span class="text-[10px] text-slate-400 flex items-center gap-1"><i class="fa-solid fa-layer-group text-sky-400 text-[9px]"></i>ใช้สอย (${p.levels} ชั้น)</span>
      <span class="font-bold text-sky-400 text-xs mt-0.5 block">${p.total_area_sqm.toLocaleString()} <span class="text-[10px] font-normal text-slate-400">ตร.ม.</span></span>
    </div>
    <div class="bento-card p-2.5">
      <span class="text-[10px] text-slate-400 flex items-center gap-1"><i class="fa-solid fa-users text-emerald-400 text-[9px]"></i>ความจุคน</span>
      <span class="font-bold text-emerald-400 text-xs mt-0.5 block">${p.capacity_persons.toLocaleString()} <span class="text-[10px] font-normal text-slate-400">คน</span></span>
    </div>
    <div class="bento-card p-2.5">
      <span class="text-[10px] text-slate-400 flex items-center gap-1"><i class="fa-solid fa-arrows-up-down text-amber-400 text-[9px]"></i>ความสูง 3D</span>
      <span class="font-bold text-amber-300 text-xs mt-0.5 block">${p.height_m} ม.</span>
    </div>
    <div class="bento-card p-2.5">
      <span class="text-[10px] text-slate-400 flex items-center gap-1"><i class="fa-solid fa-coins text-sky-300 text-[9px]"></i>ราคาประเมิน</span>
      <span class="font-bold text-white text-xs mt-0.5 block">${(p.appraisal_thb / 1e6).toFixed(1)} <span class="text-[10px] font-normal text-slate-400">ลบ.</span></span>
    </div>
    <div class="bento-card p-2.5">
      <span class="text-[10px] text-slate-400 flex items-center gap-1"><i class="fa-solid fa-clock-rotate-left text-slate-400 text-[9px]"></i>อายุอาคาร</span>
      <span class="font-bold text-slate-200 text-xs mt-0.5 block">${p.bldg_age_yr} ปี</span>
    </div>
  `;

  // Floor Buttons
  const lvls = Math.max(1, Math.min(p.levels || 3, 14));
  const flBox = document.getElementById("floorButtons");
  document.getElementById("activeFloorLabel").textContent =
    state.selectedFloor === "ALL" ? `ทุกชั้น (${lvls} ชั้น)` : `โฟกัสชั้น ${state.selectedFloor}`;

  let html = `<button data-fl="ALL" class="fl-pill px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${state.selectedFloor === "ALL" ? "bg-sky-600 text-white" : "bg-slate-800 text-slate-300 hover:bg-slate-700"}">ทุกชั้น</button>`;
  for (let i = 1; i <= Math.min(lvls, 10); i++) {
    const active = state.selectedFloor === String(i);
    html += `<button data-fl="${i}" class="fl-pill px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${active ? "bg-amber-500 text-slate-950" : "bg-slate-800 text-slate-300 hover:bg-slate-700"}">ชั้น ${i}</button>`;
  }
  flBox.innerHTML = html;
  flBox.querySelectorAll(".fl-pill").forEach(btn => {
    btn.addEventListener("click", () => {
      state.selectedFloor = btn.getAttribute("data-fl");
      renderAssetTab(p, vac, { onFloorChange, onOpenVacantFeasibility });
      if (onFloorChange) onFloorChange();
    });
  });

  // Rooms Table
  const allRooms = generateBuildingRooms(p);
  const filtered = state.selectedFloor === "ALL" ? allRooms : allRooms.filter(r => String(r.floor) === state.selectedFloor);
  document.getElementById("roomCountBadge").textContent = `แสดง ${filtered.length} รายการ`;

  const tbody = document.getElementById("roomTableBody");
  tbody.innerHTML = filtered
    .map(r => {
      const badge =
        r.status === "VACANT"
          ? `<button data-room-id="${r.room_id}" class="btn-analyze-vacant px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold hover:bg-emerald-500/35">ว่าง • วิเคราะห์</button>`
          : r.status === "LEASED"
          ? `<span class="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">เช่าแล้ว</span>`
          : `<span class="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">พันธกิจ</span>`;
      return `
        <tr class="hover:bg-slate-800/40">
          <td class="py-1.5 px-2 font-mono text-sky-300">${r.room_id}</td>
          <td class="py-1.5 px-1 text-center">${r.floor}</td>
          <td class="py-1.5 px-1 text-right font-mono">${r.area_sqm}</td>
          <td class="py-1.5 px-2 truncate max-w-[130px]" title="${r.usage}">${r.usage}</td>
          <td class="py-1.5 px-2 text-center">${badge}</td>
        </tr>
      `;
    })
    .join("");

  tbody.querySelectorAll(".btn-analyze-vacant").forEach(btn => {
    btn.addEventListener("click", () => {
      const roomId = btn.getAttribute("data-room-id");
      if (onOpenVacantFeasibility) onOpenVacantFeasibility(roomId);
    });
  });

  // Building Management & Tax (TOR 5.1.2.4)
  const shortTermBooths = Math.floor((p.footprint_sqm * 0.12 * 0.60) / 4);
  document.getElementById("bldgMgmtBox").innerHTML = `
    <h4 class="font-semibold text-slate-300 text-[11px]"><i class="fa-solid fa-file-shield text-sky-400 mr-1.5"></i>บริหารจัดการอาคาร & ภาษี (TOR 5.1.2)</h4>
    <div class="grid grid-cols-3 gap-1.5 text-[10px]">
      <div class="p-1.5 rounded bg-slate-950/70"><span class="text-slate-400 block">ภาษีที่ดินฯ/ปี</span><b class="text-slate-200">${p.annual_tax_thb.toLocaleString()} บ.</b></div>
      <div class="p-1.5 rounded bg-slate-950/70"><span class="text-slate-400 block">บำรุงรักษา/ปี</span><b class="text-slate-200">${p.annual_maint_thb.toLocaleString()} บ.</b></div>
      <div class="p-1.5 rounded bg-slate-950/70"><span class="text-slate-400 block">ประกันภัย/ปี</span><b class="text-slate-200">${p.annual_ins_thb.toLocaleString()} บ.</b></div>
    </div>
    <div class="text-[10px] text-slate-400 flex items-center justify-between pt-1 border-t border-slate-800">
      <span><i class="fa-solid fa-tent text-amber-400 mr-1"></i>ศักยภาพลาน Event ระยะสั้น (บูธ 2×2 ม.):</span>
      <b class="text-amber-300">~${Math.min(60, Math.max(8, shortTermBooths))} บูธ (Ratio 60:40)</b>
    </div>
  `;
}

export function renderSpatialTab(sp, { onSelectBusinessCategory }) {
  if (!sp) return;

  document.getElementById("spatialKpiGrid").innerHTML = `
    <div class="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
      <span class="text-[10px] text-slate-400 block">อาคาร OSM ในรัศมี ${sp.radiusM} ม.</span>
      <span class="text-base font-bold text-white">${sp.nearbyBldgs.length} <span class="text-[11px] font-normal text-slate-400">อาคาร</span></span>
    </div>
    <div class="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
      <span class="text-[10px] text-slate-400 block">อุปสงค์สุทธิ D_eff (Decay)</span>
      <span class="text-base font-bold text-sky-400">${sp.weightedDemand.toLocaleString()} <span class="text-[11px] font-normal text-slate-400">คน</span></span>
    </div>
    <div class="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
      <span class="text-[10px] text-slate-400 block">ความจุรวมดิบ (Raw Cap)</span>
      <span class="text-sm font-bold text-slate-200">${sp.rawDemand.toLocaleString()} คน</span>
    </div>
    <div class="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
      <span class="text-[10px] text-slate-400 block">ผู้เช่าคู่แข่งในรัศมี (N_c)</span>
      <span class="text-sm font-bold text-amber-300">${sp.nearbyTenants.length} ร้านค้า</span>
    </div>
  `;

  // Smart Tenant Mix List
  const mixBox = document.getElementById("tenantMixList");
  mixBox.innerHTML = sp.rankings
    .map((rk, i) => {
      const isSel = rk.catKey === state.selectedBizCat;
      const satBadge =
        rk.nc === 0
          ? `<span class="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px]">คู่แข่ง 0 (โอกาสสูง)</span>`
          : rk.si >= 1.0
          ? `<span class="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[9px]">คู่แข่ง ${rk.nc} (ใกล้จุดอิ่มตัว)</span>`
          : `<span class="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px]">คู่แข่ง ${rk.nc} (แข่งขันปกติ)</span>`;
      return `
        <div data-cat-key="${rk.catKey}"
          class="tenant-mix-card p-2.5 rounded-xl border cursor-pointer transition ${isSel ? "bg-sky-950/70 border-sky-400 shadow-lg" : "bg-slate-900/70 border-slate-800 hover:border-slate-600"}">
          <div class="flex items-center justify-between gap-2 mb-1">
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0" style="background:${rk.color}28; color:${rk.color}">${i + 1}</span>
              <span class="font-semibold text-white truncate">${rk.short}</span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              ${satBadge}
              <span class="font-mono font-bold text-sm" style="color:${rk.color}">${rk.suitability}</span>
            </div>
          </div>
          <div class="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden mb-1">
            <div class="h-full rounded-full" style="width:${rk.suitability}%; background:${rk.color}"></div>
          </div>
          <div class="flex justify-between text-[10px] text-slate-400">
            <span>D:${rk.dMatch} • O:${rk.oppScore} • P:${rk.physScore}</span>
            <span class="text-emerald-300 font-semibold">ค่าเช่าแนะนำ: ${rk.recRent} บ./ตร.ม.</span>
          </div>
        </div>
      `;
    })
    .join("");

  mixBox.querySelectorAll(".tenant-mix-card").forEach(card => {
    card.addEventListener("click", () => {
      const catKey = card.getAttribute("data-cat-key");
      if (onSelectBusinessCategory) onSelectBusinessCategory(catKey);
    });
  });

  // Competitor Donut Chart
  const labels = Object.keys(BUSINESS_RULES).map(k => BUSINESS_RULES[k].short);
  const values = Object.keys(BUSINESS_RULES).map(k => sp.compCounts[k] || 0);
  const colors = Object.keys(BUSINESS_RULES).map(k => BUSINESS_RULES[k].color);

  const ctx = document.getElementById("competitorChart").getContext("2d");
  if (competitorChartInstance) competitorChartInstance.destroy();
  competitorChartInstance = new window.Chart(ctx, {
    type: "doughnut",
    data: {
      labels,
      datasets: [
        {
          data: values.some(v => v > 0) ? values : [1],
          backgroundColor: values.some(v => v > 0) ? colors : ["#334155"],
          borderWidth: 1,
          borderColor: "#0f172a"
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "right",
          labels: { color: "#cbd5e1", font: { size: 10, family: "Sarabun" }, boxWidth: 10 }
        }
      }
    }
  });

  // Nearby OSM Buildings List
  document.getElementById("nearbyBuildingsList").innerHTML = sp.nearbyBldgs
    .slice(0, 12)
    .map(
      nb => `
      <div class="flex items-center justify-between py-1 px-1.5 rounded hover:bg-slate-800/60 border-b border-slate-800/50">
        <span class="truncate pr-2 text-slate-200">${nb.plan_no ? '<b class="text-amber-300">#' + nb.plan_no + "</b> " : ""}${nb.name_th}</span>
        <span class="shrink-0 font-mono text-[10px] text-sky-300">${nb.dist_m} ม. • w=${nb.weight.toFixed(2)} • +${nb.eff_demand}</span>
      </div>
    `
    )
    .join("");
}

export function recalcAndRenderFinancial() {
  const ft = dataStore.buildingByOsm[state.selectedOsmId];
  if (!ft || !state.lastSpatial) return;

  const p = ft.properties;
  const rk = state.lastSpatial.rankings.find(r => r.catKey === state.selectedBizCat) || state.lastSpatial.rankings[0];

  const area = parseFloat(document.getElementById("slArea").value);
  const capex = parseFloat(document.getElementById("slCapex").value);
  const rent = parseFloat(document.getElementById("slRent").value);
  const occPct = parseFloat(document.getElementById("slOcc").value);
  const termYr = parseInt(document.getElementById("slTerm").value, 10);
  const discPct = parseFloat(document.getElementById("slDisc").value);

  document.getElementById("lblArea").textContent = `${area} ตร.ม.`;
  document.getElementById("lblCapex").textContent = `${capex.toLocaleString()} บาท`;
  document.getElementById("lblRent").textContent = `${rent.toLocaleString()} บาท/ตร.ม.`;
  document.getElementById("lblOcc").textContent = `${occPct}%`;
  document.getElementById("lblTerm").textContent = `${termYr} ปี`;
  document.getElementById("lblDisc").textContent = `${discPct}%`;

  const finContextBox = document.getElementById("finContextBox");
  finContextBox.innerHTML = `
    <div class="min-w-0">
      <div class="text-[10px] text-sky-300">ประเภทธุรกิจที่จำลอง (Score ${rk.suitability}/100)</div>
      <div class="font-bold text-white truncate">${rk.name}</div>
    </div>
    <button id="btnApplyRecRent" class="shrink-0 px-2 py-1 rounded bg-sky-600/30 hover:bg-sky-600/50 border border-sky-400/40 text-sky-200 text-[10px] font-semibold">ใช้ค่าเช่าแนะนำ (${rk.recRent})</button>
  `;
  const btnApplyRecRent = document.getElementById("btnApplyRecRent");
  if (btnApplyRecRent) {
    btnApplyRecRent.addEventListener("click", () => {
      document.getElementById("slRent").value = rk.recRent;
      recalcAndRenderFinancial();
    });
  }

  document.getElementById("recRentHint").textContent = `ช่วงค่าเช่าอ้างอิงตลาดแนะนำ (±10%): ${rk.bandLow} – ${rk.bandHigh} บาท/ตร.ม./เดือน`;

  const fin = runFinancialModel({ area, capex, rent, occPct, termYr, discPct, bProps: p });
  state.lastFinancial = { ...fin, area, capex, rent, occPct, termYr, discPct, biz: rk };

  // Feasibility Verdict
  const isFeasible = fin.npv > 0 && fin.payback < termYr && rent > fin.breakEvenRent;
  const vBox = document.getElementById("finVerdictBanner");
  if (isFeasible) {
    vBox.className = "p-2.5 rounded-xl border bg-emerald-950/60 border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center justify-between";
    vBox.innerHTML = `<span><i class="fa-solid fa-circle-check mr-1.5"></i>ผ่านเกณฑ์ความคุ้มค่า (FEASIBLE)</span><span class="font-mono text-[11px]">NPV +${fin.npv.toLocaleString()} บ.</span>`;
  } else {
    vBox.className = "p-2.5 rounded-xl border bg-rose-950/60 border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center justify-between";
    vBox.innerHTML = `<span><i class="fa-solid fa-triangle-exclamation mr-1.5"></i>ควรปรับค่าเช่าหรือลด CAPEX</span><span class="font-mono text-[11px]">NPV ${fin.npv.toLocaleString()} บ.</span>`;
  }

  // 6 KPI Cards
  document.getElementById("finKpiGrid").innerHTML = `
    <div class="p-2 rounded-lg bg-slate-900/80 border border-slate-800">
      <span class="text-[10px] text-slate-400 block">NOI สุทธิ/ปี</span>
      <span class="font-bold text-emerald-400 text-xs">${fin.noi.toLocaleString()} <span class="text-[9px] font-normal">บ.</span></span>
    </div>
    <div class="p-2 rounded-lg bg-slate-900/80 border border-slate-800">
      <span class="text-[10px] text-slate-400 block">คืนทุน (Payback)</span>
      <span class="font-bold text-sky-400 text-xs">${isFinite(fin.payback) ? fin.payback.toFixed(2) + " ปี" : "ไม่คืนทุน"}</span>
    </div>
    <div class="p-2 rounded-lg bg-slate-900/80 border border-slate-800">
      <span class="text-[10px] text-slate-400 block">Simple ROI (${termYr} ปี)</span>
      <span class="font-bold text-amber-300 text-xs">${fin.roi.toFixed(1)}%</span>
    </div>
    <div class="p-2 rounded-lg bg-slate-900/80 border border-slate-800">
      <span class="text-[10px] text-slate-400 block">ค่าเช่าจุดคุ้มทุน</span>
      <span class="font-bold text-white text-xs">${Math.round(fin.breakEvenRent)} <span class="text-[9px] font-normal">บ./ตร.ม.</span></span>
    </div>
    <div class="p-2 rounded-lg bg-slate-900/80 border border-slate-800">
      <span class="text-[10px] text-slate-400 block">NPV (r=${discPct}%)</span>
      <span class="font-bold ${fin.npv >= 0 ? "text-emerald-300" : "text-rose-400"} text-xs">${fin.npv.toLocaleString()}</span>
    </div>
    <div class="p-2 rounded-lg bg-slate-900/80 border border-slate-800">
      <span class="text-[10px] text-slate-400 block">Asset Rental Yield</span>
      <span class="font-bold text-purple-300 text-xs">${fin.assetYield.toFixed(2)}%</span>
    </div>
  `;

  // Cash Flow Chart
  const ctx = document.getElementById("cashflowChart").getContext("2d");
  if (cashflowChartInstance) cashflowChartInstance.destroy();
  cashflowChartInstance = new window.Chart(ctx, {
    type: "line",
    data: {
      labels: fin.years.map(y => `ปีที่ ${y}`),
      datasets: [
        {
          label: "กระแสเงินสดสะสม (บาท)",
          data: fin.cumCash,
          borderColor: "#10b981",
          backgroundColor: "rgba(16, 185, 129, 0.16)",
          fill: true,
          tension: 0.25,
          pointRadius: 3.5,
          pointBackgroundColor: "#34d399"
        },
        {
          label: "จุดคุ้มทุน (0 บาท)",
          data: fin.years.map(() => 0),
          borderColor: "#f59e0b",
          borderDash: [5, 4],
          pointRadius: 0,
          borderWidth: 1.5
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: "#cbd5e1", font: { size: 10, family: "Sarabun" } } } },
      scales: {
        x: { ticks: { color: "#94a3b8", font: { size: 10 } }, grid: { color: "rgba(148,163,184,0.1)" } },
        y: { ticks: { color: "#94a3b8", font: { size: 10 }, callback: v => (v / 1000).toFixed(0) + "k" }, grid: { color: "rgba(148,163,184,0.1)" } }
      }
    }
  });

  // Sensitivity Matrix (Worst / Base / Best)
  const cases = [
    { label: "Worst (-10%)", cls: "text-rose-300", f: runFinancialModel({ area, capex, rent: rent * 0.9, occPct: Math.max(40, occPct - 10), termYr, discPct, bProps: p }) },
    { label: "Base (ปัจจุบัน)", cls: "text-sky-300 font-bold", f: fin },
    { label: "Best (+10%)", cls: "text-emerald-300", f: runFinancialModel({ area, capex, rent: rent * 1.1, occPct: Math.min(100, occPct + 10), termYr, discPct, bProps: p }) }
  ];
  document.getElementById("sensitivityBody").innerHTML = cases
    .map(
      c => `
      <tr class="${c.cls}">
        <td class="py-1.5">${c.label}</td>
        <td class="py-1.5 text-right font-mono">${c.f.noi.toLocaleString()}</td>
        <td class="py-1.5 text-right font-mono">${isFinite(c.f.payback) ? c.f.payback.toFixed(2) + " ปี" : "-"}</td>
        <td class="py-1.5 text-right font-mono">${c.f.roi.toFixed(0)}%</td>
        <td class="py-1.5 text-right font-mono">${c.f.npv.toLocaleString()}</td>
      </tr>
    `
    )
    .join("");

  renderApiTab();
}

export function renderApiTab() {
  const ft = dataStore.buildingByOsm[state.selectedOsmId];
  if (!ft || !state.lastSpatial || !state.lastFinancial) return;
  const p = ft.properties;
  const sp = state.lastSpatial;
  const fin = state.lastFinancial;
  const nowIso = new Date().toISOString();

  let payload = {};
  if (state.activePayloadType === "feature") {
    payload = {
      endpoint: "POST /api/v1/feasibility/evaluate",
      spatial_key: {
        campus_code: "SALAYA",
        building_id: p.building_id,
        plan_no: p.plan_no,
        osm_id: p.osm_id,
        room_id: state.selectedVacantId || `${p.building_id}-01-SIM`
      },
      geometry_and_area: {
        centroid: [p.lon, p.lat],
        footprint_sqm: p.footprint_sqm,
        usable_area_sqm: fin.area,
        building_total_area_sqm: p.total_area_sqm
      },
      catchment_analysis: {
        radius_m: sp.radiusM,
        nearby_osm_buildings: sp.nearbyBldgs.length,
        effective_weighted_demand: sp.weightedDemand,
        competitor_counts: sp.compCounts
      },
      economic_output: {
        selected_category: fin.biz.catKey,
        suitability_score: fin.biz.suitability,
        rec_rent_sqm: fin.biz.recRent,
        noi_yr: fin.noi,
        payback_yr: +fin.payback.toFixed(2),
        roi_pct: +fin.roi.toFixed(1),
        npv_thb: fin.npv
      }
    };
  } else if (state.activePayloadType === "cdc") {
    payload = {
      endpoint: "GET /api/v1/datalake/cdc/spaces?since=2026-11-01T00:00:00Z",
      schema_standard: "MU Data Lake Readiness API (TOR 5.3.9)",
      record: {
        room_id: state.selectedVacantId || `${p.building_id}-01-R01`,
        building_id: p.building_id,
        osm_way_id: p.osm_id,
        usable_area_sqm: fin.area,
        rental_status: state.selectedVacantId ? "VACANT" : "INTERNAL",
        photo_url: `https://minio.mahidol.internal/assets/${p.building_id}.jpg`,
        created_at: "2026-10-15T09:00:00Z",
        updated_at: nowIso,
        deleted_at: null
      }
    };
  } else {
    payload = {
      endpoint: "POST /api/v1/erp/billing/simulate-lease",
      erp_integration: "Mahidol University ERP Accounting Sync (TOR 5.3.9)",
      cost_center: "MU-AMC-SALAYA",
      building_id: p.building_id,
      monthly_rent_thb: Math.round(fin.area * fin.rent),
      allocated_annual_tax_thb: fin.allocTax,
      allocated_annual_maint_thb: fin.allocMaint,
      allocated_insurance_thb: fin.allocIns,
      audit_log_siem: { format: "CEF/JSON", transport: "Syslog over TLS", actor_role: state.role }
    };
  }

  document.getElementById("jsonViewer").textContent = JSON.stringify(payload, null, 2);
}

export function renderPublicEndUserCards({ onSelectVacant }) {
  const container = document.getElementById("publicVacancyCards");
  if (!container) return;

  const includeMwit = document.getElementById("chkMWIT")?.checked || false;
  container.innerHTML = dataStore.vacantSpaces
    .map(v => {
      const sp = runSpatialAnalysis(v.osm_id, 250, v.area_sqm, v.floor, v.has_skywalk, includeMwit);
      const top = sp ? sp.rankings[0] : { recRent: 680, short: "พาณิชย์" };
      return `
        <div class="p-3 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-emerald-500/50 transition space-y-1.5">
          <div class="flex items-center justify-between">
            <span class="font-mono text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">${v.room_id}</span>
            <span class="text-[11px] font-bold text-white">${v.area_sqm} ตร.ม. (ชั้น ${v.floor})</span>
          </div>
          <div class="font-bold text-slate-100">${v.label}</div>
          <p class="text-[11px] text-slate-400">${v.note}</p>
          <div class="flex items-center justify-between pt-1.5 border-t border-slate-800 text-[11px]">
            <span class="text-sky-300">เหมาะกับ: <b>${top.short}</b></span>
            <button data-vacant-id="${v.room_id}" class="public-vacant-btn px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-semibold">ดูพิกัดบนแผนที่</button>
          </div>
        </div>
      `;
    })
    .join("");

  container.querySelectorAll(".public-vacant-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const roomId = btn.getAttribute("data-vacant-id");
      if (onSelectVacant) onSelectVacant(roomId, true);
    });
  });
}

export function saveCurrentScenario() {
  if (!state.lastFinancial) return;
  const f = state.lastFinancial;
  const p = dataStore.buildingByOsm[state.selectedOsmId].properties;

  state.savedScenarios.unshift({
    target: state.selectedVacantId || p.name_th,
    biz: f.biz.short,
    rent: f.rent,
    capex: f.capex,
    noi: f.noi,
    payback: f.payback,
    roi: f.roi,
    npv: f.npv
  });

  document.getElementById("savedScenariosBox").innerHTML = state.savedScenarios
    .slice(0, 4)
    .map(
      (s, i) => `
      <div class="p-2 rounded-lg bg-slate-900/90 border border-slate-700 text-[10px] flex items-center justify-between">
        <div><b class="text-sky-300">#${i + 1} ${s.target}</b> (${s.biz} @${s.rent} บ.)</div>
        <div class="font-mono text-emerald-300">ROI ${s.roi.toFixed(0)}% • ${isFinite(s.payback) ? s.payback.toFixed(2) + " ปี" : "-"}</div>
      </div>
    `
    )
    .join("");
}
