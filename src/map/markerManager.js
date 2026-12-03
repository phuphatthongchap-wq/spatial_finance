/**
 * Marker & Map Interaction Manager: Pulsing Vacant Pins, Campus Gates, Popups & Coordinates
 */

import { state, dataStore } from "../state/store.js";

const vacantMarkers = [];
const gateMarkers = [];
let activePopup = null;

export function setupDomMarkers(map, { onSelectVacant }) {
  // Clear old markers
  vacantMarkers.forEach(m => m.marker.remove());
  vacantMarkers.length = 0;
  gateMarkers.forEach(m => m.remove());
  gateMarkers.length = 0;

  // Vacant Pulsing Markers
  dataStore.vacantSpaces.forEach(v => {
    const b = dataStore.buildingByOsm[v.osm_id];
    if (!b) return;
    const el = document.createElement("div");
    el.className = "pulse-pin" + (v.room_id === state.selectedVacantId ? " active" : "");
    el.title = `${v.room_id} — ${v.label} (${v.area_sqm} ตร.ม.)`;
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      if (onSelectVacant) onSelectVacant(v.room_id, true);
    });
    const marker = new window.maplibregl.Marker({ element: el })
      .setLngLat([b.properties.lon, b.properties.lat])
      .addTo(map);
    vacantMarkers.push({ room_id: v.room_id, el, marker });
  });

  // Campus Gate Badges
  dataStore.campusGates.forEach(g => {
    const el = document.createElement("div");
    el.className = "gate-badge";
    el.innerHTML = `<i class="fa-solid fa-archway mr-1"></i>${g.name}`;
    const marker = new window.maplibregl.Marker({ element: el })
      .setLngLat([g.lon, g.lat])
      .addTo(map);
    gateMarkers.push(marker);
  });
}

export function updateVacantMarkerActive(roomId) {
  vacantMarkers.forEach(m => m.el.classList.toggle("active", m.room_id === roomId));
}

export function setMarkersVisibility(showVacantPins, showGateLabels) {
  vacantMarkers.forEach(m => {
    m.el.style.display = showVacantPins ? "block" : "none";
  });
  gateMarkers.forEach(m => {
    m.getElement().style.display = showGateLabels ? "block" : "none";
  });
}

export function bindMapInteractions(map, { onSelectVacant, onSelectBuilding }) {
  const clickableLayers = ["bldg-3d-extrude", "bldg-3d-slabs", "bldg-3d-roofs", "bldg-2d-fill", "plan-labels-circle"];

  clickableLayers.forEach(lid => {
    map.on("click", lid, (e) => {
      if (!e.features || !e.features.length) return;
      const rawProps = e.features[0].properties;
      const fullFt = dataStore.buildingByOsm[rawProps.osm_id];
      const props = fullFt ? fullFt.properties : rawProps;
      const vac = dataStore.vacantByOsm[props.osm_id];

      if (vac && onSelectVacant) {
        onSelectVacant(vac.room_id, false);
      } else if (onSelectBuilding) {
        onSelectBuilding(props.osm_id, false);
      }

      if (activePopup) activePopup.remove();
      activePopup = new window.maplibregl.Popup({ closeButton: true, offset: 12 })
        .setLngLat(e.lngLat)
        .setHTML(`
          <div class="text-xs space-y-0.5">
            <div class="font-bold text-sky-300">${props.plan_no ? "#" + props.plan_no + " " : ""}${props.name_th}</div>
            <div class="text-[10px] text-slate-400">OSM way/${props.osm_id} • ${props.levels} ชั้น (${props.height_m} ม.)</div>
            <div class="text-[11px] text-slate-200">พื้นที่ฐาน: <b>${Number(props.footprint_sqm).toLocaleString()}</b> ตร.ม. | ความจุ: <b>${Number(props.capacity_persons).toLocaleString()}</b> คน</div>
            ${vac ? `<div class="text-[11px] text-emerald-400 font-semibold mt-1">🟢 มีพื้นที่ว่างให้เช่า: ${vac.room_id} (${vac.area_sqm} ตร.ม.)</div>` : ""}
          </div>
        `)
        .addTo(map);
    });

    map.on("mouseenter", lid, () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", lid, () => {
      map.getCanvas().style.cursor = "";
    });
  });

  map.on("click", "competitors-circle", (e) => {
    if (!e.features || !e.features.length) return;
    const p = e.features[0].properties;
    if (activePopup) activePopup.remove();
    activePopup = new window.maplibregl.Popup({ offset: 10 })
      .setLngLat(e.lngLat)
      .setHTML(`
        <div class="text-xs">
          <div class="font-bold text-amber-300"><i class="fa-solid fa-store mr-1"></i>${p.name}</div>
          <div class="text-[11px] text-slate-300">อาคาร: ${p.bldg_name}</div>
          <div class="text-[11px] text-emerald-300">ค่าเช่าปัจจุบัน: <b>${p.rent_sqm}</b> บาท/ตร.ม. (${p.area} ตร.ม.)</div>
        </div>
      `)
      .addTo(map);
  });

  map.on("mousemove", (e) => {
    const coordEl = document.getElementById("cursorCoord");
    if (coordEl) {
      coordEl.textContent = `${e.lngLat.lat.toFixed(5)}° N, ${e.lngLat.lng.toFixed(5)}° E`;
    }
  });
}
