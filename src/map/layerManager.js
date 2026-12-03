/**
 * Layer Manager: Thematic Color Expressions, Custom GIS Sources/Layers, 3D Floor Slice & Catchment Buffer
 */

import { BUSINESS_RULES } from "../config/mapConfig.js";
import { state, dataStore } from "../state/store.js";
import { createCirclePolygon } from "../analysis/spatialEngine.js";

export function getColorExpression(theme) {
  if (theme === "CATEGORY") {
    return [
      "match", ["get", "category"],
      "COMMERCIAL_HUB", "#f59e0b",
      "EDUCATION", "#38bdf8",
      "MEDICAL", "#f43f5e",
      "RESEARCH", "#14b8a6",
      "ADMIN", "#6366f1",
      "DORMITORY", "#a855f7",
      "SPORTS", "#22c55e",
      "CULTURAL", "#ec4899",
      "MWIT_SCHOOL", "#64748b",
      "UTILITY", "#94a3b8",
      "GREEN_PARK", "#15803d",
      "PARKING", "#334155",
      "WATER", "#0284c7",
      "#475569"
    ];
  }
  if (theme === "VACANCY") {
    return [
      "case",
      ["==", ["get", "has_vacant"], true], "#10b981",
      [">", ["get", "tenant_count"], 0], "#f59e0b",
      "#334155"
    ];
  }
  if (theme === "DEMAND") {
    return [
      "interpolate", ["linear"], ["get", "capacity_persons"],
      0, "#1e293b",
      400, "#0284c7",
      1200, "#eab308",
      2500, "#f97316",
      3800, "#ef4444"
    ];
  }
  // ROI mode
  return [
    "interpolate", ["linear"], ["get", "est_roi_pct"],
    0, "#1e293b",
    70, "#38bdf8",
    120, "#22c55e",
    160, "#f59e0b",
    200, "#ec4899"
  ];
}

