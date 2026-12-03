/**
 * MU Space & Asset Intelligence — Salaya WebGIS Application Entrypoint
 */

import { state, dataStore } from "./state/store.js";
import { loadAllDatasets } from "./services/dataService.js";
import { runSpatialAnalysis } from "./analysis/spatialEngine.js";
import { initMap, setViewMode, resetCamera, switchBasemap } from "./map/mapManager.js";
import {
  addCustomLayers,
  applyLayerVisibility,
  refreshSelectedBuildingOverlay,
  refreshCatchmentOverlay,
  setUploadedGeoJSON
} from "./map/layerManager.js";
import {
  setupDomMarkers,
  updateVacantMarkerActive,
  setMarkersVisibility,
  bindMapInteractions
} from "./map/markerManager.js";
import {
  renderThemeLegend,
  renderVacantSidebarList,
  initSearchBox
} from "./ui/sidebarPanel.js";
import {
  switchTab,
  renderTargetHeader,
  renderAssetTab,
  renderSpatialTab,
  recalcAndRenderFinancial,
  renderApiTab,
  renderPublicEndUserCards,
  saveCurrentScenario
} from "./ui/inspectorPanel.js";
import { initPlanModal, initPdpaModal, initReportModal } from "./ui/modals.js";
import { exportCSV, exportGeoJSON, bindGeoJSONUpload } from "./utils/exporter.js";

const map = initMap("map");

function syncLayersAndMarkers() {
  applyLayerVisibility(map, { setMarkersVisibility, renderThemeLegend });
}

function handleOpenVacantFeasibility(roomId) {
  selectVacantSpace(roomId, false);
  switchTab("spatial");
}

function handleSelectBusinessCategory(catKey) {
  state.selectedBizCat = catKey;
  const rk = state.lastSpatial?.rankings.find(r => r.catKey === catKey);
  if (rk) {
    document.getElementById("slRent").value = rk.recRent;
  }
  renderSpatialTab(state.lastSpatial, { onSelectBusinessCategory: handleSelectBusinessCategory });
  recalcAndRenderFinancial();
  switchTab("financial");
}

function updateAllPanels(autoPickTopBiz = false) {
  const ft = dataStore.buildingByOsm[state.selectedOsmId];
  if (!ft) return;

  const p = ft.properties;
  const vac = state.selectedVacantId
    ? dataStore.vacantSpaces.find(x => x.room_id === state.selectedVacantId)
    : null;
  const area = parseFloat(document.getElementById("slArea").value) || 45;
  const flNo = vac ? vac.floor : (state.selectedFloor === "ALL" ? 1 : parseInt(state.selectedFloor, 10));
  const includeMwit = document.getElementById("chkMWIT").checked;

  // 1. Run Spatial Analysis on real OSM buildings
  const sp = runSpatialAnalysis(p.osm_id, state.catchmentRadius, area, flNo, vac ? vac.has_skywalk : false, includeMwit);
  state.lastSpatial = sp;

  if (autoPickTopBiz && sp && sp.rankings.length) {
    state.selectedBizCat = sp.rankings[0].catKey;
    document.getElementById("slRent").value = sp.rankings[0].recRent;
  }

  // 2. Render Header, Tab 1, Tab 2, Tab 3, Tab 4
  renderTargetHeader(p, vac);
  renderAssetTab(p, vac, {
    onFloorChange: () => refreshSelectedBuildingOverlay(map),
    onOpenVacantFeasibility: handleOpenVacantFeasibility
  });
  renderSpatialTab(sp, { onSelectBusinessCategory: handleSelectBusinessCategory });
  recalcAndRenderFinancial();
  renderApiTab();
  refreshSelectedBuildingOverlay(map);
  refreshCatchmentOverlay(map);
}

function selectVacantSpace(roomId, fly = true) {
  const v = dataStore.vacantSpaces.find(x => x.room_id === roomId);
  if (!v) return;

  state.selectedVacantId = v.room_id;
  state.selectedOsmId = v.osm_id;
  state.selectedFloor = String(v.floor);

  document.getElementById("slArea").value = v.area_sqm;
  document.getElementById("slCapex").value = v.default_capex;

  updateVacantMarkerActive(v.room_id);
  renderVacantSidebarList({ onSelectVacant: selectVacantSpace });
  updateAllPanels(true);

  const b = dataStore.buildingByOsm[v.osm_id];
  if (fly && b) {
    map.flyTo({ center: [b.properties.lon, b.properties.lat], zoom: 16.5, duration: 850 });
  }
}

