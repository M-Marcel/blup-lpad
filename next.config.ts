import type { NextConfig } from "next";

// NEXT_PUBLIC_API_URL is the browser's API base — typically the relative "/api"
// (same-origin via the Next proxy). new URL() throws on a relative value, so guard it:
// only an absolute URL contributes an extra CSP connect-src origin.
const backendOrigin = (() => {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl) return "";
  try {
    return new URL(apiUrl).origin;
  } catch {
    return "";
  }
})();

const cspDirectives = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://js.stripe.com",
  [
    "connect-src 'self'",
    backendOrigin,
    "https://sepolia.base.org",
    "https://mainnet.base.org",
    "https://*.base.org",
    "https://*.alchemyapi.io",
    "https://*.alchemy.com",
    "https://*.walletconnect.com",
    "https://*.walletconnect.org",
    "wss://*.walletconnect.com",
    "wss://*.walletconnect.org",
    "https://api.web3modal.com",
    "https://api.web3modal.org",
    "https://rpc.walletconnect.com",
    "https://relay.walletconnect.com",
    "wss://relay.walletconnect.com",
    "https://api.stripe.com",
    "https://*.ipfs.filebase.io",
    "https://ipfs.filebase.io",
  ]
    .filter(Boolean)
    .join(" "),
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https: blob:",
  "font-src 'self'",
  "frame-src 'self' https://js.stripe.com",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "base-uri 'self'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: cspDirectives },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: true,

  images: {
    remotePatterns: [
      { protocol: "https", hostname: "ipfs.filebase.io" },
      { protocol: "https", hostname: "certain-fish-kn02f.lighthouseweb3.xyz" },
      { protocol: "https", hostname: "gateway.lighthouse.storage" },
      { protocol: "https", hostname: "ipfs.io" },
    ],
  },

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
