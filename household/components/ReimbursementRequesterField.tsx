import type { HouseholdMember } from "../lib/mock-data";
import { HOUSEHOLD_MEMBER_LABELS } from "../lib/reimbursement";

export default function ReimbursementRequesterField({ value, onChange, required }: {
  value: HouseholdMember | null;
  onChange: (member: HouseholdMember) => void;
  required: boolean;
}) {
  return (
    <label className="mb-2 block">
      <span className="mb-1.5 block text-[13px] font-medium text-ink">Recipient</span>
      <span className="relative block">
        <select
          value={value ?? ""}
          required={required}
          onChange={(event) => {
            const member = event.target.value;
            if (member === "daniel" || member === "adel") onChange(member);
          }}
          className="min-h-11 w-full cursor-pointer appearance-none rounded-[12px] border border-ink-soft bg-card ps-3.5 pe-11 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink forced-colors:appearance-auto"
        >
          <option value="" disabled>{required ? "Select a recipient" : "Recipient unknown"}</option>
          <option value="daniel">{HOUSEHOLD_MEMBER_LABELS.daniel}</option>
          <option value="adel">{HOUSEHOLD_MEMBER_LABELS.adel}</option>
        </select>
        <span aria-hidden="true" className="pointer-events-none absolute end-5 top-1/2 size-2 -translate-y-3/4 rotate-45 border-r border-b text-ink forced-colors:hidden" />
      </span>
    </label>
  );
}
