import type { HouseholdMember } from "./mock-data";
import { HOUSEHOLD_MEMBER_LABELS } from "./reimbursement";
import { danielShare } from "./settlement";

export const CAR_CATEGORIES = {
  down_payment: "Down Payment (TDP)",
  purchase_fees: "Purchase Fees",
  accessories: "Accessories",
  installments: "Installments",
} as const;

export const CAR_TABLES = { expenses: "car_expenses", transfers: "car_transfers" } as const;

export type CarCategory = keyof typeof CAR_CATEGORIES;
export type CarCollection = keyof typeof CAR_TABLES;

type CarEntry = { id: string; date: string; amount: number };

export type CarExpense = CarEntry & {
  category: CarCategory;
  paid_by: HouseholdMember;
  split_daniel: number;
  note: string | null;
};

export type CarTransfer = CarEntry & { from_member: HouseholdMember };

export type CarLedger = { expenses: CarExpense[]; transfers: CarTransfer[] };

export function isCarEntryId(id: string): boolean {
  return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
}

export function carToday(): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
}

export function otherMember(member: HouseholdMember): HouseholdMember {
  return member === "daniel" ? "adel" : "daniel";
}

export function summarizeCarLedger({ expenses, transfers }: CarLedger) {
  let totalPaid = 0;
  let net = 0;
  const byCategory = new Map<CarCategory, number>();

  for (const expense of expenses) {
    totalPaid += expense.amount;
    byCategory.set(expense.category, (byCategory.get(expense.category) ?? 0) + expense.amount);
    net += danielShare({ amount: expense.amount, splitDaniel: expense.split_daniel });
    if (expense.paid_by === "daniel") net -= expense.amount;
  }

  for (const transfer of transfers) {
    net += transfer.from_member === "daniel" ? -transfer.amount : transfer.amount;
  }

  const owedBy: HouseholdMember | null = net === 0 ? null : net > 0 ? "daniel" : "adel";
  return {
    totalPaid,
    byCategory: Array.from(byCategory, ([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount),
    owedBy,
    balance: Math.abs(net),
  };
}

export function carBalanceLabel(owedBy: HouseholdMember | null) {
  if (!owedBy) return "Settled";
  return `${HOUSEHOLD_MEMBER_LABELS[owedBy]} owes ${HOUSEHOLD_MEMBER_LABELS[otherMember(owedBy)]}`;
}
