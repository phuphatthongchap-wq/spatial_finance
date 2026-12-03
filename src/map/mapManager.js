/**
 * Map Manager: MapLibre GL JS Initialization, Basemap Styles & Camera Modes (2D / 3D / Plan)
 */

import { BASEMAP_SOURCES, GLYPHS_URL, MAP_DEFAULTS } from "../config/mapConfig.js";
import { state } from "../state/store.js";

export function getBasemapStyle(key) {
  const cfg = BASEMAP_SOURCES[key] || BASEMAP_SOURCES.dark;
  const sources = {};
  const layers = [{ id: "bg", type: "background", paint: { "background-color": cfg.bg } }];

  if (cfg.tiles) {
    sources.basemap = {
      type: "raster",
      tiles: cfg.tiles,
      tileSize: 256,
      attribution: "© OpenStreetMap / CARTO / Esri"
    };
    layers.push({
      id: "basemap-layer",
      type: "raster",
      source: "basemap",
      paint: { "raster-opacity": key === "satellite" ? 0.92 : 0.88 }
    });
  }

  return {
    version: 8,
    glyphs: GLYPHS_URL,
    sources,
    layers
  };
}

export function initMap(containerId = "map") {
  const map = new window.maplibregl.Map({
    container: containerId,
    style: getBasemapStyle(state.basemap),
    center: MAP_DEFAULTS.center,
    zoom: MAP_DEFAULTS.zoom,
    pitch: MAP_DEFAULTS.pitch,
    bearing: MAP_DEFAULTS.bearing,
    antialias: true
  });

  map.addControl(new window.maplibregl.NavigationControl({ visualizePitch: true }), "bottom-left");
  return map;
}

export function setViewMode(map, mode, onAfterModeChange) {
  state.viewMode = mode;
  document.querySelectorAll(".view-btn").forEach(b => {
    b.className = "view-btn px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 transition flex items-center gap-1.5";
  });

  if (mode === "2D") {
    document.getElementById("btnMode2D").className = "view-btn px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 text-white shadow transition flex items-center gap-1.5";
    map.easeTo({ pitch: 0, bearing: 0, duration: 750 });
  } else if (mode === "3D") {
    document.getElementById("btnMode3D").className = "view-btn px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 text-white shadow transition flex items-center gap-1.5";
    map.easeTo({ pitch: MAP_DEFAULTS.pitch, bearing: MAP_DEFAULTS.bearing, duration: 750 });
  } else {
    document.getElementById("btnModePlanOrient").className = "view-btn px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 text-white shadow transition flex items-center gap-1.5";
    // Match official Salaya plan: North points RIGHT (-90°), Phutthamonthon Sai 4 at BOTTOM
    map.easeTo({ ...MAP_DEFAULTS.planView, duration: 900 });
  }

  if (onAfterModeChange) onAfterModeChange();
}

export function resetCamera(map) {
  map.flyTo({
    center: MAP_DEFAULTS.center,
    zoom: MAP_DEFAULTS.zoom,
    pitch: state.viewMode === "3D" ? MAP_DEFAULTS.pitch : 0,
    bearing: state.viewMode === "PLAN" ? MAP_DEFAULTS.planView.bearing : (state.viewMode === "3D" ? MAP_DEFAULTS.bearing : 0),
    duration: 850
  });
}

export function switchBasemap(map, basemapKey, onStyleReloaded) {
  state.basemap = basemapKey;
  map.setStyle(getBasemapStyle(state.basemap));
  map.once("style.load", () => {
    if (onStyleReloaded) onStyleReloaded();
  });
}
