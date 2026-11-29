import type { HouseholdMember, Transaction } from "./mock-data";

export type Settlement = {
  // Positive amount, owed by `owedBy` to the other person. Null amount means settled.
  owedBy: "daniel" | "adel" | null;
  amount: number;
};

export function danielShare(txn: Pick<Transaction, "amount" | "splitDaniel">): number {
  return Math.round((txn.amount * txn.splitDaniel) / 100);
}

/**
 * spend × split_ratio = fair share per person, compared against paid_by totals.
 * splitAdel is derived as (amount - danielShare) rather than its own round()
 * so the two shares always sum exactly to the transaction amount — no
 * rupiah lost or gained to independent rounding.
 *
 * Joint-account transactions are excluded entirely: both paid the pool via
 * prior contributions, so there's nothing left to settle between them.
 */
export function computeSettlement(txns: Transaction[]): Settlement {
  let danielPaid = 0;
  let danielFairShare = 0;

  for (const t of txns) {
    if (t.paidBy === "joint") continue;
    if (t.paidBy === "daniel") danielPaid += t.amount;
    danielFairShare += danielShare(t);
  }

  const net = danielPaid - danielFairShare;

  if (net === 0) return { owedBy: null, amount: 0 };
  return net > 0 ? { owedBy: "adel", amount: net } : { owedBy: "daniel", amount: -net };
}

export type SettlementItem = {
  txn: Transaction;
  // Signed effect on the settlement: positive = Adel owes Daniel more,
  // negative = Daniel owes Adel more.
  net: number;
};

export type CategorySettlement = {
  categoryId: string;
  owedBy: "daniel" | "adel";
  amount: number;
  // Transactions that moved the settlement in this category, newest first.
  items: SettlementItem[];
};

/**
 * Same fair-share math as computeSettlement, but grouped per category so
 * the dashboard can show which categories actually drive the settlement.
 * Categories that net to zero are omitted.
 */
export function computeSettlementByCategory(txns: Transaction[]): CategorySettlement[] {
  const netByCategory = new Map<string, number>();
  const itemsByCategory = new Map<string, SettlementItem[]>();

  for (const t of txns) {
    if (t.paidBy === "joint") continue;
    const danielPaid = t.paidBy === "daniel" ? t.amount : 0;
    const danielFairShare = danielShare(t);
    const net = danielPaid - danielFairShare;
    netByCategory.set(t.categoryId, (netByCategory.get(t.categoryId) ?? 0) + net);
    if (net !== 0) {
      const items = itemsByCategory.get(t.categoryId) ?? [];
      items.push({ txn: t, net });
      itemsByCategory.set(t.categoryId, items);
    }
  }

  const result: CategorySettlement[] = [];
  for (const [categoryId, net] of netByCategory) {
    if (net === 0) continue;
    result.push({
      categoryId,
      owedBy: net > 0 ? "adel" : "daniel",
      amount: Math.abs(net),
      items: (itemsByCategory.get(categoryId) ?? []).sort((a, b) =>
        b.txn.date.localeCompare(a.txn.date),
      ),
    });
  }
  return result.sort((a, b) => b.amount - a.amount);
}

export type MemberSpending = {
  total: number;
  byCategory: { categoryId: string; amount: number }[];
};

export function computeMemberSpending(txns: Transaction[], member: HouseholdMember): MemberSpending {
  const sharesByCategory = new Map<string, number>();

  for (const txn of txns) {
    if (txn.paidBy === "joint") continue;
    const danielAmount = danielShare(txn);
    const share = member === "daniel" ? danielAmount : Math.round(txn.amount) - danielAmount;
    if (share === 0) continue;
    sharesByCategory.set(txn.categoryId, (sharesByCategory.get(txn.categoryId) ?? 0) + share);
  }

  const byCategory = Array.from(sharesByCategory, ([categoryId, amount]) => ({ categoryId, amount }));
  byCategory.sort((a, b) => b.amount - a.amount);
  const total = byCategory.reduce((sum, category) => sum + category.amount, 0);

  return { total, byCategory };
}

export function formatIDR(amount: number): string {
  return `Rp ${new Intl.NumberFormat("id-ID").format(amount)}`;
}
