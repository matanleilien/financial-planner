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
  maintenancePctOfValue: 1.2,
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
};

const fmt = (n) => {
  if (Math.abs(n) >= 1e6) return `₪${(n / 1e6).toFixed(2)}M`;
  if (Math.abs(n) >= 1e3) return `₪${(n / 1e3).toFixed(0)}K`;
  return `₪${Math.round(n).toLocaleString()}`;
};
const fmtFull = (n) => `₪${Math.round(n).toLocaleString()}`;
const pct = (n) => `${n.toFixed(1)}%`;

// ─── Mortgage Calculator — Spitzer (שפיצר) ──────────────────────────
const MAX_MORTGAGE_YEARS = 30;
const MAX_MORTGAGE_MONTHS = MAX_MORTGAGE_YEARS * 12;

// Spitzer PMT: fixed monthly payment for a given principal, annual rate, and months
function spitzerPMT(principal, annualRate, months) {
  if (principal <= 0 || months <= 0) return 0;
  const r = annualRate / 100 / 12;
  if (r === 0) return principal / months;
  return principal * (r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
}

// Derive months from a given monthly payment (inverse Spitzer)
function spitzerMonths(principal, annualRate, monthlyPayment) {
  if (principal <= 0 || monthlyPayment <= 0) return 0;
  const r = annualRate / 100 / 12;
  if (r === 0) return Math.ceil(principal / monthlyPayment);
  const minPayment = principal * r; // interest-only
  if (monthlyPayment <= minPayment) return Infinity;
  const months = Math.ceil(-Math.log(1 - (principal * r) / monthlyPayment) / Math.log(1 + r));
  return months;
}

// Weighted average rate across the 3 tracks (⅓ each)
function weightedMortgageRate(primeRate, fixedRate, cpiRate) {
  return (primeRate + fixedRate + cpiRate) / 3;
}

// Minimum monthly payment to keep mortgage within max years
function minPaymentForPrincipal(principal, primeRate, fixedRate, cpiRate) {
  const avgRate = weightedMortgageRate(primeRate, fixedRate, cpiRate);
  return Math.ceil(spitzerPMT(principal, avgRate, MAX_MORTGAGE_MONTHS));
}

// Full Spitzer amortization per track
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

  return {
    months: mortgageMonths,
    years: (mortgageMonths / 12).toFixed(1),
    monthlyPayment,
    totalPaid,
    totalInterest,
    tracks,
  };
}

// ─── Purchase Tax (מס רכישה) ─────────────────────────────────────────
function calcPurchaseTax(price, isFirstApartment) {
  if (isFirstApartment) {
    if (price <= 1978745) return 0;
    if (price <= 2347040) return (price - 1978745) * 0.035;
    if (price <= 3038190) return (2347040 - 1978745) * 0.035 + (price - 2347040) * 0.05;
    return (2347040 - 1978745) * 0.035 + (3038190 - 2347040) * 0.05 + (price - 3038190) * 0.08;
  }
  return price * 0.08;
}

// ─── Mas Shevach (מס שבח) ────────────────────────────────────────
function calcMasShevach(salePrice, purchasePrice, holdingYears, cpiRate, taxRate, isDiraYechida) {
  // דירה יחידה — פטור מלא לפי סעיף 49ב(2)
  if (isDiraYechida) return 0;

  // חישוב עלות מתואמת (הצמדת מחיר הרכישה למדד)
  const adjustedCost = purchasePrice * Math.pow(1 + cpiRate / 100, holdingYears);
  const realGain = Math.max(0, salePrice - adjustedCost);

  // הוצאות מוכרות משוערות: ~2.5% עמלות + שיפוצים
  const recognizedExpenses = purchasePrice * 0.025;
  const taxableGain = Math.max(0, realGain - recognizedExpenses);

  // פטור ליניארי: רכישות לפני 2014 זכאיות לפטור יחסי
  // לצורך הסימולציה — מניחים רכישה חדשה, אין פטור ליניארי
  return taxableGain * (taxRate / 100);
}

// ─── Rental Income Tax (מס הכנסה משכירות) ────────────────────────
// Three routes in Israeli tax law:
// 1. Exemption: up to threshold (₪5,471/mo in 2024) — fully exempt
// 2. Flat 10%: on ALL gross rental income (no deductions), only if not exceeding 2x threshold
// 3. Marginal: regular income tax brackets with deduction of expenses
function calcRentalIncomeTax(monthlyRental, exemptionLimit, selectedRoute, marginalRate) {
  if (selectedRoute === "exempt") {
    if (monthlyRental <= exemptionLimit) return 0;
    // Exceeding exemption — the reduced exemption formula:
    // Effective exemption = max(0, exemptionLimit - (monthlyRental - exemptionLimit))
    const reducedExemption = Math.max(0, exemptionLimit - (monthlyRental - exemptionLimit));
    const taxable = monthlyRental - reducedExemption;
    return taxable * (marginalRate / 100) * 12;
  }
  if (selectedRoute === "flat10") {
    return monthlyRental * 0.10 * 12;
  }
  // marginal — simplified: tax on (income - 30% expenses) at marginal rate
  const taxableIncome = monthlyRental * 0.7; // after 30% expense deduction
  return taxableIncome * (marginalRate / 100) * 12;
}

