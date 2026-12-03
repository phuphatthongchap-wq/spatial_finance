/**
 * WebGIS Configuration: Map Viewport, Basemaps, Thematic Categories & Economic Rules
 */

export const MAP_DEFAULTS = {
  center: [100.3228, 13.7942],
  zoom: 15.6,
  pitch: 56,
  bearing: -24,
  planView: {
    center: [100.3222, 13.7945],
    zoom: 15.1,
    pitch: 0,
    bearing: -90
  }
};

export const DATA_URLS = {
  buildingsGeoJSON: "./data/mu_salaya_buildings.geojson",
  campusGates: "./data/campus_gates.json",
  vacantSpaces: "./data/vacant_spaces.json",
  activeTenants: "./data/active_tenants.json",
  officialPlanImage: "./assets/images/salaya-official-plan.jpg"
};

export const BASEMAP_SOURCES = {
  "esri-dark": {
    tiles: [
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
    ],
    refTiles: [
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}"
    ],
    maxzoom: 16,
    bg: "#070d19",
    opacity: 0.95,
    attribution: "© Esri, HERE, Garmin, OpenStreetMap contributors"
  },
  "esri-satellite": {
    tiles: [
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
    ],
    maxzoom: 18,
    bg: "#0b1324",
    opacity: 0.96,
    attribution: "© Esri, Maxar, Earthstar Geographics"
  },
  "esri-street": {
    tiles: [
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}"
    ],
    maxzoom: 18,
    bg: "#e2e8f0",
    opacity: 0.96,
    attribution: "© Esri, TomTom, Garmin, OpenStreetMap contributors"
  },
  "esri-light": {
    tiles: [
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}"
    ],
    refTiles: [
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}"
    ],
    maxzoom: 16,
    bg: "#e2e8f0",
    opacity: 0.96,
    attribution: "© Esri, HERE, Garmin, OpenStreetMap contributors"
  },
  osm: {
    tiles: [
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png"
    ],
    maxzoom: 18,
    bg: "#e2e8f0",
    opacity: 0.95,
    attribution: "© OpenStreetMap contributors"
  },
  offline: {
    tiles: null,
    bg: "#091121",
    opacity: 1,
    attribution: "Clean Vector Canvas"
  }
};

export const GLYPHS_URL = "https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf";

export const BUSINESS_RULES = {
  PHARMA: {
    name: "ร้านยา / สินค้าสุขภาพ (Health & Pharmacy)",
    short: "ร้านยา/สุขภาพ",
    baseRent: 680,
    threshold: 4500,
    idealArea: [28, 65],
    color: "#ec4899",
    affinity: { COMMERCIAL_HUB: 0.96, MEDICAL: 1.00, DORMITORY: 0.94, EDUCATION: 0.85, ADMIN: 0.82, RESEARCH: 0.80, SPORTS: 0.88 }
  },
  CVS: {
    name: "ร้านสะดวกซื้อ / Grab & Go",
    short: "ร้านสะดวกซื้อ",
    baseRent: 740,
    threshold: 3200,
    idealArea: [35, 95],
    color: "#10b981",
    affinity: { COMMERCIAL_HUB: 0.98, DORMITORY: 1.00, EDUCATION: 0.94, ADMIN: 0.86, MEDICAL: 0.90, RESEARCH: 0.82, SPORTS: 0.90 }
  },
  FNB: {
    name: "อาหารและเครื่องดื่ม / คาเฟ่ (F&B)",
    short: "อาหาร/คาเฟ่",
    baseRent: 660,
    threshold: 1300,
    idealArea: [25, 85],
    color: "#f59e0b",
    affinity: { COMMERCIAL_HUB: 1.00, EDUCATION: 0.96, ADMIN: 0.92, DORMITORY: 0.92, MEDICAL: 0.88, RESEARCH: 0.85, SPORTS: 0.88 }
  },
  COPY: {
    name: "ถ่ายเอกสาร / เครื่องเขียน / Co-Print",
    short: "ถ่ายเอกสาร",
    baseRent: 510,
    threshold: 3600,
    idealArea: [20, 50],
    color: "#38bdf8",
    affinity: { EDUCATION: 0.96, COMMERCIAL_HUB: 0.90, RESEARCH: 0.88, ADMIN: 0.80, MEDICAL: 0.72, DORMITORY: 0.65, SPORTS: 0.55 }
  },
  LAUNDRY: {
    name: "ซักอบรีดอัตโนมัติ / บริการไลฟ์สไตล์",
    short: "ซักอบรีด",
    baseRent: 530,
    threshold: 4200,
    idealArea: [30, 75],
    color: "#a855f7",
    affinity: { DORMITORY: 1.00, SPORTS: 0.78, COMMERCIAL_HUB: 0.68, EDUCATION: 0.52, ADMIN: 0.45, MEDICAL: 0.62, RESEARCH: 0.45 }
  },
  ATM: {
    name: "ATM / ตู้จำหน่ายอัตโนมัติ / ธนาคาร",
    short: "ATM/ธนาคาร",
    baseRent: 920,
    threshold: 2600,
    idealArea: [10, 40],
    color: "#6366f1",
    affinity: { ADMIN: 0.98, COMMERCIAL_HUB: 0.95, EDUCATION: 0.88, DORMITORY: 0.88, MEDICAL: 0.90, RESEARCH: 0.78, SPORTS: 0.75 }
  }
};

export const CATEGORY_COLORS = {
  COMMERCIAL_HUB: { label: "ศูนย์การเรียนรู้/พาณิชย์", color: "#f59e0b" },
  EDUCATION:      { label: "อาคารเรียน/คณะวิชา",     color: "#38bdf8" },
  MEDICAL:        { label: "การแพทย์/พยาบาล/สัตวแพทย์", color: "#f43f5e" },
  RESEARCH:       { label: "สถาบันวิจัย/ห้องแล็บ",     color: "#14b8a6" },
  ADMIN:          { label: "สำนักงาน/บริหาร",         color: "#6366f1" },
  DORMITORY:      { label: "หอพักนักศึกษา",           color: "#a855f7" },
  SPORTS:         { label: "กีฬา/นันทนาการ",          color: "#22c55e" },
  CULTURAL:       { label: "ศิลปวัฒนธรรม/พิพิธภัณฑ์",  color: "#ec4899" },
  MWIT_SCHOOL:    { label: "รร.มหิดลวิทยานุสรณ์",      color: "#64748b" },
  UTILITY:        { label: "สาธารณูปโภค/ขนส่ง",       color: "#94a3b8" },
  GREEN_PARK:     { label: "พื้นที่สีเขียว/อุทยาน",    color: "#15803d" },
  PARKING:        { label: "ลานจอดรถ",                color: "#475569" },
  WATER:          { label: "สระว่ายน้ำ/แหล่งน้ำ",      color: "#0284c7" }
};
