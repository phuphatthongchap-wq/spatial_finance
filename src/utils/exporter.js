/**
 * Data Import/Export Utilities: CSV Feasibility Export, Enriched GeoJSON Export & Custom QGIS GeoJSON Upload
 */

import { state, dataStore } from "../state/store.js";

export function exportCSV() {
  const ft = dataStore.buildingByOsm[state.selectedOsmId];
  if (!ft || !state.lastFinancial || !state.lastSpatial) return;

  const p = ft.properties;
  const f = state.lastFinancial;
  const sp = state.lastSpatial;

  const rows = [
    ["Field", "Value"],
    ["Campus", "Mahidol University Salaya"],
    ["Building_ID", p.building_id],
    ["Plan_No", p.plan_no],
    ["OSM_ID", p.osm_id],
    ["Building_Name", p.name_th],
    ["Target_Room_ID", state.selectedVacantId || "CUSTOM_SIM"],
    ["Area_SQM", f.area],
    ["Catchment_Radius_M", sp.radiusM],
    ["Effective_Demand_Deff", sp.weightedDemand],
    ["Business_Category", f.biz.name],
    ["Suitability_Score", f.biz.suitability],
    ["Recommended_Rent_SQM", f.biz.recRent],
    ["Target_Rent_SQM", f.rent],
    ["CAPEX_THB", f.capex],
    ["Annual_EGI_THB", f.egi],
    ["Annual_OPEX_THB", f.opex],
    ["Annual_NOI_THB", f.noi],
    ["Payback_Years", isFinite(f.payback) ? f.payback.toFixed(2) : "N/A"],
    ["Simple_ROI_Pct", f.roi.toFixed(2)],
    ["BreakEven_Rent_SQM", Math.round(f.breakEvenRent)],
    ["NPV_THB", f.npv],
    ["Asset_Yield_Pct", f.assetYield.toFixed(2)]
  ];

  const csv = "\uFEFF" + rows.map(r => r.map(x => `"${String(x).replace(/"/g, '""')}"`).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
  a.download = `MU_Feasibility_${state.selectedVacantId || p.building_id}.csv`;
  a.click();
}

export function exportGeoJSON() {
  if (!dataStore.salayaGeoJSON) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(dataStore.salayaGeoJSON)], { type: "application/geo+json" }));
  a.download = "mu_salaya_enriched_webgis.geojson";
  a.click();
}

export function bindGeoJSONUpload({ onGeoJSONLoaded }) {
  const input = document.getElementById("inputGeoJSONUpload");
  if (!input) return;

  input.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const gj = JSON.parse(ev.target.result);
        const ok = onGeoJSONLoaded ? onGeoJSONLoaded(gj) : false;
        if (ok) {
          alert(`นำเข้าชั้นข้อมูล "${file.name}" สำเร็จ (${(gj.features || []).length} features)`);
        }
      } catch (err) {
        alert("ไม่สามารถอ่านไฟล์ GeoJSON ได้: " + err.message);
      }
    };
    reader.readAsText(file);
  });
}
