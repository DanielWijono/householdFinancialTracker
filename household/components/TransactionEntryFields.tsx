import type { Dispatch, SetStateAction } from "react";
import { personColor } from "../lib/design-tokens";
import type { Person } from "../lib/mock-data";
import { HOUSEHOLD_MEMBER_LABELS } from "../lib/reimbursement";

const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "000", "0", "back"];
const payerLabels = { ...HOUSEHOLD_MEMBER_LABELS, joint: "Joint Account" };
const payerColors = { ...personColor, joint: "#C9A227" };
const sectionLabel = "mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-ink-soft";
const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";
const amountFormat = new Intl.NumberFormat("id-ID");

export function TransactionAmount({ amount, setAmount, name }: {
  amount: string;
  setAmount: Dispatch<SetStateAction<string>>;
  name?: string;
}) {
  return (
    <>
      <div className="mb-5 text-center">
        <div className="font-mono text-[15px] text-ink-soft">Rp</div>
        <input type="text" inputMode="numeric" aria-label="Amount" value={amountFormat.format(Number(amount || "0"))}
          onChange={(event) => setAmount(event.target.value.replace(/\D/g, "").slice(0, 12))}
          className={`w-full rounded-chip bg-transparent text-center font-mono text-[clamp(1.5rem,7vw,2.75rem)]! font-semibold tracking-tight text-ink ${focusRing}`} />
        {name && <input type="hidden" name={name} value={amount} />}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {keys.map((key) => (
          <button key={key} type="button" aria-label={key === "back" ? "Backspace" : undefined}
            onClick={() => setAmount((current) => key === "back" ? current.slice(0, -1) : (current + key).slice(0, 12))}
            className={`min-h-11 cursor-pointer rounded-chip bg-card py-3 font-mono text-lg text-ink ${focusRing}`}>
            {key === "back" ? "⌫" : key}
          </button>
        ))}
      </div>
    </>
  );
}

export function TransactionCategory({ categories, value, onChange }: {
  categories: readonly { id: string; icon: string; name: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <fieldset className="mt-5 min-w-0">
      <legend className={sectionLabel}>Category</legend>
      <div className="grid grid-cols-4 gap-2.5">
        {categories.map(({ id, icon, name }) => (
          <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}
            className={`min-h-11 min-w-0 cursor-pointer rounded-chip border px-1.5 py-3 text-center ${focusRing} ${
              value === id ? "border-[1.5px] border-daniel bg-daniel-bg" : "border-[0.5px] border-gray-line bg-card"
            }`}>
            <span aria-hidden="true" className="mb-1 block text-lg">{icon}</span>
            <span className="block break-words text-[10.5px] font-medium text-ink-soft">{name}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function TransactionPayer<P extends Person>({ label = "Paid by", options, value, onChange, isDisabled }: {
  label?: string;
  options: readonly P[];
  value: P | "";
  onChange: (payer: P) => void;
  isDisabled?: (payer: P) => boolean;
}) {
  return (
    <fieldset className="mt-4 min-w-0">
      <legend className={sectionLabel}>{label}</legend>
      <div className="flex gap-2">
        {options.map((payer) => (
          <button key={payer} type="button" disabled={isDisabled?.(payer)} aria-pressed={value === payer}
            onClick={() => onChange(payer)}
            className={`flex min-h-11 flex-1 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[12px] border bg-card px-2 py-3 text-[12px] font-medium disabled:cursor-not-allowed disabled:opacity-40 ${focusRing} ${
              value === payer ? "border-[1.5px] border-ink" : "border-[0.5px] border-gray-line"
            }`}>
            <span aria-hidden="true" className="flex h-[18px] w-[18px] items-center justify-center rounded-full text-[9px] font-semibold text-white"
              style={{ background: payerColors[payer] }}>{payerLabels[payer][0]}</span>
            {payerLabels[payer]}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function TransactionSplit({ label, value, onChange, name, step = 5 }: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  name?: string;
  step?: number;
}) {
  return (
    <fieldset className="mt-4 min-w-0">
      <legend className={sectionLabel}>Split</legend>
      <div className="rounded-card border-[0.5px] border-gray-line bg-card p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span className="text-[13px] font-medium text-ink">{label}</span>
          <span className="font-mono text-[12.5px]">
            <span className="font-semibold text-daniel">Daniel {value}%</span>
            {" · "}
            <span className="font-semibold text-[#88465C]">Adel {100 - value}%</span>
          </span>
        </div>
        <div className="relative flex min-h-11 items-center">
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 h-2.5 rounded-full" style={{
            background: `linear-gradient(to right, ${personColor.daniel} ${value}%, ${personColor.adel} ${value}%)`,
          }} />
          <input type="range" name={name} min={0} max={100} step={step} value={value}
            onChange={(event) => onChange(Number(event.target.value))} aria-label="Daniel split percentage"
            className={`relative h-11 w-full cursor-pointer appearance-none rounded-chip bg-transparent [&::-moz-range-thumb]:h-[18px] [&::-moz-range-thumb]:w-[18px] [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-ink [&::-moz-range-thumb]:bg-card [&::-webkit-slider-thumb]:h-[18px] [&::-webkit-slider-thumb]:w-[18px] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-ink [&::-webkit-slider-thumb]:bg-card ${focusRing}`} />
        </div>
      </div>
    </fieldset>
  );
}