// ─── Simulation Engines ──────────────────────────────────────────────
function simulateTrack1(p) {
  const downPayment = p.initialCapital;
  const mortgagePrincipal = p.apartmentPrice - downPayment;
  const purchaseTax = calcPurchaseTax(p.apartmentPrice, true);
  const mortgageMonths = p.mortgageYears * 12;
  const mortgageInfo = calcMortgage(
    mortgagePrincipal, mortgageMonths,
    p.mortgagePrimeRate, p.mortgageFixedRate, p.mortgageCpiRate
  );
  const mortgagePayment = mortgageInfo.monthlyPayment;
  let apartmentValue = p.apartmentPrice;
  let investmentPortfolio = 0;
  let monthlyIncome = p.monthlyIncome;
  let totalMaintenance = 0;
  let mortgageRemaining = mortgagePrincipal;
  const yearlyData = [];

  for (let year = 1; year <= p.years; year++) {
    apartmentValue *= 1 + p.apartmentAppreciation / 100;
    const annualMaintenance = apartmentValue * (p.maintenancePctOfValue / 100);
    totalMaintenance += annualMaintenance;
    const monthlyMaintenance = annualMaintenance / 12;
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
      year,
      apartmentValue,
      investmentPortfolio,
      mortgageRemaining,
      totalAssets: apartmentValue + investmentPortfolio - mortgageRemaining,
      monthlyIncome,
      maintenance: annualMaintenance / 12,
    });
  }

  const totalAssets = apartmentValue + investmentPortfolio - mortgageRemaining;
  const monthlyPassiveIncome = investmentPortfolio * (p.cashflowYield / 100) / 12;
  const endMaintenance = apartmentValue * (p.maintenancePctOfValue / 100) / 12;
  // Mas shevach: dira yechida → exempt
  const masShevach = calcMasShevach(apartmentValue, p.apartmentPrice, p.years, p.cpiRate, 25, true);

  return {
    yearlyData,
    summary: {
      totalAssets,
      apartmentValue,
      investmentPortfolio,
      mortgageRemaining,
      monthlyPassiveIncome,
      monthlyExpenses: endMaintenance,
      netMonthlyIncome: monthlyPassiveIncome - endMaintenance,
      purchaseTax,
      totalMortgagePaid: mortgageInfo.totalPaid,
      totalMortgageInterest: mortgageInfo.totalInterest,
      mortgageYears: mortgageInfo.years,
      totalMaintenance,
      masShevach,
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

    // For real estate, appreciate the cashflow asset values
    if (p.cashflowIsRealEstate) cashflowAssets *= 1 + p.apartmentAppreciation / 100;

    yearlyData.push({
      year,
      cashflowAssets,
      depositBalance,
      totalAssets: cashflowAssets + depositBalance,
      monthlyRent,
      monthlyCashflow,
    });
  }

  const totalAssets = cashflowAssets + depositBalance;
  const annualCashflowEnd = cashflowAssets * (p.cashflowYield / 100);
  const monthlyCashflowEnd = annualCashflowEnd / 12;
  const endRent = monthlyRent;

  const rentalIncomeTax = p.cashflowIsRealEstate
    ? calcRentalIncomeTax(monthlyCashflowEnd, p.rentalIncomeTaxExemptionLimit, p.rentalTaxRoute, p.marginalTaxRate)
    : 0;

  // Mas shevach on real estate cashflow assets at liquidation
  let masShevach = 0;
  if (p.cashflowIsRealEstate) {
    const totalOriginalCost = purchasePrices.reduce((acc, pp) => {
      const inflated = pp.price * Math.pow(1 + p.cpiRate / 100, p.years - pp.year);
      return acc + inflated;
    }, 0);
    const realGain = Math.max(0, cashflowAssets - totalOriginalCost);
    masShevach = realGain * (p.masShevaTrack2Rate / 100);
  }

  return {
    yearlyData,
    summary: {
      totalAssets,
      cashflowAssets,
      depositBalance,
      monthlyPassiveIncome: monthlyCashflowEnd,
      monthlyExpenses: endRent,
      netMonthlyIncome: monthlyCashflowEnd - endRent - rentalIncomeTax / 12,
      totalRentPaid,
      totalPurchaseTax,
      numInvestments,
      totalCashflowIncome,
      annualRentalTax: rentalIncomeTax,
      masShevach,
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
      if (!inGrowthPhase && cashflowAssets > 0) {
        freeMonthly += cashflowAssets * (p.cashflowYield / 100) / 12;
      }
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
      year,
      growthPortfolio,
      cashflowAssets,
      depositBalance,
      totalAssets: growthPortfolio + cashflowAssets + depositBalance,
      monthlyRent,
    });
  }

  const totalAssets = growthPortfolio + cashflowAssets + depositBalance;
  const monthlyCashflowEnd = cashflowAssets * (p.cashflowYield / 100) / 12;
  const endRent = monthlyRent;

  return {
    yearlyData,
    summary: {
      totalAssets,
      growthPortfolio,
      cashflowAssets,
      depositBalance,
      monthlyPassiveIncome: monthlyCashflowEnd,
      monthlyExpenses: endRent,
      netMonthlyIncome: monthlyCashflowEnd - endRent,
      totalRentPaid,
      switchYear,
    },
  };
}

// ─── Sensitivity Simulation ──────────────────────────────────────────
function simulateSensitivity(baseParams, paramKey, values) {
  return values.map((val) => {
    const p = { ...baseParams, [paramKey]: val };
    const r1 = simulateTrack1(p);
    const r2 = simulateTrack2(p);
    const r3 = simulateTrack3(p);
    return {
      value: val,
      track1: r1.summary.totalAssets,
      track2: r2.summary.totalAssets,
      track3: r3.summary.totalAssets,
      net1: r1.summary.netMonthlyIncome,
      net2: r2.summary.netMonthlyIncome,
      net3: r3.summary.netMonthlyIncome,
    };
  });
}

// ─── UI Components ───────────────────────────────────────────────────

const InfoTooltip = ({ text }) => {
  const [open, setOpen] = useState(false);
  return (
    <span style={{ position: "relative", display: "inline-block", marginLeft: 6 }}>
      <span
        onClick={() => setOpen(!open)}
        style={{
          cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center",
          width: 18, height: 18, borderRadius: "50%", background: "rgba(129,140,248,0.2)",
          color: "#a78bfa", fontSize: 11, fontWeight: 700, userSelect: "none",
        }}
      >?</span>
      {open && (
        <div style={{
          position: "absolute", bottom: "calc(100% + 8px)", left: "50%", transform: "translateX(-50%)",
          background: "#1e293b", color: "#f8fafc", padding: "10px 14px", borderRadius: 8,
          fontSize: 12, lineHeight: 1.5, width: 260, zIndex: 100, boxShadow: "0 8px 32px rgba(0,0,0,0.6)", border: "1px solid #334155", direction: "rtl",
        }}>
          {text}
          <div style={{ position: "absolute", bottom: -6, left: "50%", transform: "translateX(-50%) rotate(45deg)", width: 12, height: 12, background: "#1e293b" }} />
        </div>
      )}
    </span>
  );
};

const SliderInput = ({ label, value, onChange, min, max, step = 1, suffix = "", info, format }) => (
  <div style={{ marginBottom: 16 }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
      <label style={{ fontSize: 13, color: "#e2e8f0", fontWeight: 500, display: "flex", alignItems: "center" }}>
        {label}{info && <InfoTooltip text={info} />}
      </label>
      <span style={{ fontSize: 14, fontWeight: 700, color: "#f8fafc", fontFamily: "'JetBrains Mono', monospace" }}>
        {format ? format(value) : `${value.toLocaleString()}${suffix}`}
      </span>
    </div>
    <input
      type="range" min={min} max={max} step={step} value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      style={{
        width: "100%", height: 6, borderRadius: 3, appearance: "none",
        direction: "ltr",
        background: `linear-gradient(to right, #818cf8 ${((value - min) / (max - min)) * 100}%, #334155 ${((value - min) / (max - min)) * 100}%)`,
        outline: "none", cursor: "pointer",
      }}
    />
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "#64748b", marginTop: 2 }}>
      <span>{min.toLocaleString()}{suffix}</span><span>{max.toLocaleString()}{suffix}</span>
    </div>
  </div>
);

const Toggle = ({ label, value, onChange, info }) => (
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
    <span style={{ fontSize: 13, color: "#e2e8f0", fontWeight: 500, display: "flex", alignItems: "center" }}>
      {label}{info && <InfoTooltip text={info} />}
    </span>
    <button
      onClick={() => onChange(!value)}
      style={{
        width: 44, height: 24, borderRadius: 12, border: "none", cursor: "pointer",
        background: value ? "#818cf8" : "#334155", position: "relative", transition: "background 0.2s",
      }}
    >
      <div style={{
        position: "absolute", top: 3, left: value ? 22 : 3, width: 18, height: 18,
        borderRadius: "50%", background: "#fff", transition: "left 0.2s",
      }} />
    </button>
  </div>
);

const SummaryCard = ({ title, icon, color, items, highlight }) => (
  <div style={{ background: "rgba(30,41,59,0.7)", border: `1px solid ${color}44`, borderRadius: 14, padding: 20, flex: 1, minWidth: 280, backdropFilter: "blur(16px)", boxShadow: "0 4px 24px rgba(0,0,0,0.3)" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
      <span style={{ fontSize: 22 }}>{icon}</span>
      <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color }}>{title}</h3>
    </div>
    {highlight && (
      <div style={{ background: `${color}18`, border: `1px solid ${color}40`, borderRadius: 10, padding: "14px 16px", marginBottom: 16 }}>
        <div style={{ fontSize: 11, color: `${color}cc`, marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.5px" }}>{highlight.label}</div>
        <div style={{ fontSize: 28, fontWeight: 800, color, fontFamily: "'JetBrains Mono', monospace" }}>{highlight.value}</div>
        {highlight.sub && <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 4 }}>{highlight.sub}</div>}
      </div>
    )}
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {items.map((item, i) => (
        <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: 12, color: "#94a3b8" }}>{item.label}</span>
          <span style={{ fontSize: 13, fontWeight: 600, color: item.negative ? "#f87171" : item.positive ? "#4ade80" : "#f8fafc", fontFamily: "'JetBrains Mono', monospace" }}>
            {item.value}
          </span>
        </div>
      ))}
    </div>
  </div>
);

