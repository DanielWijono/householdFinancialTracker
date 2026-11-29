import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { carToday, isCarEntryId } from "../../../../lib/car";
import { getCarEntry } from "../../../../lib/supabase/car";
import { createClient } from "../../../../lib/supabase/server";
import CarEntryForm from "./CarEntryForm";

export default async function CarEntryPage({ params }: {
  params: Promise<{ collection: string; entry: string }>;
}) {
  const { collection, entry } = await params;
  if (collection !== "expenses" && collection !== "transfers") notFound();

  const supabase = await createClient();
  const today = carToday();
  if (entry === "new") return <CarEntryForm collection={collection} id={randomUUID()} today={today} />;
  if (!isCarEntryId(entry)) notFound();

  const record = await getCarEntry(supabase, collection, entry);
  if (!record) notFound();

  return <CarEntryForm key={entry} collection={collection} id={entry} today={today} record={record} />;
}
