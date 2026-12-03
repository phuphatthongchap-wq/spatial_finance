/**
 * Financial Feasibility Calculation Engine (EGI, OPEX, NOI, Payback, ROI, NPV)
 */

export function runFinancialModel({ area, capex, rent, occPct, termYr, discPct, bProps }) {
  const occ = occPct / 100;
  const r = discPct / 100;
  const egi = area * rent * 12 * occ;

  // Pro-rata OPEX & Appraisal from real OSM building total area
  const ratio = area / Math.max(500, bProps.total_area_sqm || 4000);
  const allocTax = Math.max(4500, Math.round(bProps.annual_tax_thb * ratio));
  const allocMaint = Math.max(8000, Math.round(bProps.annual_maint_thb * ratio));
  const allocIns = Math.max(2000, Math.round(bProps.annual_ins_thb * ratio));
  const opex = allocTax + allocMaint + allocIns;
  const allocAppraisal = Math.max(area * 22000, Math.round(bProps.appraisal_thb * ratio));

  const noi = egi - opex;
  const payback = noi > 0 ? capex / noi : Infinity;
  const roi = capex > 0 ? ((noi * termYr - capex) / capex) * 100 : 0;
  const breakEvenRent = (opex + capex / termYr) / Math.max(1, area * 12 * occ);
  const assetYield = (noi / Math.max(1, allocAppraisal)) * 100;

  // NPV & Cumulative Cash Flow Series
  let npv = -capex;
  const years = [0];
  const cumCash = [-capex];
  for (let t = 1; t <= termYr; t++) {
    npv += noi / Math.pow(1 + r, t);
    years.push(t);
    cumCash.push(Math.round(-capex + noi * t));
  }

  return {
    egi: Math.round(egi),
    opex,
    allocTax,
    allocMaint,
    allocIns,
    allocAppraisal,
    noi: Math.round(noi),
    payback,
    roi,
    breakEvenRent,
    assetYield,
    npv: Math.round(npv),
    years,
    cumCash
  };
}
