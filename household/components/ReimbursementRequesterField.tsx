import type { HouseholdMember } from "../lib/mock-data";
import { HOUSEHOLD_MEMBER_LABELS } from "../lib/reimbursement";

export default function ReimbursementRequesterField({ value, onChange, required }: {
  value: HouseholdMember | null;
  onChange: (member: HouseholdMember) => void;
  required: boolean;
}) {
  return (
    <label className="mb-2 block">
      <span className="mb-1.5 block text-[13px] font-medium text-ink">Requested by</span>
      <select
        value={value ?? ""}
        required={required}
        onChange={(event) => {
          const member = event.target.value;
          if (member === "daniel" || member === "adel") onChange(member);
        }}
        className="min-h-11 w-full rounded-[12px] border border-ink-soft bg-card px-3.5 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        <option value="" disabled>{required ? "Select a requester" : "Requester unknown"}</option>
        <option value="daniel">{HOUSEHOLD_MEMBER_LABELS.daniel}</option>
        <option value="adel">{HOUSEHOLD_MEMBER_LABELS.adel}</option>
      </select>
    </label>
  );
}
