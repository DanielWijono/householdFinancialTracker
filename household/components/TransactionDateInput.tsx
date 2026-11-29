import type { ComponentPropsWithoutRef } from "react";

export default function TransactionDateInput({ className = "", ...props }: Omit<ComponentPropsWithoutRef<"input">, "type">) {
  return (
    <input
      {...props}
      type="date"
      className={`mx-0 block box-border min-h-11 w-full min-w-0 max-w-full rounded-[12px] border-[0.5px] border-gray-line bg-card px-3.5 py-3 text-[13.5px] text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink max-sm:appearance-none max-sm:[&::-webkit-date-and-time-value]:text-start ${className}`}
    />
  );
}
