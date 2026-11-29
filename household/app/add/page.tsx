import AddTransactionSheet from "./AddTransactionSheet";
import { createClient } from "../../lib/supabase/server";
import { getCategories, getCurrentHouseholdMember } from "../../lib/supabase/queries";

export default async function AddTransactionPage() {
  const supabase = await createClient();
  const [categories, currentMember] = await Promise.all([
    getCategories(supabase),
    getCurrentHouseholdMember(supabase),
  ]);
  return <AddTransactionSheet categories={categories} currentMember={currentMember} />;
}
