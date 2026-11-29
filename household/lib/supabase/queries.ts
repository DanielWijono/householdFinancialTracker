import type { SupabaseClient } from "@supabase/supabase-js";
import type { Category } from "../categories";
import type { Budget, Goal, HouseholdMember, JointContribution, Transaction, TransactionWithRequester } from "../mock-data";

const TRANSACTION_COLUMNS = "id, category_id, amount, paid_by, split_daniel, split_adel, note, date, reimbursed, reimbursed_date, created_by, creator:household_users(name), reimbursement_requester";

// PostgREST may embed the creator relationship as an object or a one-row array.
function householdMemberName(member: unknown): HouseholdMember | null {
  const row = Array.isArray(member) ? member[0] : member;
  const name = (row as { name?: string } | null | undefined)?.name;
  return name === "daniel" || name === "adel" ? name : null;
}

export async function getCurrentHouseholdMember(supabase: SupabaseClient): Promise<HouseholdMember | null> {
  const { data: session } = await supabase.auth.getClaims();
  if (!session?.claims.sub) return null;

  const { data } = await supabase
    .from("household_users")
    .select("name")
    .eq("id", session.claims.sub)
    .maybeSingle();
  return householdMemberName(data);
}

function monthRange(monthStart: Date) {
  const start = new Date(Date.UTC(monthStart.getFullYear(), monthStart.getMonth(), 1));
  const end = new Date(Date.UTC(monthStart.getFullYear(), monthStart.getMonth() + 1, 1));
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}

export async function getCategories(supabase: SupabaseClient): Promise<Category[]> {
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, icon, default_split_daniel, default_split_adel, is_personal")
    .order("created_at");
  if (error) throw error;

  return data.map((c) => ({
    id: c.id,
    name: c.name,
    icon: c.icon,
    defaultSplitDaniel: c.default_split_daniel,
    defaultSplitAdel: c.default_split_adel,
    isPersonal: c.is_personal,
  }));
}

export async function getTransactionsForMonth(
  supabase: SupabaseClient,
  monthStart: Date,
): Promise<TransactionWithRequester[]> {
  const { start, end } = monthRange(monthStart);
  const { data, error } = await supabase
    .from("transactions")
    .select(TRANSACTION_COLUMNS)
    .gte("date", start)
    .lt("date", end)
    .order("date", { ascending: false });
  if (error) throw error;

  return data.map((t) => ({
    id: t.id,
    categoryId: t.category_id,
    amount: Number(t.amount),
    paidBy: t.paid_by,
    splitDaniel: t.split_daniel,
    splitAdel: t.split_adel,
    note: t.note ?? "",
    date: t.date,
    reimbursed: t.reimbursed ?? false,
    reimbursedDate: t.reimbursed_date ?? null,
    createdBy: householdMemberName(t.creator),
    reimbursementRequester: t.reimbursement_requester ?? null,
  }));
}

// Keep reading until empty: a server may cap responses below our page size.
export async function getAwaitingReimbursements(supabase: SupabaseClient): Promise<TransactionWithRequester[]> {
  const transactions: TransactionWithRequester[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from("transactions")
      .select(TRANSACTION_COLUMNS)
      .eq("paid_by", "joint")
      .eq("reimbursed", false)
      .order("date", { ascending: true })
      .order("id", { ascending: true })
      .range(transactions.length, transactions.length + 499);
    if (error) throw error;
    transactions.push(...data.map((t) => ({
      id: t.id, categoryId: t.category_id, amount: Number(t.amount),
      paidBy: t.paid_by, splitDaniel: t.split_daniel, splitAdel: t.split_adel,
      note: t.note ?? "", date: t.date, reimbursed: t.reimbursed,
      reimbursedDate: t.reimbursed_date ?? null, createdBy: householdMemberName(t.creator),
      reimbursementRequester: t.reimbursement_requester ?? null,
    })));
    // Stop only on an empty page: the server's max_rows may cap pages below
    // 500, so a short page doesn't prove we've reached the end.
    if (!data.length) return transactions;
  }
}

export async function getTransactionById(
  supabase: SupabaseClient,
  id: string,
): Promise<TransactionWithRequester | null> {
  const { data, error } = await supabase
    .from("transactions")
    .select(TRANSACTION_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  return {
    id: data.id,
    categoryId: data.category_id,
    amount: Number(data.amount),
    paidBy: data.paid_by,
    splitDaniel: data.split_daniel,
    splitAdel: data.split_adel,
    note: data.note ?? "",
    date: data.date,
    reimbursed: data.reimbursed ?? false,
    reimbursedDate: data.reimbursed_date ?? null,
    createdBy: householdMemberName(data.creator),
    reimbursementRequester: data.reimbursement_requester ?? null,
  };
}

export async function getBudgetsForMonth(
  supabase: SupabaseClient,
  monthStart: Date,
): Promise<Budget[]> {
  const { start } = monthRange(monthStart);
  const { data, error } = await supabase
    .from("budgets")
    .select("category_id, amount_limit")
    .eq("month", start);
  if (error) throw error;

  return data.map((b) => ({
    categoryId: b.category_id,
    monthLimit: Number(b.amount_limit),
  }));
}

export async function getGoals(supabase: SupabaseClient): Promise<Goal[]> {
  const { data, error } = await supabase
    .from("goals")
    .select("id, name, target_amount, current_amount, target_date")
    .order("created_at");
  if (error) throw error;

  return data.map((g) => ({
    id: g.id,
    name: g.name,
    targetAmount: Number(g.target_amount),
    currentAmount: Number(g.current_amount),
    targetDate: g.target_date,
  }));
}

export async function getDashboardData(
  supabase: SupabaseClient,
  monthStart: Date,
): Promise<{
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  goals: Goal[];
}> {
  const { start } = monthRange(monthStart);
  const { data, error } = await supabase.rpc("get_dashboard_data", { p_month: start });
  if (error) throw error;

  const result = data as {
    categories: Category[];
    transactions: Transaction[];
    budgets: Budget[];
    goals: Goal[];
  };

  return {
    categories: result.categories ?? [],
    transactions: (result.transactions ?? []).map((t) => ({
      ...t,
      note: t.note ?? "",
      reimbursed: t.reimbursed ?? false,
      reimbursedDate: t.reimbursedDate ?? null,
      createdBy: t.createdBy ?? null,
    })),
    budgets: result.budgets ?? [],
    goals: result.goals ?? [],
  };
}

export async function getJointContributionsForMonth(
  supabase: SupabaseClient,
  monthStart: Date,
): Promise<JointContribution[]> {
  const { start, end } = monthRange(monthStart);
  const { data, error } = await supabase
    .from("joint_contributions")
    .select("id, contributor, amount, note, date")
    .gte("date", start)
    .lt("date", end)
    .order("date", { ascending: false });
  if (error) throw error;

  return data.map((c) => ({
    id: c.id,
    contributor: c.contributor,
    amount: Number(c.amount),
    note: c.note ?? "",
    date: c.date,
  }));
}
