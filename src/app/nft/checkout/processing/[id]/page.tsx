"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { loadStripe } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { Loader2, Copy, Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { useNftOrder } from "@/hooks/useNftOrder";
import { useStripePayment } from "@/hooks/useStripePayment";
import { useNowPayments } from "@/hooks/useNowPayments";
import { AuthGate } from "@/components/wallet/AuthGate";
import { Field } from "@/components/shared";

const stripePromise = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
  ? loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)
  : null;

export default function ProcessingPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const {
    order,
    isMinting,
    isPolling,
    error,
    fetchOrder,
    triggerMint,
    triggerUpgrade,
    startPolling,
    stopPolling,
  } = useNftOrder();

  const orderId = params.id;
  const initialFetchDone = useRef(false);

  useEffect(() => {
    if (orderId && !initialFetchDone.current) {
      initialFetchDone.current = true;
      fetchOrder(orderId);
    }
  }, [orderId, fetchOrder]);

  useEffect(() => {
    if (order?.status === "paid" && orderId) {
      const storageKey = `mint_triggered_${orderId}`;
      if (sessionStorage.getItem(storageKey)) return;
      sessionStorage.setItem(storageKey, "1");
      const isUpgrade = order.upgradeFrom !== null;
      const trigger = isUpgrade ? triggerUpgrade : triggerMint;
      trigger(orderId).then(() => {
        startPolling(orderId);
      });
    }
  }, [order?.status, order?.upgradeFrom, orderId, triggerMint, triggerUpgrade, startPolling]);

  useEffect(() => {
    if (order?.status === "minted" && orderId) {
      router.replace(`/nft/checkout/success/${orderId}`);
    }
  }, [order?.status, orderId, router]);

  const isFailed = order?.status === "failed";
  const isRefunded = order?.status === "refunded";

  return (
    <AuthGate prompt="Connect your wallet to view order status.">
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-8 px-4 py-16 text-center">
        {isFailed || isRefunded ? (
          <FailedState
            status={order?.status ?? "failed"}
            onRetry={() => router.push("/nft")}
          />
        ) : !order ? (
          <LoadingState />
        ) : isMinting || order.status === "minting" ? (
          <MintingState order={order} />
        ) : order.payment === "stripe" ? (
          <StripeFlow
            orderId={orderId}
            order={order}
            isPolling={isPolling}
            pollingError={error}
            startPolling={startPolling}
            stopPolling={stopPolling}
          />
        ) : (
          <NowPaymentsFlow
            orderId={orderId}
            order={order}
            isPolling={isPolling}
            pollingError={error}
            startPolling={startPolling}
            stopPolling={stopPolling}
          />
        )}
      </div>
    </AuthGate>
  );
}

function LoadingState() {
  return (
    <>
      <Loader2 className="h-10 w-10 animate-spin text-[rgb(var(--nft-accent))]" />
      <p className="text-sm text-[rgb(var(--fg-secondary))]">
        Loading order details...
      </p>
    </>
  );
}

function MintingState({
  order,
}: {
  readonly order: NonNullable<ReturnType<typeof useNftOrder>["order"]>;
}) {
  const isUpgrade = order.upgradeFrom !== null;
  return (
    <>
      <Loader2 className="h-10 w-10 animate-spin text-[rgb(var(--nft-accent))]" />
      <div className="flex flex-col gap-2">
        <h1 className="text-xl font-semibold text-[rgb(var(--fg-primary))]">
          {isUpgrade ? "Upgrading your NFT..." : "Minting your NFT..."}
        </h1>
        <p className="text-sm text-[rgb(var(--fg-secondary))]">
          {isUpgrade
            ? "Your Elite NFT is being upgraded to Legend on-chain. This may take a moment."
            : "Your Genesis NFT is being minted on-chain. This may take a moment."}
        </p>
      </div>
      <div className="surface w-full max-w-sm p-5">
        <div className="flex flex-col gap-3">
          <Field label="Order" value={truncateId(order.id)} />
          <Field label="Tier" value={order.tier} />
          <Field label="Status" value="Minting" />
        </div>
      </div>
    </>
  );
}

interface PaymentFlowProps {
  readonly orderId: string;
  readonly order: NonNullable<ReturnType<typeof useNftOrder>["order"]>;
  readonly isPolling: boolean;
  readonly pollingError: string | null;
  readonly startPolling: (id: string) => void;
  readonly stopPolling: () => void;
}

