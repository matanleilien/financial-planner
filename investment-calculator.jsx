import { useState, useMemo, useCallback } from "react";

// ─── Constants & Defaults ───────────────────────────────────────────
const DEFAULTS = {
  years: 30,
  initialCapital: 800000,
  apartmentPrice: 2200000,
  monthlyIncome: 8000,
  incomeGrowthRate: 2.5,
  mortgageYears: 25,
  apartmentAppreciation: 3.5,
  monthlyRent: 4500,
  rentGrowthRate: 2.5,
  cashflowYield: 5.0,
  cashflowMinInvestment: 200000,
  growthReturn: 7.5,
  shortTermDepositRate: 3.5,
  capitalGainsTax: 25,
  rentalIncomeTaxRate: 10,
  rentalIncomeTaxExemptionLimit: 5471,
  purchaseTax1stAptRate: 0,
  purchaseTax1stAptThreshold: 1978745,
  purchaseTaxInvestmentRate: 8,
  mortgagePrimeRate: 5.5,
  mortgageFixedRate: 4.5,
  mortgageCpiRate: 3.5,
  cpiRate: 2.5,
  switchToCashflowYearsBeforeEnd: 5,
  masShevaTrack2Rate: 25,
  cashflowIsRealEstate: true,
  rentalTaxRoute: "exempt",
  marginalTaxRate: 35,
  maintenanceComponents: {
    arnona: { enabled: true, label: "ארנונה", amount: 450 },
    vaadBayit: { enabled: true, label: "ועד בית", amount: 300 },
    insurance: { enabled: true, label: "ביטוח מבנה", amount: 100 },
    repairs: { enabled: true, label: "תחזוקה ותיקונים", amount: 350 },
  },
};

const fmt = (n) => {
  if (Math.abs(n) >= 1e6) return `₪${(n / 1e6).toFixed(2)}M`;
  if (Math.abs(n) >= 1e3) return `₪${(n / 1e3).toFixed(0)}K`;
  return `₪${Math.round(n).toLocaleString()}`;
};
const fmtFull = (n) => `₪${Math.round(n).toLocaleString()}`;
const pct = (n) => `${n.toFixed(1)}%`;

// ─── Design Tokens ──────────────────────────────────────────────────
const T = {
  // Background
  bg: "#0B1121",
  bgCard: "#111827",
  bgCardHover: "#1A2332",
  bgElevated: "#1F2937",
  bgInput: "#0F1729",
  // Borders
  border: "#1E293B",
  borderActive: "#334155",
  borderAccent: "#3B82F6",
  // Text
  textPrimary: "#F1F5F9",
  textSecondary: "#94A3B8",
  textMuted: "#64748B",
  textAccent: "#3B82F6",
  // Track colors
  track1: "#10B981",
  track1Bg: "rgba(16,185,129,0.08)",
  track1Border: "rgba(16,185,129,0.2)",
  track2: "#3B82F6",
  track2Bg: "rgba(59,130,246,0.08)",
  track2Border: "rgba(59,130,246,0.2)",
  track3: "#F59E0B",
  track3Bg: "rgba(245,158,11,0.08)",
  track3Border: "rgba(245,158,11,0.2)",
  // Semantic
  positive: "#10B981",
  negative: "#EF4444",
  warning: "#F59E0B",
  // Accent
  accent: "#3B82F6",
  accentLight: "#60A5FA",
  accentBg: "rgba(59,130,246,0.08)",
  accentBorder: "rgba(59,130,246,0.2)",
  // Radius
  radius: 12,
  radiusSm: 8,
  radiusLg: 16,
  // Font
  fontMono: "'JetBrains Mono', 'Consolas', monospace",
  fontBody: "'Inter', 'Segoe UI', system-ui, sans-serif",
};

// ─── SVG Icons ──────────────────────────────────────────────────────
const Icons = {
  home: (color = "currentColor", size = 20) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  ),
  coins: (color = "currentColor", size = 20) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="8" cy="8" r="6" />
      <path d="M18.09 10.37A6 6 0 1 1 10.34 18" />
      <path d="M7 6h1v4" />
      <path d="M16.71 13.88l.7.71-2.82 2.82" />
    </svg>
  ),
  trendingUp: (color = "currentColor", size = 20) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
      <polyline points="17 6 23 6 23 12" />
    </svg>
  ),
  sliders: (color = "currentColor", size = 20) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" />
      <line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" />
      <line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" />
      <line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" />
    </svg>
  ),
  barChart: (color = "currentColor", size = 20) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="20" x2="12" y2="10" /><line x1="18" y1="20" x2="18" y2="4" /><line x1="6" y1="20" x2="6" y2="16" />
    </svg>
  ),
  lineChart: (color = "currentColor", size = 20) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 3v18h18" /><path d="m19 9-5 5-4-4-3 3" />
    </svg>
  ),
  search: (color = "currentColor", size = 20) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  ),
  info: (color = "currentColor", size = 16) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  ),
  chevronDown: (color = "currentColor", size = 16) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  ),
  chevronUp: (color = "currentColor", size = 16) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <polyline points="18 15 12 9 6 15" />
    </svg>
  ),
  download: (color = "currentColor", size = 16) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  ),
  shield: (color = "currentColor", size = 16) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  ),
  arrowRight: (color = "currentColor", size = 16) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
    </svg>
  ),
  check: (color = "currentColor", size = 16) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  ),
  calculator: (color = "currentColor", size = 20) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="2" width="16" height="20" rx="2" /><line x1="8" y1="6" x2="16" y2="6" /><line x1="16" y1="14" x2="16" y2="18" /><line x1="8" y1="10" x2="8" y2="10.01" /><line x1="12" y1="10" x2="12" y2="10.01" /><line x1="16" y1="10" x2="16" y2="10.01" /><line x1="8" y1="14" x2="8" y2="14.01" /><line x1="12" y1="14" x2="12" y2="14.01" /><line x1="8" y1="18" x2="8" y2="18.01" /><line x1="12" y1="18" x2="12" y2="18.01" />
    </svg>
  ),
};

// ─── Mortgage Calculator — Spitzer ──────────────────────────────────
const MAX_MORTGAGE_YEARS = 30;
const MAX_MORTGAGE_MONTHS = MAX_MORTGAGE_YEARS * 12;

