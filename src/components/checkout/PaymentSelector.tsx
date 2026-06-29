"use client";

import { Check, CreditCard, Coins } from "lucide-react";
import { cn } from "@/lib/cn";
import { PAYMENT_METHODS, type PaymentMethodId } from "@/lib/payments";
import { StatusBadge } from "@/components/shared";

interface PaymentSelectorProps {
  readonly selected: PaymentMethodId;
  readonly onSelect: (method: PaymentMethodId) => void;
  readonly className?: string;
}

const ICONS: Record<PaymentMethodId, typeof CreditCard> = {
  stripe: CreditCard,
  nowpayments: Coins,
};

export function PaymentSelector({ selected, onSelect, className }: PaymentSelectorProps) {
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <h3 className="text-sm font-semibold text-[rgb(var(--fg-primary))]">
        Payment Method
      </h3>

      <div className="grid gap-3 sm:grid-cols-2">
        {PAYMENT_METHODS.map((method) => {
          const Icon = ICONS[method.id];
          const isSelected = selected === method.id;

          return (
            <button
              key={method.id}
              type="button"
              onClick={() => onSelect(method.id)}
              aria-pressed={isSelected}
              className={cn(
                "surface relative flex flex-col gap-2 p-4 text-left transition-all",
                isSelected
                  ? "is-selected"
                  : "opacity-80 hover:opacity-100",
              )}
              style={
                isSelected
                  ? {
                      borderColor: "var(--purple-soft)",
                      boxShadow:
                        "0 0 0 2px var(--purple-soft), 0 12px 40px color-mix(in srgb, var(--purple) 35%, transparent), inset 0 0 0 1px color-mix(in srgb, var(--purple-soft) 25%, transparent)",
                      background:
                        "linear-gradient(135deg, color-mix(in srgb, var(--purple) 10%, transparent), color-mix(in srgb, var(--pink) 8%, transparent)), var(--glass-paper-strong)",
                    }
                  : undefined
              }
            >
              {isSelected && (
                <span
                  aria-hidden
                  className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full"
                  style={{
                    background:
                      "linear-gradient(135deg, var(--purple), var(--purple-soft))",
                    boxShadow:
                      "0 4px 12px color-mix(in srgb, var(--purple) 50%, transparent)",
                  }}
                >
                  <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />
                </span>
              )}

              <div className="flex items-center justify-between pr-8">
                <div className="flex items-center gap-2">
                  <Icon
                    className="h-4 w-4"
                    style={{
                      color: isSelected ? "var(--purple-soft)" : "var(--glass-ink-2)",
                    }}
                  />
                  <span className="text-sm font-medium text-[rgb(var(--fg-primary))]">
                    {method.name}
                  </span>
                </div>
                <StatusBadge label={method.mode} variant="info" />
              </div>

              <p className="text-xs text-[rgb(var(--fg-muted))]">
                {method.subtitle}
              </p>

              <div className="flex flex-wrap gap-1">
                {method.options.map((opt) => (
                  <span key={opt} className="chip text-2xs">
                    {opt}
                  </span>
                ))}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
