/**
 * Left Sidebar UI: Thematic Legend, Vacant Commercial List & Building Search
 */

import { CATEGORY_COLORS } from "../config/mapConfig.js";
import { state, dataStore } from "../state/store.js";

export function renderThemeLegend() {
  const box = document.getElementById("themeLegend");
  if (!box) return;

  if (state.theme === "CATEGORY") {
    const keys = ["COMMERCIAL_HUB", "EDUCATION", "MEDICAL", "RESEARCH", "ADMIN", "DORMITORY", "SPORTS", "GREEN_PARK"];
    box.innerHTML = keys
      .map(k => `<div class="flex items-center gap-1.5 truncate"><span class="w-2.5 h-2.5 rounded-sm shrink-0" style="background:${CATEGORY_COLORS[k].color}"></span>${CATEGORY_COLORS[k].label}</div>`)
      .join("");
  } else if (state.theme === "VACANCY") {
    box.innerHTML = `
      <div class="flex items-center gap-1.5 col-span-2"><span class="w-2.5 h-2.5 rounded-sm bg-emerald-500"></span>มีพื้นที่พาณิชย์ว่างพร้อมเช่า (8 อาคาร)</div>
      <div class="flex items-center gap-1.5 col-span-2"><span class="w-2.5 h-2.5 rounded-sm bg-amber-500"></span>มีร้านค้าเช่าพาณิชย์ปัจจุบัน</div>
      <div class="flex items-center gap-1.5 col-span-2"><span class="w-2.5 h-2.5 rounded-sm bg-slate-600"></span>อาคารเรียน/สำนักงานทั่วไป</div>
    `;
  } else if (state.theme === "DEMAND") {
    box.innerHTML = `
      <div class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-sky-600"></span>&lt; 800 คน</div>
      <div class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-yellow-500"></span>800–1,800 คน</div>
      <div class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-orange-500"></span>1,800–2,800 คน</div>
      <div class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-red-500"></span>&gt; 2,800 คน</div>
    `;
  } else {
    box.innerHTML = `
      <div class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-sky-400"></span>ROI &lt; 100%</div>
      <div class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-green-500"></span>ROI 100–140%</div>
      <div class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-amber-500"></span>ROI 140–180%</div>
      <div class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-pink-500"></span>ROI &gt; 180%</div>
    `;
  }
}

export function renderVacantSidebarList({ onSelectVacant }) {
  const box = document.getElementById("vacantList");
  if (!box) return;

  box.innerHTML = dataStore.vacantSpaces
    .map(v => {
      const active = v.room_id === state.selectedVacantId;
      return `
        <button data-vacant-id="${v.room_id}"
          class="vacant-item-btn w-full text-left p-2.5 rounded-xl border transition flex items-center justify-between gap-2 relative overflow-hidden ${active ? "bg-gradient-to-r from-emerald-950/80 to-slate-900/90 border-emerald-400/70 text-white shadow-lg shadow-emerald-950/40" : "bg-slate-900/65 border-slate-800/90 hover:border-slate-600 text-slate-200"}">
          <span class="absolute left-0 top-0 bottom-0 w-1 ${active ? "bg-emerald-400" : "bg-slate-700"}"></span>
          <div class="min-w-0 pl-1.5">
            <div class="font-semibold text-[11px] truncate">${v.label}</div>
            <div class="text-[10px] text-slate-400 font-mono flex items-center gap-1.5 mt-0.5">
              <span>${v.room_id}</span>
              <span class="text-slate-600">•</span>
              <span class="text-sky-300">ชั้น ${v.floor}</span>
            </div>
          </div>
          <span class="shrink-0 px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono text-[10px] font-bold">${v.area_sqm} ตร.ม.</span>
        </button>
      `;
    })
    .join("");

  box.querySelectorAll(".vacant-item-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const roomId = btn.getAttribute("data-vacant-id");
      if (onSelectVacant) onSelectVacant(roomId, true);
    });
  });
}

export function initSearchBox({ onSelectBuilding }) {
  const searchInput = document.getElementById("inputSearch");
  const searchDrop = document.getElementById("searchDropdown");
  if (!searchInput || !searchDrop) return;

  searchInput.addEventListener("input", (e) => {
    const q = e.target.value.trim().toLowerCase();
    if (!q) {
      searchDrop.classList.add("hidden");
      return;
    }

    const matches = dataStore.salayaGeoJSON.features
      .filter(ft => {
        const p = ft.properties;
        return (
          p.is_bldg &&
          (
            (p.name_th || "").toLowerCase().includes(q) ||
            (p.name_en || "").toLowerCase().includes(q) ||
            ("#" + (p.plan_no || "")).toLowerCase().includes(q) ||
            (p.osm_id || "").includes(q)
          )
        );
      })
      .slice(0, 10);

    if (!matches.length) {
      searchDrop.innerHTML = `<div class="p-2 text-[11px] text-slate-500">ไม่พบอาคารที่ตรงกับคำค้น</div>`;
    } else {
      searchDrop.innerHTML = matches
        .map(ft => {
          const p = ft.properties;
          return `
            <button data-osm-id="${p.osm_id}"
              class="search-result-btn w-full text-left px-2.5 py-1.5 rounded bg-slate-900 hover:bg-sky-900/50 border border-slate-800 flex items-center justify-between text-[11px]">
              <span class="truncate pr-2">${p.plan_no ? '<b class="text-amber-300">#' + p.plan_no + "</b> " : ""}${p.name_th}</span>
              <span class="text-[10px] text-slate-400 shrink-0">${p.levels} ชั้น</span>
            </button>
          `;
        })
        .join("");

      searchDrop.querySelectorAll(".search-result-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          const osmId = btn.getAttribute("data-osm-id");
          searchDrop.classList.add("hidden");
          if (onSelectBuilding) onSelectBuilding(osmId, true);
        });
      });
    }

    searchDrop.classList.remove("hidden");
  });
}