function spitzerPMT(principal, annualRate, months) {
  if (principal <= 0 || months <= 0) return 0;
  const r = annualRate / 100 / 12;
  if (r === 0) return principal / months;
  return principal * (r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
}

function spitzerMonths(principal, annualRate, monthlyPayment) {
  if (principal <= 0 || monthlyPayment <= 0) return 0;
  const r = annualRate / 100 / 12;
  if (r === 0) return Math.ceil(principal / monthlyPayment);
  const minPayment = principal * r;
  if (monthlyPayment <= minPayment) return Infinity;
  const months = Math.ceil(-Math.log(1 - (principal * r) / monthlyPayment) / Math.log(1 + r));
  return months;
}

function weightedMortgageRate(primeRate, fixedRate, cpiRate) {
  return (primeRate + fixedRate + cpiRate) / 3;
}

function minPaymentForPrincipal(principal, primeRate, fixedRate, cpiRate) {
  const avgRate = weightedMortgageRate(primeRate, fixedRate, cpiRate);
  return Math.ceil(spitzerPMT(principal, avgRate, MAX_MORTGAGE_MONTHS));
}

function calcMortgage(principal, mortgageMonths, primeRate, fixedRate, cpiRate) {
  const third = principal / 3;
  const tracks = [
    { label: "פריים", rate: primeRate, principal: third },
    { label: "קבועה", rate: fixedRate, principal: third },
    { label: "צמוד מדד", rate: cpiRate, principal: third },
  ];
  let totalPaid = 0;
  let totalInterest = 0;
  for (const track of tracks) {
    const pmt = spitzerPMT(track.principal, track.rate, mortgageMonths);
    const trackTotal = pmt * mortgageMonths;
    totalPaid += trackTotal;
    totalInterest += trackTotal - track.principal;
  }
  const monthlyPayment = totalPaid / mortgageMonths;
  return { months: mortgageMonths, years: (mortgageMonths / 12).toFixed(1), monthlyPayment, totalPaid, totalInterest, tracks };
}

// ─── Purchase Tax ───────────────────────────────────────────────────
function calcPurchaseTax(price, isFirstApartment) {
  if (isFirstApartment) {
    if (price <= 1978745) return 0;
    if (price <= 2347040) return (price - 1978745) * 0.035;
    if (price <= 3038190) return (2347040 - 1978745) * 0.035 + (price - 2347040) * 0.05;
    return (2347040 - 1978745) * 0.035 + (3038190 - 2347040) * 0.05 + (price - 3038190) * 0.08;
  }
  return price * 0.08;
}

// ─── Mas Shevach ────────────────────────────────────────────────────
function calcMasShevach(salePrice, purchasePrice, holdingYears, cpiRate, taxRate, isDiraYechida) {
  if (isDiraYechida) return 0;
  const adjustedCost = purchasePrice * Math.pow(1 + cpiRate / 100, holdingYears);
  const realGain = Math.max(0, salePrice - adjustedCost);
  const recognizedExpenses = purchasePrice * 0.025;
  const taxableGain = Math.max(0, realGain - recognizedExpenses);
  return taxableGain * (taxRate / 100);
}

// ─── Rental Income Tax ──────────────────────────────────────────────
function calcRentalIncomeTax(monthlyRental, exemptionLimit, selectedRoute, marginalRate) {
  if (selectedRoute === "exempt") {
    if (monthlyRental <= exemptionLimit) return 0;
    const reducedExemption = Math.max(0, exemptionLimit - (monthlyRental - exemptionLimit));
    const taxable = monthlyRental - reducedExemption;
    return taxable * (marginalRate / 100) * 12;
  }
  if (selectedRoute === "flat10") {
    return monthlyRental * 0.10 * 12;
  }
  const taxableIncome = monthlyRental * 0.7;
  return taxableIncome * (marginalRate / 100) * 12;
}

function calcMonthlyMaintenance(p) {
  const comps = p.maintenanceComponents;
  return Object.values(comps).reduce((sum, c) => sum + (c.enabled ? c.amount : 0), 0);
}

// ─── Simulation Engines ─────────────────────────────────────────────
function simulateTrack1(p) {
  const downPayment = p.initialCapital;
  const mortgagePrincipal = p.apartmentPrice - downPayment;
  const purchaseTax = calcPurchaseTax(p.apartmentPrice, true);
  const mortgageMonths = p.mortgageYears * 12;
  const mortgageInfo = calcMortgage(mortgagePrincipal, mortgageMonths, p.mortgagePrimeRate, p.mortgageFixedRate, p.mortgageCpiRate);
  const mortgagePayment = mortgageInfo.monthlyPayment;
  let apartmentValue = p.apartmentPrice;
  let investmentPortfolio = 0;
  let monthlyIncome = p.monthlyIncome;
  let totalMaintenance = 0;
  let mortgageRemaining = mortgagePrincipal;
  const yearlyData = [];

  const baseMonthlyMaintenance = calcMonthlyMaintenance(p);
  for (let year = 1; year <= p.years; year++) {
    apartmentValue *= 1 + p.apartmentAppreciation / 100;
    const monthlyMaintenance = baseMonthlyMaintenance * Math.pow(1 + p.cpiRate / 100, year - 1);
    const annualMaintenance = monthlyMaintenance * 12;
    totalMaintenance += annualMaintenance;
    const mortgageActive = year * 12 <= mortgageMonths;
    for (let m = 0; m < 12; m++) {
      const monthIdx = (year - 1) * 12 + m;
      let freeIncome = monthlyIncome - monthlyMaintenance;
      if (mortgageActive && monthIdx < mortgageMonths) freeIncome -= mortgagePayment;
      if (freeIncome > 0) investmentPortfolio += freeIncome;
      investmentPortfolio *= 1 + p.growthReturn / 100 / 12;
    }
    monthlyIncome *= 1 + p.incomeGrowthRate / 100;
    if (mortgageActive) {
      const paidMonths = Math.min(year * 12, mortgageMonths);
      mortgageRemaining = mortgagePrincipal * (1 - paidMonths / mortgageMonths);
    } else {
      mortgageRemaining = 0;
    }
    yearlyData.push({
      year, apartmentValue, investmentPortfolio, mortgageRemaining,
      totalAssets: apartmentValue + investmentPortfolio - mortgageRemaining,
      monthlyIncome, monthlyMaintenance, annualMaintenance, totalMaintenance,
      mortgagePayment: mortgageActive ? mortgagePayment : 0,
      freeIncome: monthlyIncome - monthlyMaintenance - (mortgageActive ? mortgagePayment : 0),
      equity: apartmentValue - mortgageRemaining,
    });
  }

  const totalAssets = apartmentValue + investmentPortfolio - mortgageRemaining;
  const monthlyPassiveIncome = investmentPortfolio * (p.cashflowYield / 100) / 12;
  const endMaintenance = baseMonthlyMaintenance * Math.pow(1 + p.cpiRate / 100, p.years - 1);
  const masShevach = calcMasShevach(apartmentValue, p.apartmentPrice, p.years, p.cpiRate, 25, true);

  return {
    yearlyData,
    summary: {
      totalAssets, apartmentValue, investmentPortfolio, mortgageRemaining,
      monthlyPassiveIncome, monthlyExpenses: endMaintenance,
      netMonthlyIncome: monthlyPassiveIncome - endMaintenance,
      purchaseTax, totalMortgagePaid: mortgageInfo.totalPaid,
      totalMortgageInterest: mortgageInfo.totalInterest,
      mortgageYears: mortgageInfo.years, totalMaintenance, masShevach,
      masShevachNote: "פטור — דירה יחידה",
    },
  };
}

function simulateTrack2(p) {
  let cashflowAssets = p.initialCapital;
  let depositBalance = 0;
  let monthlyIncome = p.monthlyIncome;
  let monthlyRent = p.monthlyRent;
  let totalCashflowIncome = 0;
  let totalRentPaid = 0;
  let numInvestments = 1;
  const purchaseTaxInv = p.cashflowIsRealEstate ? calcPurchaseTax(p.initialCapital, false) : 0;
  let totalPurchaseTax = purchaseTaxInv;
  const initialInvestment = p.cashflowIsRealEstate ? p.initialCapital - purchaseTaxInv : p.initialCapital;
  cashflowAssets = initialInvestment;
  const purchasePrices = [{ price: initialInvestment, year: 0 }];
  const yearlyData = [];

  for (let year = 1; year <= p.years; year++) {
    const annualCashflowIncome = cashflowAssets * (p.cashflowYield / 100);
    totalCashflowIncome += annualCashflowIncome;
    const monthlyCashflow = annualCashflowIncome / 12;
    for (let m = 0; m < 12; m++) {
      const freeMonthly = monthlyIncome - monthlyRent + monthlyCashflow;
      depositBalance += Math.max(0, freeMonthly);
      depositBalance *= 1 + p.shortTermDepositRate / 100 / 12;
      if (depositBalance >= p.cashflowMinInvestment) {
        const tax = p.cashflowIsRealEstate ? calcPurchaseTax(depositBalance, false) : 0;
        const netInvestment = depositBalance - tax;
        cashflowAssets += netInvestment;
        totalPurchaseTax += tax;
        purchasePrices.push({ price: netInvestment, year });
        depositBalance = 0;
        numInvestments++;
      }
    }
    monthlyIncome *= 1 + p.incomeGrowthRate / 100;
    monthlyRent *= 1 + p.rentGrowthRate / 100;
    totalRentPaid += monthlyRent * 12;
    if (p.cashflowIsRealEstate) cashflowAssets *= 1 + p.apartmentAppreciation / 100;
    yearlyData.push({
      year, cashflowAssets, depositBalance,
      totalAssets: cashflowAssets + depositBalance,
      monthlyRent, monthlyCashflow, monthlyIncome,
      freeMonthly: monthlyIncome - monthlyRent + monthlyCashflow,
      totalRentPaid, annualCashflowIncome, numInvestments,
    });
  }

  const totalAssets = cashflowAssets + depositBalance;
  const annualCashflowEnd = cashflowAssets * (p.cashflowYield / 100);
  const monthlyCashflowEnd = annualCashflowEnd / 12;
  const endRent = monthlyRent;
  const rentalIncomeTax = p.cashflowIsRealEstate ? calcRentalIncomeTax(monthlyCashflowEnd, p.rentalIncomeTaxExemptionLimit, p.rentalTaxRoute, p.marginalTaxRate) : 0;
  let masShevach = 0;
  if (p.cashflowIsRealEstate) {
    const totalOriginalCost = purchasePrices.reduce((acc, pp) => acc + pp.price * Math.pow(1 + p.cpiRate / 100, p.years - pp.year), 0);
    const realGain = Math.max(0, cashflowAssets - totalOriginalCost);
    masShevach = realGain * (p.masShevaTrack2Rate / 100);
  }

  return {
    yearlyData,
    summary: {
      totalAssets, cashflowAssets, depositBalance,
      monthlyPassiveIncome: monthlyCashflowEnd, monthlyExpenses: endRent,
      netMonthlyIncome: monthlyCashflowEnd - endRent - rentalIncomeTax / 12,
      totalRentPaid, totalPurchaseTax, numInvestments, totalCashflowIncome,
      annualRentalTax: rentalIncomeTax, masShevach,
      totalAssetsAfterLiquidation: totalAssets - masShevach,
    },
  };
}

function simulateTrack3(p) {
  let growthPortfolio = p.initialCapital;
  let monthlyIncome = p.monthlyIncome;
  let monthlyRent = p.monthlyRent;
  let totalRentPaid = 0;
  const switchYear = p.years - p.switchToCashflowYearsBeforeEnd;
  let cashflowAssets = 0;
  let depositBalance = 0;
  let switched = false;
  const yearlyData = [];

  for (let year = 1; year <= p.years; year++) {
    const inGrowthPhase = year <= switchYear;
    for (let m = 0; m < 12; m++) {
      let freeMonthly = monthlyIncome - monthlyRent;
      if (!inGrowthPhase && cashflowAssets > 0) freeMonthly += cashflowAssets * (p.cashflowYield / 100) / 12;
      if (inGrowthPhase) {
        growthPortfolio += Math.max(0, freeMonthly);
        growthPortfolio *= 1 + p.growthReturn / 100 / 12;
      } else {
        if (!switched) {
          const capitalGains = growthPortfolio - p.initialCapital;
          const tax = Math.max(0, capitalGains * (p.capitalGainsTax / 100));
          cashflowAssets = growthPortfolio - tax;
          growthPortfolio = 0;
          switched = true;
        }
        depositBalance += Math.max(0, freeMonthly);
        depositBalance *= 1 + p.shortTermDepositRate / 100 / 12;
        if (depositBalance >= p.cashflowMinInvestment) {
          cashflowAssets += depositBalance;
          depositBalance = 0;
        }
      }
    }
    monthlyIncome *= 1 + p.incomeGrowthRate / 100;
    monthlyRent *= 1 + p.rentGrowthRate / 100;
    totalRentPaid += monthlyRent * 12;
    yearlyData.push({
      year, growthPortfolio, cashflowAssets, depositBalance,
      totalAssets: growthPortfolio + cashflowAssets + depositBalance,
      monthlyRent, monthlyIncome, totalRentPaid,
      freeMonthly: monthlyIncome - monthlyRent,
      phase: inGrowthPhase ? "צמיחה" : "תזרימי",
    });
  }

  const totalAssets = growthPortfolio + cashflowAssets + depositBalance;
  const monthlyCashflowEnd = cashflowAssets * (p.cashflowYield / 100) / 12;
  const endRent = monthlyRent;

  return {
    yearlyData,
    summary: {
      totalAssets, growthPortfolio, cashflowAssets, depositBalance,
      monthlyPassiveIncome: monthlyCashflowEnd, monthlyExpenses: endRent,
      netMonthlyIncome: monthlyCashflowEnd - endRent, totalRentPaid, switchYear,
    },
  };
}

// ─── Sensitivity ────────────────────────────────────────────────────
function simulateSensitivity(baseParams, paramKey, values) {
  return values.map((val) => {
    const p = { ...baseParams, [paramKey]: val };
    const r1 = simulateTrack1(p);
    const r2 = simulateTrack2(p);
    const r3 = simulateTrack3(p);
    return { value: val, track1: r1.summary.totalAssets, track2: r2.summary.totalAssets, track3: r3.summary.totalAssets, net1: r1.summary.netMonthlyIncome, net2: r2.summary.netMonthlyIncome, net3: r3.summary.netMonthlyIncome };
  });
}

// ─── UI Components ──────────────────────────────────────────────────

const InfoTooltip = ({ text }) => {
  const [open, setOpen] = useState(false);
  return (
    <span style={{ position: "relative", display: "inline-flex", marginRight: 6 }}>
      <span
        onClick={() => setOpen(!open)}
        style={{
          cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center",
          width: 18, height: 18, borderRadius: "50%", background: T.accentBg,
          border: `1px solid ${T.accentBorder}`, transition: "all 0.2s",
        }}
      >{Icons.info(T.textMuted, 12)}</span>
      {open && (
        <div style={{
          position: "absolute", bottom: "calc(100% + 10px)", left: "50%", transform: "translateX(-50%)",
          background: T.bgElevated, color: T.textPrimary, padding: "12px 16px", borderRadius: T.radiusSm,
          fontSize: 12, lineHeight: 1.6, width: 280, zIndex: 100,
          boxShadow: "0 12px 40px rgba(0,0,0,0.5)", border: `1px solid ${T.border}`, direction: "rtl",
        }}>
          {text}
          <div style={{ position: "absolute", bottom: -6, left: "50%", transform: "translateX(-50%) rotate(45deg)", width: 12, height: 12, background: T.bgElevated, borderRight: `1px solid ${T.border}`, borderBottom: `1px solid ${T.border}` }} />
        </div>
      )}
    </span>
  );
};

const SliderInput = ({ label, value, onChange, min, max, step = 1, suffix = "", info, format }) => {
  const progress = ((value - min) / (max - min)) * 100;
  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <label style={{ fontSize: 13, color: T.textSecondary, fontWeight: 500, display: "flex", alignItems: "center", gap: 4 }}>
          {label}{info && <InfoTooltip text={info} />}
        </label>
        <span style={{ fontSize: 14, fontWeight: 700, color: T.textPrimary, fontFamily: T.fontMono, background: T.bgInput, padding: "4px 10px", borderRadius: 6, border: `1px solid ${T.border}` }}>
          {format ? format(value) : `${value.toLocaleString()}${suffix}`}
        </span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{
          width: "100%", height: 6, borderRadius: 3, appearance: "none", direction: "ltr",
          background: `linear-gradient(to right, ${T.accent} ${progress}%, ${T.border} ${progress}%)`,
          outline: "none", cursor: "pointer",
        }}
      />
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: T.textMuted, marginTop: 4, fontFamily: T.fontMono }}>
        <span>{min.toLocaleString()}{suffix}</span><span>{max.toLocaleString()}{suffix}</span>
      </div>
    </div>
  );
};

const Toggle = ({ label, value, onChange, info }) => (
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
    <span style={{ fontSize: 13, color: T.textSecondary, fontWeight: 500, display: "flex", alignItems: "center", gap: 4 }}>
      {label}{info && <InfoTooltip text={info} />}
    </span>
    <button
      onClick={() => onChange(!value)}
      aria-pressed={value}
      style={{
        width: 48, height: 26, borderRadius: 13, border: `1px solid ${value ? T.accent : T.border}`, cursor: "pointer",
        background: value ? T.accent : T.bgInput, position: "relative", transition: "all 0.2s",
      }}
    >
      <div style={{
        position: "absolute", top: 3, left: value ? 24 : 3, width: 18, height: 18,
        borderRadius: "50%", background: "#fff", transition: "left 0.2s",
        boxShadow: "0 1px 3px rgba(0,0,0,0.3)",
      }} />
    </button>
  </div>
);

