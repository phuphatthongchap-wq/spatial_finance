/**
 * Centralized Application State & Loaded Spatial Data Store
 */

export const state = {
  viewMode: "3D", // "2D" | "3D" | "PLAN"
  basemap: "esri-dark",
  theme: "CATEGORY",
  selectedOsmId: "18115516", // Default: MLC (#9)
  selectedVacantId: "SLY-MLC-01-C04",
  selectedFloor: "ALL",
  cutawayHideUpper: false, // false = X-Ray translucent upper floors, true = hide upper floors completely
  catchmentRadius: 250,
  selectedBizCat: "PHARMA",
  heightScale: 1.2,
  activeTab: "asset",
  activePayloadType: "feature",
  role: "Executive",
  lastSpatial: null,
  lastFinancial: null,
  savedScenarios: []
};

export const dataStore = {
  salayaGeoJSON: null,
  campusGates: [],
  vacantSpaces: [],
  activeTenants: [],
  buildingByOsm: {},
  vacantByOsm: {},
  tenantCountByOsm: {}
};
