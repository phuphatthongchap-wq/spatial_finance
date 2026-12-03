/**
 * Map Manager: MapLibre GL JS Initialization, Lossless Basemap Switching & Free 3D Camera Controls
 */

import { BASEMAP_SOURCES, GLYPHS_URL, MAP_DEFAULTS } from "../config/mapConfig.js";
import { state } from "../state/store.js";

let orbitAnimFrame = null;
let isAutoOrbiting = false;
let isOrbitDragMode = false;

/**
 * Builds a single stable MapLibre style containing all raster basemaps at the bottom
 * of the layer stack. Switching basemaps only toggles layer visibility so custom 2D/3D
 * building layers and overlays NEVER disappear.
 */
export function buildBaseStyle(activeKey = "esri-dark") {
  const activeCfg = BASEMAP_SOURCES[activeKey] || BASEMAP_SOURCES["esri-dark"];
  const sources = {};
  const layers = [
    {
      id: "bg",
      type: "background",
      paint: { "background-color": activeCfg.bg }
    }
  ];

  Object.entries(BASEMAP_SOURCES).forEach(([key, cfg]) => {
    if (!cfg.tiles) return;

    const srcId = `basemap-src-${key}`;
    const tileMaxZoom = cfg.maxzoom ?? 18;
    sources[srcId] = {
      type: "raster",
      tiles: cfg.tiles,
      tileSize: 256,
      maxzoom: tileMaxZoom,
      attribution: cfg.attribution || "© Esri / OpenStreetMap"
    };

    layers.push({
      id: `basemap-layer-${key}`,
      type: "raster",
      source: srcId,
      layout: { visibility: key === activeKey ? "visible" : "none" },
      paint: { "raster-opacity": cfg.opacity ?? 0.95 }
    });

    if (cfg.refTiles) {
      const refSrcId = `basemap-ref-src-${key}`;
      sources[refSrcId] = {
        type: "raster",
        tiles: cfg.refTiles,
        tileSize: 256,
        maxzoom: tileMaxZoom
      };
      layers.push({
        id: `basemap-ref-layer-${key}`,
        type: "raster",
        source: refSrcId,
        layout: { visibility: key === activeKey ? "visible" : "none" },
        paint: { "raster-opacity": 0.9 }
      });
    }
  });

  return {
    version: 8,
    glyphs: GLYPHS_URL,
    light: {
      anchor: "viewport",
      color: "#fff7ed",
      intensity: 0.45,
      position: [1.5, 210, 42]
    },
    sources,
    layers
  };
}

export function initMap(containerId = "map") {
  const map = new window.maplibregl.Map({
    container: containerId,
    style: buildBaseStyle(state.basemap),
    center: MAP_DEFAULTS.center,
    zoom: MAP_DEFAULTS.zoom,
    pitch: MAP_DEFAULTS.pitch,
    bearing: MAP_DEFAULTS.bearing,
    maxPitch: 85,
    minZoom: 12,
    maxZoom: 20,
    dragPan: true,
    dragRotate: true,
    pitchWithRotate: true,
    touchPitch: true,
    touchZoomRotate: true,
    keyboard: true,
    antialias: true
  });

  map.addControl(new window.maplibregl.NavigationControl({ visualizePitch: true }), "bottom-left");
  return map;
}

/**
 * Switches basemap instantly by toggling raster layer visibility (no setStyle, no lost buildings).
 */
export function switchBasemap(map, basemapKey) {
  state.basemap = basemapKey;
  const activeCfg = BASEMAP_SOURCES[basemapKey] || BASEMAP_SOURCES["esri-dark"];

  if (map.getLayer("bg")) {
    map.setPaintProperty("bg", "background-color", activeCfg.bg);
  }

  Object.entries(BASEMAP_SOURCES).forEach(([key, cfg]) => {
    const vis = key === basemapKey ? "visible" : "none";
    const layerId = `basemap-layer-${key}`;
    if (map.getLayer(layerId)) {
      map.setLayoutProperty(layerId, "visibility", vis);
    }
    if (cfg.refTiles) {
      const refLayerId = `basemap-ref-layer-${key}`;
      if (map.getLayer(refLayerId)) {
        map.setLayoutProperty(refLayerId, "visibility", vis);
      }
    }
  });
}

export function setViewMode(map, mode, onAfterModeChange) {
  stopAutoOrbit();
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
  stopAutoOrbit();
  map.flyTo({
    center: MAP_DEFAULTS.center,
    zoom: MAP_DEFAULTS.zoom,
    pitch: state.viewMode === "3D" ? MAP_DEFAULTS.pitch : 0,
    bearing: state.viewMode === "PLAN" ? MAP_DEFAULTS.planView.bearing : (state.viewMode === "3D" ? MAP_DEFAULTS.bearing : 0),
    duration: 850
  });
}

export function stopAutoOrbit() {
  if (orbitAnimFrame) {
    cancelAnimationFrame(orbitAnimFrame);
    orbitAnimFrame = null;
  }
  isAutoOrbiting = false;
  const btn = document.getElementById("btnAutoOrbit");
  if (btn) {
    btn.classList.remove("bg-sky-600", "text-white");
    btn.classList.add("bg-slate-800", "text-slate-200");
  }
}

