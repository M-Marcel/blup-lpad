import Link from "next/link";

export default function LandingPage() {
  return (
    <main className="relative z-10 mx-auto w-full max-w-[1320px] px-[clamp(18px,3.5vw,40px)]">
      <section
        className="text-center"
        style={{ padding: "clamp(70px, 9vw, 130px) 0 clamp(60px, 8vw, 110px)" }}
      >
        <div
          className="mb-7"
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: "11px",
            letterSpacing: "0.32em",
            textTransform: "uppercase",
            color: "var(--glass-ink-3)",
          }}
        >
          Genesis <span style={{ color: "var(--purple-soft)" }}>·</span>{" "}
          Founder License <span style={{ color: "var(--purple-soft)" }}>·</span>{" "}
          ACT.X Presale
        </div>

        <div className="chip mb-11">
          <span className="pulse" aria-hidden />
          Live on Base Sepolia
        </div>

        <h1
          className="display mx-auto mb-10"
          style={{
            fontSize: "clamp(56px, 9vw, 140px)",
            lineHeight: 0.92,
            maxWidth: "14ch",
          }}
        >
          Become a <em>Genesis</em> Founder.
        </h1>

        <p
          className="mx-auto mb-12 font-light"
          style={{
            fontSize: "clamp(16px, 1.6vw, 22px)",
            lineHeight: 1.55,
            color: "var(--glass-ink-2)",
            maxWidth: "58ch",
          }}
        >
          Purchase your Founder NFT, complete the Genesis Sprint, and access the
          ACT.X token presale at founder pricing. One pass, one address, one
          lifetime SaaS seat.
        </p>

        <div className="mb-16 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Link href="/nft" className="btn btn-primary">
            Mint Founder NFT
            <span aria-hidden>→</span>
          </Link>
          <Link href="/presale" className="btn btn-ghost">
            View Presale
          </Link>
        </div>

        <div className="inline-grid grid-cols-3 rounded-[26px] p-2 glass-card-strong">
          {[
            { num: "1,000", label: "Genesis seats" },
            { num: "3M", label: "ACT.X pool" },
            { num: "90d", label: "Vesting" },
          ].map((stat, i) => (
            <div
              key={stat.label}
              className="px-[clamp(22px,3.4vw,44px)] py-[clamp(18px,2.2vw,26px)] text-left"
              style={{
                borderRight: i < 2 ? "1px solid var(--glass-line)" : "none",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-serif)",
                  fontSize: "clamp(28px, 3.4vw, 44px)",
                  fontWeight: 500,
                  letterSpacing: "-0.025em",
                  lineHeight: 1,
                  color: "var(--glass-ink)",
                }}
              >
                {stat.num}
              </div>
              <div
                className="mt-3"
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: "11px",
                  letterSpacing: "0.16em",
                  textTransform: "uppercase",
                  color: "var(--glass-ink-3)",
                }}
              >
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="glass-divider mx-auto w-full max-w-md" />

      <section className="grid gap-8 py-20 sm:grid-cols-3">
        {[
          {
            step: "01",
            title: "Founder NFT",
            desc: "Elite or Legend pass. One per wallet.",
          },
          {
            step: "02",
            title: "Genesis Sprint",
            desc: "Three-day onboarding that qualifies your wallet.",
          },
          {
            step: "03",
            title: "ACT.X Presale",
            desc: "Founder pricing — 25% TGE, 90-day vest.",
          },
        ].map((item) => (
          <div key={item.step} className="glass-card p-8">
            <div
              className="mb-5"
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "11px",
                letterSpacing: "0.2em",
                textTransform: "uppercase",
                color: "var(--purple-soft)",
              }}
            >
              {item.step}
            </div>
            <div
              className="mb-3"
              style={{
                fontFamily: "var(--font-serif)",
                fontSize: "28px",
                fontWeight: 500,
                letterSpacing: "-0.02em",
                color: "var(--glass-ink)",
              }}
            >
              {item.title}
            </div>
            <div style={{ color: "var(--glass-ink-2)", lineHeight: 1.55 }}>
              {item.desc}
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