// ─── Mini Chart ──────────────────────────────────────────────────────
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
          <line x1={padL} y1={getY(v)} x2={w - padR} y2={getY(v)} stroke="#334155" strokeWidth={1} />
          <text x={padL - 8} y={getY(v) + 4} fill="#94a3b8" fontSize={10} textAnchor="end" fontFamily="'JetBrains Mono', monospace">{fmt(v)}</text>
        </g>
      ))}
      {keys.map((key, ki) => {
        const path = data.map((d, i) => `${i === 0 ? "M" : "L"}${getX(i)},${getY(d[key] || 0)}`).join(" ");
        return <path key={ki} d={path} fill="none" stroke={colors[ki]} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" opacity={0.95} />;
      })}
      {data.filter((_, i) => i % Math.ceil(data.length / 8) === 0 || i === data.length - 1).map((d, i) => (
        <text key={i} x={getX(d.year - 1)} y={h - 10} fill="#94a3b8" fontSize={10} textAnchor="middle" fontFamily="'JetBrains Mono', monospace">{d.year}</text>
      ))}
      <g transform={`translate(${padL + 10}, ${padT + 10})`}>
        {labels.map((label, i) => (
          <g key={i} transform={`translate(${i * 140}, 0)`}>
            <rect width={12} height={3} rx={1.5} fill={colors[i]} y={-2} />
            <text x={16} y={3} fill="#e2e8f0" fontSize={10}>{label}</text>
          </g>
        ))}
      </g>
    </svg>
  );
};

// ─── Sensitivity Chart ───────────────────────────────────────────────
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
    { key: "track1", color: "#4ade80", label: "🏠 רכישה" },
    { key: "track2", color: "#60a5fa", label: "💰 תזרימי" },
    { key: "track3", color: "#fbbf24", label: "🚀 צמיחה" },
  ];

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "auto" }}>
      {gridLines.map((v, i) => (
        <g key={i}>
          <line x1={padL} y1={getY(v)} x2={w - padR} y2={getY(v)} stroke="#334155" strokeWidth={1} />
          <text x={padL - 8} y={getY(v) + 4} fill="#94a3b8" fontSize={10} textAnchor="end" fontFamily="'JetBrains Mono', monospace">{fmt(v)}</text>
        </g>
      ))}
      {tracks.map(({ key, color }) => {
        const path = data.map((d, i) => `${i === 0 ? "M" : "L"}${getX(i)},${getY(d[key])}`).join(" ");
        return <path key={key} d={path} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" opacity={0.95} />;
      })}
      {data.map((d, i) => (
        <text key={i} x={getX(i)} y={h - 28} fill="#94a3b8" fontSize={10} textAnchor="middle" fontFamily="'JetBrains Mono', monospace">{d.value}%</text>
      ))}
      <text x={w / 2} y={h - 8} fill="#94a3b8" fontSize={10} textAnchor="middle">{xLabel}</text>
      <g transform={`translate(${padL + 10}, ${padT + 10})`}>
        {tracks.map(({ color, label }, i) => (
          <g key={i} transform={`translate(${i * 140}, 0)`}>
            <rect width={12} height={3} rx={1.5} fill={color} y={-2} />
            <text x={16} y={3} fill="#e2e8f0" fontSize={10}>{label}</text>
          </g>
        ))}
      </g>
    </svg>
  );
};

