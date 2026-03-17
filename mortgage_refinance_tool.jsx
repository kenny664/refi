import { useState, useMemo } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area,
  ReferenceLine,
  BarChart,
  Bar,
  Cell,
  LabelList,
} from "recharts";

const LOAN_TYPES = [
  { label: "30-Year Fixed", value: "30-fixed", years: 30, fixed: true },
  { label: "20-Year Fixed", value: "20-fixed", years: 20, fixed: true },
  { label: "15-Year Fixed", value: "15-fixed", years: 15, fixed: true },
  { label: "10-Year Fixed", value: "10-fixed", years: 10, fixed: true },
  { label: "5/1 ARM", value: "5-arm", years: 30, fixed: false, armYears: 5 },
  { label: "7/1 ARM", value: "7-arm", years: 30, fixed: false, armYears: 7 },
  { label: "10/1 ARM", value: "10-arm", years: 30, fixed: false, armYears: 10 },
  { label: "Custom Term", value: "custom", years: null, fixed: true },
];

function calcMonthlyPayment(principal, annualRate, months) {
  if (annualRate === 0) return principal / months;
  const r = annualRate / 100 / 12;
  return (principal * (r * Math.pow(1 + r, months))) / (Math.pow(1 + r, months) - 1);
}

function calcInterestOnlyPayment(principal, annualRate) {
  return principal * (annualRate / 100 / 12);
}

function formatCurrency(val) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(val);
}

function formatCurrencyFull(val) {
  return new Intl.NumberFormat("en-US", {
    style: "currency", currency: "USD",
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).format(val);
}

function getLoanYears(loanType, customYears) {
  return loanType === "custom" ? customYears : (LOAN_TYPES.find((l) => l.value === loanType)?.years ?? 30);
}

function getLoanInfo(loanType) {
  return LOAN_TYPES.find((l) => l.value === loanType) ?? LOAN_TYPES[0];
}

// ── Reusable UI components ─────────────────────────────────────────

function InputField({ label, value, onChange, prefix, suffix, type = "number", step, min, max, placeholder }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</label>
      <div className="relative flex items-center">
        {prefix && <span className="absolute left-3 text-gray-400 font-medium text-sm">{prefix}</span>}
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(type === "number" ? parseFloat(e.target.value) || 0 : e.target.value)}
          step={step} min={min} max={max} placeholder={placeholder}
          className={`w-full border border-gray-200 rounded-lg py-2.5 text-sm font-medium text-gray-800 bg-white
            focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition
            ${prefix ? "pl-8 pr-3" : suffix ? "pl-3 pr-8" : "px-3"}`}
        />
        {suffix && <span className="absolute right-3 text-gray-400 font-medium text-sm">{suffix}</span>}
      </div>
    </div>
  );
}