function StripeFlow({
  orderId,
  order,
  isPolling,
  pollingError,
  startPolling,
  stopPolling,
}: PaymentFlowProps) {
  const { clientSecret, isLoading, error, fetchClientSecret } =
    useStripePayment();
  const fetchedRef = useRef(false);

  useEffect(() => {
    if (orderId && !fetchedRef.current && order.status === "pending") {
      fetchedRef.current = true;
      fetchClientSecret(orderId);
    }
  }, [orderId, order.status, fetchClientSecret]);

  useEffect(() => {
    if (
      order.status === "processing" ||
      order.status === "paid" ||
      order.status === "minting"
    ) {
      startPolling(orderId);
      return () => stopPolling();
    }
  }, [order.status, orderId, startPolling, stopPolling]);

  if (isLoading) {
    return (
      <>
        <Loader2 className="h-10 w-10 animate-spin text-[rgb(var(--nft-accent))]" />
        <p className="text-sm text-[rgb(var(--fg-secondary))]">
          Preparing payment...
        </p>
      </>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center gap-4">
        <p className="text-sm text-rose-400">{error}</p>
        <button
          type="button"
          onClick={() => {
            fetchedRef.current = false;
            fetchClientSecret(orderId);
          }}
          className="btn btn-primary"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!stripePromise) {
    return (
      <p className="text-sm text-rose-400">
        Stripe is not configured. Missing NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY.
      </p>
    );
  }

  if (order.status !== "pending" || !clientSecret) {
    return (
      <WaitingForConfirmation
        message="Waiting for payment confirmation from Stripe."
        order={order}
        pollingError={pollingError}
      />
    );
  }

  return (
    <Elements
      stripe={stripePromise}
      options={{ clientSecret, appearance: { theme: "night" } }}
    >
      <StripeCheckoutForm orderId={orderId} startPolling={startPolling} />
    </Elements>
  );
}

function StripeCheckoutForm({
  orderId,
  startPolling,
}: {
  readonly orderId: string;
  readonly startPolling: (id: string) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!stripe || !elements) return;

      setIsSubmitting(true);
      setPayError(null);

      const { error } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/nft/checkout/processing/${orderId}`,
        },
        redirect: "if_required",
      });

      if (error) {
        setPayError(error.message ?? "Payment failed");
        setIsSubmitting(false);
      } else {
        startPolling(orderId);
      }
    },
    [stripe, elements, orderId, startPolling],
  );

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-xl font-semibold text-[rgb(var(--fg-primary))]">
          Complete your payment
        </h1>
        <p className="text-sm text-[rgb(var(--fg-secondary))]">
          Enter your card details below.
        </p>
      </div>

      <div className="rounded-lg border border-[rgb(var(--border-subtle))] p-4">
        <PaymentElement />
      </div>

      {payError && <p className="text-xs text-rose-400">{payError}</p>}

      <button
        type="submit"
        disabled={!stripe || isSubmitting}
        className="btn btn-primary w-full"
      >
        {isSubmitting ? (
          <span className="inline-flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Processing...
          </span>
        ) : (
          "Pay now"
        )}
      </button>
    </form>
  );
}

function NowPaymentsFlow({
  orderId,
  order,
  isPolling,
  pollingError,
  startPolling,
  stopPolling,
}: PaymentFlowProps) {
  const {
    currencies,
    isCurrenciesLoading,
    payment,
    isCreating,
    error: npError,
    fetchCurrencies,
    createPayment,
  } = useNowPayments();

  const [selectedCurrency, setSelectedCurrency] = useState<string | null>(null);
  const currenciesFetched = useRef(false);
  const paymentAddress = payment?.payAddress ?? order.payAddress;
  const paymentAmount = payment?.payAmount ?? order.payAmount;
  const paymentCurrency = payment?.payCurrency ?? order.payCurrency;
  const paymentExpires = payment?.payExpiresAt ?? order.payExpiresAt;
  const hasPayment = !!paymentAddress;

  useEffect(() => {
    if (!currenciesFetched.current && order.status === "pending" && !hasPayment) {
      currenciesFetched.current = true;
      fetchCurrencies();
    }
  }, [order.status, hasPayment, fetchCurrencies]);

  useEffect(() => {
    if (hasPayment) {
      startPolling(orderId);
      return () => stopPolling();
    }
  }, [hasPayment, orderId, startPolling, stopPolling]);

  const handleCreatePayment = useCallback(async () => {
    if (!selectedCurrency) return;
    await createPayment(orderId, selectedCurrency);
  }, [orderId, selectedCurrency, createPayment]);

  if (hasPayment) {
    return (
      <>
        <Loader2 className="h-10 w-10 animate-spin text-[rgb(var(--nft-accent))]" />
        <div className="flex flex-col gap-2">
          <h1 className="text-xl font-semibold text-[rgb(var(--fg-primary))]">
            Awaiting crypto payment
          </h1>
          <p className="text-sm text-[rgb(var(--fg-secondary))]">
            Send the exact amount to the address below. The page updates
            automatically once confirmed.
          </p>
        </div>

        <div className="surface w-full max-w-sm p-5">
          <div className="flex flex-col gap-3">
            <Field label="Order" value={truncateId(order.id)} />
            <Field label="Status" value={formatStatus(order.status)} />
            <Field label="Tier" value={order.tier} />
            <div className="my-1 border-t border-[rgb(var(--border-subtle))]" />
            <Field
              label="Send to"
              value={<CopyableAddress address={paymentAddress} />}
            />
            {paymentAmount && paymentCurrency && (
              <Field
                label="Amount"
                value={`${paymentAmount} ${paymentCurrency.toUpperCase()}`}
              />
            )}
            {paymentExpires && <ExpiryCountdown expiresAt={paymentExpires} />}
          </div>
        </div>

        {(pollingError || npError) && (
          <p className="text-xs text-rose-400">
            {pollingError ?? npError}. Retrying...
          </p>
        )}
      </>
    );
  }

  return (
    <div className="flex w-full flex-col items-center gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-xl font-semibold text-[rgb(var(--fg-primary))]">
          Select crypto currency
        </h1>
        <p className="text-sm text-[rgb(var(--fg-secondary))]">
          Choose your preferred cryptocurrency to complete this payment.
        </p>
      </div>

      {isCurrenciesLoading ? (
        <Loader2 className="h-6 w-6 animate-spin text-[rgb(var(--fg-muted))]" />
      ) : (
        <>
          <div className="relative w-full max-w-sm">
            <select
              value={selectedCurrency ?? ""}
              onChange={(e) => setSelectedCurrency(e.target.value || null)}
              className="w-full appearance-none rounded-lg border border-[rgb(var(--border-subtle))] bg-[rgb(var(--bg-primary))] px-4 py-3 pr-10 text-sm text-[rgb(var(--fg-primary))] focus:border-[rgb(var(--nft-accent))] focus:outline-none"
            >
              <option value="">Select a currency</option>
              {currencies.map((c) => (
                <option key={c} value={c}>
                  {c.toUpperCase()}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[rgb(var(--fg-muted))]" />
          </div>

          <button
            type="button"
            disabled={!selectedCurrency || isCreating}
            onClick={handleCreatePayment}
            className="btn btn-primary w-full max-w-sm"
          >
            {isCreating ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating payment...
              </span>
            ) : (
              "Generate payment address"
            )}
          </button>
        </>
      )}

      {npError && <p className="text-xs text-rose-400">{npError}</p>}
    </div>
  );
}

function WaitingForConfirmation({
  message,
  order,
  pollingError,
}: {
  readonly message: string;
  readonly order: NonNullable<ReturnType<typeof useNftOrder>["order"]>;
  readonly pollingError: string | null;
}) {
  return (
    <>
      <Loader2 className="h-10 w-10 animate-spin text-[rgb(var(--nft-accent))]" />
      <div className="flex flex-col gap-2">
        <h1 className="text-xl font-semibold text-[rgb(var(--fg-primary))]">
          Processing your order
        </h1>
        <p className="text-sm text-[rgb(var(--fg-secondary))]">{message}</p>
      </div>

      <div className="surface w-full max-w-sm p-5">
        <div className="flex flex-col gap-3">
          <Field label="Order" value={truncateId(order.id)} />
          <Field label="Status" value={formatStatus(order.status)} />
          <Field label="Tier" value={order.tier} />
        </div>
      </div>

      {pollingError && (
        <p className="text-xs text-rose-400">
          Polling error: {pollingError}. Retrying...
        </p>
      )}
    </>
  );
}

function ExpiryCountdown({ expiresAt }: { readonly expiresAt: number }) {
  const [remaining, setRemaining] = useState(() =>
    Math.max(0, Math.floor((expiresAt - Date.now()) / 1000)),
  );

  useEffect(() => {
    const interval = setInterval(() => {
      setRemaining(Math.max(0, Math.floor((expiresAt - Date.now()) / 1000)));
    }, 1000);
    return () => clearInterval(interval);
  }, [expiresAt]);

  if (remaining <= 0) {
    return (
      <Field
        label="Expires"
        value={
          <span className="text-rose-400">Expired</span>
        }
      />
    );
  }

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;

  return (
    <Field
      label="Expires in"
      value={`${minutes}:${seconds.toString().padStart(2, "0")}`}
    />
  );
}

function FailedState({
  status,
  onRetry,
}: {
  readonly status: string;
  readonly onRetry: () => void;
}) {
  return (
    <>
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-500/15">
        <span className="text-2xl">&#x2715;</span>
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="text-xl font-semibold text-[rgb(var(--fg-primary))]">
          {status === "refunded" ? "Payment Refunded" : "Order Failed"}
        </h1>
        <p className="text-sm text-[rgb(var(--fg-secondary))]">
          {status === "refunded"
            ? "Your payment has been refunded. No NFT was minted."
            : "Something went wrong with your order. Please try again."}
        </p>
      </div>
      <button type="button" onClick={onRetry} className="btn btn-primary">
        Back to NFTs
      </button>
    </>
  );
}

function CopyableAddress({ address }: { readonly address: string }) {
  const [copied, setCopied] = useState(false);

  function handleCopy() {
    navigator.clipboard.writeText(address).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      },
      () => {},
    );
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 font-mono text-xs text-[rgb(var(--fg-primary))] transition-colors hover:text-[rgb(var(--nft-accent))]"
    >
      {`${address.slice(0, 8)}...${address.slice(-6)}`}
      {copied ? (
        <Check className="h-3 w-3 text-emerald-400" />
      ) : (
        <Copy className="h-3 w-3" />
      )}
    </button>
  );
}

function truncateId(id: string): string {
  return id.length > 12 ? `${id.slice(0, 8)}...` : id;
}

function formatStatus(status: string): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}
