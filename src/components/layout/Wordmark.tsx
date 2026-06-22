export function Wordmark() {
  return (
    <div className="flex items-center gap-3.5">
      <div
        className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
        style={{
          background: "linear-gradient(135deg, var(--purple), var(--purple-soft))",
          boxShadow:
            "0 4px 16px color-mix(in srgb, var(--purple) 40%, transparent)",
          fontFamily: "var(--font-serif)",
          fontStyle: "italic",
          fontWeight: 700,
          fontSize: "20px",
          lineHeight: 1,
        }}
      >
        B
      </div>
      <div className="flex items-center gap-3">
        <span
          className="text-[22px] leading-none"
          style={{
            fontFamily: "var(--font-serif)",
            fontStyle: "italic",
            letterSpacing: "-0.01em",
          }}
        >
          BlessUP
          <b
            className="ml-1 font-bold not-italic"
            style={{ color: "var(--purple-soft)" }}
          >
            Launchpad
          </b>
        </span>
        <span
          className="hidden border-l pl-3 sm:inline"
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: "10px",
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            color: "var(--glass-ink-3)",
            borderColor: "var(--glass-line-strong)",
          }}
        >
          Genesis
        </span>
      </div>
    </div>
  );
}
