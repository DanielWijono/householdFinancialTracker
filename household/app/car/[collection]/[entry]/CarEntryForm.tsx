"use client";

import Link from "next/link";
import { useActionState, useState, type FormEvent } from "react";
import TransactionDateInput from "../../../../components/TransactionDateInput";
import { TransactionAmount, TransactionCategory, TransactionPayer, TransactionSplit } from "../../../../components/TransactionEntryFields";
import { CAR_CATEGORIES, otherMember, type CarCollection, type CarExpense, type CarTransfer } from "../../../../lib/car";
import type { HouseholdMember } from "../../../../lib/mock-data";
import { HOUSEHOLD_MEMBER_LABELS } from "../../../../lib/reimbursement";
import { deleteCarEntry, saveCarEntry } from "../../actions";

const categories = [
  { id: "down_payment", name: CAR_CATEGORIES.down_payment, icon: "🚗" },
  { id: "purchase_fees", name: CAR_CATEGORIES.purchase_fees, icon: "🧾" },
  { id: "accessories", name: CAR_CATEGORIES.accessories, icon: "🔧" },
  { id: "installments", name: CAR_CATEGORIES.installments, icon: "🗓️" },
];
const fieldLabel = "mb-2.5 mt-4 block text-[11px] font-semibold uppercase tracking-wider text-ink-soft";

export default function CarEntryForm({ collection, id, today, record }: {
  collection: CarCollection;
  id: string;
  today: string;
  record?: CarExpense | CarTransfer;
}) {
  const isExpense = collection === "expenses";
  const expense = record && "category" in record ? record : undefined;
  const initialMember = record && "from_member" in record ? record.from_member : expense?.paid_by;
  const [amount, setAmount] = useState(record ? String(record.amount) : "");
  const [category, setCategory] = useState<string>(expense?.category ?? "");
  const [date, setDate] = useState(record?.date ?? today);
  const [note, setNote] = useState(expense?.note ?? "");
  const [member, setMember] = useState<HouseholdMember | "">(initialMember ?? "");
  const [splitDaniel, setSplitDaniel] = useState(expense?.split_daniel ?? 60);
  const [state, save, saving] = useActionState(saveCarEntry.bind(null, collection, id, !record), {});
  const [deletion, remove, deleting] = useActionState(deleteCarEntry.bind(null, collection, id), {});
  const noun = isExpense ? "expense" : "transfer";
  const title = record ? `Edit ${noun}` : isExpense ? "Add expense" : "Record transfer";

  function updateDate(event: FormEvent<HTMLInputElement>) {
    setDate(event.currentTarget.value);
  }

  return (
    <main className="flex min-h-screen items-end justify-center bg-ink/55 px-0 sm:px-4">
      <div className="w-full max-w-[480px] rounded-t-sheet bg-ivory px-6 pb-7 pt-3 shadow-sheet">
        <div aria-hidden="true" className="mx-auto h-1 w-9 rounded-full bg-gray-line" />
        <header className="mb-4 mt-1 flex flex-wrap items-center justify-between gap-x-3">
          <h1 className="font-display text-[19px] font-medium text-ink">{title}</h1>
          <Link href="/car" className="inline-flex min-h-11 items-center text-sm font-medium text-ink-soft">← Car</Link>
        </header>
        <form action={save}>
          <TransactionAmount amount={amount} setAmount={setAmount} name="amount" />
          {isExpense && (
            <>
              <TransactionCategory categories={categories} value={category} onChange={setCategory} />
              <input type="hidden" name="category" value={category} />
              <TransactionSplit label="Car expense split" value={splitDaniel} onChange={setSplitDaniel} name="splitDaniel" step={1} />
            </>
          )}

          <TransactionPayer label={isExpense ? "Paid by" : "Sent by"} options={["daniel", "adel"]}
            value={member} onChange={setMember} />
          <input type="hidden" name="member" value={member} />
          {!isExpense && member && (
            <p className="mt-2 text-sm text-ink-soft">Recipient {HOUSEHOLD_MEMBER_LABELS[otherMember(member)]}</p>
          )}

          <label htmlFor="car-entry-date" className={fieldLabel}>{isExpense ? "Payment date" : "Transfer date"}</label>
          <TransactionDateInput id="car-entry-date" name="date" max={today} required value={date}
            onChange={updateDate} onInput={updateDate} />
          {isExpense && (
            <>
              <label htmlFor="car-expense-note" className={fieldLabel}>Note</label>
              <input id="car-expense-note" name="note" value={note} onChange={(event) => setNote(event.target.value)}
                placeholder="What was this for?"
                className="block min-h-11 w-full rounded-[12px] border-[0.5px] border-gray-line bg-card px-3.5 py-3 text-[13.5px] text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink" />
            </>
          )}
          <button type="submit" disabled={saving || deleting}
            className="mt-[22px] min-h-11 w-full rounded-[14px] bg-ink py-4 text-[14.5px] font-medium tracking-wide text-ivory disabled:opacity-60">
            {saving ? "Saving…" : record ? "Save changes" : `Save ${noun}`}
          </button>
          {state.error && <p role="alert" className="mt-2.5 text-center text-[12.5px] text-ink">{state.error}</p>}
        </form>

        {record && (
          <details className="mt-2.5 rounded-[14px] border-[0.5px] border-gray-line">
            <summary className="flex min-h-11 cursor-pointer items-center justify-center text-[14.5px] font-medium text-[#8A402B]">Delete {noun}</summary>
            <form action={remove} className="space-y-3 px-4 pb-4">
              <p className="text-sm text-ink-soft">Deleting this {noun} will recalculate the car balance.</p>
              {deletion.error && <p role="alert" className="text-sm text-ink">{deletion.error}</p>}
              <button type="submit" disabled={deleting || saving} className="min-h-11 rounded-[12px] border border-ink px-4 text-sm font-semibold text-ink disabled:opacity-60">
                {deleting ? "Deleting…" : "Confirm deletion"}
              </button>
            </form>
          </details>
        )}
      </div>
    </main>
  );
}