const SummaryCard = ({ title, icon, color, bgColor, borderColor, items, highlight }) => (
  <div style={{
    background: T.bgCard, border: `1px solid ${borderColor}`, borderRadius: T.radiusLg,
    padding: 0, overflow: "hidden", transition: "border-color 0.2s",
  }}>
    {/* Header stripe */}
    <div style={{ padding: "16px 20px", borderBottom: `1px solid ${borderColor}`, display: "flex", alignItems: "center", gap: 10, background: bgColor }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 36, height: 36, borderRadius: 10, background: `${color}18`, border: `1px solid ${color}30` }}>
        {icon}
      </div>
      <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color }}>{title}</h3>
    </div>
    <div style={{ padding: 20 }}>
      {highlight && (
        <div style={{ background: bgColor, border: `1px solid ${borderColor}`, borderRadius: T.radius, padding: "14px 18px", marginBottom: 18 }}>
          <div style={{ fontSize: 11, color: T.textMuted, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 600 }}>{highlight.label}</div>
          <div style={{ fontSize: 28, fontWeight: 800, color, fontFamily: T.fontMono, letterSpacing: "-0.5px" }}>{highlight.value}</div>
          {highlight.sub && <div style={{ fontSize: 12, color: T.textSecondary, marginTop: 6, fontFamily: T.fontMono }}>{highlight.sub}</div>}
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {items.map((item, i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0", borderBottom: i < items.length - 1 ? `1px solid ${T.border}` : "none" }}>
            <span style={{ fontSize: 12, color: T.textMuted }}>{item.label}</span>
            <span style={{ fontSize: 13, fontWeight: 600, color: item.negative ? T.negative : item.positive ? T.positive : T.textPrimary, fontFamily: T.fontMono }}>
              {item.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  </div>
);

// ─── Chart ──────────────────────────────────────────────────────────
const MiniChart = ({ data, keys, colors, labels, height = 220 }) => {
  if (!data || data.length === 0) return null;
  const allVals = data.flatMap((d) => keys.map((k) => d[k] || 0));
  const maxVal = Math.max(...allVals, 1);
  const w = 600; const h = height;
  const padL = 70; const padR = 20; const padT = 20; const padB = 40;
  const chartW = w - padL - padR; const chartH = h - padT - padB;
  const getX = (i) => padL + (i / (data.length - 1)) * chartW;
  const getY = (val) => padT + chartH - (val / maxVal) * chartH;
  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((f) => f * maxVal);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "auto" }}>
      {gridLines.map((v, i) => (
        <g key={i}>
          <line x1={padL} y1={getY(v)} x2={w - padR} y2={getY(v)} stroke={T.border} strokeWidth={1} strokeDasharray={i > 0 ? "4,4" : "0"} />
          <text x={padL - 8} y={getY(v) + 4} fill={T.textMuted} fontSize={10} textAnchor="end" fontFamily={T.fontMono}>{fmt(v)}</text>
        </g>
      ))}
      {/* Area fills */}
      {keys.map((key, ki) => {
        const areaPath = data.map((d, i) => `${i === 0 ? "M" : "L"}${getX(i)},${getY(d[key] || 0)}`).join(" ")
          + `L${getX(data.length - 1)},${padT + chartH}L${getX(0)},${padT + chartH}Z`;
        return <path key={`area-${ki}`} d={areaPath} fill={colors[ki]} opacity={0.06} />;
      })}
      {/* Lines */}
      {keys.map((key, ki) => {
        const path = data.map((d, i) => `${i === 0 ? "M" : "L"}${getX(i)},${getY(d[key] || 0)}`).join(" ");
        return <path key={ki} d={path} fill="none" stroke={colors[ki]} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" opacity={0.9} />;
      })}
      {/* End dots */}
      {keys.map((key, ki) => {
        const lastD = data[data.length - 1];
        return <circle key={`dot-${ki}`} cx={getX(data.length - 1)} cy={getY(lastD[key] || 0)} r={4} fill={colors[ki]} stroke={T.bgCard} strokeWidth={2} />;
      })}
      {data.filter((_, i) => i % Math.ceil(data.length / 8) === 0 || i === data.length - 1).map((d, i) => (
        <text key={i} x={getX(d.year - 1)} y={h - 10} fill={T.textMuted} fontSize={10} textAnchor="middle" fontFamily={T.fontMono}>{d.year}</text>
      ))}
      {/* Legend */}
      <g transform={`translate(${padL + 10}, ${padT + 12})`}>
        {labels.map((label, i) => (
          <g key={i} transform={`translate(${i * 140}, 0)`}>
            <circle cx={5} cy={0} r={4} fill={colors[i]} />
            <text x={14} y={0} fill={T.textSecondary} fontSize={10} fontFamily={T.fontBody} dominantBaseline="central">{label}</text>
          </g>
        ))}
      </g>
    </svg>
  );
};

// ─── Sensitivity Chart ──────────────────────────────────────────────
const SensitivityChart = ({ data, xLabel }) => {
  if (!data || data.length === 0) return null;
  const allVals = data.flatMap((d) => [d.track1, d.track2, d.track3]);
  const maxVal = Math.max(...allVals, 1);
  const minVal = Math.min(...allVals, 0);
  const range = maxVal - minVal || 1;
  const w = 600; const h = 220;
  const padL = 70; const padR = 20; const padT = 20; const padB = 50;
  const chartW = w - padL - padR; const chartH = h - padT - padB;
  const getX = (i) => padL + (i / (data.length - 1)) * chartW;
  const getY = (val) => padT + chartH - ((val - minVal) / range) * chartH;
  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((f) => minVal + f * range);
  const tracks = [
    { key: "track1", color: T.track1, label: "רכישה" },
    { key: "track2", color: T.track2, label: "תזרימי" },
    { key: "track3", color: T.track3, label: "צמיחה" },
  ];

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "auto" }}>
      {gridLines.map((v, i) => (
        <g key={i}>
          <line x1={padL} y1={getY(v)} x2={w - padR} y2={getY(v)} stroke={T.border} strokeWidth={1} strokeDasharray="4,4" />
          <text x={padL - 8} y={getY(v) + 4} fill={T.textMuted} fontSize={10} textAnchor="end" fontFamily={T.fontMono}>{fmt(v)}</text>
        </g>
      ))}
      {tracks.map(({ key, color }) => {
        const path = data.map((d, i) => `${i === 0 ? "M" : "L"}${getX(i)},${getY(d[key])}`).join(" ");
        return <path key={key} d={path} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />;
      })}
      {tracks.map(({ key, color }) => {
        const lastD = data[data.length - 1];
        return <circle key={`dot-${key}`} cx={getX(data.length - 1)} cy={getY(lastD[key])} r={4} fill={color} stroke={T.bgCard} strokeWidth={2} />;
      })}
      {data.map((d, i) => (
        <text key={i} x={getX(i)} y={h - 28} fill={T.textMuted} fontSize={10} textAnchor="middle" fontFamily={T.fontMono}>{d.value}%</text>
      ))}
      <text x={w / 2} y={h - 8} fill={T.textMuted} fontSize={10} textAnchor="middle" fontFamily={T.fontBody}>{xLabel}</text>
      <g transform={`translate(${padL + 10}, ${padT + 12})`}>
        {tracks.map(({ color, label }, i) => (
          <g key={i} transform={`translate(${i * 120}, 0)`}>
            <circle cx={5} cy={0} r={4} fill={color} />
            <text x={14} y={0} fill={T.textSecondary} fontSize={10} fontFamily={T.fontBody} dominantBaseline="central">{label}</text>
          </g>
        ))}
      </g>
    </svg>
  );
};