// ─── Yearly Table ─────────────────────────────────────────────────────
const YearlyTable = ({ t1, t2, t3, showReal, cpiRate }) => {
  const deflate = (val, year) => showReal ? val / Math.pow(1 + cpiRate / 100, year) : val;

  const exportCSV = () => {
    const header = "שנה,מסלול 1 שווי,מסלול 2 שווי,מסלול 3 שווי,מסלול 1 (ריאלי),מסלול 2 (ריאלי),מסלול 3 (ריאלי)";
    const rows = t1.map((d, i) => {
      const y = d.year;
      return [
        y,
        Math.round(d.totalAssets),
        Math.round(t2[i]?.totalAssets || 0),
        Math.round(t3[i]?.totalAssets || 0),
        Math.round(deflate(d.totalAssets, y)),
        Math.round(deflate(t2[i]?.totalAssets || 0, y)),
        Math.round(deflate(t3[i]?.totalAssets || 0, y)),
      ].join(",");
    });
    const csv = [header, ...rows].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "השוואת-מסלולים.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <div style={{ fontSize: 13, color: "#94a3b8" }}>
          {showReal ? "ערכים ריאליים — בערכי היום" : "ערכים נומינליים"}
        </div>
        <button
          onClick={exportCSV}
          style={{
            padding: "6px 14px", borderRadius: 8, border: "1px solid #475569",
            background: "rgba(129,140,248,0.1)", color: "#a78bfa", fontSize: 12,
            fontWeight: 600, cursor: "pointer",
          }}
        >
          ⬇ ייצוא CSV
        </button>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
          <thead>
            <tr style={{ borderBottom: "2px solid #334155" }}>
              {["שנה", "🏠 רכישה", "💰 תזרימי", "🚀 צמיחה", "הפרש 1-2", "הפרש 1-3"].map((h, i) => (
                <th key={i} style={{ padding: "10px 6px", color: "#e2e8f0", fontWeight: 600, textAlign: i === 0 ? "right" : "center", fontFamily: "'JetBrains Mono', monospace" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t1.filter((_, i) => i % 5 === 0 || i === t1.length - 1).map((d, i) => {
              const y = d.year;
              const v1 = deflate(d.totalAssets, y);
              const v2 = deflate(t2[y - 1]?.totalAssets || 0, y);
              const v3 = deflate(t3[y - 1]?.totalAssets || 0, y);
              const diff12 = v1 - v2;
              const diff13 = v1 - v3;
              return (
                <tr key={i} style={{ borderBottom: "1px solid #1e293b", background: i % 2 === 0 ? "rgba(51,65,85,0.3)" : "transparent" }}>
                  <td style={{ padding: "7px 6px", color: "#a78bfa", fontWeight: 700, fontFamily: "'JetBrains Mono'" }}>{y}</td>
                  <td style={{ padding: "7px 6px", color: "#4ade80", textAlign: "center", fontFamily: "'JetBrains Mono'" }}>{fmt(v1)}</td>
                  <td style={{ padding: "7px 6px", color: "#60a5fa", textAlign: "center", fontFamily: "'JetBrains Mono'" }}>{fmt(v2)}</td>
                  <td style={{ padding: "7px 6px", color: "#fbbf24", textAlign: "center", fontFamily: "'JetBrains Mono'" }}>{fmt(v3)}</td>
                  <td style={{ padding: "7px 6px", color: diff12 >= 0 ? "#4ade80" : "#f87171", textAlign: "center", fontFamily: "'JetBrains Mono'" }}>
                    {diff12 >= 0 ? "+" : ""}{fmt(diff12)}
                  </td>
                  <td style={{ padding: "7px 6px", color: diff13 >= 0 ? "#4ade80" : "#f87171", textAlign: "center", fontFamily: "'JetBrains Mono'" }}>
                    {diff13 >= 0 ? "+" : ""}{fmt(diff13)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ─── Presets ──────────────────────────────────────────────────────────
const RENT_PRESETS = [
  { label: "דירת 3 חד' - פריפריה", value: 3000, desc: "באר שבע, חיפה דרום" },
  { label: "דירת 3 חד' - מרכז", value: 4500, desc: 'פ"ת, ר"ג, חולון' },
  { label: "דירת 4 חד' - מרכז", value: 6000, desc: 'גבעתיים, רמה"ש' },
  { label: 'דירת 4 חד\' - ת"א', value: 8500, desc: "תל אביב ואזור" },
];
const CASHFLOW_PRESETS = [
  { label: "פיקדון בנקאי", yield: 3.5, desc: "סיכון נמוך מאוד, נזילות גבוהה" },
  { label: 'אג"ח ממשלתי', yield: 4.0, desc: "סיכון נמוך, נזילות בינונית" },
  { label: "דירה להשקעה", yield: 3.0, desc: "תשואת שכירות ממוצעת בישראל + עליית ערך" },
  { label: "קרן ריט", yield: 5.5, desc: 'נדל"ן מניב, נזילות גבוהה' },
  { label: "תיק דיבידנדים", yield: 4.5, desc: "מניות דיבידנד, סיכון בינוני" },
];

// ─── Main App ────────────────────────────────────────────────────────
export default function InvestmentCalculator() {
  const [params, setParams] = useState({ ...DEFAULTS });
  const [activeTab, setActiveTab] = useState("inputs");
  const [expandedSection, setExpandedSection] = useState("general");
  const [showRentPresets, setShowRentPresets] = useState(false);
  const [showYieldPresets, setShowYieldPresets] = useState(false);
  // New feature state
  const [showRealValues, setShowRealValues] = useState(false);
  const [sensitivityView, setSensitivityView] = useState("graph"); // "graph" | "table"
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

  // Bidirectional sync handlers
  const onMortgageYearsChange = useCallback((years) => {
    setParams((prev) => ({ ...prev, mortgageYears: years }));
  }, []);

  const onMortgagePaymentChange = useCallback((payment) => {
    const clamped = Math.max(payment, mortgageMinPayment);
    const months = spitzerMonths(mortgagePrincipal, avgMortgageRate, clamped);
    const years = Math.min(MAX_MORTGAGE_YEARS, Math.max(1, Math.round((months / 12) * 2) / 2));
    setParams((prev) => ({ ...prev, mortgageYears: years }));
  }, [mortgagePrincipal, avgMortgageRate, mortgageMinPayment]);

  // Inflation deflation helper
  const deflateEnd = useCallback((val) => {
    if (!showRealValues) return val;
    return val / Math.pow(1 + params.cpiRate / 100, params.years);
  }, [showRealValues, params.cpiRate, params.years]);

  const D = (val) => fmtFull(deflateEnd(val));
  const Df = (val) => fmt(deflateEnd(val));

  // Sensitivity data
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
    { id: "inputs", label: "פרמטרים", icon: "⚙️" },
    { id: "results", label: "תוצאות", icon: "📊" },
    { id: "charts", label: "גרפים", icon: "📈" },
    { id: "analysis", label: "ניתוח", icon: "🔬" },
  ];

  const sections = [
    { id: "general", label: "כללי" },
    { id: "track1", label: "מסלול 1 - רכישה" },
    { id: "track2_3", label: "מסלול 2+3 - השכרה" },
    { id: "investment", label: "תשואות" },
    { id: "tax", label: "מיסוי" },
  ];

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(145deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)", color: "#f8fafc", fontFamily: "'Segoe UI', 'Helvetica Neue', sans-serif", direction: "rtl" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600;700;800&display=swap');
        input[type="range"]::-webkit-slider-thumb { appearance: none; width: 20px; height: 20px; border-radius: 50%; background: linear-gradient(135deg, #818cf8, #a78bfa); border: 3px solid #0f172a; cursor: pointer; box-shadow: 0 0 12px rgba(129,140,248,0.5); }
        input[type="range"]::-moz-range-thumb { width: 20px; height: 20px; border-radius: 50%; background: linear-gradient(135deg, #818cf8, #a78bfa); border: 3px solid #0f172a; cursor: pointer; }
        * { scrollbar-width: thin; scrollbar-color: #475569 transparent; }
        *::-webkit-scrollbar { width: 6px; } *::-webkit-scrollbar-track { background: transparent; } *::-webkit-scrollbar-thumb { background: #475569; border-radius: 3px; }
      `}</style>

      {/* Header */}
      <div style={{ padding: "32px 24px 20px", borderBottom: "1px solid #334155", background: "linear-gradient(180deg, rgba(129,140,248,0.06) 0%, transparent 100%)" }}>
        <div style={{ height: 3, width: 60, background: "linear-gradient(90deg, #818cf8, #a78bfa)", borderRadius: 2, marginBottom: 16 }} />
        <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, background: "linear-gradient(135deg, #f8fafc, #a78bfa, #818cf8)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", letterSpacing: "-0.5px" }}>
          השוואת מסלולי השקעה
        </h1>
        <p style={{ margin: "8px 0 0", fontSize: 14, color: "#94a3b8" }}>
          רכישת דירה vs. השכרה + השקעות — {params.years} שנים
        </p>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", borderBottom: "1px solid #334155", padding: "0 16px", background: "rgba(15,23,42,0.5)" }}>
        {tabs.map((tab) => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{
            flex: 1, padding: "14px 8px", border: "none", background: activeTab === tab.id ? "rgba(129,140,248,0.08)" : "transparent",
            color: activeTab === tab.id ? "#a78bfa" : "#64748b", fontSize: 13, fontWeight: activeTab === tab.id ? 700 : 500,
            cursor: "pointer", borderBottom: activeTab === tab.id ? "2px solid #818cf8" : "2px solid transparent", transition: "all 0.2s", direction: "rtl",
          }}>
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      <div style={{ padding: 20, maxWidth: 800, margin: "0 auto" }}>

        {/* ─── INPUTS TAB ─── */}
        {activeTab === "inputs" && (
          <div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 20 }}>
              {sections.map((s) => (
                <button key={s.id} onClick={() => setExpandedSection(expandedSection === s.id ? "" : s.id)} style={{
                  padding: "8px 16px", borderRadius: 20,
                  border: expandedSection === s.id ? "1px solid #818cf8" : "1px solid #334155",
                  background: expandedSection === s.id ? "rgba(129,140,248,0.15)" : "rgba(30,41,59,0.5)",
                  color: expandedSection === s.id ? "#a78bfa" : "#94a3b8", fontSize: 12, fontWeight: 600, cursor: "pointer", transition: "all 0.2s",
                  boxShadow: expandedSection === s.id ? "0 2px 8px rgba(129,140,248,0.2)" : "none",
                }}>{s.label}</button>
              ))}
            </div>

            {expandedSection === "general" && (
              <div style={{ background: "rgba(30,41,59,0.6)", borderRadius: 14, padding: 20, border: "1px solid #334155", backdropFilter: "blur(12px)", boxShadow: "0 2px 16px rgba(0,0,0,0.2)" }}>
                <SliderInput label="תקופת חיסכון (שנים)" value={params.years} onChange={(v) => updateParam("years", v)} min={5} max={40} suffix=" שנים" />
                <SliderInput label="הון התחלתי" value={params.initialCapital} onChange={(v) => updateParam("initialCapital", v)} min={100000} max={3000000} step={50000} format={fmtFull} />
                <SliderInput label="הכנסה חודשית פנויה" value={params.monthlyIncome} onChange={(v) => updateParam("monthlyIncome", v)} min={1000} max={30000} step={500} format={fmtFull} info="ההכנסה החודשית הפנויה להשקעה, לאחר כל ההוצאות השוטפות" />
                <SliderInput label="צמיחת הכנסה שנתית" value={params.incomeGrowthRate} onChange={(v) => updateParam("incomeGrowthRate", v)} min={0} max={8} step={0.5} suffix="%" info="2-3% ריאלי סביר: מביא בחשבון קידום מקצועי, העלאות שכר, ואינפלציה" />
                <SliderInput label="שיעור אינפלציה (CPI)" value={params.cpiRate} onChange={(v) => updateParam("cpiRate", v)} min={0} max={6} step={0.5} suffix="%" info="משמש לצמוד מדד במשכנתה, לחישוב ריאלי ולמס שבח" />
              </div>
            )}

            {expandedSection === "track1" && (
              <div style={{ background: "rgba(30,41,59,0.6)", borderRadius: 14, padding: 20, border: "1px solid #334155", backdropFilter: "blur(12px)", boxShadow: "0 2px 16px rgba(0,0,0,0.2)" }}>
                <SliderInput label="מחיר דירה" value={params.apartmentPrice} onChange={(v) => updateParam("apartmentPrice", v)} min={500000} max={5000000} step={50000} format={fmtFull} />
                <SliderInput label="תקופת משכנתה" value={params.mortgageYears} onChange={onMortgageYearsChange} min={4} max={MAX_MORTGAGE_YEARS} step={1} suffix=" שנים" info="עד 30 שנה. שינוי התקופה מעדכן את ההחזר החודשי אוטומטית (שפיצר)" />
                <SliderInput label="החזר חודשי משכנתה" value={Math.round(mortgageInfo.monthlyPayment)} onChange={onMortgagePaymentChange} min={mortgageMinPayment} max={Math.round(spitzerPMT(mortgagePrincipal, avgMortgageRate, 4 * 12))} step={100} format={fmtFull} info="שינוי ההחזר מעדכן את תקופת המשכנתה. לא ניתן להגדיר החזר שיאריך את המשכנתה מעל 30 שנה" />
                <div style={{ background: "rgba(129,140,248,0.1)", borderRadius: 10, padding: 14, marginBottom: 16, border: "1px solid #334155" }}>
                  <div style={{ fontSize: 12, color: "#818cf8", marginBottom: 6 }}>פירוט משכנתה — לוח שפיצר</div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: 12 }}>
                    <div><span style={{ color: "#94a3b8" }}>סכום: </span><span style={{ color: "#f8fafc", fontFamily: "'JetBrains Mono'" }}>{fmtFull(mortgagePrincipal)}</span></div>
                    <div><span style={{ color: "#94a3b8" }}>משך: </span><span style={{ color: "#f8fafc", fontFamily: "'JetBrains Mono'" }}>{params.mortgageYears} שנים</span></div>
                    <div><span style={{ color: "#94a3b8" }}>החזר חודשי: </span><span style={{ color: "#a78bfa", fontFamily: "'JetBrains Mono'", fontWeight: 700 }}>{fmtFull(mortgageInfo.monthlyPayment)}</span></div>
                    <div><span style={{ color: "#94a3b8" }}>סה"כ תשלום: </span><span style={{ color: "#f8fafc", fontFamily: "'JetBrains Mono'" }}>{fmtFull(mortgageInfo.totalPaid)}</span></div>
                    <div><span style={{ color: "#94a3b8" }}>סה"כ ריבית: </span><span style={{ color: "#f87171", fontFamily: "'JetBrains Mono'" }}>{fmtFull(mortgageInfo.totalInterest)}</span></div>
                    <div><span style={{ color: "#94a3b8" }}>ריבית ממוצעת: </span><span style={{ color: "#f8fafc", fontFamily: "'JetBrains Mono'" }}>{avgMortgageRate.toFixed(1)}%</span></div>
                  </div>
                  <div style={{ marginTop: 8, fontSize: 11, color: "#818cf8" }}>הרכב: ⅓ פריים ({params.mortgagePrimeRate}%) | ⅓ קבועה ({params.mortgageFixedRate}%) | ⅓ צמוד מדד ({params.mortgageCpiRate}%)</div>
                </div>
                <SliderInput label="עליית ערך דירה שנתית" value={params.apartmentAppreciation} onChange={(v) => updateParam("apartmentAppreciation", v)} min={0} max={8} step={0.5} suffix="%" info="ממוצע היסטורי בישראל: 3-5% נומינלי. תלוי מאוד באזור ובתקופה" />
                <SliderInput label="עלויות אחזקה (% משווי)" value={params.maintenancePctOfValue} onChange={(v) => updateParam("maintenancePctOfValue", v)} min={0.5} max={3} step={0.1} suffix="%" info="כולל: ארנונה (~₪300-600/חודש), ועד בית (~₪200-400), ביטוח (~₪100), תחזוקה ותיקונים (~₪200-500). לדירה ממוצעת במרכז: 1-1.5% משווי הנכס" />
                <div style={{ fontSize: 12, color: "#94a3b8", padding: "6px 12px", background: "rgba(129,140,248,0.08)", borderRadius: 8 }}>
                  עלות אחזקה חודשית משוערכת: <strong style={{ color: "#f8fafc" }}>{fmtFull(params.apartmentPrice * (params.maintenancePctOfValue / 100) / 12)}</strong>/חודש
                </div>
              </div>
            )}

            {expandedSection === "track2_3" && (
              <div style={{ background: "rgba(30,41,59,0.6)", borderRadius: 14, padding: 20, border: "1px solid #334155", backdropFilter: "blur(12px)", boxShadow: "0 2px 16px rgba(0,0,0,0.2)" }}>
                <SliderInput label="שכירות חודשית" value={params.monthlyRent} onChange={(v) => updateParam("monthlyRent", v)} min={1500} max={12000} step={100} format={fmtFull} />
                <button onClick={() => setShowRentPresets(!showRentPresets)} style={{ display: "block", margin: "-8px 0 16px", background: "none", border: "none", color: "#818cf8", fontSize: 12, cursor: "pointer", textDecoration: "underline", padding: 0 }}>
                  {showRentPresets ? "הסתר" : "הצג"} ערכי ייחוס לשכ"ד
                </button>
                {showRentPresets && (
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginBottom: 16 }}>
                    {RENT_PRESETS.map((p) => (
                      <button key={p.value} onClick={() => updateParam("monthlyRent", p.value)} style={{
                        padding: "8px 12px", borderRadius: 8,
                        border: params.monthlyRent === p.value ? "1px solid #818cf8" : "1px solid #334155",
                        background: params.monthlyRent === p.value ? "rgba(129,140,248,0.15)" : "rgba(30,41,59,0.5)",
                        color: "#f8fafc", cursor: "pointer", textAlign: "right", direction: "rtl",
                      }}>
                        <div style={{ fontSize: 12, fontWeight: 600 }}>{p.label}</div>
                        <div style={{ fontSize: 11, color: "#818cf8" }}>{fmtFull(p.value)} — {p.desc}</div>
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
              <div style={{ background: "rgba(30,41,59,0.6)", borderRadius: 14, padding: 20, border: "1px solid #334155", backdropFilter: "blur(12px)", boxShadow: "0 2px 16px rgba(0,0,0,0.2)" }}>
                <SliderInput label="תשואת השקעה תזרימית" value={params.cashflowYield} onChange={(v) => updateParam("cashflowYield", v)} min={1} max={10} step={0.5} suffix="%" />
                <button onClick={() => setShowYieldPresets(!showYieldPresets)} style={{ display: "block", margin: "-8px 0 16px", background: "none", border: "none", color: "#818cf8", fontSize: 12, cursor: "pointer", textDecoration: "underline", padding: 0 }}>
                  {showYieldPresets ? "הסתר" : "הצג"} ערכי ייחוס לתשואות
                </button>
                {showYieldPresets && (
                  <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 6, marginBottom: 16 }}>
                    {CASHFLOW_PRESETS.map((p) => (
                      <button key={p.yield} onClick={() => updateParam("cashflowYield", p.yield)} style={{
                        padding: "8px 12px", borderRadius: 8,
                        border: params.cashflowYield === p.yield ? "1px solid #818cf8" : "1px solid #334155",
                        background: params.cashflowYield === p.yield ? "rgba(129,140,248,0.15)" : "rgba(30,41,59,0.5)",
                        color: "#f8fafc", cursor: "pointer", textAlign: "right", display: "flex", justifyContent: "space-between", alignItems: "center", direction: "rtl",
                      }}>
                        <div>
                          <div style={{ fontSize: 12, fontWeight: 600 }}>{p.label}</div>
                          <div style={{ fontSize: 11, color: "#94a3b8" }}>{p.desc}</div>
                        </div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: "#818cf8", fontFamily: "'JetBrains Mono'" }}>{p.yield}%</div>
                      </button>
                    ))}
                  </div>
                )}
                <SliderInput label="תשואת השקעת צמיחה" value={params.growthReturn} onChange={(v) => updateParam("growthReturn", v)} min={2} max={15} step={0.5} suffix="%" info={'S&P 500 ממוצע היסטורי: ~10% נומינלי, ~7% ריאלי. מדד ת"א 125: ~8% ממוצע'} />
                <SliderInput label="ריבית פיקדון קצר מועד" value={params.shortTermDepositRate} onChange={(v) => updateParam("shortTermDepositRate", v)} min={0} max={6} step={0.25} suffix="%" />
              </div>
            )}

            {expandedSection === "tax" && (
              <div style={{ background: "rgba(30,41,59,0.6)", borderRadius: 14, padding: 20, border: "1px solid #334155", backdropFilter: "blur(12px)", boxShadow: "0 2px 16px rgba(0,0,0,0.2)" }}>
                <SliderInput label="מס רווחי הון (מסלול 3)" value={params.capitalGainsTax} onChange={(v) => updateParam("capitalGainsTax", v)} min={0} max={40} suffix="%" info="בישראל: 25% על רווחי הון ריאליים. רלוונטי למסלול 3 בשנת המעבר" />
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 13, color: "#e2e8f0", fontWeight: 500, marginBottom: 8, display: "flex", alignItems: "center" }}>
                    מסלול מיסוי הכנסה משכירות
                    <InfoTooltip text="3 מסלולי מיסוי בחוק הישראלי: (1) פטור — עד תקרה, עם נוסחת הפחתה מעליה. (2) 10% אחיד — על כל ההכנסה, ללא ניכויים. (3) שולי — לפי מדרגות מס הכנסה, עם ניכוי הוצאות (~30%)." />
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
                    {[
                      { id: "exempt", label: "פטור", desc: "עד תקרה" },
                      { id: "flat10", label: "10% אחיד", desc: "ללא ניכויים" },
                      { id: "marginal", label: "שולי", desc: "מדרגות מס" },
                    ].map((route) => (
                      <button key={route.id} onClick={() => updateParam("rentalTaxRoute", route.id)} style={{
                        padding: "8px 10px", borderRadius: 8, textAlign: "center",
                        border: params.rentalTaxRoute === route.id ? "1px solid #818cf8" : "1px solid #334155",
                        background: params.rentalTaxRoute === route.id ? "rgba(129,140,248,0.15)" : "rgba(30,41,59,0.5)",
                        color: params.rentalTaxRoute === route.id ? "#a78bfa" : "#94a3b8",
                        fontSize: 12, fontWeight: 600, cursor: "pointer",
                      }}>
                        <div>{route.label}</div>
                        <div style={{ fontSize: 10, fontWeight: 400, marginTop: 2, color: "#94a3b8" }}>{route.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
                <SliderInput label="תקרת פטור ממס שכירות (חודשי)" value={params.rentalIncomeTaxExemptionLimit} onChange={(v) => updateParam("rentalIncomeTaxExemptionLimit", v)} min={0} max={10000} step={100} format={fmtFull} info="נכון ל-2024: ₪5,471 לחודש. במסלול פטור — מעל התקרה הפטור מופחת הדרגתית. מעל כפליים — אין פטור כלל" />
                {params.rentalTaxRoute === "marginal" && (
                  <SliderInput label="שיעור מס שולי" value={params.marginalTaxRate} onChange={(v) => updateParam("marginalTaxRate", v)} min={10} max={50} suffix="%" info="שיעור המס השולי שלך. תלוי בהכנסה הכוללת. מדרגות 2024: 10%/14%/20%/31%/35%/47%/50%" />
                )}

                <div style={{ height: 1, background: "#334155", margin: "16px 0" }} />

                <Toggle
                  label={'מסלול 2: השקעות תזרימיות הן נדל"ן'}
                  value={params.cashflowIsRealEstate}
                  onChange={(v) => updateParam("cashflowIsRealEstate", v)}
                  info={'כשמופעל: חל מס רכישה 8% על כל השקעה, ומחושב מס שבח בפדיון. כשכבוי: אין מס רכישה (מניות/אגחים)'}
                />

                {params.cashflowIsRealEstate && (
                  <SliderInput label={'מס שבח — מסלול 2 (נדל"ן להשקעה)'} value={params.masShevaTrack2Rate} onChange={(v) => updateParam("masShevaTrack2Rate", v)} min={0} max={40} suffix="%" info={'25% על הרווח הריאלי (מעל CPI). אין פטור דירה יחידה בנדל"ן להשקעה. מחושב בסוף התקופה'} />
                )}

                <div style={{ fontSize: 12, color: "#94a3b8", padding: "10px 12px", background: "rgba(129,140,248,0.08)", borderRadius: 8, marginTop: 8 }}>
                  <div style={{ fontWeight: 600, color: "#a78bfa", marginBottom: 6 }}>מס רכישה (מחושב אוטומטית):</div>
                  <div style={{ marginBottom: 4 }}>מסלול 1 — דירה ראשונה: <strong style={{ color: "#f8fafc" }}>{fmtFull(calcPurchaseTax(params.apartmentPrice, true))}</strong></div>
                  <div style={{ marginBottom: 4 }}>מסלול 2 — נדל"ן להשקעה (8%): <strong style={{ color: params.cashflowIsRealEstate ? "#f8fafc" : "#64748b" }}>{params.cashflowIsRealEstate ? fmtFull(calcPurchaseTax(params.initialCapital, false)) : "לא רלוונטי"}</strong></div>
                  <div style={{ marginTop: 8, padding: "6px 10px", background: "rgba(74,222,128,0.1)", borderRadius: 6, color: "#4ade80", fontSize: 11 }}>
                    מס שבח מסלול 1: פטור מלא — דירה יחידה (ס' 49ב לחוק)
                  </div>
                </div>
              </div>
            )}

            <button onClick={() => setActiveTab("results")} style={{
              width: "100%", marginTop: 20, padding: "14px 20px", borderRadius: 12, border: "none",
              background: "linear-gradient(135deg, #6366f1, #818cf8, #a78bfa)", color: "#fff",
              fontSize: 15, fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 24px rgba(129,140,248,0.4)", letterSpacing: "0.3px",
            }}>
              הצג תוצאות
            </button>
          </div>
        )}

        {/* ─── RESULTS TAB ─── */}
        {activeTab === "results" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {/* Real/Nominal toggle */}
            <div style={{ background: "rgba(30,41,59,0.6)", borderRadius: 12, padding: "12px 16px", border: "1px solid #334155", backdropFilter: "blur(12px)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: "#e2e8f0" }}>הצג בערכים ריאליים</div>
                <div style={{ fontSize: 11, color: "#818cf8", marginTop: 2 }}>
                  {showRealValues ? `מוצג בערכי היום — מנוכה אינפלציה ${params.cpiRate}%/שנה` : "מוצג נומינלי — ערכים עתידיים ללא ניכוי אינפלציה"}
                </div>
              </div>
              <Toggle label="" value={showRealValues} onChange={setShowRealValues} />
            </div>

            <SummaryCard
              title="מסלול 1 — רכישת דירה למגורים"
              icon="🏠"
              color="#4ade80"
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
              icon="💰"
              color="#60a5fa"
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
              icon="🚀"
              color="#fbbf24"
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

            {/* Comparison */}
            <div style={{ background: "linear-gradient(135deg, rgba(129,140,248,0.1), rgba(167,139,250,0.08))", border: "1px solid #475569", borderRadius: 14, padding: 20, boxShadow: "0 4px 24px rgba(0,0,0,0.2)" }}>
              <h3 style={{ margin: "0 0 14px", fontSize: 15, fontWeight: 700, color: "#a78bfa" }}>השוואה מסכמת</h3>
              <div style={{ display: "grid", gridTemplateColumns: "auto 1fr 1fr 1fr", gap: "8px 16px", fontSize: 12 }}>
                <div style={{ fontWeight: 700, color: "#94a3b8" }}></div>
                <div style={{ fontWeight: 700, color: "#4ade80", textAlign: "center" }}>🏠 רכישה</div>
                <div style={{ fontWeight: 700, color: "#60a5fa", textAlign: "center" }}>💰 תזרימי</div>
                <div style={{ fontWeight: 700, color: "#fbbf24", textAlign: "center" }}>🚀 צמיחה</div>

                <div style={{ color: "#94a3b8" }}>שווי כולל{showRealValues ? "*" : ""}</div>
                <div style={{ textAlign: "center", fontFamily: "'JetBrains Mono'", fontWeight: 600, color: "#f8fafc" }}>{Df(track1.summary.totalAssets)}</div>
                <div style={{ textAlign: "center", fontFamily: "'JetBrains Mono'", fontWeight: 600, color: "#f8fafc" }}>{Df(track2.summary.totalAssets)}</div>
                <div style={{ textAlign: "center", fontFamily: "'JetBrains Mono'", fontWeight: 600, color: "#f8fafc" }}>{Df(track3.summary.totalAssets)}</div>

                <div style={{ color: "#94a3b8" }}>נטו חודשי{showRealValues ? "*" : ""}</div>
                <div style={{ textAlign: "center", fontFamily: "'JetBrains Mono'", fontWeight: 600, color: track1.summary.netMonthlyIncome >= 0 ? "#4ade80" : "#f87171" }}>{D(track1.summary.netMonthlyIncome)}</div>
                <div style={{ textAlign: "center", fontFamily: "'JetBrains Mono'", fontWeight: 600, color: track2.summary.netMonthlyIncome >= 0 ? "#4ade80" : "#f87171" }}>{D(track2.summary.netMonthlyIncome)}</div>
                <div style={{ textAlign: "center", fontFamily: "'JetBrains Mono'", fontWeight: 600, color: track3.summary.netMonthlyIncome >= 0 ? "#4ade80" : "#f87171" }}>{D(track3.summary.netMonthlyIncome)}</div>

                <div style={{ color: "#94a3b8" }}>הכנסה פסיבית</div>
                <div style={{ textAlign: "center", fontFamily: "'JetBrains Mono'", color: "#f8fafc" }}>{D(track1.summary.monthlyPassiveIncome)}</div>
                <div style={{ textAlign: "center", fontFamily: "'JetBrains Mono'", color: "#f8fafc" }}>{D(track2.summary.monthlyPassiveIncome)}</div>
                <div style={{ textAlign: "center", fontFamily: "'JetBrains Mono'", color: "#f8fafc" }}>{D(track3.summary.monthlyPassiveIncome)}</div>
              </div>
              {showRealValues && <div style={{ fontSize: 10, color: "#64748b", marginTop: 8 }}>* ערכים ריאליים בכוח קנייה של היום</div>}

              {(() => {
                const best = [
                  { name: "רכישה", val: track1.summary.totalAssets },
                  { name: "תזרימי", val: track2.summary.totalAssets },
                  { name: "צמיחה", val: track3.summary.totalAssets },
                ].sort((a, b) => b.val - a.val)[0];
                return (
                  <div style={{ marginTop: 14, padding: "10px 14px", background: "rgba(129,140,248,0.1)", borderRadius: 8, fontSize: 13, color: "#a78bfa" }}>
                    מסלול <strong>{best.name}</strong> מוביל בשווי נכסים כולל עם <strong>{D(best.val)}</strong>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* ─── CHARTS TAB ─── */}
        {activeTab === "charts" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {/* Real/Nominal toggle */}
            <div style={{ background: "rgba(30,41,59,0.6)", borderRadius: 12, padding: "10px 16px", border: "1px solid #334155", backdropFilter: "blur(12px)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 12, color: "#e2e8f0" }}>הצג ריאלי (מנוכה אינפלציה)</span>
              <Toggle label="" value={showRealValues} onChange={setShowRealValues} />
            </div>

            <div style={{ background: "rgba(30,41,59,0.6)", borderRadius: 14, padding: 20, border: "1px solid #334155", backdropFilter: "blur(12px)", boxShadow: "0 2px 16px rgba(0,0,0,0.2)" }}>
              <h3 style={{ margin: "0 0 14px", fontSize: 14, fontWeight: 700, color: "#a78bfa" }}>
                שווי נכסים כולל — השוואת מסלולים{showRealValues ? " (ריאלי)" : ""}
              </h3>
              <MiniChart data={comparisonData} keys={["track1", "track2", "track3"]} colors={["#4ade80", "#60a5fa", "#fbbf24"]} labels={["🏠 רכישה", "💰 תזרימי", "🚀 צמיחה"]} height={240} />
            </div>

            <div style={{ background: "rgba(30,41,59,0.6)", borderRadius: 14, padding: 20, border: "1px solid #334155", backdropFilter: "blur(12px)", boxShadow: "0 2px 16px rgba(0,0,0,0.2)" }}>
              <h3 style={{ margin: "0 0 14px", fontSize: 14, fontWeight: 700, color: "#4ade80" }}>מסלול 1 — פירוט</h3>
              <MiniChart
                data={track1.yearlyData.map((d) => ({
                  year: d.year,
                  apartmentValue: showRealValues ? d.apartmentValue / Math.pow(1 + params.cpiRate / 100, d.year) : d.apartmentValue,
                  investmentPortfolio: showRealValues ? d.investmentPortfolio / Math.pow(1 + params.cpiRate / 100, d.year) : d.investmentPortfolio,
                  mortgageRemaining: showRealValues ? d.mortgageRemaining / Math.pow(1 + params.cpiRate / 100, d.year) : d.mortgageRemaining,
                }))}
                keys={["apartmentValue", "investmentPortfolio", "mortgageRemaining"]}
                colors={["#4ade80", "#818cf8", "#f87171"]}
                labels={["שווי דירה", "תיק השקעות", "יתרת משכנתה"]}
                height={200}
              />
            </div>

            <div style={{ background: "rgba(30,41,59,0.6)", borderRadius: 14, padding: 20, border: "1px solid #334155", backdropFilter: "blur(12px)", boxShadow: "0 2px 16px rgba(0,0,0,0.2)" }}>
              <h3 style={{ margin: "0 0 14px", fontSize: 14, fontWeight: 700, color: "#60a5fa" }}>מסלול 2 — פירוט</h3>
              <MiniChart
                data={track2.yearlyData.map((d) => ({
                  year: d.year,
                  cashflowAssets: showRealValues ? d.cashflowAssets / Math.pow(1 + params.cpiRate / 100, d.year) : d.cashflowAssets,
                  depositBalance: showRealValues ? d.depositBalance / Math.pow(1 + params.cpiRate / 100, d.year) : d.depositBalance,
                }))}
                keys={["cashflowAssets", "depositBalance"]}
                colors={["#60a5fa", "#818cf8"]}
                labels={["נכסים תזרימיים", "פיקדון"]}
                height={200}
              />
            </div>

            <div style={{ background: "rgba(30,41,59,0.6)", borderRadius: 14, padding: 20, border: "1px solid #334155", backdropFilter: "blur(12px)", boxShadow: "0 2px 16px rgba(0,0,0,0.2)" }}>
              <h3 style={{ margin: "0 0 14px", fontSize: 14, fontWeight: 700, color: "#fbbf24" }}>מסלול 3 — פירוט</h3>
              <MiniChart
                data={track3.yearlyData.map((d) => ({
                  year: d.year,
                  growthPortfolio: showRealValues ? d.growthPortfolio / Math.pow(1 + params.cpiRate / 100, d.year) : d.growthPortfolio,
                  cashflowAssets: showRealValues ? d.cashflowAssets / Math.pow(1 + params.cpiRate / 100, d.year) : d.cashflowAssets,
                  depositBalance: showRealValues ? d.depositBalance / Math.pow(1 + params.cpiRate / 100, d.year) : d.depositBalance,
                }))}
                keys={["growthPortfolio", "cashflowAssets", "depositBalance"]}
                colors={["#fbbf24", "#60a5fa", "#818cf8"]}
                labels={["תיק צמיחה", "נכסים תזרימיים", "פיקדון"]}
                height={200}
              />
            </div>
          </div>
        )}

        {/* ─── ANALYSIS TAB ─── */}
        {activeTab === "analysis" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

            {/* ── Sensitivity Analysis ── */}
            <div style={{ background: "rgba(30,41,59,0.6)", borderRadius: 14, padding: 20, border: "1px solid #334155", backdropFilter: "blur(12px)", boxShadow: "0 2px 16px rgba(0,0,0,0.2)" }}>
              <h3 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 700, color: "#a78bfa" }}>ניתוח רגישות</h3>

              {/* Param selector */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 12, color: "#94a3b8", marginBottom: 8 }}>פרמטר לבדיקה:</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                  {Object.entries(SENSITIVITY_PARAMS).map(([key, cfg]) => (
                    <button key={key} onClick={() => setSensitivityParam(key)} style={{
                      padding: "8px 12px", borderRadius: 8,
                      border: sensitivityParam === key ? "1px solid #818cf8" : "1px solid #334155",
                      background: sensitivityParam === key ? "rgba(129,140,248,0.15)" : "rgba(30,41,59,0.5)",
                      color: sensitivityParam === key ? "#a78bfa" : "#94a3b8",
                      fontSize: 12, cursor: "pointer", textAlign: "right",
                    }}>{cfg.label}</button>
                  ))}
                </div>
              </div>

              {/* View toggle: graph / table */}
              <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
                {["graph", "table"].map((v) => (
                  <button key={v} onClick={() => setSensitivityView(v)} style={{
                    padding: "6px 16px", borderRadius: 8,
                    border: sensitivityView === v ? "1px solid #818cf8" : "1px solid #334155",
                    background: sensitivityView === v ? "rgba(129,140,248,0.15)" : "transparent",
                    color: sensitivityView === v ? "#a78bfa" : "#64748b",
                    fontSize: 12, fontWeight: 600, cursor: "pointer",
                  }}>{v === "graph" ? "גרף" : "טבלה"}</button>
                ))}
              </div>

              {sensitivityView === "graph" ? (
                <SensitivityChart data={sensitivityData} xLabel={sensitivityConfig.label} />
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead>
                      <tr style={{ borderBottom: "1px solid #334155" }}>
                        <th style={{ padding: "10px 6px", color: "#e2e8f0", textAlign: "right", fontFamily: "'JetBrains Mono'" }}>{sensitivityConfig.label}</th>
                        <th style={{ padding: "8px 6px", color: "#4ade80", textAlign: "center" }}>🏠 שווי</th>
                        <th style={{ padding: "8px 6px", color: "#60a5fa", textAlign: "center" }}>💰 שווי</th>
                        <th style={{ padding: "8px 6px", color: "#fbbf24", textAlign: "center" }}>🚀 שווי</th>
                        <th style={{ padding: "8px 6px", color: "#a78bfa", textAlign: "center" }}>מוביל</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sensitivityData.map((row, i) => {
                        const best = Math.max(row.track1, row.track2, row.track3);
                        const isBase = Math.abs(row.value - params[sensitivityParam]) < 0.01;
                        return (
                          <tr key={i} style={{ borderBottom: "1px solid #1e293b", background: isBase ? "rgba(129,140,248,0.1)" : i % 2 === 0 ? "rgba(51,65,85,0.2)" : "transparent" }}>
                            <td style={{ padding: "7px 6px", color: isBase ? "#a78bfa" : "#94a3b8", fontWeight: isBase ? 700 : 400, fontFamily: "'JetBrains Mono'" }}>
                              {row.value}{sensitivityParam !== "monthlyRent" ? "%" : "₪"} {isBase ? "◀" : ""}
                            </td>
                            <td style={{ padding: "7px 6px", color: row.track1 === best ? "#4ade80" : "#94a3b8", textAlign: "center", fontWeight: row.track1 === best ? 700 : 400, fontFamily: "'JetBrains Mono'" }}>{fmt(row.track1)}</td>
                            <td style={{ padding: "7px 6px", color: row.track2 === best ? "#60a5fa" : "#94a3b8", textAlign: "center", fontWeight: row.track2 === best ? 700 : 400, fontFamily: "'JetBrains Mono'" }}>{fmt(row.track2)}</td>
                            <td style={{ padding: "7px 6px", color: row.track3 === best ? "#fbbf24" : "#94a3b8", textAlign: "center", fontWeight: row.track3 === best ? 700 : 400, fontFamily: "'JetBrains Mono'" }}>{fmt(row.track3)}</td>
                            <td style={{ padding: "7px 6px", textAlign: "center", fontSize: 13 }}>
                              {row.track1 === best ? "🏠" : row.track2 === best ? "💰" : "🚀"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div style={{ marginTop: 12, fontSize: 11, color: "#64748b" }}>
                ◀ מסמן את הערך הנוכחי בסימולציה. שאר הפרמטרים קבועים.
              </div>
            </div>

            {/* ── Yearly Table ── */}
            <div style={{ background: "rgba(30,41,59,0.6)", borderRadius: 14, border: "1px solid #334155", backdropFilter: "blur(12px)", overflow: "hidden" }}>
              <button
                onClick={() => setShowYearlyTable(!showYearlyTable)}
                style={{
                  width: "100%", padding: "16px 20px", background: "transparent", border: "none",
                  color: "#a78bfa", fontSize: 14, fontWeight: 700, cursor: "pointer",
                  display: "flex", justifyContent: "space-between", alignItems: "center", direction: "rtl",
                }}
              >
                <span>טבלת נתונים שנתית</span>
                <span style={{ fontSize: 12, color: "#818cf8" }}>{showYearlyTable ? "▲ הסתר" : "▼ הצג"}</span>
              </button>

              {showYearlyTable && (
                <div style={{ padding: "0 20px 20px" }}>
                  {/* Real/Nominal toggle for table */}
                  <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
                    {["nominal", "real"].map((v) => (
                      <button key={v} onClick={() => setShowRealValues(v === "real")} style={{
                        padding: "6px 16px", borderRadius: 8,
                        border: (v === "real") === showRealValues ? "1px solid #818cf8" : "1px solid #334155",
                        background: (v === "real") === showRealValues ? "rgba(129,140,248,0.15)" : "transparent",
                        color: (v === "real") === showRealValues ? "#a78bfa" : "#64748b",
                        fontSize: 12, fontWeight: 600, cursor: "pointer",
                      }}>{v === "nominal" ? "נומינלי" : "ריאלי"}</button>
                    ))}
                  </div>
                  <YearlyTable
                    t1={track1.yearlyData}
                    t2={track2.yearlyData}
                    t3={track3.yearlyData}
                    showReal={showRealValues}
                    cpiRate={params.cpiRate}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div style={{ padding: "24px 24px", borderTop: "1px solid #334155", textAlign: "center", background: "rgba(15,23,42,0.3)" }}>
        <p style={{ margin: 0, fontSize: 11, color: "#64748b" }}>
          ⚠️ כלי זה מיועד להמחשה בלבד ואינו מהווה ייעוץ פיננסי. התייעצו עם יועץ מוסמך לפני קבלת החלטות השקעה.
        </p>
      </div>
    </div>
  );
}
