"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { CAR_CATEGORIES, CAR_TABLES, isCarEntryId, carToday, type CarCollection } from "../../lib/car";
import { createClient } from "../../lib/supabase/server";

type FormState = { error?: string };

function finish(): never {
  revalidatePath("/");
  revalidatePath("/car");
  redirect("/car");
}

export async function saveCarEntry(
  collection: CarCollection, id: string, isNew: boolean, _state: FormState, form: FormData,
): Promise<FormState> {
  if ((collection !== "expenses" && collection !== "transfers") || !isCarEntryId(id)) {
    return { error: "Invalid car record." };
  }

  const digits = String(form.get("amount") ?? "");
  if (!/^\d{1,12}$/.test(digits) || Number(digits) === 0) {
    return { error: "Enter an amount greater than Rp 0 in whole rupiah." };
  }
  const date = String(form.get("date") ?? "");
  const parsedDate = new Date(date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== date || date < "0001-01-01" || date > carToday()) {
    return { error: "Enter a valid payment date up to today." };
  }
  const member = form.get("member");
  if (member !== "daniel" && member !== "adel") return { error: "Choose who paid." };

  const supabase = await createClient();
  const { data: session } = await supabase.auth.getClaims();
  if (!session?.claims.sub) return { error: "Sign in again to save this record." };

  const table = supabase.from(CAR_TABLES[collection]);
  let fields: Record<string, string | number | null> = { date, amount: Number(digits), from_member: member };
  if (collection === "expenses") {
    const category = String(form.get("category") ?? "");
    if (!Object.hasOwn(CAR_CATEGORIES, category)) return { error: "Choose an expense category." };
    const split = String(form.get("splitDaniel") ?? "");
    if (!/^\d{1,3}$/.test(split) || Number(split) > 100) return { error: "Enter Daniel’s split from 0 to 100%." };
    const note = String(form.get("note") ?? "").trim();
    fields = { date, amount: Number(digits), category, paid_by: member, split_daniel: Number(split), note: note || null };
  }

  const { error } = isNew
    ? await table.upsert({ ...fields, id }, { onConflict: "id", ignoreDuplicates: true })
    : await table.update(fields).eq("id", id).select("id").single();
  if (error) return { error: "Could not save this record. Try again." };
  return finish();
}

export async function deleteCarEntry(collection: CarCollection, id: string): Promise<FormState> {
  if ((collection !== "expenses" && collection !== "transfers") || !isCarEntryId(id)) {
    return { error: "Invalid car record." };
  }

  const supabase = await createClient();
  const { data: session } = await supabase.auth.getClaims();
  if (!session?.claims.sub) return { error: "Sign in again to delete this record." };

  const { error } = await supabase.from(CAR_TABLES[collection]).delete().eq("id", id).select("id").single();
  if (error) return { error: "Could not delete this record. Try again." };
  return finish();
}
