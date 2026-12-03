/**
 * Data Service: Async GeoJSON & Commercial Dataset Loader + Spatial Enrichment
 */

import { DATA_URLS } from "../config/mapConfig.js";
import { dataStore } from "../state/store.js";

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to load ${url} (${res.status} ${res.statusText})`);
  }
  return res.json();
}

export async function loadAllDatasets() {
  const [geoJSON, gates, vacantSpaces, rawTenants] = await Promise.all([
    fetchJson(DATA_URLS.buildingsGeoJSON),
    fetchJson(DATA_URLS.campusGates),
    fetchJson(DATA_URLS.vacantSpaces),
    fetchJson(DATA_URLS.activeTenants)
  ]);

  // 1. Build OSM building lookup index
  const buildingByOsm = {};
  geoJSON.features.forEach(ft => {
    buildingByOsm[ft.properties.osm_id] = ft;
  });

  // 2. Anchor commercial tenants to real OSM building coordinates
  const activeTenants = rawTenants.map((t, idx) => {
    const b = buildingByOsm[t.osm_id];
    const angle = (idx * 73) * Math.PI / 180;
    return {
      ...t,
      lon: b ? b.properties.lon + Math.cos(angle) * 0.00018 : 100.322,
      lat: b ? b.properties.lat + Math.sin(angle) * 0.00015 : 13.794,
      bldg_name: b ? b.properties.name_th : "ศาลายา"
    };
  });

  // 3. Build vacant & tenant count lookup indexes
  const vacantByOsm = {};
  vacantSpaces.forEach(v => {
    vacantByOsm[v.osm_id] = v;
  });

  const tenantCountByOsm = {};
  activeTenants.forEach(t => {
    tenantCountByOsm[t.osm_id] = (tenantCountByOsm[t.osm_id] || 0) + 1;
  });

  // 4. Enrich GeoJSON features with commercial & ROI attributes
  geoJSON.features.forEach(ft => {
    const p = ft.properties;
    p.has_vacant = Boolean(vacantByOsm[p.osm_id]);
    p.tenant_count = tenantCountByOsm[p.osm_id] || 0;
    const basePot = p.has_vacant
      ? 165
      : p.tenant_count > 0
      ? 120
      : (p.capacity_persons > 1200 ? 135 : p.capacity_persons > 500 ? 90 : 45);
    p.est_roi_pct = p.is_bldg ? Math.min(220, Math.round(basePot + (p.capacity_persons / 120))) : 0;
  });

  // Commit to shared dataStore
  dataStore.salayaGeoJSON = geoJSON;
  dataStore.campusGates = gates;
  dataStore.vacantSpaces = vacantSpaces;
  dataStore.activeTenants = activeTenants;
  dataStore.buildingByOsm = buildingByOsm;
  dataStore.vacantByOsm = vacantByOsm;
  dataStore.tenantCountByOsm = tenantCountByOsm;

  return dataStore;
}
