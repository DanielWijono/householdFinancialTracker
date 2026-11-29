import type { SupabaseClient } from "@supabase/supabase-js";
import { CAR_TABLES, type CarCollection, type CarLedger } from "../car";

export async function getCarLedger(supabase: SupabaseClient): Promise<CarLedger | null> {
  const { data, error } = await supabase.rpc("get_car_ledger");
  if (error?.code === "PGRST202" || error?.code === "42883") return null;
  if (error) throw error;
  return data as CarLedger;
}

export async function getCarEntry<K extends CarCollection>(
  supabase: SupabaseClient,
  collection: K,
  id: string,
): Promise<CarLedger[K][number] | null> {
  const { data, error } = await supabase.from(CAR_TABLES[collection]).select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data as CarLedger[K][number] | null;
}
