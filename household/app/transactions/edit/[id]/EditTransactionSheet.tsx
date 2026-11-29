"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import ReimbursementRequesterField from "../../../../components/ReimbursementRequesterField";
import { TransactionAmount, TransactionCategory, TransactionPayer, TransactionSplit } from "../../../../components/TransactionEntryFields";
import TransactionDateInput from "../../../../components/TransactionDateInput";
import { getCategoryDefaultPayer, type Category } from "../../../../lib/categories";
import type { Person, TransactionWithRequester } from "../../../../lib/mock-data";
import { getReimbursementRequester } from "../../../../lib/reimbursement";
import { createClient } from "../../../../lib/supabase/client";

function todayISO() {
  const d = new Date();
  const tzOffsetMs = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tzOffsetMs).toISOString().slice(0, 10);
}

export default function EditTransactionSheet({
  txn,
  categories,
}: {
  txn: TransactionWithRequester;
  categories: Category[];
}) {
  const router = useRouter();
  const initialRequester = txn.paidBy === "joint" ? getReimbursementRequester(txn) : null;
  const [amount, setAmount] = useState(String(txn.amount));
  const [categoryId, setCategoryId] = useState(txn.categoryId);
  const [splitDaniel, setSplitDaniel] = useState(txn.splitDaniel);
  const [paidBy, setPaidBy] = useState<Person>(txn.paidBy);
  const [note, setNote] = useState(txn.note);
  const [date, setDate] = useState(txn.date);
  const [reimbursed, setReimbursed] = useState(txn.reimbursed);
  const [reimbursedDate, setReimbursedDate] = useState(txn.reimbursedDate ?? todayISO());
  const [reimbursementRequester, setReimbursementRequester] = useState(initialRequester);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const category = useMemo(
    () => categories.find((c) => c.id === categoryId)!,
    [categoryId, categories],
  );
  const splitAdel = 100 - splitDaniel;
  const isGroceries = category.name === "Groceries";
  const isDonation = category.name === "Donation";
  const requesterRequired = paidBy === "joint" && txn.paidBy !== "joint";

  function selectCategory(id: string) {
    setCategoryId(id);
    const cat = categories.find((c) => c.id === id)!;
    setSplitDaniel(cat.defaultSplitDaniel);
    const defaultPayer = getCategoryDefaultPayer(cat.name);
    if (defaultPayer) {
      setPaidBy(defaultPayer);
      if (defaultPayer !== "joint") setReimbursed(false);
    } else if (cat.name === "Donation") {
      setPaidBy((p) => {
        const next = p === "joint" ? "daniel" : p;
        setSplitDaniel(next === "daniel" ? 100 : 0);
        setReimbursed(false);
        return next;
      });
    }
  }

  function selectPaidBy(p: Person) {
    setPaidBy(p);
    if (p !== "joint") setReimbursed(false);
    if (isDonation) {
      setSplitDaniel(p === "daniel" ? 100 : 0);
    }
  }

  async function handleSave() {
    setError("");
    const amountValue = Number(amount || "0");
    if (amountValue <= 0) {
      setError("Enter an amount first.");
      return;
    }
    if (requesterRequired && !reimbursementRequester) {
      setError("Select who should receive the reimbursement.");
      return;
    }

    const requester = paidBy === "joint" ? reimbursementRequester : null;
    const updateRequester = paidBy !== "joint" || requester !== initialRequester;

    setSaving(true);
    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("transactions")
      .update({
        category_id: categoryId,
        amount: amountValue,
        paid_by: paidBy,
        split_daniel: splitDaniel,
        split_adel: splitAdel,
        note: note || null,
        date,
        // Reimbursement flag only applies to joint spend; forced off for anything
        // else regardless of the toggle state.
        reimbursed: paidBy === "joint" ? reimbursed : false,
        reimbursed_date:
          paidBy === "joint" && reimbursed && reimbursedDate ? reimbursedDate : null,
        ...(updateRequester && { reimbursement_requester: requester }),
      })
      .eq("id", txn.id);

    if (updateError) {
      setSaving(false);
      setError(updateError.message);
      return;
    }

    leaveTo("/transactions");
  }

  async function handleDelete() {
    setError("");
    setDeleting(true);
    const supabase = createClient();
    const { error: deleteError } = await supabase.from("transactions").delete().eq("id", txn.id);

    if (deleteError) {
      setDeleting(false);
      setError(deleteError.message);
      return;
    }

    leaveTo("/transactions");
  }

  // Refresh server data, then step back to the page we came from so it updates
  // in place instead of flashing its route-level loading skeleton. Falls back to
  // a push when there is no in-app history (e.g. a direct deep link).
  function leaveTo(dest: string) {
    router.refresh();
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(dest);
    }
  }

  return (
    <div className="flex min-h-screen items-end justify-center bg-ink/55 px-0 sm:px-4">
      <div className="w-full max-w-[480px] rounded-t-sheet bg-ivory px-6 pb-7 pt-3 shadow-sheet">
        <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-gray-line" />
        <h1 className="mb-5 font-display text-[19px] font-medium text-ink">Edit transaction</h1>

        <TransactionAmount amount={amount} setAmount={setAmount} />
        <TransactionCategory categories={categories} value={categoryId} onChange={selectCategory} />

        {paidBy !== "joint" && !isGroceries && !isDonation && (
          <TransactionSplit label={`${category.name} split`} value={splitDaniel} onChange={setSplitDaniel} />
        )}

        <TransactionPayer
          options={["daniel", "adel", "joint"]}
          value={paidBy}
          onChange={selectPaidBy}
          isDisabled={(payer) => (isGroceries && payer !== "joint") || (isDonation && payer === "joint")}
        />
        {paidBy === "joint" && (
          <>
            <p className="mt-2 text-[11px] text-gray">
              Joint-account spend is tracked against budget but excluded from settlement —
              you&apos;ve already both contributed to the pool.
            </p>

            <div className="mb-2.5 mt-4 text-[11px] font-semibold uppercase tracking-wider text-gray">
              Reimbursement
            </div>
            <ReimbursementRequesterField
              value={reimbursementRequester}
              onChange={setReimbursementRequester}
              required={requesterRequired}
            />
            <button
              type="button"
              onClick={() => setReimbursed((r) => !r)}
              className={`flex w-full items-center justify-between rounded-[12px] border bg-card px-3.5 py-3 text-left text-[13px] font-medium ${
                reimbursed
                  ? "border-[1.5px] border-ink bg-gold-bg text-gold-text"
                  : "border-[0.5px] border-gray-line text-ink-soft"
              }`}
            >
              {reimbursed ? "Reimbursed from joint pool" : "Not yet reimbursed"}
              <span
                className={`flex h-[18px] w-[18px] items-center justify-center rounded-full text-[10px] font-semibold text-white ${
                  reimbursed ? "bg-gold" : "bg-gray-line"
                }`}
              >
                {reimbursed ? "✓" : ""}
              </span>
            </button>
            {reimbursed && (
              <TransactionDateInput
                value={reimbursedDate}
                max={todayISO()}
                onChange={(e) => setReimbursedDate(e.target.value)}
                aria-label="Reimbursed date"
                className="mt-2"
              />
            )}
          </>
        )}

        <label htmlFor="transaction-date" className="mb-2.5 mt-4 block text-[11px] font-semibold uppercase tracking-wider text-gray">
          Date
        </label>
        <TransactionDateInput
          id="transaction-date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />

        <div className="mb-2.5 mt-4 text-[11px] font-semibold uppercase tracking-wider text-gray">
          Note
        </div>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="What was this for?"
          className="w-full rounded-[12px] border-[0.5px] border-gray-line bg-card px-3.5 py-3 text-[13.5px] text-ink outline-none"
        />

        <button
          type="button"
          onClick={handleSave}
          disabled={saving || deleting}
          className="mt-[22px] w-full rounded-[14px] bg-ink py-4 text-[14.5px] font-medium tracking-wide text-ivory disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save changes"}
        </button>
        <button
          type="button"
          onClick={handleDelete}
          disabled={saving || deleting}
          className="mt-2.5 w-full rounded-[14px] border-[0.5px] border-gray-line py-4 text-[14.5px] font-medium tracking-wide text-terracotta disabled:opacity-60"
        >
          {deleting ? "Deleting…" : "Delete transaction"}
        </button>
        {error && <p role="alert" className="mt-2.5 text-center text-[12.5px] text-terracotta">{error}</p>}
      </div>
    </div>
  );
}
