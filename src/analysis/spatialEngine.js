/**
 * Geodesic & Spatial Analysis Engine (Catchment Buffer, Distance Decay, MCDA Tenant Mix)
 */

import { BUSINESS_RULES } from "../config/mapConfig.js";
import { dataStore } from "../state/store.js";

export function haversineMeters(lon1, lat1, lon2, lat2) {
  const R = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function createCirclePolygon(lon, lat, radiusMeters, steps = 64) {
  const coords = [];
  const mLat = 111132.0;
  const mLon = 111320.0 * Math.cos(lat * Math.PI / 180);
  for (let i = 0; i <= steps; i++) {
    const ang = (i / steps) * 2 * Math.PI;
    coords.push([
      lon + (radiusMeters * Math.cos(ang)) / mLon,
      lat + (radiusMeters * Math.sin(ang)) / mLat
    ]);
  }
  return {
    type: "Feature",
    properties: { radius_m: radiusMeters },
    geometry: { type: "Polygon", coordinates: [coords] }
  };
}

export function generateBuildingRooms(bProps) {
  const rooms = [];
  const lvls = Math.max(1, Math.min(bProps.levels || 3, 14));
  const vac = dataStore.vacantByOsm[bProps.osm_id];
  const tenants = dataStore.activeTenants.filter(t => t.osm_id === bProps.osm_id);

  if (vac) {
    rooms.push({
      room_id: vac.room_id,
      floor: vac.floor,
      area_sqm: vac.area_sqm,
      usage: "พื้นที่พาณิชย์เช่า",
      capacity: Math.round(vac.area_sqm * 0.4),
      status: "VACANT",
      isTargetVacant: true
    });
  }

  tenants.forEach((t, i) => {
    rooms.push({
      room_id: `${bProps.building_id}-01-T0${i + 1}`,
      floor: 1,
      area_sqm: t.area,
      usage: `พาณิชย์: ${t.name}`,
      capacity: Math.round(t.area * 0.45),
      status: "LEASED",
      rent_sqm: t.rent_sqm
    });
  });

  const usageLabels = {
    COMMERCIAL_HUB: ["โถงการเรียนรู้ Co-Working", "ห้องประชุม/สัมมนา", "ห้องบรรยายรวม", "พื้นที่สำนักงานกลาง"],
    EDUCATION: ["ห้องบรรยาย (Lecture)", "ห้องปฏิบัติการ (Lab)", "สำนักงานภาควิชา", "ห้องพักอาจารย์/วิจัย"],
    MEDICAL: ["คลินิก/พื้นที่บริการแพทย์", "ห้องปฏิบัติการคลินิก", "ห้องบรรยายเฉพาะทาง", "สำนักงานคณะ"],
    RESEARCH: ["ห้องปฏิบัติการวิจัยขั้นสูง", "ศูนย์เครื่องมือกลาง", "ห้องประชุมวิจัย", "สำนักงานบริหาร"],
    DORMITORY: ["โถงส่วนกลางหอพัก", "ห้องพักนักศึกษา โซน A", "ห้องพักนักศึกษา โซน B", "ห้องอ่านหนังสือหอพัก"],
    ADMIN: ["โถงบริการและรับรอง", "สำนักงานกองบริหาร", "ห้องประชุมผู้บริหาร", "ศูนย์ข้อมูล/เอกสาร"],
    SPORTS: ["สนามกีฬาในร่ม", "ห้องฟิตเนส/ฝึกซ้อม", "ห้องเรียนพลศึกษา", "สำนักงานศูนย์กีฬา"]
  };

  const pool = usageLabels[bProps.category] || usageLabels.EDUCATION;
  const shownFloors = Math.min(lvls, 5);
  for (let fl = 1; fl <= shownFloors; fl++) {
    const roomArea = Math.max(40, Math.round(bProps.footprint_sqm * 0.32));
    rooms.push({
      room_id: `${bProps.building_id}-0${fl}-R01`,
      floor: fl,
      area_sqm: roomArea,
      usage: pool[(fl - 1) % pool.length],
      capacity: Math.max(20, Math.round(bProps.capacity_persons / (shownFloors * 1.4))),
      status: "INTERNAL"
    });
  }

  return rooms;
}

export function runSpatialAnalysis(targetOsmId, radiusM, roomAreaSqm, floorNo, hasSkywalk, includeMwit = false) {
  const targetFt = dataStore.buildingByOsm[targetOsmId];
  if (!targetFt) return null;
  const tp = targetFt.properties;

  // 1. Find all OSM buildings inside Catchment Radius
  const nearbyBldgs = [];
  let rawDemand = 0;
  let weightedDemand = 0;

  dataStore.salayaGeoJSON.features.forEach(ft => {
    const p = ft.properties;
    if (!p.is_bldg) return;
    if (!includeMwit && p.is_mwit) return;
    const dist = p.osm_id === targetOsmId ? 0 : haversineMeters(tp.lon, tp.lat, p.lon, p.lat);
    if (dist <= radiusM) {
      // Distance Decay Weight w(d): 1.0 same building, linear decay down to 0.30 at boundary
      const w = dist === 0 ? 1.0 : Math.max(0.30, 1.0 - 0.70 * (dist / radiusM));
      const occFactor = 0.80;
      const eff = p.capacity_persons * occFactor * w;
      rawDemand += p.capacity_persons;
      weightedDemand += eff;
      nearbyBldgs.push({
        osm_id: p.osm_id,
        plan_no: p.plan_no,
        name_th: p.name_th,
        category: p.category,
        dist_m: Math.round(dist),
        capacity: p.capacity_persons,
        weight: w,
        eff_demand: Math.round(eff),
        lon: p.lon,
        lat: p.lat
      });
    }
  });
  nearbyBldgs.sort((a, b) => a.dist_m - b.dist_m);

  // 2. Count Competitors inside Catchment Radius
  const nearbyTenants = [];
  const compCounts = { FNB: 0, CVS: 0, PHARMA: 0, COPY: 0, LAUNDRY: 0, ATM: 0 };
  const compRentSum = { FNB: 0, CVS: 0, PHARMA: 0, COPY: 0, LAUNDRY: 0, ATM: 0 };

  dataStore.activeTenants.forEach(t => {
    const dist = haversineMeters(tp.lon, tp.lat, t.lon, t.lat);
    if (dist <= radiusM) {
      nearbyTenants.push({ ...t, dist_m: Math.round(dist) });
      if (compCounts[t.cat] !== undefined) {
        compCounts[t.cat]++;
        compRentSum[t.cat] += t.rent_sqm;
      }
    }
  });

  // 3. Score all 6 Business Categories (MCDA w1=40%, w2=35%, w3=25%)
  const zoneCat = tp.category || "EDUCATION";
  const rankings = Object.entries(BUSINESS_RULES).map(([catKey, rule]) => {
    const aff = rule.affinity[zoneCat] || 0.78;
    const dMatch = Math.min(100, (weightedDemand / 4200) * 100) * aff;

    const nc = compCounts[catKey] || 0;
    const carrying = Math.max(0.5, weightedDemand / rule.threshold);
    const si = nc / carrying;
    const oppScore = Math.max(5, Math.min(100, 100 * (1 - 0.65 * si)));

    // Physical & Accessibility Score
    const [minA, maxA] = rule.idealArea;
    let areaFit = 95;
    if (roomAreaSqm < minA) areaFit = Math.max(40, 95 - (minA - roomAreaSqm) * 2.2);
    else if (roomAreaSqm > maxA) areaFit = Math.max(50, 95 - (roomAreaSqm - maxA) * 0.9);
    const floorBonus = floorNo === 1 ? 100 : (floorNo === 2 && hasSkywalk ? 92 : Math.max(60, 92 - floorNo * 8));
    const physScore = 0.55 * areaFit + 0.45 * floorBonus;

    const suitability = Math.round(0.40 * dMatch + 0.35 * oppScore + 0.25 * physScore);

    // Predictive Pricing Bridge
    const localBaseRent = nc > 0 ? Math.round(compRentSum[catKey] / nc) : rule.baseRent;
    const fFloor = floorNo === 1 ? 1.00 : (floorNo === 2 && hasSkywalk ? 1.04 : 0.86);
    const alpha = 0.15;
    const recRent = Math.round((localBaseRent * (1 + alpha * ((suitability - 50) / 50)) * fFloor) / 10) * 10;

    return {
      catKey,
      name: rule.name,
      short: rule.short,
      color: rule.color,
      nc,
      si: +si.toFixed(2),
      dMatch: Math.round(dMatch),
      oppScore: Math.round(oppScore),
      physScore: Math.round(physScore),
      suitability,
      localBaseRent,
      recRent,
      bandLow: Math.round(recRent * 0.90 / 10) * 10,
      bandHigh: Math.round(recRent * 1.10 / 10) * 10
    };
  });
  rankings.sort((a, b) => b.suitability - a.suitability);

  return {
    targetProps: tp,
    radiusM,
    nearbyBldgs,
    nearbyTenants,
    compCounts,
    rawDemand: Math.round(rawDemand),
    weightedDemand: Math.round(weightedDemand),
    rankings
  };
}