function selectBuilding(osmId, fly = true) {
  const b = dataStore.buildingByOsm[osmId];
  if (!b) return;

  state.selectedOsmId = osmId;
  const vac = dataStore.vacantByOsm[osmId];
  state.selectedVacantId = vac ? vac.room_id : null;
  state.selectedFloor = "ALL";

  if (vac) {
    document.getElementById("slArea").value = vac.area_sqm;
    document.getElementById("slCapex").value = vac.default_capex;
  } else {
    document.getElementById("slArea").value = 40;
    document.getElementById("slCapex").value = 300000;
  }

  updateVacantMarkerActive(state.selectedVacantId);
  renderVacantSidebarList({ onSelectVacant: selectVacantSpace });
  updateAllPanels(true);

  if (fly) {
    map.flyTo({ center: [b.properties.lon, b.properties.lat], zoom: 16.4, duration: 850 });
  }
}

function wireControls() {
  // View Modes: 2D / 3D / Plan Orientation
  document.getElementById("btnMode2D").addEventListener("click", () => setViewMode(map, "2D", syncLayersAndMarkers));
  document.getElementById("btnMode3D").addEventListener("click", () => setViewMode(map, "3D", syncLayersAndMarkers));
  document.getElementById("btnModePlanOrient").addEventListener("click", () => setViewMode(map, "PLAN", syncLayersAndMarkers));

  // Basemap Switcher
  document.getElementById("selectBasemap").addEventListener("change", (e) => {
    switchBasemap(map, e.target.value, () => {
      addCustomLayers(map, {
        onLayersReady: () => {
          syncLayersAndMarkers();
          refreshSelectedBuildingOverlay(map);
          refreshCatchmentOverlay(map);
        }
      });
    });
  });

  // Thematic Color Mode
  document.getElementById("selectTheme").addEventListener("change", (e) => {
    state.theme = e.target.value;
    syncLayersAndMarkers();
  });

  // Layer Checkboxes
  ["chkBuildings", "chkLabels", "chkCatchment", "chkCompetitors", "chkVacantPins", "chkAux", "chkMWIT"].forEach(id => {
    document.getElementById(id).addEventListener("change", () => {
      syncLayersAndMarkers();
      if (id === "chkMWIT") updateAllPanels(false);
    });
  });

  // 3D Height Scale Slider
  document.getElementById("sliderHeightScale").addEventListener("input", (e) => {
    state.heightScale = parseFloat(e.target.value);
    document.getElementById("valHeightScale").textContent = `${state.heightScale.toFixed(1)}x`;
    syncLayersAndMarkers();
    refreshSelectedBuildingOverlay(map);
  });

  // Reset Camera
  document.getElementById("btnResetCamera").addEventListener("click", () => resetCamera(map));

  // Search OSM Buildings
  initSearchBox({ onSelectBuilding: selectBuilding });

  // Inspector Tabs
  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => switchTab(btn.getAttribute("data-tab")));
  });

  // Catchment Radius Buttons
  document.querySelectorAll(".radius-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      state.catchmentRadius = parseInt(btn.getAttribute("data-radius"), 10);
      document.querySelectorAll(".radius-btn").forEach(b => {
        const act = parseInt(b.getAttribute("data-radius"), 10) === state.catchmentRadius;
        b.className = act
          ? "radius-btn py-1.5 rounded-lg bg-sky-600 text-white border border-sky-400 font-semibold transition"
          : "radius-btn py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-semibold transition";
      });
      updateAllPanels(false);
    });
  });

  // Financial Sliders
  ["slArea", "slCapex", "slRent", "slOcc", "slTerm", "slDisc"].forEach(id => {
    document.getElementById(id).addEventListener("input", () => {
      if (id === "slArea") {
        updateAllPanels(false);
      } else {
        recalcAndRenderFinancial();
      }
    });
  });

  // Save Scenario
  document.getElementById("btnSaveScenario").addEventListener("click", saveCurrentScenario);

  // API Payload Switcher & Copy JSON
  document.querySelectorAll(".payload-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      state.activePayloadType = btn.getAttribute("data-payload");
      document.querySelectorAll(".payload-btn").forEach(b => {
        const act = b.getAttribute("data-payload") === state.activePayloadType;
        b.className = act
          ? "payload-btn px-2 py-1 rounded bg-sky-600 text-white text-[10px] font-semibold"
          : "payload-btn px-2 py-1 rounded bg-slate-800 text-slate-300 text-[10px] font-semibold";
      });
      renderApiTab();
    });
  });

  document.getElementById("btnCopyJson").addEventListener("click", () => {
    navigator.clipboard.writeText(document.getElementById("jsonViewer").textContent);
    const btn = document.getElementById("btnCopyJson");
    btn.innerHTML = `<i class="fa-solid fa-check text-emerald-400 mr-0.5"></i>คัดลอกแล้ว`;
    setTimeout(() => {
      btn.innerHTML = `<i class="fa-regular fa-copy mr-0.5"></i>คัดลอก`;
    }, 1500);
  });

  // Modals (Official Plan, PDPA/RBAC, Executive Report)
  initPlanModal({ onSyncPlanOrient: () => setViewMode(map, "PLAN", syncLayersAndMarkers) });
  initPdpaModal({
    onSwitchBackToTab: switchTab,
    onRenderApiTab: renderApiTab,
    onRenderPublicCards: () => renderPublicEndUserCards({ onSelectVacant: selectVacantSpace })
  });
  initReportModal();

  // Export & Upload GeoJSON
  document.getElementById("btnDownloadCSV").addEventListener("click", exportCSV);
  document.getElementById("btnReportCSV").addEventListener("click", exportCSV);
  document.getElementById("btnDownloadGeoJSON").addEventListener("click", exportGeoJSON);
  bindGeoJSONUpload({ onGeoJSONLoaded: (gj) => setUploadedGeoJSON(map, gj) });

  // Mobile drawer toggles
  document.getElementById("btnToggleLeft").addEventListener("click", () => {
    document.getElementById("left-panel").classList.toggle("hidden");
  });
  document.getElementById("btnToggleRight").addEventListener("click", () => {
    document.getElementById("right-panel").classList.toggle("hidden");
  });
}

