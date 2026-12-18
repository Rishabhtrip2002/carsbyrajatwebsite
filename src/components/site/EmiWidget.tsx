"use client";

import { useId, useState } from "react";

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

function monthlyEmi(principal: number, ratePa: number, months: number) {
  const r = ratePa / 12 / 100;
  if (r === 0) return principal / months;
  const f = Math.pow(1 + r, months);
  return (principal * r * f) / (f - 1);
}

type SliderProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  show: (v: number) => string;
  minLabel: string;
  maxLabel: string;
  parse?: (s: string) => number;
};

function SliderField({ label, value, min, max, step, onChange, show, minLabel, maxLabel, parse = (s) => Number(s.replace(/[^\d.]/g, "")) }: SliderProps) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const clamp = (v: number) => Math.min(max, Math.max(min, Number.isFinite(v) ? v : min));
  const fill = ((value - min) / (max - min)) * 100;
  return (
    <div className="py-4 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold text-ink-800">{label}</label>
        <input
          aria-label={`${label} value`}
          inputMode="decimal"
          value={draft ?? show(value)}
          onFocus={() => setDraft(show(value))}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            if (draft !== null) onChange(clamp(parse(draft)));
            setDraft(null);
          }}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          className="w-[46%] max-w-44 rounded-xl border border-ink-200 bg-white px-3 py-2 text-right text-[15px] font-semibold text-ink-900 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100"
        />
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="range mt-4 w-full"
        style={{ ["--fill" as string]: `${fill}%` }}
      />
      <div className="mt-1.5 flex justify-between text-xs text-ink-400">
        <span>{minLabel}</span>
        <span>{maxLabel}</span>
      </div>
    </div>
  );
}

/** Compact used-car loan EMI calculator (information only, no loan application). */
export function EmiWidget() {
  const [amount, setAmount] = useState(500000);
  const [months, setMonths] = useState(60);
  const [rate, setRate] = useState(11.5);

  const emi = monthlyEmi(amount, rate, months);
  const total = emi * months;
  const interest = total - amount;
  const share = total > 0 ? interest / total : 0;
  const R = 70;
  const C = 2 * Math.PI * R;

  return (
    <div className="overflow-hidden rounded-3xl border border-ink-100 bg-white shadow-card md:grid md:grid-cols-2">
      <div className="divide-y divide-dashed divide-ink-200 p-5 sm:p-8">
        <SliderField
          label="Loan amount"
          value={amount}
          min={50000}
          max={5000000}
          step={10000}
          onChange={setAmount}
          show={inr}
          minLabel="₹50,000"
          maxLabel="₹50,00,000"
        />
        <SliderField
          label="Tenure"
          value={months}
          min={12}
          max={84}
          step={1}
          onChange={(v) => setMonths(Math.round(v))}
          show={(v) => `${v} months`}
          minLabel="12 months"
          maxLabel="84 months"
        />
        <SliderField
          label="Interest rate"
          value={rate}
          min={8}
          max={20}
          step={0.1}
          onChange={(v) => setRate(Math.round(v * 10) / 10)}
          show={(v) => `${v}%`}
          minLabel="8%"
          maxLabel="20%"
        />
      </div>

      <div className="flex flex-col bg-brand-50/70 p-5 sm:p-8">
        <div className="relative mx-auto aspect-square w-full max-w-[220px]">
          <svg viewBox="0 0 180 180" className="h-full w-full -rotate-90" aria-hidden>
            <circle cx="90" cy="90" r={R} fill="none" stroke="var(--color-brand-200)" strokeWidth="22" />
            <circle
              cx="90"
              cy="90"
              r={R}
              fill="none"
              stroke="var(--color-brand-500)"
              strokeWidth="22"
              strokeDasharray={`${C * share} ${C}`}
              className="transition-[stroke-dasharray] duration-500"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center" aria-live="polite">
            <span className="text-xs text-ink-500">Your monthly EMI</span>
            <span className="font-display text-2xl font-extrabold tracking-tight text-ink-900 sm:text-[28px]">{inr(emi)}</span>
          </div>
        </div>

        <dl className="mt-6 space-y-2.5 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="flex items-center gap-2 text-ink-600"><span className="h-3 w-3 rounded-sm bg-brand-200" /> Principal amount</dt>
            <dd className="font-semibold text-ink-900">{inr(amount)}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="flex items-center gap-2 text-ink-600"><span className="h-3 w-3 rounded-sm bg-brand-500" /> Interest @{rate}% p.a.</dt>
            <dd className="font-semibold text-ink-900">+ {inr(interest)}</dd>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-ink-200 pt-3">
            <dt className="font-semibold text-ink-900">Total amount</dt>
            <dd className="font-display text-base font-bold text-ink-900">{inr(total)}</dd>
          </div>
        </dl>
        <p className="mt-4 text-[11px] text-ink-400">Indicative only. The final rate and EMI depend on the lender and your profile.</p>
      </div>
    </div>
  );
}
