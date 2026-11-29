import { describe, expect, it } from "vitest";
import { carBalanceLabel, summarizeCarLedger, type CarExpense, type CarTransfer } from "./car";

const downPayment: CarExpense = {
  id: "tdp", date: "2026-11-25", category: "down_payment", amount: 1_000_000,
  paid_by: "adel", split_daniel: 60, note: null,
};
const transfer: CarTransfer = { id: "repayment", date: "2026-12-01", amount: 400_000, from_member: "daniel" };

describe("summarizeCarLedger", () => {
  it("starts with no spending or balance", () => {
    expect(summarizeCarLedger({ expenses: [], transfers: [] })).toEqual({
      totalPaid: 0, balance: 0, owedBy: null, byCategory: [],
    });
  });

  it("applies partial and full transfers across months without counting them as expenses", () => {
    const expenses = [downPayment];
    const original = summarizeCarLedger({ expenses, transfers: [] });
    const partial = summarizeCarLedger({ expenses, transfers: [transfer] });
    const paid = summarizeCarLedger({ expenses, transfers: [transfer, { ...transfer, id: "final", amount: 200_000 }] });

    expect(original).toMatchObject({ totalPaid: 1_000_000, owedBy: "daniel", balance: 600_000 });
    expect(partial).toMatchObject({ totalPaid: 1_000_000, owedBy: "daniel", balance: 200_000 });
    expect(paid).toMatchObject({ totalPaid: 1_000_000, owedBy: null, balance: 0 });
  });

  it("groups expenses by category and nets spending by either payer across months", () => {
    const installment: CarExpense = {
      ...downPayment, id: "installment", date: "2026-12-12", category: "installments", amount: 2_000_000, paid_by: "daniel",
    };
    const accessories: CarExpense = { ...downPayment, id: "accessory", category: "accessories", amount: 50_000, split_daniel: 70 };
    const expenses = [downPayment, installment, accessories, { ...accessories, id: "accessory-two" }];

    expect(summarizeCarLedger({ expenses, transfers: [] })).toEqual({
      totalPaid: 3_100_000,
      owedBy: "adel",
      balance: 130_000,
      byCategory: [
        { category: "installments", amount: 2_000_000 },
        { category: "down_payment", amount: 1_000_000 },
        { category: "accessories", amount: 100_000 },
      ],
    });
    expect(summarizeCarLedger({ expenses, transfers: [{ ...transfer, from_member: "adel", amount: 130_000 }] }).balance).toBe(0);
  });

  it("recalculates the balance after edits or deletions and preserves per-expense rounding", () => {
    const corrected = { ...downPayment, amount: 101 };
    const transfers = [{ ...transfer, amount: 61 }];
    expect(summarizeCarLedger({ expenses: [corrected], transfers }).balance).toBe(0);
    expect(summarizeCarLedger({ expenses: [corrected], transfers: [] }).balance).toBe(61);
    expect(summarizeCarLedger({ expenses: [], transfers })).toMatchObject({ totalPaid: 0, owedBy: "adel", balance: 61 });
    expect(carBalanceLabel("adel")).toBe("Adel owes Daniel");
  });
});