export function addCustomLayers(map, { onLayersReady } = {}) {
  // 1. Main Salaya QGIS/OSM GeoJSON Source
  map.addSource("salaya-osm", { type: "geojson", data: dataStore.salayaGeoJSON });

  // 2. Aux Features (Parking, Swimming Pools, Green Areas)
  map.addLayer({
    id: "aux-fill",
    type: "fill",
    source: "salaya-osm",
    filter: ["==", ["get", "is_bldg"], false],
    paint: {
      "fill-color": getColorExpression("CATEGORY"),
      "fill-opacity": 0.45
    }
  });

  // 3. Catchment Buffer & Spokes Source
  map.addSource("catchment-src", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  map.addLayer({
    id: "catchment-fill",
    type: "fill",
    source: "catchment-src",
    filter: ["==", ["geometry-type"], "Polygon"],
    paint: { "fill-color": "#38bdf8", "fill-opacity": 0.11 }
  });
  map.addLayer({
    id: "catchment-line",
    type: "line",
    source: "catchment-src",
    filter: ["==", ["geometry-type"], "Polygon"],
    paint: { "line-color": "#38bdf8", "line-width": 2, "line-dasharray": [4, 3] }
  });
  map.addLayer({
    id: "catchment-spokes",
    type: "line",
    source: "catchment-src",
    filter: ["==", ["geometry-type"], "LineString"],
    paint: { "line-color": "#7dd3fc", "line-width": 1.2, "line-opacity": 0.55 }
  });

  // 4. 2D Building Footprint Fill & Outline
  map.addLayer({
    id: "bldg-2d-fill",
    type: "fill",
    source: "salaya-osm",
    filter: ["all", ["==", ["get", "is_bldg"], true], ["==", ["get", "is_mwit"], false]],
    paint: {
      "fill-color": getColorExpression(state.theme),
      "fill-opacity": state.viewMode === "3D" ? 0.0 : 0.72
    }
  });
  map.addLayer({
    id: "bldg-2d-outline",
    type: "line",
    source: "salaya-osm",
    filter: ["all", ["==", ["get", "is_bldg"], true], ["==", ["get", "is_mwit"], false]],
    paint: {
      "line-color": "#0f172a",
      "line-width": 1.2
    }
  });

  // 5. 3D Building Extrusion (LOD 1-2 from real OSM height / levels * 3.8m)
  map.addLayer({
    id: "bldg-3d-extrude",
    type: "fill-extrusion",
    source: "salaya-osm",
    filter: ["all", ["==", ["get", "is_bldg"], true], ["==", ["get", "is_mwit"], false]],
    paint: {
      "fill-extrusion-color": getColorExpression(state.theme),
      "fill-extrusion-height": ["*", ["get", "height_m"], state.heightScale],
      "fill-extrusion-base": 0,
      "fill-extrusion-opacity": state.viewMode === "3D" ? 0.84 : 0.0
    }
  });

  // 6. Selected Building Highlight & 3D Floor Isolation Slice
  map.addSource("selected-bldg-src", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  map.addLayer({
    id: "selected-bldg-outline",
    type: "line",
    source: "selected-bldg-src",
    paint: { "line-color": "#facc15", "line-width": 3.5 }
  });
  map.addLayer({
    id: "selected-floor-slice",
    type: "fill-extrusion",
    source: "selected-bldg-src",
    paint: {
      "fill-extrusion-color": "#facc15",
      "fill-extrusion-base": ["get", "slice_base"],
      "fill-extrusion-height": ["get", "slice_top"],
      "fill-extrusion-opacity": 0.96
    }
  });

  // 7. Competitors Points Source
  const compGeoJSON = {
    type: "FeatureCollection",
    features: dataStore.activeTenants.map(t => ({
      type: "Feature",
      properties: { ...t, color: (BUSINESS_RULES[t.cat] || { color: "#f59e0b" }).color },
      geometry: { type: "Point", coordinates: [t.lon, t.lat] }
    }))
  };
  map.addSource("competitors-src", { type: "geojson", data: compGeoJSON });
  map.addLayer({
    id: "competitors-circle",
    type: "circle",
    source: "competitors-src",
    paint: {
      "circle-radius": 5.5,
      "circle-color": ["get", "color"],
      "circle-stroke-color": "#0f172a",
      "circle-stroke-width": 1.6,
      "circle-opacity": 0.95
    }
  });

  // 8. Official Salaya Plan Labels (#1–#66)
  const labelFeatures = dataStore.salayaGeoJSON.features
    .filter(ft => ft.properties.is_bldg && ft.properties.plan_no)
    .map(ft => ({
      type: "Feature",
      properties: {
        osm_id: ft.properties.osm_id,
        is_mwit: ft.properties.is_mwit,
        label: `#${ft.properties.plan_no}`
      },
      geometry: { type: "Point", coordinates: [ft.properties.lon, ft.properties.lat] }
    }));
  map.addSource("plan-labels-src", { type: "geojson", data: { type: "FeatureCollection", features: labelFeatures } });
  map.addLayer({
    id: "plan-labels-circle",
    type: "circle",
    source: "plan-labels-src",
    paint: {
      "circle-radius": 10,
      "circle-color": "rgba(15, 23, 42, 0.86)",
      "circle-stroke-color": "#38bdf8",
      "circle-stroke-width": 1.2
    }
  });
  map.addLayer({
    id: "plan-labels-text",
    type: "symbol",
    source: "plan-labels-src",
    layout: {
      "text-field": ["get", "label"],
      "text-font": ["Open Sans Semibold"],
      "text-size": 10,
      "text-allow-overlap": false
    },
    paint: {
      "text-color": "#f8fafc",
      "text-halo-color": "#0f172a",
      "text-halo-width": 1
    }
  });

  // 9. Uploaded Extra QGIS GeoJSON Layer
  map.addSource("uploaded-geojson-src", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  map.addLayer({
    id: "uploaded-geojson-fill",
    type: "fill",
    source: "uploaded-geojson-src",
    paint: { "fill-color": "#ec4899", "fill-opacity": 0.45 }
  });
  map.addLayer({
    id: "uploaded-geojson-line",
    type: "line",
    source: "uploaded-geojson-src",
    paint: { "line-color": "#f472b6", "line-width": 2 }
  });

  if (onLayersReady) onLayersReady();
}

export function applyLayerVisibility(map, { setMarkersVisibility, renderThemeLegend }) {
  if (!map.getLayer("bldg-3d-extrude")) return;

  const showBldg = document.getElementById("chkBuildings").checked;
  const showLabels = document.getElementById("chkLabels").checked;
  const showCatch = document.getElementById("chkCatchment").checked;
  const showComp = document.getElementById("chkCompetitors").checked;
  const showVac = document.getElementById("chkVacantPins").checked;
  const showAux = document.getElementById("chkAux").checked;
  const showMwit = document.getElementById("chkMWIT").checked;

  const bldgFilter = showMwit
    ? ["==", ["get", "is_bldg"], true]
    : ["all", ["==", ["get", "is_bldg"], true], ["==", ["get", "is_mwit"], false]];

  map.setFilter("bldg-3d-extrude", bldgFilter);
  map.setFilter("bldg-2d-fill", bldgFilter);
  map.setFilter("bldg-2d-outline", bldgFilter);

  const lblFilter = showMwit ? ["has", "label"] : ["==", ["get", "is_mwit"], false];
  map.setFilter("plan-labels-circle", lblFilter);
  map.setFilter("plan-labels-text", lblFilter);

  document.getElementById("hdr-bldg-count").textContent = showMwit ? "115" : "99";

  map.setLayoutProperty("bldg-3d-extrude", "visibility", showBldg ? "visible" : "none");
  map.setLayoutProperty("bldg-2d-fill", "visibility", showBldg ? "visible" : "none");
  map.setLayoutProperty("bldg-2d-outline", "visibility", showBldg ? "visible" : "none");
  map.setLayoutProperty("aux-fill", "visibility", showAux ? "visible" : "none");
  map.setLayoutProperty("plan-labels-circle", "visibility", showLabels ? "visible" : "none");
  map.setLayoutProperty("plan-labels-text", "visibility", showLabels ? "visible" : "none");
  map.setLayoutProperty("catchment-fill", "visibility", showCatch ? "visible" : "none");
  map.setLayoutProperty("catchment-line", "visibility", showCatch ? "visible" : "none");
  map.setLayoutProperty("catchment-spokes", "visibility", showCatch ? "visible" : "none");
  map.setLayoutProperty("competitors-circle", "visibility", showComp ? "visible" : "none");

  if (setMarkersVisibility) {
    setMarkersVisibility(showVac, showLabels);
  }

  // Update 2D vs 3D opacity
  const is3D = state.viewMode === "3D";
  map.setPaintProperty("bldg-3d-extrude", "fill-extrusion-opacity", is3D ? 0.84 : 0.0);
  map.setPaintProperty("bldg-3d-extrude", "fill-extrusion-height", ["*", ["get", "height_m"], state.heightScale]);
  map.setPaintProperty("bldg-2d-fill", "fill-opacity", is3D ? 0.0 : 0.72);
  map.setPaintProperty("selected-floor-slice", "fill-extrusion-opacity", is3D ? 0.96 : 0.0);

  // Update thematic color
  const colorExpr = getColorExpression(state.theme);
  map.setPaintProperty("bldg-3d-extrude", "fill-extrusion-color", colorExpr);
  map.setPaintProperty("bldg-2d-fill", "fill-color", colorExpr);

  if (renderThemeLegend) renderThemeLegend();
}

export function refreshSelectedBuildingOverlay(map) {
  if (!map.getSource("selected-bldg-src")) return;
  const ft = dataStore.buildingByOsm[state.selectedOsmId];
  if (!ft) return;

  const p = ft.properties;
  const lvls = Math.max(1, p.levels || 3);
  const totalH = p.height_m * state.heightScale;
  const flH = totalH / lvls;

  let sliceBase = 0;
  let sliceTop = totalH + 0.4;
  if (state.selectedFloor !== "ALL") {
    const fNum = parseInt(state.selectedFloor, 10);
    sliceBase = Math.max(0, (fNum - 1) * flH);
    sliceTop = fNum * flH + 0.2;
  }

  map.getSource("selected-bldg-src").setData({
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { slice_base: sliceBase, slice_top: sliceTop },
        geometry: ft.geometry
      }
    ]
  });
}

export function refreshCatchmentOverlay(map) {
  if (!map.getSource("catchment-src") || !state.lastSpatial) return;
  const sp = state.lastSpatial;
  const tp = sp.targetProps;
  const features = [createCirclePolygon(tp.lon, tp.lat, sp.radiusM)];

  // Add geodesic demand spokes to top 14 surrounding buildings inside radius
  sp.nearbyBldgs.slice(1, 15).forEach(nb => {
    features.push({
      type: "Feature",
      properties: { dist_m: nb.dist_m },
      geometry: { type: "LineString", coordinates: [[tp.lon, tp.lat], [nb.lon, nb.lat]] }
    });
  });

  map.getSource("catchment-src").setData({ type: "FeatureCollection", features });
}

export function setUploadedGeoJSON(map, geojson) {
  if (map.getSource("uploaded-geojson-src")) {
    map.getSource("uploaded-geojson-src").setData(geojson);
    return true;
  }
  return false;
}
