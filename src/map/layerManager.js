/**
 * Layer Manager: Thematic Color Expressions, Campus-Wide Multi-Floor + Roof 3D Architecture,
 * Selected Building Architectural Floor Slice (Slabs, Recessed Glass, Core, X-Ray Cutaway) & Catchment Buffer
 */

import { BUSINESS_RULES } from "../config/mapConfig.js";
import { state, dataStore } from "../state/store.js";
import { createCirclePolygon } from "../analysis/spatialEngine.js";

/**
 * Scales a GeoJSON Polygon or MultiPolygon around a reference centroid [lon, lat]
 * to create realistic overhanging floor slabs (1.0), recessed facades (0.95),
 * interior room cores (0.78), and rooftop penthouses (0.48).
 */
function scaleGeometryAboutCentroid(geometry, centroid, factor) {
  if (!geometry || factor === 1) return geometry;
  const [cx, cy] = centroid;
  const scaleRing = (ring) => ring.map(([x, y]) => [cx + (x - cx) * factor, cy + (y - cy) * factor]);

  if (geometry.type === "Polygon") {
    return {
      type: "Polygon",
      coordinates: geometry.coordinates.map(scaleRing)
    };
  }
  if (geometry.type === "MultiPolygon") {
    return {
      type: "MultiPolygon",
      coordinates: geometry.coordinates.map(poly => poly.map(scaleRing))
    };
  }
  return geometry;
}

/**
 * Builds campus-wide 3D architectural GeoJSON for EVERY building polygon:
 * - Every story has a concrete floor slab (scale 1.0) + recessed wall (scale 0.95)
 * - Every building has a rooftop parapet cap (scale 1.0) + mechanical penthouse (scale 0.48)
 * Heights are stored unscaled (base_m, top_m) so the 3D Height Scale slider scales everything live.
 */