// =========================================================================
// BOOTSTRAP: Wait for both MapLibre load & Async Spatial Datasets
// =========================================================================
async function bootstrap() {
  const t0 = performance.now();
  const mapReady = new Promise(resolve => {
    if (map.loaded()) resolve();
    else map.once("load", resolve);
  });

  try {
    await Promise.all([loadAllDatasets(), mapReady]);

    addCustomLayers(map, {
      onLayersReady: () => {
        syncLayersAndMarkers();
        refreshSelectedBuildingOverlay(map);
        refreshCatchmentOverlay(map);
      }
    });
    setupDomMarkers(map, { onSelectVacant: selectVacantSpace });
    bindMapInteractions(map, {
      onSelectVacant: selectVacantSpace,
      onSelectBuilding: selectBuilding
    });
    wireControls();

    renderVacantSidebarList({ onSelectVacant: selectVacantSpace });
    selectVacantSpace("SLY-MLC-01-C04", false);

    const elapsedSec = ((performance.now() - t0) / 1000).toFixed(2);
    const perfBadge = document.getElementById("perfBadge");
    if (perfBadge) {
      perfBadge.innerHTML = `<i class="fa-solid fa-bolt mr-0.5"></i>Response: ${elapsedSec}s (SLA ≤ 3.0s)`;
    }
  } catch (err) {
    console.error("MU WebGIS bootstrap error:", err);
    const banner = document.createElement("div");
    banner.className = "fixed inset-x-4 top-20 z-50 max-w-xl mx-auto p-4 rounded-xl bg-rose-950/95 border border-rose-500 text-rose-100 text-xs shadow-2xl";
    banner.innerHTML = `
      <div class="font-bold text-sm mb-1"><i class="fa-solid fa-triangle-exclamation mr-1.5 text-amber-400"></i>ไม่สามารถโหลดชั้นข้อมูล GeoJSON ได้</div>
      <p class="text-rose-200 mb-1">${err.message}</p>
      <p class="text-slate-300">หมายเหตุ: เว็บนี้ใช้ ES Modules และ fetch() โหลด GeoJSON — กรุณาเปิดผ่าน Local Server (เช่น Live Server / Vercel) แทนการดับเบิลคลิกไฟล์แบบ file://</p>
    `;
    document.body.appendChild(banner);
  }
}

bootstrap();
