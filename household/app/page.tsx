import Link from "next/link";
import { carBalanceLabel, summarizeCarLedger } from "../lib/car";
import type { Category } from "../lib/categories";
import type { Budget, Goal, HouseholdMember, Transaction } from "../lib/mock-data";
import {
  computeMemberSpending,
  computeSettlement,
  computeSettlementByCategory,
  formatIDR,
  type CategorySettlement,
  type MemberSpending,
} from "../lib/settlement";
import { createClient } from "../lib/supabase/server";
import { getCarLedger } from "../lib/supabase/car";
import { getDashboardData } from "../lib/supabase/queries";
import ReimbursementShortcut from "../components/ReimbursementShortcut";
import { getAwaitingReimbursements } from "../lib/supabase/queries";
import SignOutButton from "./SignOutButton";

const PERSON_LABEL = { daniel: "Daniel", adel: "Adel", joint: "Joint Account" } as const;

function shortDate(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { day: "numeric", month: "short" });
}

function monthLabel(date: Date) {
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

function dayLabel(iso: string, today: Date) {
  const [y, m, day] = iso.split("-").map(Number);
  const d = new Date(y, m - 1, day);
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const diffDays = Math.round((todayMidnight.getTime() - d.getTime()) / 86_400_000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function parseMonthParam(month: string | undefined): Date {
  if (month) {
    const match = /^(\d{4})-(\d{2})$/.exec(month);
    if (match) {
      const year = Number(match[1]);
      const monthIndex = Number(match[2]) - 1;
      if (monthIndex >= 0 && monthIndex <= 11) return new Date(year, monthIndex, 1);
    }
  }
  return new Date();
}

function monthParam(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function addMonths(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const { month } = await searchParams;
  const monthDate = parseMonthParam(month);
  const today = new Date();
  const isCurrentMonth =
    monthDate.getFullYear() === today.getFullYear() && monthDate.getMonth() === today.getMonth();
  const supabase = await createClient();
  const [{ categories, transactions, budgets, goals }, awaiting, carLedger] = await Promise.all([
    getDashboardData(supabase, monthDate), getAwaitingReimbursements(supabase), getCarLedger(supabase).catch(() => null),
  ]);
  const car = carLedger && summarizeCarLedger(carLedger);

  function categoryOf(id: string) {
    return categories.find((c) => c.id === id)!;
  }

  const totalSpent = transactions.reduce((sum, t) => sum + t.amount, 0);
  const totalJoint = transactions
    .filter((t) => t.paidBy === "joint")
    .reduce((sum, t) => sum + t.amount, 0);
  const totalBudget = budgets.reduce((sum, b) => sum + b.monthLimit, 0);
  const pctOfBudget = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;
  const settlement = computeSettlement(transactions);
  const settlementByCategory = computeSettlementByCategory(transactions);

  const groupedTxns = groupByDay(transactions, today);

  return (
    <div className="mx-auto min-h-screen w-full max-w-[480px] bg-ivory pb-24">
      <header className="px-6 pb-6 pt-8">
        <div className="mb-1.5 flex items-center justify-between text-[13px] font-medium uppercase tracking-wider text-gray">
          <div className="flex items-center gap-2.5 normal-case tracking-normal">
            <Link
              href={`/?month=${monthParam(addMonths(monthDate, -1))}`}
              aria-label="Previous month"
              className="flex h-6 w-6 items-center justify-center rounded-full border-[0.5px] border-gray-line text-ink-soft"
            >
              ‹
            </Link>
            <span className="uppercase tracking-wider">{monthLabel(monthDate)}</span>
            {isCurrentMonth ? (
              <span className="flex h-6 w-6 items-center justify-center rounded-full text-gray-line">
                ›
              </span>
            ) : (
              <Link
                href={`/?month=${monthParam(addMonths(monthDate, 1))}`}
                aria-label="Next month"
                className="flex h-6 w-6 items-center justify-center rounded-full border-[0.5px] border-gray-line text-ink-soft"
              >
                ›
              </Link>
            )}
          </div>
          <SignOutButton />
        </div>
        <div className="mb-1 font-display text-[22px] font-medium text-ink">Total spent</div>
        <div className="font-mono text-[42px] font-semibold tracking-tight text-ink">
          {formatIDR(totalSpent)}
        </div>
        <div className="mt-1.5 font-mono text-[13px] text-gray">
          of {formatIDR(totalBudget)} budgeted · {pctOfBudget}%
        </div>
        {totalJoint > 0 && (
          <div className="mt-1 font-mono text-[12px] text-gold">
            {formatIDR(totalJoint)} paid from joint account
          </div>
        )}
      </header>

      {(["daniel", "adel"] as const).map((member) => (
        <MemberShareCard
          key={`${monthParam(monthDate)}-${member}`}
          member={member}
          spending={computeMemberSpending(transactions, member)}
          categoryOf={categoryOf}
        />
      ))}

      <Link href="/car" prefetch={false} className="mx-5 mb-5 grid grid-cols-[minmax(0,1fr)_0.75rem] items-start gap-x-3 rounded-card border-[0.5px] border-gray-line bg-card px-5 py-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
        <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink">Car</p>
            <p className="mt-1 text-xs text-ink-soft">{car ? "Paid to date" : "Car records unavailable"}</p>
          </div>
          {car && (
            <p className="ml-auto max-w-full break-words text-right font-mono text-base font-semibold text-ink min-[360px]:text-lg">
              {formatIDR(car.totalPaid)}
            </p>
          )}
        </div>
        <span aria-hidden="true" className="text-center leading-7 text-ink-soft">›</span>
        {car && (
          <>
            <span aria-hidden="true" className="col-span-2 mt-3 border-t border-gray-line" />
            <div className="mt-2.5 flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs text-ink-soft">
              <span>{carBalanceLabel(car.owedBy)}</span>
              <span className="ml-auto max-w-full break-words text-right font-mono font-medium">{formatIDR(car.balance)}</span>
            </div>
          </>
        )}
      </Link>

      <ReimbursementShortcut transactions={awaiting} />

      <SettlementCard
        owedBy={settlement.owedBy}
        amount={settlement.amount}
        byCategory={settlementByCategory}
        categoryOf={categoryOf}
      />

      <JointAccountSpendingCard amount={totalJoint} />

      <section className="px-5 pt-2">
        <div className="mb-3 mt-5 flex items-center justify-between font-display text-[17px] font-medium text-ink">
          Budgets
          <Link href="/budgets" className="font-body text-xs font-medium text-gray">
            View all
          </Link>
        </div>
        <div className="rounded-card border-[0.5px] border-gray-line bg-card px-[18px] py-1.5">
          {budgets.map((b) => (
            <BudgetRow
              key={b.categoryId}
              budget={b}
              category={categoryOf(b.categoryId)}
              spent={transactions
                .filter((t) => t.categoryId === b.categoryId)
                .reduce((sum, t) => sum + t.amount, 0)}
            />
          ))}
        </div>
      </section>

      <section className="px-5 pt-2">
        <div className="mb-3 mt-5 flex items-center justify-between font-display text-[17px] font-medium text-ink">
          Goals
          <Link href="/goals" className="font-body text-xs font-medium text-gray">
            View all
          </Link>
        </div>
        <div className="flex gap-3 overflow-x-auto pb-1">
          {goals.map((g) => (
            <GoalCard key={g.id} goal={g} />
          ))}
          <Link
            href="/goals/new"
            className="flex w-[150px] shrink-0 flex-col items-center justify-center gap-1.5 rounded-card border-[0.5px] border-dashed border-gray-line bg-card p-4 text-[12.5px] font-medium text-gray"
          >
            + New goal
          </Link>
        </div>
      </section>

      <section className="px-5 pt-2">
        <div className="mb-3 mt-5 flex items-center justify-between font-display text-[17px] font-medium text-ink">
          Recent transactions
          <Link
            href={`/transactions?month=${monthParam(monthDate)}`}
            className="font-body text-xs font-medium text-gray"
          >
            View all
          </Link>
        </div>
        <div className="rounded-card border-[0.5px] border-gray-line bg-card px-[18px] py-1">
          {groupedTxns.map(([day, txns]) => (
            <div key={day}>
              <div className="px-0 pb-1.5 pt-3.5 text-[11px] font-semibold uppercase tracking-wider text-gray">
                {day}
              </div>
              {txns.map((t) => (
                <TxnRow key={t.id} txn={t} category={categoryOf(t.categoryId)} />
              ))}
            </div>
          ))}
        </div>
      </section>

      <Link
        href="/add"
        className="fixed bottom-[calc(1.75rem+env(safe-area-inset-bottom))] left-1/2 w-[min(432px,calc(100%-48px))] -translate-x-1/2 rounded-card bg-ink px-4 py-4 text-center text-[14px] font-medium tracking-wide text-ivory shadow-fab"
      >
        + Add transaction
      </Link>
    </div>
  );
}

function MemberShareCard({ member, spending, categoryOf }: {
  member: HouseholdMember;
  spending: MemberSpending;
  categoryOf: (id: string) => Category;
}) {
  const cardClass = "mx-5 mb-5 rounded-card border-[0.5px] border-gray-line bg-card";
  const name = PERSON_LABEL[member];
  const amountColor = member === "daniel" ? "text-daniel" : "text-[#88465C]";
  const heading = (
    <>
      <span className="text-sm font-medium text-ink">{name}’s share</span>
      <span className={`ml-auto max-w-full break-words text-right font-mono text-base font-semibold min-[360px]:text-lg ${amountColor}`}>
        {formatIDR(spending.total)}
      </span>
    </>
  );

  if (spending.byCategory.length === 0) {
    return (
      <div className={`${cardClass} px-5 py-4`}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">{heading}</div>
        <p className="mt-1 text-xs text-ink-soft">No spending for {name} this month</p>
      </div>
    );
  }

  return (
    <details className={`group ${cardClass}`}>
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-card px-5 py-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          {heading}
        </span>
        <span aria-hidden="true" className="w-3 shrink-0 text-center text-ink-soft group-open:rotate-180">▾</span>
      </summary>
      <div className="mx-5 border-t border-gray-line pb-3 pt-3">
        <p className="mb-1 text-xs text-ink-soft">Based on splits for payments by Daniel or Adel.</p>
        <dl aria-label="Spending by category" className="divide-y divide-gray-line">
          {spending.byCategory.map(({ categoryId, amount }) => (
            <div key={categoryId} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2 text-sm">
              <dt className="min-w-0 break-words text-ink">{categoryOf(categoryId).name}</dt>
              <dd className="max-w-full break-words text-right font-mono text-ink">{formatIDR(amount)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </details>
  );
}

function SettlementCard({
  owedBy,
  amount,
  byCategory,
  categoryOf,
}: {
  owedBy: "daniel" | "adel" | null;
  amount: number;
  byCategory: CategorySettlement[];
  categoryOf: (id: string) => Category;
}) {
  if (!owedBy) {
    return (
      <div className="mx-5 mb-5 flex items-center justify-between rounded-card border-[0.5px] border-gray-line bg-card px-5 py-4.5">
        <span className="text-sm text-ink-soft">All settled up this month</span>
      </div>
    );
  }

  const owedTo = owedBy === "daniel" ? "Adel" : "Daniel";

  return (
    <details className="group mx-5 mb-5 rounded-card border-[0.5px] border-[#D9AF95] bg-terracotta-bg px-5 py-4.5">
      <summary className="flex cursor-pointer list-none items-center justify-between [&::-webkit-details-marker]:hidden">
        <div className="flex items-center gap-3">
          <div className="flex">
            <span className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-daniel text-[10px] font-semibold text-white">
              D
            </span>
            <span className="-ml-1.5 flex h-[22px] w-[22px] items-center justify-center rounded-full border-2 border-terracotta-bg bg-adel text-[10px] font-semibold text-white">
              A
            </span>
          </div>
          <div className="text-sm leading-snug text-[#5A2E19]">
            {PERSON_LABEL[owedBy]} owes
            <br />
            <b className="font-semibold">{owedTo}</b> this month
          </div>
        </div>
        <div className="font-mono text-lg font-semibold text-[#5A2E19]">{formatIDR(amount)}</div>
      </summary>
      <div className="mt-3.5 border-t-[0.5px] border-[#D9AF95] pt-3">
        {byCategory.map((c) => {
          const category = categoryOf(c.categoryId);
          const owedToLabel = c.owedBy === "daniel" ? "Adel" : "Daniel";
          return (
            <details key={c.categoryId} className="group/cat">
              <summary className="flex cursor-pointer list-none items-center justify-between py-1 text-[12.5px] text-[#5A2E19] [&::-webkit-details-marker]:hidden">
                <span>
                  <span className="mr-1 inline-block text-[10px] text-[#8A5A3D] transition-transform group-open/cat:rotate-90">
                    ▸
                  </span>
                  {category.icon} {category.name}
                  <span className="text-[#8A5A3D]"> · {PERSON_LABEL[c.owedBy]} owes {owedToLabel}</span>
                </span>
                <span className="font-mono">{formatIDR(c.amount)}</span>
              </summary>
              <ul className="mb-1.5 ml-3.5 border-l-[0.5px] border-[#D9AF95] pl-2.5">
                {c.items.map(({ txn, net }) => (
                  <li key={txn.id}>
                    <Link
                      href={`/transactions/edit/${txn.id}`}
                      className="flex items-start justify-between gap-3 py-1.5 text-[12px] text-[#5A2E19]"
                    >
                      <span className="min-w-0">
                        <span className="block break-words">
                          {shortDate(txn.date)} · {txn.note || category.name}
                        </span>
                        <span className="block text-[11px] text-[#8A5A3D]">
                          {formatIDR(txn.amount)} · {PERSON_LABEL[txn.paidBy]} paid · {txn.splitDaniel}/
                          {txn.splitAdel}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 font-mono ${net > 0 ? "text-daniel" : "text-adel"}`}
                        title={net > 0 ? "Adel owes Daniel" : "Daniel owes Adel"}
                      >
                        {net > 0 ? "D +" : "A +"}
                        {formatIDR(Math.abs(net)).replace("Rp ", "")}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
        <div className="mt-2 text-[10.5px] text-[#8A5A3D]">
          <span className="text-daniel">D +</span> Adel owes Daniel · <span className="text-adel">A +</span> Daniel
          owes Adel
        </div>
      </div>
    </details>
  );
}

function JointAccountSpendingCard({ amount }: { amount: number }) {
  return (
    <Link
      href="/joint-spending"
      className="mx-5 mb-5 flex items-center justify-between rounded-card border-[0.5px] border-gray-line bg-gold-bg px-5 py-4.5"
    >
      <span className="text-sm font-medium text-ink">Joint account spending</span>
      <span className="font-mono text-lg font-semibold text-ink">{formatIDR(amount)}</span>
    </Link>
  );
}

function BudgetRow({
  budget,
  category,
  spent,
}: {
  budget: Budget;
  category: Category;
  spent: number;
}) {
  const pct = Math.min(100, Math.round((spent / budget.monthLimit) * 100));
  const over = spent > budget.monthLimit;
  const chipBg = category.isPersonal ? "bg-daniel-bg" : "bg-gold-bg";
  const chipColor = category.isPersonal ? "text-daniel" : "text-gold-text";

  return (
    <div className="border-b-[0.5px] border-gray-line py-3.5 last:border-b-0">
      <div className="mb-2 flex items-baseline justify-between">
        <div className="flex items-center gap-2 text-sm font-medium">
          <span className="flex h-[26px] w-[26px] items-center justify-center rounded-[8px] bg-daniel-bg text-[13px]">
            {category.icon}
          </span>
          {category.name}
          {category.isPersonal ? (
            <span className={`ml-1.5 rounded-[5px] ${chipBg} px-1.5 py-0.5 font-mono text-[10px] font-medium ${chipColor}`}>
              {category.defaultSplitDaniel}/{category.defaultSplitAdel}
            </span>
          ) : (
            <span className="ml-1.5 rounded-[5px] bg-teal-bg px-1.5 py-0.5 font-mono text-[10px] font-medium text-daniel">
              {category.defaultSplitDaniel}/{category.defaultSplitAdel}
            </span>
          )}
        </div>
        <div className="font-mono text-[13px] text-ink-soft">
          {new Intl.NumberFormat("id-ID").format(spent)}{" "}
          <span className="text-gray">/ {new Intl.NumberFormat("id-ID").format(budget.monthLimit)}</span>
        </div>
      </div>
      <div className="h-[5px] overflow-hidden rounded-full bg-gray-line">
        <div
          className={`h-full rounded-full ${over ? "bg-terracotta" : "bg-gold"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function GoalCard({ goal }: { goal: Goal }) {
  const pct = Math.min(1, goal.currentAmount / goal.targetAmount);
  const r = 22;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - pct);
  const dateLabel = goal.targetDate
    ? new Date(goal.targetDate).toLocaleDateString("en-US", { month: "short", year: "numeric" })
    : "no date";

  return (
    <Link
      href={`/goals/${goal.id}/contribute`}
      className="block w-[150px] shrink-0 rounded-card border-[0.5px] border-gray-line bg-card p-4"
    >
      <svg className="mb-2.5 h-[52px] w-[52px]" viewBox="0 0 52 52">
        <circle cx="26" cy="26" r={r} fill="none" stroke="#E2DDCF" strokeWidth="5" />
        <circle
          cx="26"
          cy="26"
          r={r}
          fill="none"
          stroke="#C9A227"
          strokeWidth="5"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 26 26)"
        />
      </svg>
      <div className="mb-1 text-[13px] font-medium text-ink">{goal.name}</div>
      <div className="font-mono text-xs text-gray">
        {formatCompact(goal.currentAmount)} / {formatCompact(goal.targetAmount)}
      </div>
      <div className="mt-1.5 font-mono text-[11px] font-medium text-gold">~{dateLabel}</div>
    </Link>
  );
}

function TxnRow({ txn, category }: { txn: Transaction; category: Category }) {
  return (
    <Link
      href={`/transactions/edit/${txn.id}`}
      className="flex items-start gap-3 border-b-[0.5px] border-gray-line py-[11px] last:border-b-0"
    >
      <div className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] bg-daniel-bg text-[15px]">
        {category.icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="break-words text-[13.5px] font-medium text-ink">{txn.note}</div>
        <div className="mt-0.5 truncate text-[11.5px] text-gray">
          Paid by {PERSON_LABEL[txn.paidBy]}
          {category.isPersonal ? " · Personal" : ""}
        </div>
        {(txn.paidBy === "joint" || txn.createdBy) && (
          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1">
            {txn.paidBy === "joint" &&
              (txn.reimbursed ? (
                <span className="rounded-full bg-gold-bg px-2 py-0.5 text-[10.5px] font-medium text-gold-text">
                  ✓ Reimbursed
                </span>
              ) : (
                <span className="rounded-full bg-terracotta-bg px-2 py-0.5 text-[10.5px] font-medium text-terracotta">
                  Awaiting reimbursement
                </span>
              ))}
            {txn.createdBy && (
              <span className="text-[11px] text-gray">by {PERSON_LABEL[txn.createdBy]}</span>
            )}
          </div>
        )}
      </div>
      <div className="shrink-0 text-right">
        <div className="font-mono text-sm font-medium text-ink">{formatIDR(txn.amount)}</div>
        <div className="mt-1 flex justify-end gap-1">
          {txn.splitDaniel > 0 && <span className="h-1.5 w-1.5 rounded-full bg-daniel" />}
          {txn.splitAdel > 0 && <span className="h-1.5 w-1.5 rounded-full bg-adel" />}
        </div>
      </div>
    </Link>
  );
}

function groupByDay(txns: Transaction[], today: Date) {
  const groups = new Map<string, Transaction[]>();
  for (const t of txns) {
    const label = dayLabel(t.date, today);
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label)!.push(t);
  }
  return Array.from(groups.entries());
}

function formatCompact(amount: number) {
  if (amount >= 1_000_000) return `${Math.round(amount / 1_000_000)}jt`;
  return new Intl.NumberFormat("id-ID").format(amount);
}