// ─── Yearly Table ───────────────────────────────────────────────────
const YearlyTable = ({ t1, t2, t3, showReal, cpiRate, params }) => {
  const [tableTab, setTableTab] = useState("summary");
  const deflate = (val, year) => showReal ? val / Math.pow(1 + cpiRate / 100, year) : val;
  const D = (val, year) => fmtFull(Math.round(deflate(val, year)));

  const exportCSV = () => {
    let header, rows;
    if (tableTab === "summary") {
      header = "שנה,מסלול 1 שווי,מסלול 2 שווי,מסלול 3 שווי,הפרש 1-2,הפרש 1-3";
      rows = t1.map((d, i) => {
        const y = d.year;
        const v1 = deflate(d.totalAssets, y), v2 = deflate(t2[i]?.totalAssets || 0, y), v3 = deflate(t3[i]?.totalAssets || 0, y);
        return [y, Math.round(v1), Math.round(v2), Math.round(v3), Math.round(v1 - v2), Math.round(v1 - v3)].join(",");
      });
    } else if (tableTab === "track1") {
      header = "שנה,הכנסה חודשית,אחזקה חודשית,משכנתה חודשית,הכנסה פנויה,שווי דירה,תיק השקעות,יתרת משכנתה,הון עצמי בדירה,סה״כ נכסים,אחזקה מצטברת";
      rows = t1.map(d => [d.year, Math.round(d.monthlyIncome), Math.round(d.monthlyMaintenance), Math.round(d.mortgagePayment), Math.round(d.freeIncome), Math.round(d.apartmentValue), Math.round(d.investmentPortfolio), Math.round(d.mortgageRemaining), Math.round(d.equity), Math.round(d.totalAssets), Math.round(d.totalMaintenance)].join(","));
    } else if (tableTab === "track2") {
      header = "שנה,הכנסה חודשית,שכירות חודשית,תזרים חודשי,הכנסה פנויה,נכסים תזרימיים,פיקדון,סה״כ נכסים,שכ״ד מצטבר,השקעות שבוצעו";
      rows = t2.map(d => [d.year, Math.round(d.monthlyIncome), Math.round(d.monthlyRent), Math.round(d.monthlyCashflow), Math.round(d.freeMonthly), Math.round(d.cashflowAssets), Math.round(d.depositBalance), Math.round(d.totalAssets), Math.round(d.totalRentPaid), d.numInvestments].join(","));
    } else if (tableTab === "track3") {
      header = "שנה,שלב,הכנסה חודשית,שכירות חודשית,הכנסה פנויה,תיק צמיחה,נכסים תזרימיים,פיקדון,סה״כ נכסים,שכ״ד מצטבר";
      rows = t3.map(d => [d.year, d.phase, Math.round(d.monthlyIncome), Math.round(d.monthlyRent), Math.round(d.freeMonthly), Math.round(d.growthPortfolio), Math.round(d.cashflowAssets), Math.round(d.depositBalance), Math.round(d.totalAssets), Math.round(d.totalRentPaid)].join(","));
    } else {
      header = "פרמטר,ערך";
      rows = assumptionRows.map(r => `${r.label},${r.value}`);
    }
    const csv = [header, ...rows].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `financial-planner-${tableTab}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const thStyle = { padding: "10px 8px", color: T.textMuted, fontWeight: 600, fontSize: 10, letterSpacing: "0.03em", textAlign: "center", fontFamily: T.fontBody, whiteSpace: "nowrap", position: "sticky", top: 0, background: T.bgInput, zIndex: 1 };
  const tdStyle = (color = T.textPrimary) => ({ padding: "8px 6px", textAlign: "center", fontFamily: T.fontMono, fontSize: 11, color, whiteSpace: "nowrap" });

  const tabs = [
    { id: "summary", label: "השוואה", color: T.accent },
    { id: "track1", label: "מסלול 1 — רכישה", color: T.track1 },
    { id: "track2", label: "מסלול 2 — תזרימי", color: T.track2 },
    { id: "track3", label: "מסלול 3 — צמיחה", color: T.track3 },
    { id: "assumptions", label: "הנחות", color: T.warning },
  ];

  const maintenanceTotal = params ? calcMonthlyMaintenance(params) : 0;
  const assumptionRows = params ? [
    { label: "הון עצמי התחלתי", value: fmtFull(params.initialCapital) },
    { label: "מחיר דירה", value: fmtFull(params.apartmentPrice) },
    { label: "הכנסה חודשית התחלתית", value: fmtFull(params.monthlyIncome) },
    { label: "עליית הכנסה שנתית", value: `${params.incomeGrowthRate}%` },
    { label: "תקופת חישוב", value: `${params.years} שנים` },
    { label: "─── מסלול 1 ───", value: "" },
    { label: "משכנתה (שנים)", value: `${params.mortgageYears}` },
    { label: "סכום משכנתה", value: fmtFull(params.apartmentPrice - params.initialCapital) },
    { label: "ריבית פריים", value: `${params.mortgagePrimeRate}%` },
    { label: "ריבית קבועה", value: `${params.mortgageFixedRate}%` },
    { label: "ריבית צמוד מדד", value: `${params.mortgageCpiRate}%` },
    { label: "עליית ערך דירה שנתית", value: `${params.apartmentAppreciation}%` },
    { label: "אחזקה חודשית (סה\"כ)", value: fmtFull(maintenanceTotal) },
    ...(params.maintenanceComponents ? Object.values(params.maintenanceComponents).map(c => ({
      label: `  ${c.enabled ? "✓" : "✗"} ${c.label}`, value: c.enabled ? fmtFull(c.amount) : "—"
    })) : []),
    { label: "─── מסלולים 2+3 ───", value: "" },
    { label: "שכירות חודשית התחלתית", value: fmtFull(params.monthlyRent) },
    { label: "עליית שכירות שנתית", value: `${params.rentGrowthRate}%` },
    { label: "תשואת תזרים שנתית", value: `${params.cashflowYield}%` },
    { label: "סף השקעה מינימלי", value: fmtFull(params.cashflowMinInvestment) },
    { label: "תשואת צמיחה שנתית", value: `${params.growthReturn}%` },
    { label: "ריבית פיקדון קצר מועד", value: `${params.shortTermDepositRate}%` },
    { label: "מעבר לתזרימי (שנים לפני סוף)", value: `${params.switchToCashflowYearsBeforeEnd}` },
    { label: "─── מיסוי ───", value: "" },
    { label: "מס רווחי הון", value: `${params.capitalGainsTax}%` },
    { label: "אינפלציה (CPI)", value: `${params.cpiRate}%` },
    { label: "מסלול מיסוי שכירות", value: params.rentalTaxRoute === "exempt" ? "פטור" : params.rentalTaxRoute === "flat10" ? "10% אחיד" : "שולי" },
  ] : [];

  return (
    <div>
      {/* Tab bar */}
      <div style={{ display: "flex", gap: 4, marginBottom: 12, overflowX: "auto", paddingBottom: 2 }}>
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => setTableTab(tab.id)} style={{
            padding: "7px 14px", borderRadius: T.radiusSm, fontSize: 11, fontWeight: 600,
            border: `1px solid ${tableTab === tab.id ? tab.color : T.border}`,
            background: tableTab === tab.id ? `${tab.color}15` : "transparent",
            color: tableTab === tab.id ? tab.color : T.textMuted,
            cursor: "pointer", transition: "all 0.2s", fontFamily: T.fontBody, whiteSpace: "nowrap",
          }}>{tab.label}</button>
        ))}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <div style={{ fontSize: 11, color: T.textMuted }}>
          {tableTab !== "assumptions" ? (showReal ? "ערכים ריאליים — בערכי היום" : "ערכים נומינליים") : "כל הפרמטרים וההנחות"}
        </div>
        <button onClick={exportCSV} style={{
          padding: "6px 14px", borderRadius: T.radiusSm, border: `1px solid ${T.border}`,
          background: T.bgInput, color: T.textSecondary, fontSize: 11,
          fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6,
        }}>{Icons.download(T.textSecondary, 14)} CSV</button>
      </div>

      <div style={{ overflowX: "auto", maxHeight: 500, overflowY: "auto", borderRadius: T.radiusSm, border: `1px solid ${T.border}` }}>
        {/* ─── Summary Tab ─── */}
        {tableTab === "summary" && (
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
            <thead>
              <tr style={{ background: T.bgInput }}>
                <th style={{ ...thStyle, textAlign: "right" }}>שנה</th>
                <th style={{ ...thStyle, color: T.track1 }}>רכישה</th>
                <th style={{ ...thStyle, color: T.track2 }}>תזרימי</th>
                <th style={{ ...thStyle, color: T.track3 }}>צמיחה</th>
                <th style={thStyle}>הפרש 1-2</th>
                <th style={thStyle}>הפרש 1-3</th>
              </tr>
            </thead>
            <tbody>
              {t1.map((d, i) => {
                const y = d.year;
                const v1 = deflate(d.totalAssets, y), v2 = deflate(t2[i]?.totalAssets || 0, y), v3 = deflate(t3[i]?.totalAssets || 0, y);
                const diff12 = v1 - v2, diff13 = v1 - v3;
                return (
                  <tr key={y} style={{ borderBottom: `1px solid ${T.border}`, background: i % 2 === 0 ? "rgba(59,130,246,0.02)" : "transparent" }}>
                    <td style={{ ...tdStyle(T.accent), fontWeight: 700, textAlign: "right" }}>{y}</td>
                    <td style={tdStyle(T.track1)}>{fmt(v1)}</td>
                    <td style={tdStyle(T.track2)}>{fmt(v2)}</td>
                    <td style={tdStyle(T.track3)}>{fmt(v3)}</td>
                    <td style={tdStyle(diff12 >= 0 ? T.positive : T.negative)}>{diff12 >= 0 ? "+" : ""}{fmt(diff12)}</td>
                    <td style={tdStyle(diff13 >= 0 ? T.positive : T.negative)}>{diff13 >= 0 ? "+" : ""}{fmt(diff13)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {/* ─── Track 1 Detail ─── */}
        {tableTab === "track1" && (
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
            <thead>
              <tr style={{ background: T.bgInput }}>
                <th style={{ ...thStyle, textAlign: "right" }}>שנה</th>
                <th style={thStyle}>הכנסה חודשית</th>
                <th style={thStyle}>אחזקה חודשית</th>
                <th style={thStyle}>משכנתה חודשית</th>
                <th style={thStyle}>הכנסה פנויה</th>
                <th style={{ ...thStyle, borderRight: `2px solid ${T.border}` }}>שווי דירה</th>
                <th style={thStyle}>תיק השקעות</th>
                <th style={thStyle}>יתרת משכנתה</th>
                <th style={thStyle}>הון עצמי בדירה</th>
                <th style={{ ...thStyle, borderRight: `2px solid ${T.border}` }}>סה"כ נכסים</th>
                <th style={thStyle}>אחזקה מצטברת</th>
              </tr>
            </thead>
            <tbody>
              {t1.map((d, i) => (
                <tr key={d.year} style={{ borderBottom: `1px solid ${T.border}`, background: i % 2 === 0 ? `${T.track1}05` : "transparent" }}>
                  <td style={{ ...tdStyle(T.track1), fontWeight: 700, textAlign: "right" }}>{d.year}</td>
                  <td style={tdStyle()}>{D(d.monthlyIncome, d.year)}</td>
                  <td style={tdStyle(T.negative)}>{D(d.monthlyMaintenance, d.year)}</td>
                  <td style={tdStyle(d.mortgagePayment > 0 ? T.negative : T.textMuted)}>{d.mortgagePayment > 0 ? D(d.mortgagePayment, d.year) : "—"}</td>
                  <td style={tdStyle(d.freeIncome >= 0 ? T.positive : T.negative)}>{D(d.freeIncome, d.year)}</td>
                  <td style={{ ...tdStyle(), borderRight: `2px solid ${T.border}` }}>{D(d.apartmentValue, d.year)}</td>
                  <td style={tdStyle()}>{D(d.investmentPortfolio, d.year)}</td>
                  <td style={tdStyle(d.mortgageRemaining > 0 ? T.negative : T.textMuted)}>{d.mortgageRemaining > 0 ? D(d.mortgageRemaining, d.year) : "—"}</td>
                  <td style={tdStyle(T.positive)}>{D(d.equity, d.year)}</td>
                  <td style={{ ...tdStyle(T.track1), fontWeight: 700, borderRight: `2px solid ${T.border}` }}>{D(d.totalAssets, d.year)}</td>
                  <td style={tdStyle(T.negative)}>{D(d.totalMaintenance, d.year)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* ─── Track 2 Detail ─── */}
        {tableTab === "track2" && (
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
            <thead>
              <tr style={{ background: T.bgInput }}>
                <th style={{ ...thStyle, textAlign: "right" }}>שנה</th>
                <th style={thStyle}>הכנסה חודשית</th>
                <th style={thStyle}>שכירות חודשית</th>
                <th style={thStyle}>תזרים חודשי</th>
                <th style={thStyle}>הכנסה פנויה</th>
                <th style={{ ...thStyle, borderRight: `2px solid ${T.border}` }}>נכסים תזרימיים</th>
                <th style={thStyle}>פיקדון</th>
                <th style={{ ...thStyle, borderRight: `2px solid ${T.border}` }}>סה"כ נכסים</th>
                <th style={thStyle}>שכ"ד מצטבר</th>
                <th style={thStyle}>השקעות</th>
              </tr>
            </thead>
            <tbody>
              {t2.map((d, i) => (
                <tr key={d.year} style={{ borderBottom: `1px solid ${T.border}`, background: i % 2 === 0 ? `${T.track2}05` : "transparent" }}>
                  <td style={{ ...tdStyle(T.track2), fontWeight: 700, textAlign: "right" }}>{d.year}</td>
                  <td style={tdStyle()}>{D(d.monthlyIncome, d.year)}</td>
                  <td style={tdStyle(T.negative)}>{D(d.monthlyRent, d.year)}</td>
                  <td style={tdStyle(T.positive)}>{D(d.monthlyCashflow, d.year)}</td>
                  <td style={tdStyle(d.freeMonthly >= 0 ? T.positive : T.negative)}>{D(d.freeMonthly, d.year)}</td>
                  <td style={{ ...tdStyle(), borderRight: `2px solid ${T.border}` }}>{D(d.cashflowAssets, d.year)}</td>
                  <td style={tdStyle()}>{D(d.depositBalance, d.year)}</td>
                  <td style={{ ...tdStyle(T.track2), fontWeight: 700, borderRight: `2px solid ${T.border}` }}>{D(d.totalAssets, d.year)}</td>
                  <td style={tdStyle(T.negative)}>{D(d.totalRentPaid, d.year)}</td>
                  <td style={tdStyle(T.textSecondary)}>{d.numInvestments}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* ─── Track 3 Detail ─── */}
        {tableTab === "track3" && (
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
            <thead>
              <tr style={{ background: T.bgInput }}>
                <th style={{ ...thStyle, textAlign: "right" }}>שנה</th>
                <th style={thStyle}>שלב</th>
                <th style={thStyle}>הכנסה חודשית</th>
                <th style={thStyle}>שכירות חודשית</th>
                <th style={thStyle}>הכנסה פנויה</th>
                <th style={{ ...thStyle, borderRight: `2px solid ${T.border}` }}>תיק צמיחה</th>
                <th style={thStyle}>נכסים תזרימיים</th>
                <th style={thStyle}>פיקדון</th>
                <th style={{ ...thStyle, borderRight: `2px solid ${T.border}` }}>סה"כ נכסים</th>
                <th style={thStyle}>שכ"ד מצטבר</th>
              </tr>
            </thead>
            <tbody>
              {t3.map((d, i) => (
                <tr key={d.year} style={{ borderBottom: `1px solid ${T.border}`, background: i % 2 === 0 ? `${T.track3}05` : "transparent" }}>
                  <td style={{ ...tdStyle(T.track3), fontWeight: 700, textAlign: "right" }}>{d.year}</td>
                  <td style={tdStyle(d.phase === "צמיחה" ? T.warning : T.positive)}>
                    <span style={{ padding: "2px 8px", borderRadius: 4, fontSize: 10, background: d.phase === "צמיחה" ? `${T.warning}15` : `${T.positive}15` }}>{d.phase}</span>
                  </td>
                  <td style={tdStyle()}>{D(d.monthlyIncome, d.year)}</td>
                  <td style={tdStyle(T.negative)}>{D(d.monthlyRent, d.year)}</td>
                  <td style={tdStyle(d.freeMonthly >= 0 ? T.positive : T.negative)}>{D(d.freeMonthly, d.year)}</td>
                  <td style={{ ...tdStyle(d.growthPortfolio > 0 ? T.textPrimary : T.textMuted), borderRight: `2px solid ${T.border}` }}>{d.growthPortfolio > 0 ? D(d.growthPortfolio, d.year) : "—"}</td>
                  <td style={tdStyle(d.cashflowAssets > 0 ? T.textPrimary : T.textMuted)}>{d.cashflowAssets > 0 ? D(d.cashflowAssets, d.year) : "—"}</td>
                  <td style={tdStyle()}>{D(d.depositBalance, d.year)}</td>
                  <td style={{ ...tdStyle(T.track3), fontWeight: 700, borderRight: `2px solid ${T.border}` }}>{D(d.totalAssets, d.year)}</td>
                  <td style={tdStyle(T.negative)}>{D(d.totalRentPaid, d.year)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* ─── Assumptions Tab ─── */}
        {tableTab === "assumptions" && (
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
            <thead>
              <tr style={{ background: T.bgInput }}>
                <th style={{ ...thStyle, textAlign: "right", width: "60%" }}>פרמטר</th>
                <th style={{ ...thStyle, textAlign: "center" }}>ערך</th>
              </tr>
            </thead>
            <tbody>
              {assumptionRows.map((row, i) => {
                const isSeparator = row.label.startsWith("───");
                return (
                  <tr key={i} style={{ borderBottom: `1px solid ${T.border}`, background: isSeparator ? T.accentBg : i % 2 === 0 ? "rgba(59,130,246,0.02)" : "transparent" }}>
                    <td style={{ padding: "8px 12px", color: isSeparator ? T.accentLight : row.label.startsWith("  ") ? T.textMuted : T.textSecondary, fontWeight: isSeparator ? 700 : 500, fontSize: isSeparator ? 12 : 12, fontFamily: T.fontBody }}>{row.label}</td>
                    <td style={{ padding: "8px 12px", textAlign: "center", fontFamily: T.fontMono, color: T.textPrimary, fontWeight: 600 }}>{row.value}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

// ─── Presets ────────────────────────────────────────────────────────
const RENT_PRESETS = [
  { label: "דירת 3 חד' - פריפריה", value: 3000, desc: "באר שבע, חיפה דרום" },
  { label: "דירת 3 חד' - מרכז", value: 4500, desc: 'פ"ת, ר"ג, חולון' },
  { label: "דירת 4 חד' - מרכז", value: 6000, desc: 'גבעתיים, רמה"ש' },
  { label: 'דירת 4 חד\' - ת"א', value: 8500, desc: "תל אביב ואזור" },
];
const CASHFLOW_PRESETS = [
  { label: "פיקדון בנקאי", yield: 3.5, desc: "סיכון נמוך מאוד, נזילות גבוהה" },
  { label: 'אג"ח ממשלתי', yield: 4.0, desc: "סיכון נמוך, נזילות בינונית" },
  { label: "דירה להשקעה", yield: 3.0, desc: 'תשואת שכירות ממוצעת בישראל + עליית ערך' },
  { label: "קרן ריט", yield: 5.5, desc: 'נדל"ן מניב, נזילות גבוהה' },
  { label: "תיק דיבידנדים", yield: 4.5, desc: "מניות דיבידנד, סיכון בינוני" },
];

// ─── Main App ───────────────────────────────────────────────────────
export default function InvestmentCalculator() {
  const [params, setParams] = useState({ ...DEFAULTS });
  const [activeTab, setActiveTab] = useState("inputs");
  const [expandedSection, setExpandedSection] = useState("general");
  const [showRentPresets, setShowRentPresets] = useState(false);
  const [showYieldPresets, setShowYieldPresets] = useState(false);
  const [showRealValues, setShowRealValues] = useState(false);
  const [sensitivityView, setSensitivityView] = useState("graph");
  const [showYearlyTable, setShowYearlyTable] = useState(false);
  const [sensitivityParam, setSensitivityParam] = useState("apartmentAppreciation");

  const updateParam = useCallback((key, val) => {
    setParams((prev) => ({ ...prev, [key]: val }));
  }, []);

  const track1 = useMemo(() => simulateTrack1(params), [params]);
  const track2 = useMemo(() => simulateTrack2(params), [params]);
  const track3 = useMemo(() => simulateTrack3(params), [params]);

  const mortgagePrincipal = params.apartmentPrice - params.initialCapital;
  const mortgageMonths = params.mortgageYears * 12;
  const mortgageInfo = useMemo(
    () => calcMortgage(mortgagePrincipal, mortgageMonths, params.mortgagePrimeRate, params.mortgageFixedRate, params.mortgageCpiRate),
    [mortgagePrincipal, mortgageMonths, params.mortgagePrimeRate, params.mortgageFixedRate, params.mortgageCpiRate]
  );
  const avgMortgageRate = weightedMortgageRate(params.mortgagePrimeRate, params.mortgageFixedRate, params.mortgageCpiRate);
  const mortgageMinPayment = minPaymentForPrincipal(mortgagePrincipal, params.mortgagePrimeRate, params.mortgageFixedRate, params.mortgageCpiRate);

  const onMortgageYearsChange = useCallback((years) => {
    setParams((prev) => ({ ...prev, mortgageYears: years }));
  }, []);

  const onMortgagePaymentChange = useCallback((payment) => {
    const clamped = Math.max(payment, mortgageMinPayment);
    const months = spitzerMonths(mortgagePrincipal, avgMortgageRate, clamped);
    const years = Math.min(MAX_MORTGAGE_YEARS, Math.max(1, Math.round((months / 12) * 2) / 2));
    setParams((prev) => ({ ...prev, mortgageYears: years }));
  }, [mortgagePrincipal, avgMortgageRate, mortgageMinPayment]);

  const deflateEnd = useCallback((val) => {
    if (!showRealValues) return val;
    return val / Math.pow(1 + params.cpiRate / 100, params.years);
  }, [showRealValues, params.cpiRate, params.years]);

  const D = (val) => fmtFull(deflateEnd(val));
  const Df = (val) => fmt(deflateEnd(val));

  const SENSITIVITY_PARAMS = {
    apartmentAppreciation: { label: "עליית ערך דירה (%)", min: 0, max: 8, step: 0.5 },
    growthReturn: { label: "תשואת צמיחה (%)", min: 2, max: 15, step: 1 },
    cashflowYield: { label: "תשואת תזרים (%)", min: 1, max: 10, step: 0.5 },
    monthlyRent: { label: "שכירות חודשית (₪)", min: 2000, max: 12000, step: 500 },
  };

  const sensitivityConfig = SENSITIVITY_PARAMS[sensitivityParam];
  const sensitivityValues = useMemo(() => {
    const vals = [];
    for (let v = sensitivityConfig.min; v <= sensitivityConfig.max; v += sensitivityConfig.step) {
      vals.push(Math.round(v * 10) / 10);
    }
    return vals;
  }, [sensitivityConfig]);

  const sensitivityData = useMemo(
    () => simulateSensitivity(params, sensitivityParam, sensitivityValues),
    [params, sensitivityParam, sensitivityValues]
  );

  const comparisonData = track1.yearlyData.map((d, i) => ({
    year: d.year,
    track1: showRealValues ? d.totalAssets / Math.pow(1 + params.cpiRate / 100, d.year) : d.totalAssets,
    track2: (() => { const v = track2.yearlyData[i]?.totalAssets || 0; return showRealValues ? v / Math.pow(1 + params.cpiRate / 100, d.year) : v; })(),
    track3: (() => { const v = track3.yearlyData[i]?.totalAssets || 0; return showRealValues ? v / Math.pow(1 + params.cpiRate / 100, d.year) : v; })(),
  }));

  const tabs = [
    { id: "inputs", label: "פרמטרים", icon: () => Icons.sliders(activeTab === "inputs" ? T.accent : T.textMuted, 18) },
    { id: "results", label: "תוצאות", icon: () => Icons.barChart(activeTab === "results" ? T.accent : T.textMuted, 18) },
    { id: "charts", label: "גרפים", icon: () => Icons.lineChart(activeTab === "charts" ? T.accent : T.textMuted, 18) },
    { id: "analysis", label: "ניתוח", icon: () => Icons.search(activeTab === "analysis" ? T.accent : T.textMuted, 18) },
  ];

  const sections = [
    { id: "general", label: "כללי" },
    { id: "track1", label: "מסלול 1 - רכישה" },
    { id: "track2_3", label: "מסלול 2+3 - השכרה" },
    { id: "investment", label: "תשואות" },
    { id: "tax", label: "מיסוי" },
  ];

  // Button base style
  const chipStyle = (active) => ({
    padding: "8px 16px", borderRadius: 20,
    border: `1px solid ${active ? T.accent : T.border}`,
    background: active ? T.accentBg : T.bgCard,
    color: active ? T.accentLight : T.textMuted,
    fontSize: 12, fontWeight: 600, cursor: "pointer", transition: "all 0.2s",
    fontFamily: T.fontBody,
  });

  const panelStyle = {
    background: T.bgCard, borderRadius: T.radiusLg, padding: 24,
    border: `1px solid ${T.border}`,
  };

  return (
    <div style={{ minHeight: "100vh", background: T.bg, color: T.textPrimary, fontFamily: T.fontBody, direction: "rtl" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;600;700;800&display=swap');
        input[type="range"]::-webkit-slider-thumb {
          appearance: none; width: 20px; height: 20px; border-radius: 50%;
          background: ${T.accent}; border: 3px solid ${T.bg};
          cursor: pointer; box-shadow: 0 0 0 3px ${T.accentBorder}, 0 2px 8px rgba(59,130,246,0.3);
          transition: box-shadow 0.2s;
        }
        input[type="range"]::-webkit-slider-thumb:hover {
          box-shadow: 0 0 0 4px ${T.accentBorder}, 0 4px 12px rgba(59,130,246,0.4);
        }
        input[type="range"]::-moz-range-thumb {
          width: 20px; height: 20px; border-radius: 50%;
          background: ${T.accent}; border: 3px solid ${T.bg}; cursor: pointer;
        }
        * { scrollbar-width: thin; scrollbar-color: ${T.border} transparent; box-sizing: border-box; }
        *::-webkit-scrollbar { width: 6px; }
        *::-webkit-scrollbar-track { background: transparent; }
        *::-webkit-scrollbar-thumb { background: ${T.border}; border-radius: 3px; }
        button:focus-visible { outline: 2px solid ${T.accent}; outline-offset: 2px; }
        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; }
        }
      `}</style>

      {/* Header */}
      <header style={{
        padding: "24px 24px 20px", borderBottom: `1px solid ${T.border}`,
        background: "linear-gradient(180deg, rgba(59,130,246,0.04) 0%, transparent 100%)",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, maxWidth: 800, margin: "0 auto" }}>
          <div style={{
            display: "flex", alignItems: "center", justifyContent: "center",
            width: 42, height: 42, borderRadius: 12,
            background: T.accentBg, border: `1px solid ${T.accentBorder}`,
          }}>
            {Icons.calculator(T.accent, 22)}
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: T.textPrimary, letterSpacing: "-0.3px" }}>
              השוואת מסלולי השקעה
            </h1>
            <p style={{ margin: "3px 0 0", fontSize: 13, color: T.textMuted }}>
              רכישת דירה vs. השכרה + השקעות — {params.years} שנים
            </p>
          </div>
        </div>
      </header>

      {/* Tabs */}
      <nav style={{ borderBottom: `1px solid ${T.border}`, background: T.bgCard }}>
        <div style={{ display: "flex", maxWidth: 800, margin: "0 auto", padding: "0 8px" }}>
          {tabs.map((tab) => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{
              flex: 1, padding: "14px 8px", border: "none", background: "transparent",
              color: activeTab === tab.id ? T.accent : T.textMuted,
              fontSize: 12, fontWeight: activeTab === tab.id ? 700 : 500,
              cursor: "pointer", transition: "all 0.2s", direction: "rtl",
              borderBottom: activeTab === tab.id ? `2px solid ${T.accent}` : "2px solid transparent",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
              fontFamily: T.fontBody,
            }}>
              {tab.icon()} {tab.label}
            </button>
          ))}
        </div>
      </nav>

      <main style={{ padding: 20, maxWidth: 800, margin: "0 auto" }}>

        {/* ─── INPUTS TAB ─── */}
        {activeTab === "inputs" && (
          <div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 24 }}>
              {sections.map((s) => (
                <button key={s.id} onClick={() => setExpandedSection(expandedSection === s.id ? "" : s.id)} style={chipStyle(expandedSection === s.id)}>
                  {s.label}
                </button>
              ))}
            </div>

            {expandedSection === "general" && (
              <div style={panelStyle}>
                <SliderInput label="תקופת חיסכון (שנים)" value={params.years} onChange={(v) => updateParam("years", v)} min={5} max={40} suffix=" שנים" />
                <SliderInput label="הון התחלתי" value={params.initialCapital} onChange={(v) => updateParam("initialCapital", v)} min={100000} max={3000000} step={50000} format={fmtFull} />
                <SliderInput label="הכנסה חודשית פנויה" value={params.monthlyIncome} onChange={(v) => updateParam("monthlyIncome", v)} min={1000} max={30000} step={500} format={fmtFull} info="ההכנסה החודשית הפנויה להשקעה, לאחר כל ההוצאות השוטפות" />
                <SliderInput label="צמיחת הכנסה שנתית" value={params.incomeGrowthRate} onChange={(v) => updateParam("incomeGrowthRate", v)} min={0} max={8} step={0.5} suffix="%" info="2-3% ריאלי סביר: מביא בחשבון קידום מקצועי, העלאות שכר, ואינפלציה" />
                <SliderInput label="שיעור אינפלציה (CPI)" value={params.cpiRate} onChange={(v) => updateParam("cpiRate", v)} min={0} max={6} step={0.5} suffix="%" info="משמש לצמוד מדד במשכנתה, לחישוב ריאלי ולמס שבח" />
              </div>
            )}

            {expandedSection === "track1" && (
              <div style={panelStyle}>
                <SliderInput label="מחיר דירה" value={params.apartmentPrice} onChange={(v) => updateParam("apartmentPrice", v)} min={500000} max={5000000} step={50000} format={fmtFull} />
                <SliderInput label="תקופת משכנתה" value={params.mortgageYears} onChange={onMortgageYearsChange} min={4} max={MAX_MORTGAGE_YEARS} step={1} suffix=" שנים" info="עד 30 שנה. שינוי התקופה מעדכן את ההחזר החודשי אוטומטית (שפיצר)" />
                <SliderInput label="החזר חודשי משכנתה" value={Math.round(mortgageInfo.monthlyPayment)} onChange={onMortgagePaymentChange} min={mortgageMinPayment} max={Math.round(spitzerPMT(mortgagePrincipal, avgMortgageRate, 4 * 12))} step={100} format={fmtFull} info="שינוי ההחזר מעדכן את תקופת המשכנתה. לא ניתן להגדיר החזר שיאריך את המשכנתה מעל 30 שנה" />

                {/* Mortgage detail card */}
                <div style={{
                  background: T.bgInput, borderRadius: T.radius, padding: 18, marginBottom: 20,
                  border: `1px solid ${T.border}`,
                }}>
                  <div style={{ fontSize: 12, color: T.accent, marginBottom: 10, fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
                    {Icons.calculator(T.accent, 14)} פירוט משכנתה — לוח שפיצר
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, fontSize: 12 }}>
                    <div><span style={{ color: T.textMuted }}>סכום: </span><span style={{ color: T.textPrimary, fontFamily: T.fontMono }}>{fmtFull(mortgagePrincipal)}</span></div>
                    <div><span style={{ color: T.textMuted }}>משך: </span><span style={{ color: T.textPrimary, fontFamily: T.fontMono }}>{params.mortgageYears} שנים</span></div>
                    <div><span style={{ color: T.textMuted }}>החזר חודשי: </span><span style={{ color: T.accentLight, fontFamily: T.fontMono, fontWeight: 700 }}>{fmtFull(mortgageInfo.monthlyPayment)}</span></div>
                    <div><span style={{ color: T.textMuted }}>סה"כ תשלום: </span><span style={{ color: T.textPrimary, fontFamily: T.fontMono }}>{fmtFull(mortgageInfo.totalPaid)}</span></div>
                    <div><span style={{ color: T.textMuted }}>סה"כ ריבית: </span><span style={{ color: T.negative, fontFamily: T.fontMono }}>{fmtFull(mortgageInfo.totalInterest)}</span></div>
                    <div><span style={{ color: T.textMuted }}>ריבית ממוצעת: </span><span style={{ color: T.textPrimary, fontFamily: T.fontMono }}>{avgMortgageRate.toFixed(1)}%</span></div>
                  </div>
                  <div style={{ marginTop: 10, fontSize: 11, color: T.textMuted, padding: "8px 12px", background: "rgba(59,130,246,0.04)", borderRadius: 6, border: `1px solid ${T.border}` }}>
                    הרכב: ⅓ פריים ({params.mortgagePrimeRate}%) | ⅓ קבועה ({params.mortgageFixedRate}%) | ⅓ צמוד מדד ({params.mortgageCpiRate}%)
                  </div>
                </div>
                <SliderInput label="עליית ערך דירה שנתית" value={params.apartmentAppreciation} onChange={(v) => updateParam("apartmentAppreciation", v)} min={0} max={8} step={0.5} suffix="%" info="ממוצע היסטורי בישראל: 3-5% נומינלי. תלוי מאוד באזור ובתקופה" />
                <div style={{ fontSize: 13, fontWeight: 600, color: T.textPrimary, marginBottom: 8 }}>עלויות אחזקה חודשיות</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {Object.entries(params.maintenanceComponents).map(([key, comp]) => (
                    <div key={key} style={{
                      display: "flex", alignItems: "center", gap: 10, padding: "8px 12px",
                      background: comp.enabled ? T.bgInput : "transparent",
                      borderRadius: T.radiusSm, border: `1px solid ${comp.enabled ? T.borderActive : T.border}`,
                      opacity: comp.enabled ? 1 : 0.5, transition: "all 0.2s",
                    }}>
                      <input
                        type="checkbox"
                        checked={comp.enabled}
                        onChange={() => setParams(prev => ({
                          ...prev,
                          maintenanceComponents: {
                            ...prev.maintenanceComponents,
                            [key]: { ...comp, enabled: !comp.enabled }
                          }
                        }))}
                        style={{ accentColor: T.accent, width: 16, height: 16, cursor: "pointer" }}
                      />
                      <span style={{ flex: 1, fontSize: 13, color: T.textSecondary }}>{comp.label}</span>
                      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <span style={{ fontSize: 12, color: T.textMuted }}>₪</span>
                        <input
                          type="number"
                          value={comp.amount}
                          onChange={(e) => {
                            const val = Math.max(0, parseInt(e.target.value) || 0);
                            setParams(prev => ({
                              ...prev,
                              maintenanceComponents: {
                                ...prev.maintenanceComponents,
                                [key]: { ...comp, amount: val }
                              }
                            }));
                          }}
                          disabled={!comp.enabled}
                          style={{
                            width: 70, padding: "4px 8px", fontSize: 13, fontFamily: T.fontMono,
                            background: comp.enabled ? T.bgElevated : "transparent",
                            border: `1px solid ${T.border}`, borderRadius: 6,
                            color: comp.enabled ? T.textPrimary : T.textMuted,
                            textAlign: "left", outline: "none",
                          }}
                        />
                        <span style={{ fontSize: 11, color: T.textMuted }}>/חודש</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div style={{ fontSize: 12, color: T.textMuted, padding: "10px 14px", background: T.bgInput, borderRadius: T.radiusSm, border: `1px solid ${T.border}`, marginTop: 8, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span>סה"כ אחזקה חודשית:</span>
                  <strong style={{ color: T.textPrimary, fontFamily: T.fontMono }}>{fmtFull(calcMonthlyMaintenance(params))}/חודש</strong>
                </div>
              </div>
            )}

            {expandedSection === "track2_3" && (
              <div style={panelStyle}>
                <SliderInput label="שכירות חודשית" value={params.monthlyRent} onChange={(v) => updateParam("monthlyRent", v)} min={1500} max={12000} step={100} format={fmtFull} />
                <button onClick={() => setShowRentPresets(!showRentPresets)} style={{
                  display: "flex", alignItems: "center", gap: 4, margin: "-10px 0 18px",
                  background: "none", border: "none", color: T.accent, fontSize: 12,
                  cursor: "pointer", padding: 0, fontFamily: T.fontBody,
                }}>
                  {showRentPresets ? Icons.chevronUp(T.accent, 14) : Icons.chevronDown(T.accent, 14)}
                  {showRentPresets ? "הסתר" : "הצג"} ערכי ייחוס לשכ"ד
                </button>
                {showRentPresets && (
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 20 }}>
                    {RENT_PRESETS.map((p) => (
                      <button key={p.value} onClick={() => updateParam("monthlyRent", p.value)} style={{
                        padding: "10px 14px", borderRadius: T.radiusSm,
                        border: `1px solid ${params.monthlyRent === p.value ? T.accent : T.border}`,
                        background: params.monthlyRent === p.value ? T.accentBg : T.bgInput,
                        color: T.textPrimary, cursor: "pointer", textAlign: "right", direction: "rtl",
                        transition: "all 0.2s", fontFamily: T.fontBody,
                      }}>
                        <div style={{ fontSize: 12, fontWeight: 600 }}>{p.label}</div>
                        <div style={{ fontSize: 11, color: T.textMuted, marginTop: 2 }}>{fmtFull(p.value)} — {p.desc}</div>
                      </button>
                    ))}
                  </div>
                )}
                <SliderInput label={'עליית שכ"ד שנתית'} value={params.rentGrowthRate} onChange={(v) => updateParam("rentGrowthRate", v)} min={0} max={6} step={0.5} suffix="%" info="2-3% ריאלי. שכר הדירה בישראל עולה בממוצע בקצב דומה לאינפלציה + מעט" />
                <SliderInput label="סכום מינימלי להשקעה תזרימית" value={params.cashflowMinInvestment} onChange={(v) => updateParam("cashflowMinInvestment", v)} min={50000} max={1000000} step={10000} format={fmtFull} info="הסכום שצריך להצטבר בפיקדון לפני שמשחררים אותו להשקעה תזרימית. לדירה: ~400K+, לקרן: ~50K" />
                <SliderInput label="מסלול 3: שנים לפני סוף למעבר לתזרימי" value={params.switchToCashflowYearsBeforeEnd} onChange={(v) => updateParam("switchToCashflowYearsBeforeEnd", v)} min={1} max={15} suffix=" שנים" info="כמה שנים לפני תום התקופה ממירים את תיק הצמיחה לתזרימי" />
              </div>
            )}

            {expandedSection === "investment" && (
              <div style={panelStyle}>
                <SliderInput label="תשואת השקעה תזרימית" value={params.cashflowYield} onChange={(v) => updateParam("cashflowYield", v)} min={1} max={10} step={0.5} suffix="%" />
                <button onClick={() => setShowYieldPresets(!showYieldPresets)} style={{
                  display: "flex", alignItems: "center", gap: 4, margin: "-10px 0 18px",
                  background: "none", border: "none", color: T.accent, fontSize: 12,
                  cursor: "pointer", padding: 0, fontFamily: T.fontBody,
                }}>
                  {showYieldPresets ? Icons.chevronUp(T.accent, 14) : Icons.chevronDown(T.accent, 14)}
                  {showYieldPresets ? "הסתר" : "הצג"} ערכי ייחוס לתשואות
                </button>
                {showYieldPresets && (
                  <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 8, marginBottom: 20 }}>
                    {CASHFLOW_PRESETS.map((p) => (
                      <button key={p.yield} onClick={() => updateParam("cashflowYield", p.yield)} style={{
                        padding: "10px 14px", borderRadius: T.radiusSm,
                        border: `1px solid ${params.cashflowYield === p.yield ? T.accent : T.border}`,
                        background: params.cashflowYield === p.yield ? T.accentBg : T.bgInput,
                        color: T.textPrimary, cursor: "pointer", textAlign: "right",
                        display: "flex", justifyContent: "space-between", alignItems: "center",
                        direction: "rtl", transition: "all 0.2s", fontFamily: T.fontBody,
                      }}>
                        <div>
                          <div style={{ fontSize: 12, fontWeight: 600 }}>{p.label}</div>
                          <div style={{ fontSize: 11, color: T.textMuted }}>{p.desc}</div>
                        </div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: T.accent, fontFamily: T.fontMono }}>{p.yield}%</div>
                      </button>
                    ))}
                  </div>
                )}
                <SliderInput label="תשואת השקעת צמיחה" value={params.growthReturn} onChange={(v) => updateParam("growthReturn", v)} min={2} max={15} step={0.5} suffix="%" info={'S&P 500 ממוצע היסטורי: ~10% נומינלי, ~7% ריאלי. מדד ת"א 125: ~8% ממוצע'} />
                <SliderInput label="ריבית פיקדון קצר מועד" value={params.shortTermDepositRate} onChange={(v) => updateParam("shortTermDepositRate", v)} min={0} max={6} step={0.25} suffix="%" />
              </div>
            )}

            {expandedSection === "tax" && (
              <div style={panelStyle}>
                <SliderInput label="מס רווחי הון (מסלול 3)" value={params.capitalGainsTax} onChange={(v) => updateParam("capitalGainsTax", v)} min={0} max={40} suffix="%" info="בישראל: 25% על רווחי הון ריאליים. רלוונטי למסלול 3 בשנת המעבר" />
                <div style={{ marginBottom: 20 }}>
                  <div style={{ fontSize: 13, color: T.textSecondary, fontWeight: 500, marginBottom: 10, display: "flex", alignItems: "center", gap: 4 }}>
                    מסלול מיסוי הכנסה משכירות
                    <InfoTooltip text="3 מסלולי מיסוי בחוק הישראלי: (1) פטור — עד תקרה, עם נוסחת הפחתה מעליה. (2) 10% אחיד — על כל ההכנסה, ללא ניכויים. (3) שולי — לפי מדרגות מס הכנסה, עם ניכוי הוצאות (~30%)." />
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
                    {[
                      { id: "exempt", label: "פטור", desc: "עד תקרה" },
                      { id: "flat10", label: "10% אחיד", desc: "ללא ניכויים" },
                      { id: "marginal", label: "שולי", desc: "מדרגות מס" },
                    ].map((route) => (
                      <button key={route.id} onClick={() => updateParam("rentalTaxRoute", route.id)} style={{
                        padding: "10px 12px", borderRadius: T.radiusSm, textAlign: "center",
                        border: `1px solid ${params.rentalTaxRoute === route.id ? T.accent : T.border}`,
                        background: params.rentalTaxRoute === route.id ? T.accentBg : T.bgInput,
                        color: params.rentalTaxRoute === route.id ? T.accentLight : T.textMuted,
                        fontSize: 12, fontWeight: 600, cursor: "pointer", transition: "all 0.2s",
                        fontFamily: T.fontBody,
                      }}>
                        <div>{route.label}</div>
                        <div style={{ fontSize: 10, fontWeight: 400, marginTop: 3, color: T.textMuted }}>{route.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
                <SliderInput label="תקרת פטור ממס שכירות (חודשי)" value={params.rentalIncomeTaxExemptionLimit} onChange={(v) => updateParam("rentalIncomeTaxExemptionLimit", v)} min={0} max={10000} step={100} format={fmtFull} info="נכון ל-2024: ₪5,471 לחודש. במסלול פטור — מעל התקרה הפטור מופחת הדרגתית. מעל כפליים — אין פטור כלל" />
                {params.rentalTaxRoute === "marginal" && (
                  <SliderInput label="שיעור מס שולי" value={params.marginalTaxRate} onChange={(v) => updateParam("marginalTaxRate", v)} min={10} max={50} suffix="%" info="שיעור המס השולי שלך. תלוי בהכנסה הכוללת. מדרגות 2024: 10%/14%/20%/31%/35%/47%/50%" />
                )}

                <div style={{ height: 1, background: T.border, margin: "20px 0" }} />

                <Toggle
                  label={'מסלול 2: השקעות תזרימיות הן נדל"ן'}
                  value={params.cashflowIsRealEstate}
                  onChange={(v) => updateParam("cashflowIsRealEstate", v)}
                  info={'כשמופעל: חל מס רכישה 8% על כל השקעה, ומחושב מס שבח בפדיון. כשכבוי: אין מס רכישה (מניות/אגחים)'}
                />

                {params.cashflowIsRealEstate && (
                  <SliderInput label={'מס שבח — מסלול 2 (נדל"ן להשקעה)'} value={params.masShevaTrack2Rate} onChange={(v) => updateParam("masShevaTrack2Rate", v)} min={0} max={40} suffix="%" info={'25% על הרווח הריאלי (מעל CPI). אין פטור דירה יחידה בנדל"ן להשקעה. מחושב בסוף התקופה'} />
                )}

                <div style={{ fontSize: 12, color: T.textMuted, padding: "14px 16px", background: T.bgInput, borderRadius: T.radiusSm, marginTop: 12, border: `1px solid ${T.border}` }}>
                  <div style={{ fontWeight: 600, color: T.textSecondary, marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
                    {Icons.shield(T.textSecondary, 14)} מס רכישה (מחושב אוטומטית)
                  </div>
                  <div style={{ marginBottom: 6 }}>מסלול 1 — דירה ראשונה: <strong style={{ color: T.textPrimary, fontFamily: T.fontMono }}>{fmtFull(calcPurchaseTax(params.apartmentPrice, true))}</strong></div>
                  <div style={{ marginBottom: 6 }}>מסלול 2 — נדל"ן להשקעה (8%): <strong style={{ color: params.cashflowIsRealEstate ? T.textPrimary : T.textMuted, fontFamily: T.fontMono }}>{params.cashflowIsRealEstate ? fmtFull(calcPurchaseTax(params.initialCapital, false)) : "לא רלוונטי"}</strong></div>
                  <div style={{ marginTop: 10, padding: "8px 12px", background: "rgba(16,185,129,0.06)", borderRadius: 6, color: T.positive, fontSize: 11, border: `1px solid rgba(16,185,129,0.15)`, display: "flex", alignItems: "center", gap: 6 }}>
                    {Icons.check(T.positive, 14)} מס שבח מסלול 1: פטור מלא — דירה יחידה (ס' 49ב לחוק)
                  </div>
                </div>
              </div>
            )}

            <button onClick={() => setActiveTab("results")} style={{
              width: "100%", marginTop: 24, padding: "16px 20px", borderRadius: T.radius, border: "none",
              background: T.accent, color: "#fff",
              fontSize: 15, fontWeight: 700, cursor: "pointer",
              boxShadow: "0 4px 24px rgba(59,130,246,0.3)",
              transition: "all 0.2s", fontFamily: T.fontBody,
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            }}>
              הצג תוצאות {Icons.arrowRight("#fff", 18)}
            </button>
          </div>
        )}

        {/* ─── RESULTS TAB ─── */}
        {activeTab === "results" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {/* Real/Nominal toggle */}
            <div style={{
              background: T.bgCard, borderRadius: T.radius, padding: "14px 18px",
              border: `1px solid ${T.border}`, display: "flex", justifyContent: "space-between", alignItems: "center",
            }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: T.textSecondary }}>הצג בערכים ריאליים</div>
                <div style={{ fontSize: 11, color: T.textMuted, marginTop: 3 }}>
                  {showRealValues ? `מנוכה אינפלציה ${params.cpiRate}%/שנה — בערכי היום` : "ערכים נומינליים — ללא ניכוי אינפלציה"}
                </div>
              </div>
              <Toggle label="" value={showRealValues} onChange={setShowRealValues} />
            </div>

            <SummaryCard
              title="מסלול 1 — רכישת דירה למגורים"
              icon={Icons.home(T.track1, 20)}
              color={T.track1}
              bgColor={T.track1Bg}
              borderColor={T.track1Border}
              highlight={{
                label: `שווי נכסים כולל${showRealValues ? " (ריאלי)" : ""}`,
                value: D(track1.summary.totalAssets),
                sub: `דירה: ${Df(track1.summary.apartmentValue)} | השקעות: ${Df(track1.summary.investmentPortfolio)}`,
              }}
              items={[
                { label: "הכנסה פסיבית חודשית (סוף)", value: D(track1.summary.monthlyPassiveIncome) },
                { label: "הוצ' אחזקה חודשיות (סוף)", value: D(track1.summary.monthlyExpenses), negative: true },
                { label: "נטו חודשי", value: D(track1.summary.netMonthlyIncome), positive: track1.summary.netMonthlyIncome >= 0 },
                { label: 'סה"כ ריבית משכנתה', value: fmtFull(track1.summary.totalMortgageInterest), negative: true },
                { label: "מס רכישה", value: fmtFull(track1.summary.purchaseTax), negative: true },
                { label: "מס שבח בפדיון", value: track1.summary.masShevachNote, positive: true },
                { label: 'סה"כ אחזקה שולם', value: fmtFull(track1.summary.totalMaintenance), negative: true },
              ]}
            />

            <SummaryCard
              title="מסלול 2 — שכירות + תזרימי מההתחלה"
              icon={Icons.coins(T.track2, 20)}
              color={T.track2}
              bgColor={T.track2Bg}
              borderColor={T.track2Border}
              highlight={{
                label: `שווי נכסים כולל${showRealValues ? " (ריאלי)" : ""}`,
                value: D(track2.summary.totalAssets),
                sub: `נכסים: ${Df(track2.summary.cashflowAssets)} | פיקדון: ${Df(track2.summary.depositBalance)}`,
              }}
              items={[
                { label: "הכנסה פסיבית חודשית (סוף)", value: D(track2.summary.monthlyPassiveIncome) },
                { label: "שכירות חודשית (סוף)", value: D(track2.summary.monthlyExpenses), negative: true },
                { label: "נטו חודשי", value: D(track2.summary.netMonthlyIncome), positive: track2.summary.netMonthlyIncome >= 0 },
                { label: `מס שכירות שנתי (${params.rentalTaxRoute === "exempt" ? "פטור" : params.rentalTaxRoute === "flat10" ? "10% אחיד" : "שולי"})`, value: fmtFull(track2.summary.annualRentalTax), negative: track2.summary.annualRentalTax > 0 },
                { label: "מס שבח משוער בפדיון", value: fmtFull(track2.summary.masShevach), negative: track2.summary.masShevach > 0 },
                { label: "שווי לאחר מס שבח", value: D(track2.summary.totalAssetsAfterLiquidation) },
                { label: 'סה"כ שכ"ד שולם', value: fmtFull(track2.summary.totalRentPaid), negative: true },
                { label: "מס' השקעות שבוצעו", value: track2.summary.numInvestments.toString() },
              ]}
            />

            <SummaryCard
              title="מסלול 3 — שכירות + צמיחה → תזרימי"
              icon={Icons.trendingUp(T.track3, 20)}
              color={T.track3}
              bgColor={T.track3Bg}
              borderColor={T.track3Border}
              highlight={{
                label: `שווי נכסים כולל${showRealValues ? " (ריאלי)" : ""}`,
                value: D(track3.summary.totalAssets),
                sub: `צמיחה: ${Df(track3.summary.growthPortfolio)} | תזרימי: ${Df(track3.summary.cashflowAssets)}`,
              }}
              items={[
                { label: "הכנסה פסיבית חודשית (סוף)", value: D(track3.summary.monthlyPassiveIncome) },
                { label: "שכירות חודשית (סוף)", value: D(track3.summary.monthlyExpenses), negative: true },
                { label: "נטו חודשי", value: D(track3.summary.netMonthlyIncome), positive: track3.summary.netMonthlyIncome >= 0 },
                { label: "שנת מעבר לתזרימי", value: `שנה ${track3.summary.switchYear}` },
                { label: 'סה"כ שכ"ד שולם', value: fmtFull(track3.summary.totalRentPaid), negative: true },
              ]}
            />

            {/* Comparison summary */}
            <div style={{
              background: T.bgCard, border: `1px solid ${T.accentBorder}`,
              borderRadius: T.radiusLg, overflow: "hidden",
            }}>
              <div style={{ padding: "16px 20px", background: T.accentBg, borderBottom: `1px solid ${T.accentBorder}` }}>
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: T.accentLight }}>השוואה מסכמת</h3>
              </div>
              <div style={{ padding: 20 }}>
                <div style={{ display: "grid", gridTemplateColumns: "auto 1fr 1fr 1fr", gap: "12px 20px", fontSize: 12 }}>
                  <div style={{ fontWeight: 700, color: T.textMuted }}></div>
                  <div style={{ fontWeight: 700, color: T.track1, textAlign: "center", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>{Icons.home(T.track1, 14)} רכישה</div>
                  <div style={{ fontWeight: 700, color: T.track2, textAlign: "center", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>{Icons.coins(T.track2, 14)} תזרימי</div>
                  <div style={{ fontWeight: 700, color: T.track3, textAlign: "center", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>{Icons.trendingUp(T.track3, 14)} צמיחה</div>

                  <div style={{ color: T.textMuted }}>שווי כולל{showRealValues ? "*" : ""}</div>
                  <div style={{ textAlign: "center", fontFamily: T.fontMono, fontWeight: 600, color: T.textPrimary }}>{Df(track1.summary.totalAssets)}</div>
                  <div style={{ textAlign: "center", fontFamily: T.fontMono, fontWeight: 600, color: T.textPrimary }}>{Df(track2.summary.totalAssets)}</div>
                  <div style={{ textAlign: "center", fontFamily: T.fontMono, fontWeight: 600, color: T.textPrimary }}>{Df(track3.summary.totalAssets)}</div>

                  <div style={{ color: T.textMuted }}>נטו חודשי{showRealValues ? "*" : ""}</div>
                  <div style={{ textAlign: "center", fontFamily: T.fontMono, fontWeight: 600, color: track1.summary.netMonthlyIncome >= 0 ? T.positive : T.negative }}>{D(track1.summary.netMonthlyIncome)}</div>
                  <div style={{ textAlign: "center", fontFamily: T.fontMono, fontWeight: 600, color: track2.summary.netMonthlyIncome >= 0 ? T.positive : T.negative }}>{D(track2.summary.netMonthlyIncome)}</div>
                  <div style={{ textAlign: "center", fontFamily: T.fontMono, fontWeight: 600, color: track3.summary.netMonthlyIncome >= 0 ? T.positive : T.negative }}>{D(track3.summary.netMonthlyIncome)}</div>

                  <div style={{ color: T.textMuted }}>הכנסה פסיבית</div>
                  <div style={{ textAlign: "center", fontFamily: T.fontMono, color: T.textPrimary }}>{D(track1.summary.monthlyPassiveIncome)}</div>
                  <div style={{ textAlign: "center", fontFamily: T.fontMono, color: T.textPrimary }}>{D(track2.summary.monthlyPassiveIncome)}</div>
                  <div style={{ textAlign: "center", fontFamily: T.fontMono, color: T.textPrimary }}>{D(track3.summary.monthlyPassiveIncome)}</div>

                  <div style={{ color: T.textMuted }}>סה"כ שכ"ד/אחזקה</div>
                  <div style={{ textAlign: "center", fontFamily: T.fontMono, color: T.negative }}>{fmtFull(track1.summary.totalMaintenance)}</div>
                  <div style={{ textAlign: "center", fontFamily: T.fontMono, color: T.negative }}>{fmtFull(track2.summary.totalRentPaid)}</div>
                  <div style={{ textAlign: "center", fontFamily: T.fontMono, color: T.negative }}>{fmtFull(track3.summary.totalRentPaid)}</div>
                </div>
                {showRealValues && <div style={{ fontSize: 10, color: T.textMuted, marginTop: 10 }}>* ערכים ריאליים בכוח קנייה של היום</div>}

                {(() => {
                  const results = [
                    { name: "רכישה", val: track1.summary.totalAssets, color: T.track1, icon: Icons.home(T.track1, 14) },
                    { name: "תזרימי", val: track2.summary.totalAssets, color: T.track2, icon: Icons.coins(T.track2, 14) },
                    { name: "צמיחה", val: track3.summary.totalAssets, color: T.track3, icon: Icons.trendingUp(T.track3, 14) },
                  ].sort((a, b) => b.val - a.val);
                  const best = results[0];
                  return (
                    <div style={{
                      marginTop: 16, padding: "12px 16px",
                      background: `${best.color}08`, borderRadius: T.radiusSm,
                      border: `1px solid ${best.color}20`,
                      fontSize: 13, color: T.textSecondary,
                      display: "flex", alignItems: "center", gap: 8,
                    }}>
                      {best.icon}
                      <span>מסלול <strong style={{ color: best.color }}>{best.name}</strong> מוביל בשווי נכסים כולל עם <strong style={{ color: best.color, fontFamily: T.fontMono }}>{D(best.val)}</strong></span>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

        {/* ─── CHARTS TAB ─── */}
        {activeTab === "charts" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{
              background: T.bgCard, borderRadius: T.radius, padding: "12px 18px",
              border: `1px solid ${T.border}`, display: "flex", justifyContent: "space-between", alignItems: "center",
            }}>
              <span style={{ fontSize: 12, color: T.textSecondary }}>הצג ריאלי (מנוכה אינפלציה)</span>
              <Toggle label="" value={showRealValues} onChange={setShowRealValues} />
            </div>

            <div style={panelStyle}>
              <h3 style={{ margin: "0 0 16px", fontSize: 14, fontWeight: 700, color: T.textSecondary }}>
                שווי נכסים כולל — השוואת מסלולים{showRealValues ? " (ריאלי)" : ""}
              </h3>
              <MiniChart data={comparisonData} keys={["track1", "track2", "track3"]} colors={[T.track1, T.track2, T.track3]} labels={["רכישה", "תזרימי", "צמיחה"]} height={240} />
            </div>

            <div style={panelStyle}>
              <h3 style={{ margin: "0 0 16px", fontSize: 14, fontWeight: 700, color: T.track1, display: "flex", alignItems: "center", gap: 8 }}>
                {Icons.home(T.track1, 18)} מסלול 1 — פירוט
              </h3>
              <MiniChart
                data={track1.yearlyData.map((d) => ({
                  year: d.year,
                  apartmentValue: showRealValues ? d.apartmentValue / Math.pow(1 + params.cpiRate / 100, d.year) : d.apartmentValue,
                  investmentPortfolio: showRealValues ? d.investmentPortfolio / Math.pow(1 + params.cpiRate / 100, d.year) : d.investmentPortfolio,
                  mortgageRemaining: showRealValues ? d.mortgageRemaining / Math.pow(1 + params.cpiRate / 100, d.year) : d.mortgageRemaining,
                }))}
                keys={["apartmentValue", "investmentPortfolio", "mortgageRemaining"]}
                colors={[T.track1, T.accent, T.negative]}
                labels={["שווי דירה", "תיק השקעות", "יתרת משכנתה"]}
                height={200}
              />
            </div>

            <div style={panelStyle}>
              <h3 style={{ margin: "0 0 16px", fontSize: 14, fontWeight: 700, color: T.track2, display: "flex", alignItems: "center", gap: 8 }}>
                {Icons.coins(T.track2, 18)} מסלול 2 — פירוט
              </h3>
              <MiniChart
                data={track2.yearlyData.map((d) => ({
                  year: d.year,
                  cashflowAssets: showRealValues ? d.cashflowAssets / Math.pow(1 + params.cpiRate / 100, d.year) : d.cashflowAssets,
                  depositBalance: showRealValues ? d.depositBalance / Math.pow(1 + params.cpiRate / 100, d.year) : d.depositBalance,
                }))}
                keys={["cashflowAssets", "depositBalance"]}
                colors={[T.track2, "#8B5CF6"]}
                labels={["נכסים תזרימיים", "פיקדון"]}
                height={200}
              />
            </div>

            <div style={panelStyle}>
              <h3 style={{ margin: "0 0 16px", fontSize: 14, fontWeight: 700, color: T.track3, display: "flex", alignItems: "center", gap: 8 }}>
                {Icons.trendingUp(T.track3, 18)} מסלול 3 — פירוט
              </h3>
              <MiniChart
                data={track3.yearlyData.map((d) => ({
                  year: d.year,
                  growthPortfolio: showRealValues ? d.growthPortfolio / Math.pow(1 + params.cpiRate / 100, d.year) : d.growthPortfolio,
                  cashflowAssets: showRealValues ? d.cashflowAssets / Math.pow(1 + params.cpiRate / 100, d.year) : d.cashflowAssets,
                  depositBalance: showRealValues ? d.depositBalance / Math.pow(1 + params.cpiRate / 100, d.year) : d.depositBalance,
                }))}
                keys={["growthPortfolio", "cashflowAssets", "depositBalance"]}
                colors={[T.track3, T.track2, "#8B5CF6"]}
                labels={["תיק צמיחה", "נכסים תזרימיים", "פיקדון"]}
                height={200}
              />
            </div>
          </div>
        )}

        {/* ─── ANALYSIS TAB ─── */}
        {activeTab === "analysis" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={panelStyle}>
              <h3 style={{ margin: "0 0 18px", fontSize: 15, fontWeight: 700, color: T.textSecondary }}>ניתוח רגישות</h3>

              <div style={{ marginBottom: 18 }}>
                <div style={{ fontSize: 12, color: T.textMuted, marginBottom: 10 }}>פרמטר לבדיקה:</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  {Object.entries(SENSITIVITY_PARAMS).map(([key, cfg]) => (
                    <button key={key} onClick={() => setSensitivityParam(key)} style={{
                      padding: "10px 14px", borderRadius: T.radiusSm,
                      border: `1px solid ${sensitivityParam === key ? T.accent : T.border}`,
                      background: sensitivityParam === key ? T.accentBg : T.bgInput,
                      color: sensitivityParam === key ? T.accentLight : T.textMuted,
                      fontSize: 12, cursor: "pointer", textAlign: "right", transition: "all 0.2s",
                      fontFamily: T.fontBody, fontWeight: sensitivityParam === key ? 600 : 400,
                    }}>{cfg.label}</button>
                  ))}
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, marginBottom: 18 }}>
                {["graph", "table"].map((v) => (
                  <button key={v} onClick={() => setSensitivityView(v)} style={{
                    padding: "8px 18px", borderRadius: T.radiusSm,
                    border: `1px solid ${sensitivityView === v ? T.accent : T.border}`,
                    background: sensitivityView === v ? T.accentBg : "transparent",
                    color: sensitivityView === v ? T.accentLight : T.textMuted,
                    fontSize: 12, fontWeight: 600, cursor: "pointer", transition: "all 0.2s",
                    fontFamily: T.fontBody,
                  }}>{v === "graph" ? "גרף" : "טבלה"}</button>
                ))}
              </div>

              {sensitivityView === "graph" ? (
                <SensitivityChart data={sensitivityData} xLabel={sensitivityConfig.label} />
              ) : (
                <div style={{ overflowX: "auto", borderRadius: T.radiusSm, border: `1px solid ${T.border}` }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead>
                      <tr style={{ background: T.bgInput }}>
                        <th style={{ padding: "10px 8px", color: T.textMuted, textAlign: "right", fontFamily: T.fontMono, fontWeight: 600, fontSize: 11 }}>{sensitivityConfig.label}</th>
                        <th style={{ padding: "10px 8px", color: T.track1, textAlign: "center", fontWeight: 600, fontSize: 11 }}>רכישה</th>
                        <th style={{ padding: "10px 8px", color: T.track2, textAlign: "center", fontWeight: 600, fontSize: 11 }}>תזרימי</th>
                        <th style={{ padding: "10px 8px", color: T.track3, textAlign: "center", fontWeight: 600, fontSize: 11 }}>צמיחה</th>
                        <th style={{ padding: "10px 8px", color: T.textMuted, textAlign: "center", fontWeight: 600, fontSize: 11 }}>מוביל</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sensitivityData.map((row, i) => {
                        const best = Math.max(row.track1, row.track2, row.track3);
                        const isBase = Math.abs(row.value - params[sensitivityParam]) < 0.01;
                        const bestIcon = row.track1 === best ? Icons.home(T.track1, 14) : row.track2 === best ? Icons.coins(T.track2, 14) : Icons.trendingUp(T.track3, 14);
                        return (
                          <tr key={i} style={{ borderBottom: `1px solid ${T.border}`, background: isBase ? T.accentBg : i % 2 === 0 ? "rgba(59,130,246,0.02)" : "transparent" }}>
                            <td style={{ padding: "10px 8px", color: isBase ? T.accentLight : T.textMuted, fontWeight: isBase ? 700 : 400, fontFamily: T.fontMono }}>
                              {row.value}{sensitivityParam !== "monthlyRent" ? "%" : "₪"} {isBase ? "◂" : ""}
                            </td>
                            <td style={{ padding: "10px 8px", color: row.track1 === best ? T.track1 : T.textMuted, textAlign: "center", fontWeight: row.track1 === best ? 700 : 400, fontFamily: T.fontMono }}>{fmt(row.track1)}</td>
                            <td style={{ padding: "10px 8px", color: row.track2 === best ? T.track2 : T.textMuted, textAlign: "center", fontWeight: row.track2 === best ? 700 : 400, fontFamily: T.fontMono }}>{fmt(row.track2)}</td>
                            <td style={{ padding: "10px 8px", color: row.track3 === best ? T.track3 : T.textMuted, textAlign: "center", fontWeight: row.track3 === best ? 700 : 400, fontFamily: T.fontMono }}>{fmt(row.track3)}</td>
                            <td style={{ padding: "10px 8px", textAlign: "center", display: "flex", justifyContent: "center" }}>{bestIcon}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div style={{ marginTop: 14, fontSize: 11, color: T.textMuted }}>
                ◂ מסמן את הערך הנוכחי בסימולציה. שאר הפרמטרים קבועים.
              </div>
            </div>

            {/* Yearly Table */}
            <div style={{ background: T.bgCard, borderRadius: T.radiusLg, border: `1px solid ${T.border}`, overflow: "hidden" }}>
              <button
                onClick={() => setShowYearlyTable(!showYearlyTable)}
                style={{
                  width: "100%", padding: "18px 24px", background: "transparent", border: "none",
                  color: T.textSecondary, fontSize: 14, fontWeight: 700, cursor: "pointer",
                  display: "flex", justifyContent: "space-between", alignItems: "center", direction: "rtl",
                  fontFamily: T.fontBody, transition: "background 0.2s",
                }}
              >
                <span>טבלת נתונים שנתית</span>
                <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: T.textMuted }}>
                  {showYearlyTable ? Icons.chevronUp(T.textMuted, 16) : Icons.chevronDown(T.textMuted, 16)}
                  {showYearlyTable ? "הסתר" : "הצג"}
                </span>
              </button>

              {showYearlyTable && (
                <div style={{ padding: "0 24px 24px" }}>
                  <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
                    {["nominal", "real"].map((v) => (
                      <button key={v} onClick={() => setShowRealValues(v === "real")} style={{
                        padding: "8px 18px", borderRadius: T.radiusSm,
                        border: `1px solid ${(v === "real") === showRealValues ? T.accent : T.border}`,
                        background: (v === "real") === showRealValues ? T.accentBg : "transparent",
                        color: (v === "real") === showRealValues ? T.accentLight : T.textMuted,
                        fontSize: 12, fontWeight: 600, cursor: "pointer", transition: "all 0.2s",
                        fontFamily: T.fontBody,
                      }}>{v === "nominal" ? "נומינלי" : "ריאלי"}</button>
                    ))}
                  </div>
                  <YearlyTable t1={track1.yearlyData} t2={track2.yearlyData} t3={track3.yearlyData} showReal={showRealValues} cpiRate={params.cpiRate} params={params} />
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <footer style={{ padding: "20px 24px", borderTop: `1px solid ${T.border}`, textAlign: "center" }}>
        <p style={{ margin: 0, fontSize: 11, color: T.textMuted, maxWidth: 600, marginLeft: "auto", marginRight: "auto", lineHeight: 1.6 }}>
          כלי זה מיועד להמחשה בלבד ואינו מהווה ייעוץ פיננסי. התייעצו עם יועץ מוסמך לפני קבלת החלטות השקעה.
        </p>
      </footer>
    </div>
  );
}
