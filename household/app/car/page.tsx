import Link from "next/link";
import { CAR_CATEGORIES, carBalanceLabel, otherMember, summarizeCarLedger } from "../../lib/car";
import { HOUSEHOLD_MEMBER_LABELS } from "../../lib/reimbursement";
import { formatIDR } from "../../lib/settlement";
import { getCarLedger } from "../../lib/supabase/car";
import { createClient } from "../../lib/supabase/server";

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const rowsClass = "divide-y divide-gray-line rounded-card border border-gray-line bg-card";
const linkClass = "flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 rounded-card px-4 py-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

function EntryDate({ date }: { date: string }) {
  return <time dateTime={date}>{dateFormat.format(new Date(`${date}T00:00:00Z`))}</time>;
}

export default async function CarPage() {
  const supabase = await createClient();
  const ledger = await getCarLedger(supabase).catch(() => null);
  const summary = ledger && summarizeCarLedger(ledger);

  return (
    <main className="mx-auto min-h-screen w-full max-w-[480px] space-y-6 px-5 pb-12 pt-6">
      <header>
        <Link href="/" className="inline-flex min-h-11 items-center text-sm font-medium text-ink-soft">← Dashboard</Link>
        <h1 className="mt-2 font-display text-2xl font-medium text-ink">Car</h1>
        {summary && (
          <div className="mt-4">
            <p className="text-sm text-ink-soft">Paid to date</p>
            <p className="mt-1 break-words font-mono text-4xl font-semibold tracking-tight text-ink">{formatIDR(summary.totalPaid)}</p>
          </div>
        )}
      </header>

      {!ledger || !summary ? (
        <p role="status" className="rounded-card border border-gray-line bg-card px-4 py-4 text-sm text-ink-soft">Car records are unavailable right now.</p>
      ) : (
        <>
          <section aria-labelledby="car-balance" className="rounded-card border border-gray-line bg-daniel-bg px-4 py-4">
            <h2 id="car-balance" className="mb-1 text-sm font-medium text-ink-soft">Car balance</h2>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-ink">
              <p className="font-semibold">{carBalanceLabel(summary.owedBy)}</p>
              <p className="break-words font-mono text-lg font-semibold">{formatIDR(summary.balance)}</p>
            </div>
          </section>

          <div className="grid grid-cols-2 gap-2.5 text-center text-sm font-semibold">
            <Link href="/car/expenses/new" prefetch={false} className="flex min-h-11 items-center justify-center rounded-[12px] bg-ink px-2.5 py-2 text-ivory">Add expense</Link>
            <Link href="/car/transfers/new" prefetch={false} className="flex min-h-11 items-center justify-center rounded-[12px] border border-ink-soft bg-card px-2.5 py-2 text-ink">Record transfer</Link>
          </div>

          {summary.byCategory.length > 0 && (
            <section aria-labelledby="car-categories">
              <h2 id="car-categories" className="mb-2.5 font-display text-lg font-medium text-ink">By category</h2>
              <dl className={`${rowsClass} px-4`}>
                {summary.byCategory.map(({ category, amount }) => (
                  <div key={category} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2.5 text-sm">
                    <dt>{CAR_CATEGORIES[category]}</dt>
                    <dd className="break-words font-mono">{formatIDR(amount)}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <section aria-labelledby="car-expenses">
            <h2 id="car-expenses" className="mb-2.5 font-display text-lg font-medium text-ink">Expenses</h2>
            {ledger.expenses.length ? (
              <ul className={rowsClass}>
                {ledger.expenses.map((expense) => (
                  <li key={expense.id}>
                    <Link href={`/car/expenses/${expense.id}`} prefetch={false} className={linkClass}>
                      <div className="min-w-0 flex-1 basis-36">
                        <p className="text-sm font-medium text-ink">{CAR_CATEGORIES[expense.category]}</p>
                        {expense.note && <p className="mt-0.5 break-words text-sm text-ink">{expense.note}</p>}
                        <p className="mt-1 text-xs text-ink-soft"><EntryDate date={expense.date} /> · Paid by {HOUSEHOLD_MEMBER_LABELS[expense.paid_by]}</p>
                        <p className="mt-0.5 text-xs text-ink-soft">Daniel {expense.split_daniel}% · Adel {100 - expense.split_daniel}%</p>
                      </div>
                      <span className="ml-auto max-w-full break-words text-right font-mono text-sm text-ink">{formatIDR(expense.amount)}</span>
                      <span aria-hidden="true" className="text-ink-soft">›</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className={`${rowsClass} px-4 py-4 text-sm text-ink-soft`}>No car expenses yet.</p>}
          </section>

          <section aria-labelledby="car-transfers">
            <h2 id="car-transfers" className="mb-2.5 font-display text-lg font-medium text-ink">Transfers</h2>
            {ledger.transfers.length ? (
              <ul className={rowsClass}>
                {ledger.transfers.map((transfer) => (
                  <li key={transfer.id}>
                    <Link href={`/car/transfers/${transfer.id}`} prefetch={false} className={linkClass}>
                      <div className="min-w-0 flex-1 basis-32">
                        <p className="text-sm font-medium text-ink">{HOUSEHOLD_MEMBER_LABELS[transfer.from_member]} to {HOUSEHOLD_MEMBER_LABELS[otherMember(transfer.from_member)]}</p>
                        <p className="mt-1 text-xs text-ink-soft"><EntryDate date={transfer.date} /></p>
                      </div>
                      <span className="ml-auto max-w-full break-words text-right font-mono text-sm text-ink">{formatIDR(transfer.amount)}</span>
                      <span aria-hidden="true" className="text-ink-soft">›</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className={`${rowsClass} px-4 py-4 text-sm text-ink-soft`}>No car transfers yet.</p>}
          </section>
        </>
      )}
    </main>
  );
}
