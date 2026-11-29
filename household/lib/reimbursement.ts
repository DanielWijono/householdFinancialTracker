import type { HouseholdMember, TransactionWithRequester } from "./mock-data";

export const HOUSEHOLD_MEMBER_LABELS = { daniel: "Daniel", adel: "Adel" } satisfies Record<HouseholdMember, string>;

export function getReimbursementRequester(transaction: Pick<TransactionWithRequester, "reimbursementRequester" | "createdBy">) {
  return transaction.reimbursementRequester ?? transaction.createdBy;
}

export function reimbursementRequesterLabel(requester: HouseholdMember | null) {
  return requester ? `Requested by ${HOUSEHOLD_MEMBER_LABELS[requester]}` : "Requester unknown";
}