function buildAllBuildingsArchitecturalGeoJSON() {
  const features = [];

  dataStore.salayaGeoJSON.features.forEach(ft => {
    const p = ft.properties;
    if (!p.is_bldg) return;

    const centroid = [p.lon, p.lat];
    const lvls = Math.max(1, Math.min(p.levels || 3, 14));
    const totalH = Math.max(4, p.height_m || lvls * 3.8);
    const flH = totalH / lvls;
    const slabThick = Math.min(0.38, flH * 0.12);

    const geomFull = ft.geometry;
    const geomWall = scaleGeometryAboutCentroid(geomFull, centroid, 0.95);
    const geomPenthouse = scaleGeometryAboutCentroid(geomFull, centroid, 0.46);

    // Base shared properties for thematic coloring, filtering & click identification
    const sharedProps = {
      osm_id: p.osm_id,
      building_id: p.building_id,
      plan_no: p.plan_no,
      name_th: p.name_th,
      category: p.category,
      is_bldg: true,
      is_mwit: Boolean(p.is_mwit),
      has_vacant: Boolean(p.has_vacant),
      tenant_count: p.tenant_count || 0,
      capacity_persons: p.capacity_persons || 0,
      est_roi_pct: p.est_roi_pct || 0,
      levels: lvls,
      height_m: totalH,
      footprint_sqm: p.footprint_sqm
    };

    for (let f = 1; f <= lvls; f++) {
      const baseM = (f - 1) * flH;
      const slabTopM = baseM + slabThick;
      const floorTopM = f * flH;

      // 1. Concrete floor slab dividing every floor
      features.push({
        type: "Feature",
        properties: {
          ...sharedProps,
          arch_part: "slab",
          slab_color: f === 1 ? "#cbd5e1" : "#94a3b8",
          base_m: +baseM.toFixed(2),
          top_m: +slabTopM.toFixed(2)
        },
        geometry: geomFull
      });

      // 2. Recessed story wall (colored dynamically by Thematic GIS mode)
      features.push({
        type: "Feature",
        properties: {
          ...sharedProps,
          arch_part: "wall",
          base_m: +slabTopM.toFixed(2),
          top_m: +(floorTopM - 0.05).toFixed(2)
        },
        geometry: geomWall
      });
    }

    // 3. Rooftop parapet / roof deck cap
    const roofTopM = totalH + 0.45;
    features.push({
      type: "Feature",
      properties: {
        ...sharedProps,
        arch_part: "roof",
        roof_color: "#475569",
        base_m: +totalH.toFixed(2),
        top_m: +roofTopM.toFixed(2)
      },
      geometry: geomFull
    });

    // 4. Rooftop mechanical penthouse / pitched crown
    const pentTopM = roofTopM + Math.min(2.0, Math.max(0.9, flH * 0.45));
    features.push({
      type: "Feature",
      properties: {
        ...sharedProps,
        arch_part: "penthouse",
        roof_color: "#334155",
        base_m: +roofTopM.toFixed(2),
        top_m: +pentTopM.toFixed(2)
      },
      geometry: geomPenthouse
    });
  });

  return { type: "FeatureCollection", features };
}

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
  // 1. Main Salaya QGIS/OSM GeoJSON Source (2D footprints + Aux)
  map.addSource("salaya-osm", { type: "geojson", data: dataStore.salayaGeoJSON });

  // 1b. Campus-Wide Multi-Floor + Rooftop Architectural 3D Source (All 115 Buildings)
  const campusArchGeoJSON = buildAllBuildingsArchitecturalGeoJSON();
  map.addSource("salaya-3d-arch", { type: "geojson", data: campusArchGeoJSON });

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

  // 5a. All Buildings 3D Story Walls (recessed, themed by Category/Vacancy/Demand/ROI)
  map.addLayer({
    id: "bldg-3d-extrude",
    type: "fill-extrusion",
    source: "salaya-3d-arch",
    filter: ["all", ["==", ["get", "arch_part"], "wall"], ["==", ["get", "is_mwit"], false]],
    paint: {
      "fill-extrusion-color": getColorExpression(state.theme),
      "fill-extrusion-base": ["*", ["get", "base_m"], state.heightScale],
      "fill-extrusion-height": ["*", ["get", "top_m"], state.heightScale],
      "fill-extrusion-opacity": state.viewMode === "3D" ? 0.88 : 0.0,
      "fill-extrusion-vertical-gradient": true
    }
  });

  // 5b. All Buildings 3D Concrete Floor Slabs (crisp story-by-story architectural bands)
  map.addLayer({
    id: "bldg-3d-slabs",
    type: "fill-extrusion",
    source: "salaya-3d-arch",
    filter: ["all", ["==", ["get", "arch_part"], "slab"], ["==", ["get", "is_mwit"], false]],
    paint: {
      "fill-extrusion-color": ["get", "slab_color"],
      "fill-extrusion-base": ["*", ["get", "base_m"], state.heightScale],
      "fill-extrusion-height": ["*", ["get", "top_m"], state.heightScale],
      "fill-extrusion-opacity": state.viewMode === "3D" ? 0.94 : 0.0,
      "fill-extrusion-vertical-gradient": true
    }
  });

  // 5c. All Buildings 3D Rooftop Parapet & Mechanical Penthouse
  map.addLayer({
    id: "bldg-3d-roofs",
    type: "fill-extrusion",
    source: "salaya-3d-arch",
    filter: ["all", ["in", ["get", "arch_part"], ["literal", ["roof", "penthouse"]]], ["==", ["get", "is_mwit"], false]],
    paint: {
      "fill-extrusion-color": ["get", "roof_color"],
      "fill-extrusion-base": ["*", ["get", "base_m"], state.heightScale],
      "fill-extrusion-height": ["*", ["get", "top_m"], state.heightScale],
      "fill-extrusion-opacity": state.viewMode === "3D" ? 0.95 : 0.0,
      "fill-extrusion-vertical-gradient": true
    }
  });

  // 6. Selected Building Architectural 3D Multi-Floor Slice (Slabs + Facade + Active Core + X-Ray Cutaway)
  map.addSource("selected-bldg-src", { type: "geojson", data: { type: "FeatureCollection", features: [] } });

  map.addLayer({
    id: "selected-bldg-outline",
    type: "line",
    source: "selected-bldg-src",
    filter: ["==", ["get", "part"], "footprint"],
    paint: {
      "line-color": "#38bdf8",
      "line-width": 3,
      "line-opacity": 0.9
    }
  });

  map.addLayer({
    id: "selected-floor-solid",
    type: "fill-extrusion",
    source: "selected-bldg-src",
    filter: ["==", ["get", "renderGroup"], "solid"],
    paint: {
      "fill-extrusion-color": ["get", "color"],
      "fill-extrusion-base": ["get", "slice_base"],
      "fill-extrusion-height": ["get", "slice_top"],
      "fill-extrusion-opacity": state.viewMode === "3D" ? 0.96 : 0.0,
      "fill-extrusion-vertical-gradient": true
    }
  });

  map.addLayer({
    id: "selected-floor-glass",
    type: "fill-extrusion",
    source: "selected-bldg-src",
    filter: ["==", ["get", "renderGroup"], "glass"],
    paint: {
      "fill-extrusion-color": ["get", "color"],
      "fill-extrusion-base": ["get", "slice_base"],
      "fill-extrusion-height": ["get", "slice_top"],
      "fill-extrusion-opacity": state.viewMode === "3D" ? 0.58 : 0.0,
      "fill-extrusion-vertical-gradient": true
    }
  });

  map.addLayer({
    id: "selected-upper-ghost",
    type: "fill-extrusion",
    source: "selected-bldg-src",
    filter: ["==", ["get", "renderGroup"], "ghost"],
    paint: {
      "fill-extrusion-color": ["get", "color"],
      "fill-extrusion-base": ["get", "slice_base"],
      "fill-extrusion-height": ["get", "slice_top"],
      "fill-extrusion-opacity": state.viewMode === "3D" ? 0.16 : 0.0,
      "fill-extrusion-vertical-gradient": false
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
  const is3D = state.viewMode === "3D";

  const baseBldgFilter = showMwit
    ? ["==", ["get", "is_bldg"], true]
    : ["all", ["==", ["get", "is_bldg"], true], ["==", ["get", "is_mwit"], false]];

  const buildArchFilter = (partExpr) => {
    const clauses = [partExpr];
    if (!showMwit) clauses.push(["==", ["get", "is_mwit"], false]);
    if (state.selectedOsmId && is3D) clauses.push(["!=", ["get", "osm_id"], state.selectedOsmId]);
    return ["all", ...clauses];
  };

  map.setFilter("bldg-3d-extrude", buildArchFilter(["==", ["get", "arch_part"], "wall"]));
  map.setFilter("bldg-3d-slabs", buildArchFilter(["==", ["get", "arch_part"], "slab"]));
  map.setFilter("bldg-3d-roofs", buildArchFilter(["in", ["get", "arch_part"], ["literal", ["roof", "penthouse"]]]));
  map.setFilter("bldg-2d-fill", baseBldgFilter);
  map.setFilter("bldg-2d-outline", baseBldgFilter);

  const lblFilter = showMwit ? ["has", "label"] : ["==", ["get", "is_mwit"], false];
  map.setFilter("plan-labels-circle", lblFilter);
  map.setFilter("plan-labels-text", lblFilter);

  const bldgCountText = showMwit ? "115" : "99";
  document.getElementById("hdr-bldg-count").textContent = bldgCountText;
  const chkBldgCount = document.getElementById("chk-bldg-count");
  if (chkBldgCount) chkBldgCount.textContent = bldgCountText;
  const kpiBldgCount = document.getElementById("kpi-bldg-count");
  if (kpiBldgCount) kpiBldgCount.textContent = bldgCountText;

  map.setLayoutProperty("bldg-3d-extrude", "visibility", showBldg && is3D ? "visible" : "none");
  map.setLayoutProperty("bldg-3d-slabs", "visibility", showBldg && is3D ? "visible" : "none");
  map.setLayoutProperty("bldg-3d-roofs", "visibility", showBldg && is3D ? "visible" : "none");
  map.setLayoutProperty("bldg-2d-fill", "visibility", showBldg ? "visible" : "none");
  map.setLayoutProperty("bldg-2d-outline", "visibility", showBldg ? "visible" : "none");
  map.setLayoutProperty("selected-floor-solid", "visibility", showBldg && is3D ? "visible" : "none");
  map.setLayoutProperty("selected-floor-glass", "visibility", showBldg && is3D ? "visible" : "none");
  map.setLayoutProperty("selected-upper-ghost", "visibility", showBldg && is3D && !state.cutawayHideUpper ? "visible" : "none");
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

  // Update 2D vs 3D opacity & dynamic height scale across all architectural layers
  const baseExpr = ["*", ["get", "base_m"], state.heightScale];
  const topExpr = ["*", ["get", "top_m"], state.heightScale];
  ["bldg-3d-extrude", "bldg-3d-slabs", "bldg-3d-roofs"].forEach(lid => {
    map.setPaintProperty(lid, "fill-extrusion-base", baseExpr);
    map.setPaintProperty(lid, "fill-extrusion-height", topExpr);
  });

  map.setPaintProperty("bldg-3d-extrude", "fill-extrusion-opacity", is3D ? 0.88 : 0.0);
  map.setPaintProperty("bldg-3d-slabs", "fill-extrusion-opacity", is3D ? 0.94 : 0.0);
  map.setPaintProperty("bldg-3d-roofs", "fill-extrusion-opacity", is3D ? 0.95 : 0.0);
  map.setPaintProperty("bldg-2d-fill", "fill-opacity", is3D ? 0.0 : 0.72);
  map.setPaintProperty("selected-floor-solid", "fill-extrusion-opacity", is3D ? 0.96 : 0.0);
  map.setPaintProperty("selected-floor-glass", "fill-extrusion-opacity", is3D ? 0.58 : 0.0);
  map.setPaintProperty("selected-upper-ghost", "fill-extrusion-opacity", is3D ? 0.16 : 0.0);

  // Update thematic color
  const colorExpr = getColorExpression(state.theme);
  map.setPaintProperty("bldg-3d-extrude", "fill-extrusion-color", colorExpr);
  map.setPaintProperty("bldg-2d-fill", "fill-color", colorExpr);

  if (renderThemeLegend) renderThemeLegend();
}

/**
 * Generates realistic architectural multi-floor 3D geometry for the selected building:
 * - Overhanging concrete floor slabs (scale 1.0) between every story
 * - Recessed glass curtain walls (scale 0.94)
 * - Highlighted active floor with luminous concrete deck + interior room core (scale 0.78)
 * - Solid structural lower floors + translucent X-Ray (or cutaway) upper floors
 * - Rooftop parapet & mechanical penthouse cap
 */
export function refreshSelectedBuildingOverlay(map) {
  if (!map.getSource("selected-bldg-src")) return;
  const ft = dataStore.buildingByOsm[state.selectedOsmId];
  if (!ft) return;

  const p = ft.properties;
  const centroid = [p.lon, p.lat];
  const lvls = Math.max(1, Math.min(p.levels || 3, 14));
  const totalH = Math.max(4, (p.height_m || lvls * 3.8) * state.heightScale);
  const flH = totalH / lvls;
  const slabThick = Math.min(0.42, flH * 0.13);
  const vac = dataStore.vacantByOsm[p.osm_id];

  const geomFull = ft.geometry;
  const geomFacade = scaleGeometryAboutCentroid(geomFull, centroid, 0.94);
  const geomCore = scaleGeometryAboutCentroid(geomFull, centroid, 0.78);
  const geomPenthouse = scaleGeometryAboutCentroid(geomFull, centroid, 0.48);

  const features = [
    {
      type: "Feature",
      properties: { part: "footprint", renderGroup: "none" },
      geometry: geomFull
    }
  ];

  const isAll = state.selectedFloor === "ALL";
  const focusFloor = isAll ? null : parseInt(state.selectedFloor, 10);

  for (let f = 1; f <= lvls; f++) {
    const baseZ = (f - 1) * flH;
    const slabTopZ = baseZ + slabThick;
    const floorTopZ = f * flH;
    const isVacantFloor = vac && vac.floor === f;

    if (isAll) {
      features.push({
        type: "Feature",
        properties: {
          part: "slab",
          renderGroup: "solid",
          color: f === 1 ? "#cbd5e1" : "#94a3b8",
          slice_base: baseZ,
          slice_top: slabTopZ
        },
        geometry: geomFull
      });
      features.push({
        type: "Feature",
        properties: {
          part: "facade",
          renderGroup: "glass",
          color: isVacantFloor ? "#10b981" : (f % 2 === 1 ? "#38bdf8" : "#0284c7"),
          slice_base: slabTopZ,
          slice_top: floorTopZ - 0.08
        },
        geometry: geomFacade
      });
      features.push({
        type: "Feature",
        properties: {
          part: "core",
          renderGroup: "solid",
          color: isVacantFloor ? "#059669" : "#1e293b",
          slice_base: slabTopZ,
          slice_top: floorTopZ - 0.14
        },
        geometry: geomCore
      });
    } else if (f < focusFloor) {
      features.push({
        type: "Feature",
        properties: {
          part: "lower-slab",
          renderGroup: "solid",
          color: "#64748b",
          slice_base: baseZ,
          slice_top: slabTopZ
        },
        geometry: geomFull
      });
      features.push({
        type: "Feature",
        properties: {
          part: "lower-wall",
          renderGroup: "solid",
          color: "#1e293b",
          slice_base: slabTopZ,
          slice_top: floorTopZ - 0.06
        },
        geometry: geomFacade
      });
    } else if (f === focusFloor) {
      const accentColor = isVacantFloor ? "#10b981" : "#f59e0b";
      const deckColor = isVacantFloor ? "#a7f3d0" : "#fef08a";
      const glassColor = isVacantFloor ? "#34d399" : "#fbbf24";

      features.push({
        type: "Feature",
        properties: {
          part: "active-slab",
          renderGroup: "solid",
          color: deckColor,
          slice_base: baseZ,
          slice_top: slabTopZ + 0.12
        },
        geometry: geomFull
      });
      features.push({
        type: "Feature",
        properties: {
          part: "active-core",
          renderGroup: "solid",
          color: accentColor,
          slice_base: slabTopZ + 0.12,
          slice_top: floorTopZ - 0.18
        },
        geometry: geomCore
      });
      features.push({
        type: "Feature",
        properties: {
          part: "active-glass",
          renderGroup: "glass",
          color: glassColor,
          slice_base: slabTopZ + 0.12,
          slice_top: floorTopZ - 0.06
        },
        geometry: geomFacade
      });
      features.push({
        type: "Feature",
        properties: {
          part: "active-ceiling",
          renderGroup: "solid",
          color: "#e2e8f0",
          slice_base: floorTopZ - 0.12,
          slice_top: floorTopZ + 0.05
        },
        geometry: geomFull
      });
    } else {
      features.push({
        type: "Feature",
        properties: {
          part: "upper-ghost-slab",
          renderGroup: "ghost",
          color: "#bae6fd",
          slice_base: baseZ,
          slice_top: slabTopZ
        },
        geometry: geomFull
      });
      features.push({
        type: "Feature",
        properties: {
          part: "upper-ghost-wall",
          renderGroup: "ghost",
          color: "#38bdf8",
          slice_base: slabTopZ,
          slice_top: floorTopZ - 0.08
        },
        geometry: geomFacade
      });
    }
  }

  // Rooftop Parapet & Mechanical Penthouse
  const roofGroup = isAll ? "solid" : (focusFloor === lvls ? "none" : "ghost");
  if (roofGroup !== "none") {
    features.push({
      type: "Feature",
      properties: {
        part: "roof-cap",
        renderGroup: roofGroup,
        color: roofGroup === "solid" ? "#475569" : "#94a3b8",
        slice_base: totalH,
        slice_top: totalH + 0.45
      },
      geometry: geomFull
    });
    features.push({
      type: "Feature",
      properties: {
        part: "roof-penthouse",
        renderGroup: roofGroup,
        color: roofGroup === "solid" ? "#334155" : "#7dd3fc",
        slice_base: totalH + 0.45,
        slice_top: totalH + 0.45 + Math.min(2.2, flH * 0.55)
      },
      geometry: geomPenthouse
    });
  }

  map.getSource("selected-bldg-src").setData({
    type: "FeatureCollection",
    features
  });
}

export function refreshCatchmentOverlay(map) {
  if (!map.getSource("catchment-src") || !state.lastSpatial) return;
  const sp = state.lastSpatial;
  const tp = sp.targetProps;
  const features = [createCirclePolygon(tp.lon, tp.lat, sp.radiusM)];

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