function SelectField({ label, value, onChange, options }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</label>
      <select
        value={value} onChange={(e) => onChange(e.target.value)}
        className="w-full border border-gray-200 rounded-lg py-2.5 px-3 text-sm font-medium text-gray-800 bg-white
          focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

function YearSlider({ label, value, onChange, min = 1, max = 40 }) {
  return (
    <div className="flex flex-col gap-2 p-3 bg-violet-50 border border-violet-200 rounded-xl">
      <div className="flex justify-between items-center">
        <label className="text-xs font-semibold text-violet-700 uppercase tracking-wide">{label}</label>
        <span className="text-sm font-bold text-violet-700">{value} {value === 1 ? "Year" : "Years"}</span>
      </div>
      <input
        type="range" min={min} max={max} value={value}
        onChange={(e) => onChange(parseInt(e.target.value))}
        className="w-full accent-violet-600 cursor-pointer"
      />
      <div className="flex justify-between text-xs text-violet-400 font-medium">
        <span>{min} yr</span>
        <span>{Math.round((min + max) / 2)} yr</span>
        <span>{max} yr</span>
      </div>
    </div>
  );
}

function ToggleChip({ id, checked, onChange, label, color = "blue" }) {
  const trackColor = checked
    ? color === "amber" ? "bg-amber-500" : color === "violet" ? "bg-violet-600" : "bg-blue-600"
    : "bg-gray-300";
  return (
    <label htmlFor={id} className="flex items-center gap-3 cursor-pointer select-none p-3 bg-gray-50 rounded-xl border border-gray-100 hover:border-gray-300 transition">
      <div className="relative">
        <input type="checkbox" id={id} checked={checked} onChange={(e) => onChange(e.target.checked)} className="sr-only" />
        <div className={`w-9 h-5 rounded-full transition-colors ${trackColor}`}></div>
        <div className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${checked ? "translate-x-4" : ""}`}></div>
      </div>
      <span className="text-sm text-gray-700 font-medium">{label}</span>
    </label>
  );
}

function MetricCard({ label, value, sub, highlight, positive, negative }) {
  return (
    <div className={`rounded-xl p-4 flex flex-col gap-1
      ${highlight ? "bg-blue-600 text-white"
        : positive ? "bg-emerald-50 border border-emerald-200"
        : negative ? "bg-rose-50 border border-rose-200"
        : "bg-gray-50 border border-gray-200"}`}>
      <p className={`text-xs font-semibold uppercase tracking-wide
        ${highlight ? "text-blue-200" : positive ? "text-emerald-600" : negative ? "text-rose-500" : "text-gray-500"}`}>
        {label}
      </p>
      <p className={`text-xl font-bold
        ${highlight ? "text-white" : positive ? "text-emerald-700" : negative ? "text-rose-600" : "text-gray-800"}`}>
        {value}
      </p>
      {sub && <p className={`text-xs ${highlight ? "text-blue-200" : "text-gray-400"}`}>{sub}</p>}
    </div>
  );
}

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl shadow-lg p-3 text-sm">
        <p className="font-semibold text-gray-700 mb-1">Year {label}</p>
        {payload.map((p) => (
          <p key={p.name} style={{ color: p.color }} className="font-medium">
            {p.name}: {formatCurrency(p.value)}
          </p>
        ))}
      </div>
    );
  }
  return null;
};

// ── Amortization builder ────────────────────────────────────────────

function buildAmort(principal, annualRate, totalMonths, interestOnly) {
  let balance = principal;
  const r = annualRate / 100 / 12;
  const payment = interestOnly
    ? calcInterestOnlyPayment(principal, annualRate)
    : calcMonthlyPayment(principal, annualRate, totalMonths);
  let cumInterest = 0;
  const yearly = [];
  let month = 0;
  while (month < totalMonths) {
    for (let m = 0; m < 12 && month < totalMonths; m++, month++) {
      const interest = balance * r;
      cumInterest += interest;
      if (!interestOnly) {
        const principalPaid = payment - interest;
        balance -= principalPaid;
        if (balance < 0) balance = 0;
      }
      // interest-only: balance stays constant
    }
    yearly.push({ balance: Math.max(balance, 0), cumInterest });
  }
  return yearly;
}

// ── Intake screen ───────────────────────────────────────────────────

function IntakeScreen({ onSubmit }) {
  const [name, setName]                   = useState("");
  const [bal, setBal]                     = useState("");
  const [rate, setRate]                   = useState("");
  const [type, setType]                   = useState("30-fixed");
  const [yrs, setYrs]                     = useState("");
  const [customYrs, setCustomYrs]         = useState(25);
  const [io, setIo]                       = useState(false);
  const [newRate, setNewRate]             = useState("");
  const [newType, setNewType]             = useState("30-fixed");
  const [newCustomYrs, setNewCustomYrs]   = useState(25);
  const [newIo, setNewIo]                 = useState(false);
  const [cashOut, setCashOut]             = useState("");
  const [closing, setClosing]             = useState("");
  const [rollIn, setRollIn]               = useState(false);

  const canSubmit = name.trim() && parseFloat(bal) > 0 && parseFloat(rate) > 0
    && parseFloat(yrs) > 0 && parseFloat(newRate) > 0;

  function handleSubmit(e) {
    e.preventDefault();
    onSubmit({
      customerName:          name.trim(),
      currentBalance:        parseFloat(bal),
      currentRate:           parseFloat(rate),
      currentLoanType:       type,
      currentYearsRemaining: parseInt(yrs),
      currentCustomYears:    customYrs,
      currentInterestOnly:   io,
      newRate:               parseFloat(newRate),
      newLoanType:           newType,
      newCustomYears:        newCustomYrs,
      newInterestOnly:       newIo,
      cashOut:               parseFloat(cashOut) || 0,
      closingCosts:          parseFloat(closing) || 0,
      rollInClosingCosts:    rollIn,
    });
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center p-4 md:p-8 font-sans">
      <div className="w-full max-w-3xl space-y-5">

        {/* Header */}
        <div className="text-center pb-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-blue-600 shadow-lg mb-4">
            <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0h6" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-gray-900">Mortgage Refinance Analyzer</h1>
          <p className="text-gray-500 mt-1.5 text-sm">Enter your loan details below to generate a full side-by-side comparison.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">

          {/* Customer */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-4">
            <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wide">Customer</h2>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Full Name</label>
              <input
                type="text" value={name} onChange={(e) => setName(e.target.value)}
                placeholder="e.g. John & Jane Smith" required
                className="w-full border border-gray-200 rounded-lg py-2.5 px-3 text-sm font-medium text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Two-column loan inputs */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

            {/* Current Loan */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-4">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-rose-400"></div>
                <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wide">Current Loan</h2>
              </div>

              {[
                { label: "Remaining Balance", val: bal, set: setBal, prefix: "$", placeholder: "350,000" },
                { label: "Interest Rate",     val: rate, set: setRate, suffix: "%", placeholder: "7.25" },
                { label: "Years Remaining",   val: yrs, set: setYrs,  suffix: "yrs", placeholder: "27" },
              ].map(({ label, val: v, set, prefix, suffix, placeholder }) => (
                <div key={label} className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</label>
                  <div className="relative flex items-center">
                    {prefix && <span className="absolute left-3 text-gray-400 text-sm">{prefix}</span>}
                    <input
                      type="number" value={v} onChange={(e) => set(e.target.value)}
                      placeholder={placeholder} min={0} step="any"
                      className={`w-full border border-gray-200 rounded-lg py-2.5 text-sm font-medium text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${prefix ? "pl-8 pr-3" : suffix ? "pl-3 pr-10" : "px-3"}`}
                    />
                    {suffix && <span className="absolute right-3 text-gray-400 text-sm">{suffix}</span>}
                  </div>
                </div>
              ))}

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Loan Type</label>
                <select value={type} onChange={(e) => setType(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg py-2.5 px-3 text-sm font-medium text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                  {LOAN_TYPES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              {type === "custom" && (
                <div className="flex flex-col gap-2 p-3 bg-violet-50 border border-violet-200 rounded-xl">
                  <div className="flex justify-between">
                    <span className="text-xs font-semibold text-violet-700 uppercase tracking-wide">Custom Term</span>
                    <span className="text-sm font-bold text-violet-700">{customYrs} yrs</span>
                  </div>
                  <input type="range" min={1} max={40} value={customYrs} onChange={(e) => setCustomYrs(parseInt(e.target.value))} className="w-full accent-violet-600" />
                </div>
              )}
              <label className="flex items-center gap-3 cursor-pointer p-3 bg-gray-50 rounded-xl border border-gray-100 hover:border-gray-300 transition">
                <div className="relative">
                  <input type="checkbox" checked={io} onChange={(e) => setIo(e.target.checked)} className="sr-only" />
                  <div className={`w-9 h-5 rounded-full transition-colors ${io ? "bg-amber-500" : "bg-gray-300"}`}></div>
                  <div className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${io ? "translate-x-4" : ""}`}></div>
                </div>
                <span className="text-sm text-gray-700 font-medium">Interest-Only Payments</span>
              </label>
            </div>

            {/* New Loan */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-4">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-blue-500"></div>
                <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wide">New Loan</h2>
              </div>

              {[
                { label: "New Interest Rate",  val: newRate, set: setNewRate, suffix: "%", placeholder: "6.25" },
                { label: "Cash-Out (optional)", val: cashOut, set: setCashOut, prefix: "$", placeholder: "0" },
                { label: "Closing Costs",       val: closing, set: setClosing, prefix: "$", placeholder: "5,000" },
              ].map(({ label, val: v, set, prefix, suffix, placeholder }) => (
                <div key={label} className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</label>
                  <div className="relative flex items-center">
                    {prefix && <span className="absolute left-3 text-gray-400 text-sm">{prefix}</span>}
                    <input
                      type="number" value={v} onChange={(e) => set(e.target.value)}
                      placeholder={placeholder} min={0} step="any"
                      className={`w-full border border-gray-200 rounded-lg py-2.5 text-sm font-medium text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${prefix ? "pl-8 pr-3" : suffix ? "pl-3 pr-10" : "px-3"}`}
                    />
                    {suffix && <span className="absolute right-3 text-gray-400 text-sm">{suffix}</span>}
                  </div>
                </div>
              ))}

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Loan Type</label>
                <select value={newType} onChange={(e) => setNewType(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg py-2.5 px-3 text-sm font-medium text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                  {LOAN_TYPES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              {newType === "custom" && (
                <div className="flex flex-col gap-2 p-3 bg-violet-50 border border-violet-200 rounded-xl">
                  <div className="flex justify-between">
                    <span className="text-xs font-semibold text-violet-700 uppercase tracking-wide">Custom Term</span>
                    <span className="text-sm font-bold text-violet-700">{newCustomYrs} yrs</span>
                  </div>
                  <input type="range" min={1} max={40} value={newCustomYrs} onChange={(e) => setNewCustomYrs(parseInt(e.target.value))} className="w-full accent-violet-600" />
                </div>
              )}
              <label className="flex items-center gap-3 cursor-pointer p-3 bg-gray-50 rounded-xl border border-gray-100 hover:border-gray-300 transition">
                <div className="relative">
                  <input type="checkbox" checked={newIo} onChange={(e) => setNewIo(e.target.checked)} className="sr-only" />
                  <div className={`w-9 h-5 rounded-full transition-colors ${newIo ? "bg-amber-500" : "bg-gray-300"}`}></div>
                  <div className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${newIo ? "translate-x-4" : ""}`}></div>
                </div>
                <span className="text-sm text-gray-700 font-medium">Interest-Only Payments</span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer p-3 bg-gray-50 rounded-xl border border-gray-100 hover:border-gray-300 transition">
                <div className="relative">
                  <input type="checkbox" checked={rollIn} onChange={(e) => setRollIn(e.target.checked)} className="sr-only" />
                  <div className={`w-9 h-5 rounded-full transition-colors ${rollIn ? "bg-blue-600" : "bg-gray-300"}`}></div>
                  <div className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${rollIn ? "translate-x-4" : ""}`}></div>
                </div>
                <span className="text-sm text-gray-700 font-medium">Roll closing costs into loan</span>
              </label>
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            onClick={(e) => { if (!canSubmit) e.preventDefault(); }}
            style={{
              backgroundColor: canSubmit ? "#2563eb" : "#e5e7eb",
              color: canSubmit ? "#ffffff" : "#9ca3af",
              cursor: canSubmit ? "pointer" : "not-allowed",
            }}
            className="w-full py-4 rounded-2xl text-base font-bold transition shadow-md"
          >
            {canSubmit ? "Calculate →" : "Fill in all required fields to continue"}
          </button>

          <p className="text-center text-xs text-gray-400">
            For illustrative purposes only — not financial advice.
          </p>
        </form>
      </div>
    </div>
  );
}

// ── Main component ──────────────────────────────────────────────────

export default function MortgageRefinanceTool() {
  const [step, setStep] = useState(0);
  const [customerName, setCustomerName] = useState("John & Jane Smith");

  // Current Loan
  const [currentBalance, setCurrentBalance] = useState(350000);
  const [currentRate, setCurrentRate] = useState(7.25);
  const [currentLoanType, setCurrentLoanType] = useState("30-fixed");
  const [currentYearsRemaining, setCurrentYearsRemaining] = useState(27);
  const [currentCustomYears, setCurrentCustomYears] = useState(25);
  const [currentInterestOnly, setCurrentInterestOnly] = useState(false);

  // New Loan
  const [newRate, setNewRate] = useState(6.25);
  const [newLoanType, setNewLoanType] = useState("30-fixed");
  const [newCustomYears, setNewCustomYears] = useState(25);
  const [newInterestOnly, setNewInterestOnly] = useState(false);
  const [closingCosts, setClosingCosts] = useState(5000);
  const [rollInClosingCosts, setRollInClosingCosts] = useState(false);
  const [cashOut, setCashOut] = useState(0);

  function handleIntakeSubmit(data) {
    setCustomerName(data.customerName);
    setCurrentBalance(data.currentBalance);
    setCurrentRate(data.currentRate);
    setCurrentLoanType(data.currentLoanType);
    setCurrentYearsRemaining(data.currentYearsRemaining);
    setCurrentCustomYears(data.currentCustomYears);
    setCurrentInterestOnly(data.currentInterestOnly);
    setNewRate(data.newRate);
    setNewLoanType(data.newLoanType);
    setNewCustomYears(data.newCustomYears);
    setNewInterestOnly(data.newInterestOnly);
    setCashOut(data.cashOut);
    setClosingCosts(data.closingCosts);
    setRollInClosingCosts(data.rollInClosingCosts);
    setStep(1);
  }

  if (step === 0) {
    return <IntakeScreen onSubmit={handleIntakeSubmit} />;
  }

  const currentLoanInfo = getLoanInfo(currentLoanType);
  const newLoanInfo = getLoanInfo(newLoanType);
  const currentTermYears = getLoanYears(currentLoanType, currentCustomYears);
  const newTermYears = getLoanYears(newLoanType, newCustomYears);

  const results = useMemo(() => {
    const currentMonths = currentYearsRemaining * 12;
    const currentPayment = currentInterestOnly
      ? calcInterestOnlyPayment(currentBalance, currentRate)
      : calcMonthlyPayment(currentBalance, currentRate, currentMonths);
    const currentTotalInterest = currentInterestOnly
      ? currentPayment * currentMonths
      : currentPayment * currentMonths - currentBalance;

    const newPrincipal = currentBalance + cashOut + (rollInClosingCosts ? closingCosts : 0);
    const newMonths = newTermYears * 12;
    const newPayment = newInterestOnly
      ? calcInterestOnlyPayment(newPrincipal, newRate)
      : calcMonthlyPayment(newPrincipal, newRate, newMonths);
    const newTotalInterest = newInterestOnly
      ? newPayment * newMonths
      : newPayment * newMonths - newPrincipal;

    const monthlyDiff = currentPayment - newPayment;
    const upfrontCosts = rollInClosingCosts ? 0 : closingCosts;
    const breakEvenMonths = monthlyDiff > 0 ? Math.ceil(upfrontCosts / monthlyDiff) : null;

    const currentAmort = buildAmort(currentBalance, currentRate, currentMonths, currentInterestOnly);
    const newAmort = buildAmort(newPrincipal, newRate, newMonths, newInterestOnly);

    const maxYears = Math.max(currentAmort.length, newAmort.length);
    const balanceData = [];
    const interestData = [];
    for (let y = 0; y < maxYears; y++) {
      balanceData.push({
        year: y + 1,
        "Current Loan": currentAmort[y] ? Math.round(currentAmort[y].balance) : null,
        "New Loan": newAmort[y] ? Math.round(newAmort[y].balance) : null,
      });
      interestData.push({
        year: y + 1,
        "Current Loan": currentAmort[y] ? Math.round(currentAmort[y].cumInterest) : null,
        "New Loan": newAmort[y] ? Math.round(newAmort[y].cumInterest) : null,
      });
    }

    const currentTotalPaid = currentPayment * currentMonths;
    const newTotalPaid = newPayment * newMonths;
    const lifetimeSavings = currentTotalPaid - newTotalPaid - (rollInClosingCosts ? 0 : closingCosts);

    return {
      currentPayment, currentTotalInterest, currentMonths,
      newPayment, newTotalInterest, newMonths,
      newPrincipal, monthlyDiff, breakEvenMonths, upfrontCosts,
      balanceData, interestData, lifetimeSavings,
      currentTotalPaid, newTotalPaid,
    };
  }, [
    currentBalance, currentRate, currentLoanType, currentYearsRemaining, currentCustomYears, currentInterestOnly,
    newRate, newLoanType, newCustomYears, newInterestOnly,
    closingCosts, rollInClosingCosts, cashOut,
  ]);

  const isBeneficial = results.monthlyDiff > 0;
  const breakEvenStr = results.breakEvenMonths
    ? results.breakEvenMonths < 12
      ? `${results.breakEvenMonths} months`
      : `${Math.floor(results.breakEvenMonths / 12)}yr ${results.breakEvenMonths % 12}mo`
    : "N/A";

  const showArmWarning = !newLoanInfo.fixed || !currentLoanInfo.fixed;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-8 font-sans">
      <div className="max-w-6xl mx-auto space-y-6">

        {/* ── Header ── */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex flex-col md:flex-row md:items-center gap-4">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-1">
                <button
                  onClick={() => setStep(0)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg transition"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                  </svg>
                  Edit Details
                </button>
              </div>
              <h1 className="text-2xl font-bold text-gray-900">Mortgage Refinance Analysis</h1>
              <p className="text-gray-500 text-sm mt-1">Compare your current loan against a new refinanced loan</p>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Prepared For</label>
              <input
                type="text" value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="border border-gray-200 rounded-xl py-2.5 px-4 text-base font-semibold text-blue-700
                  bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500 min-w-[220px]"
                placeholder="Customer Name"
              />
            </div>
          </div>
        </div>

        {/* ── Loan Configuration ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

          {/* Current Loan */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-4">
            <div className="flex items-center gap-2 mb-1">
              <div className="w-3 h-3 rounded-full bg-rose-400"></div>
              <h2 className="text-base font-bold text-gray-800">Current Loan</h2>
            </div>

            <InputField label="Remaining Balance" value={currentBalance} onChange={setCurrentBalance} prefix="$" min={0} step={1000} />
            <InputField label="Interest Rate" value={currentRate} onChange={setCurrentRate} suffix="%" min={0} max={30} step={0.05} />
            <SelectField label="Loan Type" value={currentLoanType} onChange={setCurrentLoanType} options={LOAN_TYPES} />

            {currentLoanType === "custom" && (
              <YearSlider
                label="Custom Amortization Term"
                value={currentCustomYears}
                onChange={setCurrentCustomYears}
              />
            )}

            <InputField
              label={currentLoanType === "custom" ? "Years Remaining (of custom term)" : "Years Remaining"}
              value={currentYearsRemaining}
              onChange={setCurrentYearsRemaining}
              suffix="yrs" min={1} max={currentTermYears} step={1}
            />

            <ToggleChip
              id="currentIO"
              checked={currentInterestOnly}
              onChange={setCurrentInterestOnly}
              label="Interest-Only Payments"
              color="amber"
            />

            {currentInterestOnly && (
              <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                Interest-only: principal is not reduced. A balloon payment of{" "}
                <strong>{formatCurrency(currentBalance)}</strong> remains at end of term.
              </div>
            )}

            <div className="bg-rose-50 border border-rose-100 rounded-xl p-3 flex items-center justify-between">
              <span className="text-sm text-gray-600 font-medium">Current Monthly Payment</span>
              <span className="text-lg font-bold text-rose-600">{formatCurrencyFull(results.currentPayment)}</span>
            </div>
          </div>

          {/* New Loan */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-4">
            <div className="flex items-center gap-2 mb-1">
              <div className="w-3 h-3 rounded-full bg-blue-500"></div>
              <h2 className="text-base font-bold text-gray-800">New Loan</h2>
            </div>

            <InputField label="New Interest Rate" value={newRate} onChange={setNewRate} suffix="%" min={0} max={30} step={0.05} />
            <SelectField label="Loan Type" value={newLoanType} onChange={setNewLoanType} options={LOAN_TYPES} />

            {newLoanType === "custom" && (
              <YearSlider
                label="Custom Amortization Term"
                value={newCustomYears}
                onChange={setNewCustomYears}
              />
            )}

            <ToggleChip
              id="newIO"
              checked={newInterestOnly}
              onChange={setNewInterestOnly}
              label="Interest-Only Payments"
              color="amber"
            />

            {newInterestOnly && (
              <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                Interest-only: principal is not reduced. A balloon payment of{" "}
                <strong>{formatCurrency(results.newPrincipal)}</strong> remains at end of term.
              </div>
            )}

            <InputField label="Cash-Out Amount (optional)" value={cashOut} onChange={setCashOut} prefix="$" min={0} step={1000} />
            <InputField label="Estimated Closing Costs" value={closingCosts} onChange={setClosingCosts} prefix="$" min={0} step={100} />

            <ToggleChip
              id="rollIn"
              checked={rollInClosingCosts}
              onChange={setRollInClosingCosts}
              label="Roll closing costs into new loan"
              color="blue"
            />

            <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 flex items-center justify-between">
              <span className="text-sm text-gray-600 font-medium">New Monthly Payment</span>
              <span className="text-lg font-bold text-blue-600">{formatCurrencyFull(results.newPayment)}</span>
            </div>
          </div>
        </div>

        {/* ── Key Metrics ── */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-base font-bold text-gray-800 mb-4">
            Refinance Summary for <span className="text-blue-600">{customerName}</span>
          </h2>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <MetricCard
              label="Monthly Savings"
              value={`${isBeneficial ? "" : "-"}${formatCurrencyFull(Math.abs(results.monthlyDiff))}`}
              sub="per month"
              positive={isBeneficial} negative={!isBeneficial}
            />
            <MetricCard
              label="Annual Savings"
              value={`${isBeneficial ? "" : "-"}${formatCurrency(Math.abs(results.monthlyDiff) * 12)}`}
              sub="per year"
              positive={isBeneficial} negative={!isBeneficial}
            />
            <MetricCard
              label="Break-Even Point"
              value={results.breakEvenMonths ? breakEvenStr : "Never"}
              sub={results.upfrontCosts > 0 ? `${formatCurrency(results.upfrontCosts)} upfront` : "No upfront costs"}
              highlight={isBeneficial && !!results.breakEvenMonths}
            />
            <MetricCard
              label="Lifetime Savings"
              value={formatCurrency(Math.abs(results.lifetimeSavings))}
              sub={results.lifetimeSavings >= 0 ? "total savings" : "additional cost"}
              positive={results.lifetimeSavings > 0} negative={results.lifetimeSavings < 0}
            />
          </div>

          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
              <p className="text-xs text-gray-500 font-semibold uppercase tracking-wide mb-1">Rate Change</p>
              <p className="text-sm font-bold text-gray-800">
                {currentRate}% → {newRate}%
                <span className={`ml-2 text-sm font-semibold ${newRate < currentRate ? "text-emerald-600" : "text-rose-500"}`}>
                  ({newRate < currentRate ? "▼" : "▲"} {Math.abs(newRate - currentRate).toFixed(3)}%)
                </span>
              </p>
            </div>
            <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
              <p className="text-xs text-gray-500 font-semibold uppercase tracking-wide mb-1">
                Term Change
              </p>
              <p className="text-sm font-bold text-gray-800">
                {currentYearsRemaining} yr remaining →{" "}
                <span className="text-blue-600">
                  {newTermYears} yr {newInterestOnly ? "(I/O)" : ""}
                </span>
              </p>
            </div>
            <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
              <p className="text-xs text-gray-500 font-semibold uppercase tracking-wide mb-1">Total Interest</p>
              <p className="text-sm font-bold text-gray-800">
                {formatCurrency(results.currentTotalInterest)}{" "}
                <span className="text-gray-400">→</span>{" "}
                {formatCurrency(results.newTotalInterest)}
              </p>
            </div>
          </div>
        </div>

        {/* ── Charts ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h3 className="text-sm font-bold text-gray-800 mb-1">Remaining Balance Over Time</h3>
            <p className="text-xs text-gray-400 mb-4">
              How your loan balance changes year by year
              {(currentInterestOnly || newInterestOnly) && " · flat line = interest-only (balloon at end)"}
            </p>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={results.balanceData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
                <defs>
                  <linearGradient id="currentGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f87171" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#f87171" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="newGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="year" tick={{ fontSize: 11 }} label={{ value: "Year", position: "insideBottom", offset: -2, fontSize: 11 }} />
                <YAxis tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} width={60} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Area type="monotone" dataKey="Current Loan" stroke="#f87171" fill="url(#currentGrad)" strokeWidth={2} dot={false} connectNulls={false} />
                <Area type="monotone" dataKey="New Loan" stroke="#3b82f6" fill="url(#newGrad)" strokeWidth={2} dot={false} connectNulls={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h3 className="text-sm font-bold text-gray-800 mb-1">Cumulative Interest Paid</h3>
            <p className="text-xs text-gray-400 mb-4">Total interest accumulated year by year</p>
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={results.interestData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="year" tick={{ fontSize: 11 }} label={{ value: "Year", position: "insideBottom", offset: -2, fontSize: 11 }} />
                <YAxis tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} width={60} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                {results.breakEvenMonths && (
                  <ReferenceLine
                    x={Math.ceil(results.breakEvenMonths / 12)}
                    stroke="#10b981" strokeDasharray="4 4"
                    label={{ value: "Break-Even", position: "top", fontSize: 10, fill: "#10b981" }}
                  />
                )}
                <Line type="monotone" dataKey="Current Loan" stroke="#f87171" strokeWidth={2.5} dot={false} connectNulls={false} />
                <Line type="monotone" dataKey="New Loan" stroke="#3b82f6" strokeWidth={2.5} dot={false} connectNulls={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* ── Savings Bar Chart ── */}
        {(() => {
          const barData = [
            {
              category: "Monthly Payment",
              "Current Loan": Math.round(results.currentPayment),
              "New Loan": Math.round(results.newPayment),
              savings: Math.round(Math.abs(results.monthlyDiff)),
            },
            {
              category: "Annual Payment",
              "Current Loan": Math.round(results.currentPayment * 12),
              "New Loan": Math.round(results.newPayment * 12),
              savings: Math.round(Math.abs(results.monthlyDiff) * 12),
            },
            {
              category: "Total Interest",
              "Current Loan": Math.round(results.currentTotalInterest),
              "New Loan": Math.round(results.newTotalInterest),
              savings: Math.round(Math.abs(results.currentTotalInterest - results.newTotalInterest)),
            },
            {
              category: "Total Cost",
              "Current Loan": Math.round(results.currentTotalPaid),
              "New Loan": Math.round(results.newTotalPaid),
              savings: Math.round(Math.abs(results.currentTotalPaid - results.newTotalPaid)),
            },
          ];

          const SavingsTooltip = ({ active, payload, label }) => {
            if (active && payload && payload.length) {
              const current = payload.find((p) => p.dataKey === "Current Loan");
              const newL = payload.find((p) => p.dataKey === "New Loan");
              const diff = current && newL ? current.value - newL.value : 0;
              return (
                <div className="bg-white border border-gray-200 rounded-xl shadow-lg p-3 text-sm min-w-[180px]">
                  <p className="font-semibold text-gray-700 mb-2">{label}</p>
                  {payload.map((p) => (
                    <div key={p.dataKey} className="flex justify-between gap-4">
                      <span style={{ color: p.color }} className="font-medium">{p.dataKey}</span>
                      <span className="font-bold text-gray-800">{formatCurrency(p.value)}</span>
                    </div>
                  ))}
                  <div className="mt-2 pt-2 border-t border-gray-100 flex justify-between gap-4">
                    <span className={`font-semibold text-xs uppercase tracking-wide ${diff >= 0 ? "text-emerald-600" : "text-rose-500"}`}>
                      {diff >= 0 ? "Savings" : "Added Cost"}
                    </span>
                    <span className={`font-bold ${diff >= 0 ? "text-emerald-700" : "text-rose-600"}`}>
                      {formatCurrency(Math.abs(diff))}
                    </span>
                  </div>
                </div>
              );
            }
            return null;
          };

          return (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
              <h3 className="text-sm font-bold text-gray-800 mb-1">Payment & Cost Comparison</h3>
              <p className="text-xs text-gray-400 mb-6">
                Side-by-side breakdown of current vs. new loan across key cost categories
              </p>

              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={barData} margin={{ top: 24, right: 20, left: 20, bottom: 5 }} barCategoryGap="28%">
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                  <XAxis dataKey="category" tick={{ fontSize: 12, fontWeight: 600, fill: "#6b7280" }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v) => v >= 1000 ? `$${(v / 1000).toFixed(0)}k` : `$${v}`} tick={{ fontSize: 11 }} width={65} axisLine={false} tickLine={false} />
                  <Tooltip content={<SavingsTooltip />} cursor={{ fill: "#f8fafc" }} />
                  <Legend
                    wrapperStyle={{ fontSize: "12px", paddingTop: "12px" }}
                    formatter={(value) => <span style={{ color: value === "Current Loan" ? "#f87171" : "#3b82f6", fontWeight: 600 }}>{value}</span>}
                  />
                  <Bar dataKey="Current Loan" fill="#f87171" radius={[6, 6, 0, 0]} maxBarSize={72}>
                    <LabelList
                      dataKey="Current Loan"
                      position="top"
                      formatter={(v) => v >= 1000 ? `$${(v / 1000).toFixed(0)}k` : `$${v}`}
                      style={{ fontSize: 10, fill: "#9ca3af", fontWeight: 600 }}
                    />
                  </Bar>
                  <Bar dataKey="New Loan" fill="#3b82f6" radius={[6, 6, 0, 0]} maxBarSize={72}>
                    <LabelList
                      dataKey="New Loan"
                      position="top"
                      formatter={(v) => v >= 1000 ? `$${(v / 1000).toFixed(0)}k` : `$${v}`}
                      style={{ fontSize: 10, fill: "#9ca3af", fontWeight: 600 }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>

              {/* Savings callout row */}
              <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
                {barData.map((d) => {
                  const diff = d["Current Loan"] - d["New Loan"];
                  const isPos = diff >= 0;
                  return (
                    <div key={d.category} className={`rounded-xl p-3 text-center border ${isPos ? "bg-emerald-50 border-emerald-200" : "bg-rose-50 border-rose-200"}`}>
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">{d.category}</p>
                      <p className={`text-base font-bold ${isPos ? "text-emerald-700" : "text-rose-600"}`}>
                        {isPos ? "▼ " : "▲ "}{formatCurrency(Math.abs(diff))}
                      </p>
                      <p className={`text-xs mt-0.5 ${isPos ? "text-emerald-600" : "text-rose-500"}`}>
                        {isPos ? "saved" : "more"}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* ── Notices ── */}
        {showArmWarning && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
            <p className="text-sm text-amber-800 font-medium">
              ⚠️ <strong>ARM Notice:</strong> Adjustable-rate mortgages have rates that may change after the initial
              fixed period. Calculations above use the initial rate only. Actual payments may vary after the adjustment period.
            </p>
          </div>
        )}

        {(currentInterestOnly || newInterestOnly) && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
            <p className="text-sm text-amber-800 font-medium">
              ⚠️ <strong>Interest-Only Notice:</strong> Interest-only loans do not reduce the principal balance.
              The full loan amount remains due as a balloon payment at the end of the term (or must be refinanced again).
              Total interest shown reflects payments over the term only and does not include the balloon repayment.
            </p>
          </div>
        )}

        {/* Footer */}
        <div className="text-center text-xs text-gray-400 pb-2">
          This analysis is for illustrative purposes only and does not constitute financial advice.
          Consult a licensed mortgage professional for personalized guidance.
        </div>

      </div>
    </div>
  );
}