export function toggleAutoOrbit(map) {
  if (isAutoOrbiting) {
    stopAutoOrbit();
    return;
  }
  isAutoOrbiting = true;
  const btn = document.getElementById("btnAutoOrbit");
  if (btn) {
    btn.classList.remove("bg-slate-800", "text-slate-200");
    btn.classList.add("bg-sky-600", "text-white");
  }

  const step = () => {
    if (!isAutoOrbiting) return;
    map.rotateTo((map.getBearing() + 0.25) % 360, { duration: 0 });
    orbitAnimFrame = requestAnimationFrame(step);
  };
  orbitAnimFrame = requestAnimationFrame(step);
}

/**
 * Binds Free 3D Camera Controls HUD:
 * - Left-click drag Orbit/Tilt mode toggle (for trackpad & mouse users)
 * - Smooth Pitch slider (0°–85°)
 * - Rotate Left / Right / Reset North buttons
 * - Auto-Orbit 360° toggle
 */
export function bindFreeCameraControls(map) {
  const pitchSlider = document.getElementById("sliderCamPitch");
  const pitchVal = document.getElementById("valCamPitch");
  const bearingVal = document.getElementById("valCamBearing");
  const btnOrbitMode = document.getElementById("btnFreeOrbitMode");
  const btnRotLeft = document.getElementById("btnRotLeft");
  const btnRotRight = document.getElementById("btnRotRight");
  const btnResetNorth = document.getElementById("btnResetNorth");
  const btnAutoOrbit = document.getElementById("btnAutoOrbit");

  const syncTelemetry = () => {
    const p = Math.round(map.getPitch());
    const b = Math.round(((map.getBearing() % 360) + 360) % 360);
    if (pitchSlider) pitchSlider.value = String(p);
    if (pitchVal) pitchVal.textContent = `${p}°`;
    if (bearingVal) bearingVal.textContent = `${b}°`;
  };

  map.on("move", syncTelemetry);
  map.on("pitch", syncTelemetry);
  map.on("rotate", syncTelemetry);
  syncTelemetry();

  // Stop auto-orbit when user grabs the map
  const canvas = map.getCanvas();
  canvas.addEventListener("pointerdown", () => {
    if (isAutoOrbiting) stopAutoOrbit();
  });
  canvas.addEventListener("wheel", () => {
    if (isAutoOrbiting) stopAutoOrbit();
  }, { passive: true });

  // Custom Left-Click Drag Free 3D Orbit/Tilt mode
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  canvas.addEventListener("pointerdown", (e) => {
    if (!isOrbitDragMode || e.button !== 0) return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.style.cursor = "grabbing";
  });

  window.addEventListener("pointermove", (e) => {
    if (!dragging || !isOrbitDragMode) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;

    const nextBearing = map.getBearing() + dx * 0.45;
    const nextPitch = Math.max(0, Math.min(85, map.getPitch() - dy * 0.35));
    map.jumpTo({ bearing: nextBearing, pitch: nextPitch });
  });

  window.addEventListener("pointerup", () => {
    if (!dragging) return;
    dragging = false;
    if (isOrbitDragMode) canvas.style.cursor = "grab";
  });

  if (btnOrbitMode) {
    btnOrbitMode.addEventListener("click", () => {
      isOrbitDragMode = !isOrbitDragMode;
      if (isOrbitDragMode) {
        map.dragPan.disable();
        canvas.style.cursor = "grab";
        btnOrbitMode.className = "px-2 py-1 rounded-md bg-amber-500 text-slate-950 font-bold text-[10px] transition flex items-center gap-1";
        btnOrbitMode.innerHTML = `<i class="fa-solid fa-arrows-spin"></i> ลากซ้าย=หมุน 3D`;
      } else {
        map.dragPan.enable();
        canvas.style.cursor = "";
        btnOrbitMode.className = "px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-sky-300 font-semibold text-[10px] transition flex items-center gap-1";
        btnOrbitMode.innerHTML = `<i class="fa-solid fa-hand"></i> ลากซ้าย=แพน`;
      }
    });
  }

  if (pitchSlider) {
    pitchSlider.addEventListener("input", (e) => {
      stopAutoOrbit();
      const val = parseFloat(e.target.value);
      map.easeTo({ pitch: val, duration: 120 });
    });
  }

  if (btnRotLeft) {
    btnRotLeft.addEventListener("click", () => {
      stopAutoOrbit();
      map.easeTo({ bearing: map.getBearing() - 45, duration: 400 });
    });
  }

  if (btnRotRight) {
    btnRotRight.addEventListener("click", () => {
      stopAutoOrbit();
      map.easeTo({ bearing: map.getBearing() + 45, duration: 400 });
    });
  }

  if (btnResetNorth) {
    btnResetNorth.addEventListener("click", () => {
      stopAutoOrbit();
      map.easeTo({ bearing: 0, duration: 450 });
    });
  }

  if (btnAutoOrbit) {
    btnAutoOrbit.addEventListener("click", () => toggleAutoOrbit(map));
  }
}
