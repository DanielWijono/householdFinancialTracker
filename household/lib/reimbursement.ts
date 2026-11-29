import type { HouseholdMember, TransactionWithRequester } from "./mock-data";

export const HOUSEHOLD_MEMBER_LABELS = { daniel: "Daniel", adel: "Adel" } satisfies Record<HouseholdMember, string>;

export function getReimbursementRequester(transaction: Pick<TransactionWithRequester, "reimbursementRequester" | "createdBy">) {
  return transaction.reimbursementRequester ?? transaction.createdBy;
}

export function reimbursementRecipientLabel(recipient: HouseholdMember | null) {
  return recipient ? `Reimbursement for ${HOUSEHOLD_MEMBER_LABELS[recipient]}` : "Recipient unknown";
}
