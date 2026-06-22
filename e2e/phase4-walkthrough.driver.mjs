/**
 * Phase 4 — Integrated Cross-Stack Walkthrough driver.
 *
 * Drives three personas (Genesis Founder Elite + Legend, Regular User, Admin)
 * through the full staging-equivalent stack:
 *   browser-origin proxy (next start :3100) -> actx-cloud (:3001) -> Base Sepolia
 * plus direct on-chain txs from persona wallets (viem), mirroring what a real
 * user signs in MetaMask.
 *
 * Maps to Phase 4 of docs/end2endTest/TASK-e2e-test-launchpad-tge-presale-nft.md.
 *
 * Test-only affordances (each recorded in evidence with a demoCaveat):
 *  - Sprint prior-day sessions seeded via SQL (3 distinct days can't elapse in one run).
 *  - Order processing->paid via SQL (Stripe demo mode: no STRIPE_SECRET_KEY, and the
 *    webhook handler requires a live Stripe client, so the webhook can't sign orders
 *    paid in demo mode; the signature path is covered by the Vitest suite).
 *
 * Run: node e2e/phase4-walkthrough.driver.mjs
 * Requires: backend on :3001, frontend on :3100, e2e/.phase4-wallets.json,
 *           DEPLOYER_PRIVATE_KEY in ../actx-smart-contracts/.env.
 */
import { createPublicClient, createWalletClient, http, parseAbi, parseUnits, formatUnits } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { baseSepolia } from "viem/chains";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ── Config ────────────────────────────────────────────────────────────────────
const BASE = process.env.PHASE4_BASE_URL ?? "http://localhost:3100";
const RPC = process.env.PHASE4_RPC_URL ?? "https://sepolia.base.org";
const PG = { container: "actx-cloud-postgres", user: "actx", db: "actx_cloud" };

const ADDR = {
  genesisPresale: "0xC24f0D2a3c1B49FeA61322b8cabe4eE937E1EEB1",
  presaleVesting: "0xE53372e50155bC65DeD109A78d25Fe808CfbB3d9",
  actxToken: "0x901703625566C59EC59C81FD700f1bC59c41Fb6A",
  usdc: "0x49B0745dFC676b8Fc61c8A752019B53741384992",
  genesisNft: "0x12d0d3e2434FD90b6eDAb7E2879D5608e789FC7d",
};

const TIER = { ELITE: 1, LEGEND: 2 }; // enum Tier { NONE, ELITE, LEGEND }
const ELITE_SPEND_USDC = parseUnits("700", 6); // $700 @ $0.07 -> 10,000 ACTX
const LEGEND_SPEND_USDC = parseUnits("500", 6); // $500 @ $0.05 -> 10,000 ACTX
const EXPECTED_TOKENS = parseUnits("10000", 18);
const TGE_UNLOCK_TOKENS = parseUnits("2500", 18); // 25%
const FOUNDER_GAS_ETH = parseUnits("0.001", 18);

// ── ABIs (minimal, human-readable) ────────────────────────────────────────────
const PRESALE_ABI = parseAbi([
  "function qualifyWallet(address wallet)",
  "function setWalletTier(address wallet, uint8 tier)",
  "function openPresale()",
  "function purchase(uint256 usdcAmount)",
  "function presaleOpen() view returns (bool)",
  "function scheduledOpenTime() view returns (uint256)",
  "function poolTotal() view returns (uint256)",
  "function poolRemaining() view returns (uint256)",
  "function isQualified(address wallet) view returns (bool)",
  "function getWalletTier(address wallet) view returns (uint8)",
]);
const VESTING_ABI = parseAbi([
  "function triggerTGE()",
  "function claim()",
  "function tgeTriggered() view returns (bool)",
  "function getClaimable(address wallet) view returns (uint256)",
  "function getLockedBalance(address wallet) view returns (uint256)",
  "function getVestingMultiplier(address wallet) view returns (uint256)",
]);
const NFT_ABI = parseAbi([
  "function getTier(address wallet) view returns (uint8)",
  "function getMultiplier(address wallet) view returns (uint256)",
  "function walletTokenId(address wallet) view returns (uint256)",
]);
const ERC20_ABI = parseAbi([
  "function mint(address to, uint256 amount)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function balanceOf(address owner) view returns (uint256)",
]);

// ── Evidence ──────────────────────────────────────────────────────────────────
const evidence = [];
function record(persona, step, data = {}) {
  const entry = { persona, step, at: new Date().toISOString(), ...data };
  evidence.push(entry);
  const tx = data.txHash ? ` tx=${data.txHash}` : "";
  const st = data.status !== undefined ? ` [${data.status}]` : "";
  console.log(`  ✓ [${persona}] ${step}${st}${tx}`);
}
function fail(persona, step, detail) {
  evidence.push({ persona, step, at: new Date().toISOString(), FAILED: true, detail });
  writeEvidence();
  throw new Error(`[${persona}] ${step}: ${detail}`);
}
function assert(cond, persona, step, detail) {
  if (!cond) fail(persona, step, detail);
}
function writeEvidence() {
  writeFileSync(path.join(__dirname, ".phase4-evidence.json"), JSON.stringify(evidence, null, 2));
}

// ── HTTP helpers (through the :3100 proxy — same wiring a browser uses) ───────
async function api(method, p, { cookie, body } = {}) {
  const res = await fetch(`${BASE}${p}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* non-JSON (e.g. 502 HTML) */
  }
  return { status: res.status, json, setCookie: res.headers.getSetCookie?.() ?? [] };
}

async function siweLogin(account) {
  const ch = await api("POST", "/api/auth/challenge", { body: { address: account.address } });
  if (ch.status !== 200 && ch.status !== 201) throw new Error(`challenge ${ch.status}`);
  const message = ch.json?.data?.message ?? ch.json?.message;
  if (!message) throw new Error("no SIWE message in challenge response");
  const signature = await account.signMessage({ message });
  const vr = await api("POST", "/api/auth/verify", { body: { message, signature } });
  if (vr.status !== 200 && vr.status !== 201) throw new Error(`verify ${vr.status}`);
  const raw = vr.setCookie.find((c) => c.startsWith("actx_session="));
  if (!raw) throw new Error("no actx_session cookie set by proxy");
  if (JSON.stringify(vr.json).includes('"token"')) throw new Error("Bearer token leaked in verify body");
  return raw.split(";")[0];
}

// ── SQL helper (test-only seeding, runs inside the pg container) ──────────────
function sql(query) {
  return execFileSync(
    "docker",
    ["exec", PG.container, "psql", "-U", PG.user, "-d", PG.db, "-tAc", query],
    { encoding: "utf8" },
  ).trim();
}

// ── On-chain helpers ──────────────────────────────────────────────────────────
const publicClient = createPublicClient({ chain: baseSepolia, transport: http(RPC, { timeout: 30_000 }) });

function walletFor(privateKey) {
  const account = privateKeyToAccount(privateKey);
  return {
    account,
    client: createWalletClient({ account, chain: baseSepolia, transport: http(RPC, { timeout: 60_000 }) }),
  };
}

const SIMULATE_RETRIES = 4;
const SIMULATE_BACKOFF_MS = 4000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function writeTx(wallet, { address, abi, functionName, args = [], value }) {
  // Public-RPC nodes behind the LB can lag a prior dependent write (e.g. an
  // approve) — retry the simulation a few times before treating it as a real revert.
  let request;
  for (let attempt = 1; ; attempt++) {
    try {
      ({ request } = await publicClient.simulateContract({
        account: wallet.account,
        address,
        abi,
        functionName,
        args,
        value,
      }));
      break;
    } catch (err) {
      if (attempt >= SIMULATE_RETRIES) throw err;
      console.log(`    … ${functionName} simulate failed (attempt ${attempt}), retrying in ${SIMULATE_BACKOFF_MS / 1000}s (RPC lag?)`);
      await sleep(SIMULATE_BACKOFF_MS);
    }
  }
  const hash = await wallet.client.writeContract(request);
  const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 120_000, confirmations: 2 });
  if (receipt.status !== "success") throw new Error(`${functionName} reverted: ${hash}`);
  return { hash, blockNumber: Number(receipt.blockNumber) };
}

function read(address, abi, functionName, args = []) {
  return publicClient.readContract({ address, abi, functionName, args });
}

// ── Wallet setup ──────────────────────────────────────────────────────────────
function loadWallets() {
  const personas = JSON.parse(readFileSync(path.join(__dirname, ".phase4-wallets.json"), "utf8"));
  const envText = readFileSync(path.join(__dirname, "../../actx-smart-contracts/.env"), "utf8");
  const m = envText.match(/^DEPLOYER_PRIVATE_KEY=([0-9a-fA-Fx]+)$/m);
  if (!m) throw new Error("DEPLOYER_PRIVATE_KEY not found");
  const deployerKey = m[1].startsWith("0x") ? m[1] : `0x${m[1]}`;
  return {
    deployer: walletFor(deployerKey),
    founderElite: walletFor(personas.founderElite.privateKey),
    founderLegend: walletFor(personas.founderLegend.privateKey),
    regular: walletFor(personas.regular.privateKey),
    admin: walletFor(personas.admin.privateKey),
  };
}

// ── Persona flows ─────────────────────────────────────────────────────────────

async function kycApprove(persona, cookie, address) {
  const init = await api("POST", "/api/v1/kyc/initiate", { cookie });
  assert([200, 201].includes(init.status), persona, "kyc/initiate", `status ${init.status}`);
  record(persona, "KYC initiate", { status: init.status, proxyCall: "POST /api/v1/kyc/initiate" });

  const dev = await api("GET", `/api/v1/kyc/dev-approve?wallet=${address}`);
  assert(dev.status === 200, persona, "kyc/dev-approve", `status ${dev.status}`);
  record(persona, "KYC dev-approve", { status: dev.status, demoCaveat: "Persona sandbox (no PERSONA_API_KEY)" });

  const st = await api("GET", "/api/v1/kyc/status", { cookie });
  assert(st.json?.data?.kycStatus === "approved", persona, "kyc/status", JSON.stringify(st.json));
  record(persona, "KYC status approved", { status: st.status });
}

async function sprintComplete(persona, cookie, address) {
  const lower = address.toLowerCase();
  const founderId = sql(`SELECT id FROM "Founder" WHERE "walletAddress"='${lower}'`);
  assert(founderId, persona, "sprint-seed", `no Founder row for ${lower}`);
  sql(
    `INSERT INTO "SprintSession"(id,"founderId","sessionDate","actionHash","createdAt") VALUES ` +
      `('p4-${lower.slice(2, 10)}-d1','${founderId}',CURRENT_DATE-2,'p4-seed-${lower.slice(2, 10)}-1',now()),` +
      `('p4-${lower.slice(2, 10)}-d2','${founderId}',CURRENT_DATE-1,'p4-seed-${lower.slice(2, 10)}-2',now()) ` +
      `ON CONFLICT DO NOTHING`,
  );
  record(persona, "Sprint days 1-2 seeded (SQL)", {
    demoCaveat: "test-only: 3 distinct calendar days cannot elapse in one run",
  });

  const done = await api("POST", "/api/v1/sprint/complete", { cookie });
  if (done.status === 409) {
    // resume-safe: today's session already recorded by a prior run
    record(persona, "Sprint day 3 already completed today (409)", { status: done.status });
  } else {
    assert([200, 201].includes(done.status), persona, "sprint/complete", `status ${done.status}`);
    record(persona, "Sprint day 3 completed (real API)", { status: done.status });

    const dup = await api("POST", "/api/v1/sprint/complete", { cookie });
    assert(dup.status === 409, persona, "sprint same-day dup", `expected 409, got ${dup.status}`);
    record(persona, "Sprint same-day duplicate rejected", { status: dup.status });
  }

  const st = await api("GET", `/api/v1/sprint/status?wallet=${address}`);
  assert(st.json?.data?.isComplete === true, persona, "sprint isComplete", JSON.stringify(st.json?.data));
  record(persona, "Sprint isComplete=true", { status: st.status });
}

async function orderAndMint(persona, cookie, address, tier, expectedMultiplier, tokenIdRange) {
  const existingTokenId = await read(ADDR.genesisNft, NFT_ABI, "walletTokenId", [address]);
  if (existingTokenId > 0n) {
    record(persona, "NFT already minted (resume)", { tokenId: Number(existingTokenId) });
    return Number(existingTokenId);
  }
  const create = await api("POST", "/api/v1/orders", {
    cookie,
    body: { tier, payment: "stripe", wallet: address },
  });
  assert([200, 201].includes(create.status), persona, "orders/create", `status ${create.status} ${JSON.stringify(create.json)}`);
  const order = create.json?.data;
  assert(order?.status === "processing", persona, "order status", `expected processing, got ${order?.status}`);
  assert(String(order?.externalRef ?? "").startsWith("demo_"), persona, "order demo ref", order?.externalRef);
  assert(!JSON.stringify(create.json).includes("stripeClientSecret"), persona, "stripeClientSecret hidden", "leaked");
  record(persona, `Order created (${tier})`, {
    status: create.status,
    orderId: order.id,
    demoCaveat: "Stripe demo externalRef (no STRIPE_SECRET_KEY)",
  });

  sql(`UPDATE "Order" SET status='paid' WHERE id='${order.id}' AND status='processing'`);
  record(persona, "Order processing->paid (SQL)", {
    demoCaveat: "test-only: webhook needs live Stripe client; signature path covered by Vitest suite",
  });

  const mint = await api("POST", `/api/v1/orders/${order.id}/mint`, { cookie });
  assert([200, 201].includes(mint.status), persona, "orders/mint", `status ${mint.status} ${JSON.stringify(mint.json)}`);
  const minted = mint.json?.data;
  assert(minted?.status === "minted", persona, "mint status", JSON.stringify(minted));
  assert(minted?.txHash && minted?.tokenId, persona, "mint evidence", JSON.stringify(minted));
  record(persona, `NFT minted via backend signer (${tier})`, {
    status: mint.status,
    txHash: minted.txHash,
    tokenId: minted.tokenId,
  });

  // Poll until the (lagging) public RPC reflects the mint, then verify.
  let onTier = 0n, onMult = 0n, onTokenId = 0n;
  for (let attempt = 1; attempt <= 8; attempt++) {
    [onTier, onMult, onTokenId] = await Promise.all([
      read(ADDR.genesisNft, NFT_ABI, "getTier", [address]),
      read(ADDR.genesisNft, NFT_ABI, "getMultiplier", [address]),
      read(ADDR.genesisNft, NFT_ABI, "walletTokenId", [address]),
    ]);
    if (onTokenId > 0n) break;
    console.log(`    … mint not yet visible on RPC (attempt ${attempt}), retrying in 4s`);
    await sleep(4000);
  }
  assert(Number(onTier) === TIER[tier.toUpperCase()], persona, "on-chain tier", `got ${onTier}`);
  assert(Number(onMult) === expectedMultiplier, persona, "on-chain multiplier", `got ${onMult}`);
  assert(
    Number(onTokenId) >= tokenIdRange[0] && Number(onTokenId) <= tokenIdRange[1],
    persona,
    "tokenId range",
    `got ${onTokenId}, expected ${tokenIdRange}`,
  );
  record(persona, "On-chain NFT verified", {
    tier: Number(onTier),
    multiplierBp: Number(onMult),
    tokenId: Number(onTokenId),
  });

  const me = await api("GET", "/api/v1/nft/me", { cookie });
  assert(me.status === 200, persona, "nft/me", `status ${me.status}`);
  record(persona, "GET /nft/me reflects NFT", { status: me.status, data: me.json?.data });
  return Number(onTokenId);
}

async function presalePurchase(persona, founderWallet, spendUsdc, tierNum) {
  const address = founderWallet.account.address;

  const alreadyLocked = await read(ADDR.presaleVesting, VESTING_ABI, "getLockedBalance", [address]);
  if (alreadyLocked > 0n) {
    record(persona, "Presale purchase already recorded in vesting (resume)", {});
    return null;
  }

  const approve = await writeTx(founderWallet, {
    address: ADDR.usdc,
    abi: ERC20_ABI,
    functionName: "approve",
    args: [ADDR.genesisPresale, spendUsdc],
  });
  record(persona, "USDC approve", { txHash: approve.hash });

  const buy = await writeTx(founderWallet, {
    address: ADDR.genesisPresale,
    abi: PRESALE_ABI,
    functionName: "purchase",
    args: [spendUsdc],
  });
  record(persona, `Presale purchase ($${formatUnits(spendUsdc, 6)})`, {
    txHash: buy.hash,
    blockNumber: buy.blockNumber,
  });

  const locked = await read(ADDR.presaleVesting, VESTING_ABI, "getLockedBalance", [address]);
  assert(locked === EXPECTED_TOKENS, persona, "vesting allocation", `got ${formatUnits(locked, 18)} ACTX`);
  record(persona, "Vesting allocation = 10,000 ACTX", {});

  const eventBody = {
    txHash: buy.hash,
    buyer: address,
    tokenAmount: EXPECTED_TOKENS.toString(),
    blockNumber: buy.blockNumber,
    tier: tierNum,
    usdcAmount: spendUsdc.toString(),
  };
  const ev = await api("POST", "/api/v1/presale/events", { body: eventBody });
  assert([200, 201].includes(ev.status), persona, "presale/events", `status ${ev.status} ${JSON.stringify(ev.json)}`);
  record(persona, "Presale event recorded (backend)", { status: ev.status });

  const dup = await api("POST", "/api/v1/presale/events", { body: eventBody });
  assert([200, 201].includes(dup.status), persona, "presale/events idempotent", `status ${dup.status}`);
  record(persona, "Presale event idempotent upsert (same txHash)", { status: dup.status });

  return buy.hash;
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  console.log("Phase 4 — Integrated Cross-Stack Walkthrough\n");
  const wallets = loadWallets();

  // 0. Preflight
  const health = await api("GET", "/api/v1/health");
  assert(health.status === 200 && health.json?.status === "ok", "preflight", "health", JSON.stringify(health.json));
  record("preflight", "Health via proxy (db/redis/rpc up)", { status: health.status });

  const schedOpen = await read(ADDR.genesisPresale, PRESALE_ABI, "scheduledOpenTime");
  assert(schedOpen === 0n, "preflight", "scheduledOpenTime==0", `got ${schedOpen} (24h tier cutoff would engage)`);
  const poolTotal = await read(ADDR.genesisPresale, PRESALE_ABI, "poolTotal");
  assert(poolTotal === parseUnits("3000000", 18), "preflight", "poolTotal==3M", formatUnits(poolTotal, 18));
  record("preflight", "Fresh stack state OK (pool 3M, no scheduled open)", {});

  // 1. Fund persona wallets (gas + USDC) from deployer
  for (const p of ["founderElite", "founderLegend"]) {
    const addr = wallets[p].account.address;
    const bal = await publicClient.getBalance({ address: addr });
    if (bal < FOUNDER_GAS_ETH / 2n) {
      const hash = await wallets.deployer.client.sendTransaction({ to: addr, value: FOUNDER_GAS_ETH });
      await publicClient.waitForTransactionReceipt({ hash, timeout: 120_000 });
      record(p, "Funded 0.001 ETH gas", { txHash: hash });
    }
  }
  const eliteUsdc = await read(ADDR.usdc, ERC20_ABI, "balanceOf", [wallets.founderElite.account.address]);
  if (eliteUsdc < ELITE_SPEND_USDC) {
    const m1 = await writeTx(wallets.deployer, {
      address: ADDR.usdc, abi: ERC20_ABI, functionName: "mint",
      args: [wallets.founderElite.account.address, ELITE_SPEND_USDC],
    });
    record("founderElite", "MockUSDC minted $700", { txHash: m1.hash });
  }
  const legendUsdc = await read(ADDR.usdc, ERC20_ABI, "balanceOf", [wallets.founderLegend.account.address]);
  if (legendUsdc < LEGEND_SPEND_USDC) {
    const m2 = await writeTx(wallets.deployer, {
      address: ADDR.usdc, abi: ERC20_ABI, functionName: "mint",
      args: [wallets.founderLegend.account.address, LEGEND_SPEND_USDC],
    });
    record("founderLegend", "MockUSDC minted $500", { txHash: m2.hash });
  }

  // 2. SIWE sessions for all four personas (through the proxy)
  const cookies = {};
  for (const p of ["founderElite", "founderLegend", "regular", "admin"]) {
    cookies[p] = await siweLogin(wallets[p].account);
    record(p, "SIWE login via proxy (httpOnly cookie, no token in body)", {});
  }

  // 3. 4.A — Genesis Founder journeys: KYC + sprint, then admin whitelist + on-chain qualify/tier
  for (const [p] of [["founderElite"], ["founderLegend"]]) {
    await kycApprove(p, cookies[p], wallets[p].account.address);
    await sprintComplete(p, cookies[p], wallets[p].account.address);
  }

  for (const [p, tierNum] of [["founderElite", TIER.ELITE], ["founderLegend", TIER.LEGEND]]) {
    const target = wallets[p].account.address;
    for (const action of ["register_founder", "mark_sprint"]) {
      const r = await api("POST", "/api/v1/admin/whitelist", {
        cookie: cookies.admin,
        body: { action, targetAddress: target },
      });
      assert([200, 201].includes(r.status), p, `admin/whitelist ${action}`, `status ${r.status}`);
      record("admin", `Whitelist ${action} -> ${p} (audit ${r.json?.data?.id})`, { status: r.status });
    }
    if (await read(ADDR.genesisPresale, PRESALE_ABI, "isQualified", [target])) {
      record(p, "Already qualified on-chain (resume)", {});
    } else {
      const q = await writeTx(wallets.deployer, {
        address: ADDR.genesisPresale, abi: PRESALE_ABI, functionName: "qualifyWallet", args: [target],
      });
      record(p, "On-chain qualifyWallet (operator)", { txHash: q.hash });
    }
    if (Number(await read(ADDR.genesisPresale, PRESALE_ABI, "getWalletTier", [target])) === tierNum) {
      record(p, "Tier already set on-chain (resume)", {});
    } else {
      const t = await writeTx(wallets.deployer, {
        address: ADDR.genesisPresale, abi: PRESALE_ABI, functionName: "setWalletTier", args: [target, tierNum],
      });
      record(p, `On-chain setWalletTier(${tierNum})`, { txHash: t.hash });
    }
  }

  // 4. Open presale once (operator), then purchases from the founders' own wallets
  const isOpen = await read(ADDR.genesisPresale, PRESALE_ABI, "presaleOpen");
  if (!isOpen) {
    const o = await writeTx(wallets.deployer, {
      address: ADDR.genesisPresale, abi: PRESALE_ABI, functionName: "openPresale",
    });
    record("admin", "On-chain openPresale()", { txHash: o.hash });
    const openAudit = await api("POST", "/api/v1/admin/tge", {
      cookie: cookies.admin, body: { action: "open", txHash: o.hash },
    });
    record("admin", `TGE audit: open (${openAudit.json?.data?.id})`, { status: openAudit.status });
  }

  await presalePurchase("founderElite", wallets.founderElite, ELITE_SPEND_USDC, TIER.ELITE);
  await presalePurchase("founderLegend", wallets.founderLegend, LEGEND_SPEND_USDC, TIER.LEGEND);

  const stats1 = await api("GET", "/api/v1/presale/stats");
  assert(stats1.json?.data?.totalParticipants >= 2, "admin", "stats participants", JSON.stringify(stats1.json?.data));
  record("admin", "Presale stats reflect both purchases", {
    totalParticipants: stats1.json.data.totalParticipants,
    totalUsdcRaised: stats1.json.data.totalUsdcRaised,
  });

  // 5. NFT mints through the REAL backend path (order -> paid -> mint w/ signer)
  await orderAndMint("founderElite", cookies.founderElite, wallets.founderElite.account.address, "elite", 15000, [1, 750]);
  await orderAndMint("founderLegend", cookies.founderLegend, wallets.founderLegend.account.address, "legend", 20000, [751, 1000]);

  // 6. TGE (admin audit + on-chain one-shot), then claims
  const tgeAlready = await read(ADDR.presaleVesting, VESTING_ABI, "tgeTriggered");
  if (tgeAlready) {
    record("admin", "TGE already triggered (resume)", {});
  } else {
    const tge = await writeTx(wallets.deployer, {
      address: ADDR.presaleVesting, abi: VESTING_ABI, functionName: "triggerTGE",
    });
    record("admin", "On-chain triggerTGE()", { txHash: tge.hash });
    const tgeAudit = await api("POST", "/api/v1/admin/tge", {
      cookie: cookies.admin, body: { action: "tge", txHash: tge.hash },
    });
    assert([200, 201].includes(tgeAudit.status), "admin", "admin/tge audit", `status ${tgeAudit.status}`);
    record("admin", `TGE audit recorded (${tgeAudit.json?.data?.id})`, { status: tgeAudit.status });
  }

  let secondTgeReverted = false;
  try {
    await publicClient.simulateContract({
      account: wallets.deployer.account,
      address: ADDR.presaleVesting, abi: VESTING_ABI, functionName: "triggerTGE",
    });
  } catch {
    secondTgeReverted = true;
  }
  assert(secondTgeReverted, "admin", "second triggerTGE reverts", "simulation unexpectedly succeeded");
  record("admin", "Second triggerTGE() reverts (one-shot confirmed)", {});

  for (const p of ["founderElite", "founderLegend"]) {
    const w = wallets[p];
    const address = w.account.address;
    const claimable = await read(ADDR.presaleVesting, VESTING_ABI, "getClaimable", [address]);
    if (claimable === 0n) {
      const lockedNow = await read(ADDR.presaleVesting, VESTING_ABI, "getLockedBalance", [address]);
      assert(lockedNow > 0n, p, "claim resume state", "claimable 0 with nothing locked");
      record(p, "TGE 25% already claimed (resume)", { locked: formatUnits(lockedNow, 18) });
      continue;
    }
    assert(claimable === TGE_UNLOCK_TOKENS, p, "claimable==25%", formatUnits(claimable, 18));
    const balBefore = await read(ADDR.actxToken, ERC20_ABI, "balanceOf", [address]);
    const c = await writeTx(w, { address: ADDR.presaleVesting, abi: VESTING_ABI, functionName: "claim" });
    const balAfter = await read(ADDR.actxToken, ERC20_ABI, "balanceOf", [address]);
    assert(balAfter - balBefore === TGE_UNLOCK_TOKENS, p, "claimed 2500 ACTX", formatUnits(balAfter - balBefore, 18));
    const [locked, mult] = await Promise.all([
      read(ADDR.presaleVesting, VESTING_ABI, "getLockedBalance", [address]),
      read(ADDR.presaleVesting, VESTING_ABI, "getVestingMultiplier", [address]),
    ]);
    assert(locked === parseUnits("7500", 18), p, "locked==75%", formatUnits(locked, 18));
    assert(Number(mult) === 110, p, "vesting multiplier 110", String(mult));
    record(p, "TGE claim: 2,500 ACTX received, 7,500 locked, multiplier 110", { txHash: c.hash });
  }

  // 7. 4.B — Regular User checkout (demo-limited payments, real mint, no founder gate)
  {
    const p = "regular";
    const cookie = cookies[p];
    const address = wallets[p].account.address;

    const now = await api("GET", "/api/v1/payments/nowpayments/currencies", { cookie });
    assert(now.status === 503, p, "nowpayments 503", `status ${now.status}`);
    record(p, "NOWPayments unavailable handled (503)", { status: now.status, demoCaveat: "no NOWPAYMENTS_API_KEY" });

    const wh = await api("POST", "/api/v1/payments/stripe/webhook", { body: { type: "payment_intent.succeeded" } });
    assert(wh.status === 400 || wh.status === 503, p, "stripe webhook demo contract", `status ${wh.status}`);
    record(p, "Stripe webhook demo-limited contract", { status: wh.status, demoCaveat: "no STRIPE_SECRET_KEY" });

    const tokenId = await orderAndMint(p, cookie, address, "elite", 15000, [1, 750]);
    record(p, "Regular-user NFT minted with NO founder precondition (MINTER_ROLE only)", {
      tokenId,
      note: "Phase 1.5 eligibility conclusion demonstrated live on Base Sepolia",
    });

    const adminCheck = await api("GET", "/api/v1/admin/metrics", { cookie });
    assert(adminCheck.status === 403, p, "non-admin 403", `status ${adminCheck.status}`);
    record(p, "Non-admin blocked from admin endpoints (403)", { status: adminCheck.status });
  }

  // 8. 4.C — Admin journey
  {
    const cookie = cookies.admin;
    const noTok = await api("GET", "/api/v1/admin/metrics");
    assert(noTok.status === 401, "admin", "no-token 401", `status ${noTok.status}`);
    record("admin", "Admin endpoints 401 without token", { status: noTok.status });

    const metrics = await api("GET", "/api/v1/admin/metrics", { cookie });
    assert(metrics.status === 200, "admin", "metrics", `status ${metrics.status}`);
    const m = metrics.json?.data ?? {};
    const fields = ["totalFounders", "eliteCount", "legendCount", "sprintsCompleted", "purchaseCount", "registeredOnChain", "totalUsdcRaised", "avgPurchaseSize"];
    for (const f of fields) assert(f in m, "admin", `metrics field ${f}`, JSON.stringify(m));
    assert(m.totalFounders >= 2, "admin", "totalFounders>=2", String(m.totalFounders));
    record("admin", "Metrics 8/8 fields populated, reflect persona activity", { metrics: m });

    const f1 = await api("GET", "/api/v1/admin/founders?page=1&limit=2", { cookie });
    assert(f1.status === 200, "admin", "founders page", `status ${f1.status}`);
    record("admin", "Founders table paginated {data,meta}", { status: f1.status, meta: f1.json?.data?.meta ?? f1.json?.meta });

    for (const action of ["pause", "unpause", "close"]) {
      const r = await api("POST", "/api/v1/admin/tge", { cookie, body: { action } });
      assert([200, 201].includes(r.status), "admin", `tge ${action}`, `status ${r.status}`);
      record("admin", `TGE audit action: ${action} (${r.json?.data?.id})`, { status: r.status });
    }
  }

  // 9. Sign-out one persona to close the session-lifecycle loop
  {
    const out = await fetch(`${BASE}/api/auth/session`, { method: "DELETE", headers: { Cookie: cookies.regular } });
    record("regular", "Sign-out", { status: out.status });
    const me = await api("GET", "/api/v1/nft/me", { cookie: cookies.regular });
    assert(me.status === 401, "regular", "post-signout 401", `status ${me.status}`);
    record("regular", "Session revoked: /nft/me -> 401", { status: me.status });
  }

  writeEvidence();
  console.log(`\nDONE — ${evidence.length} evidence entries -> e2e/.phase4-evidence.json`);
  const hashes = evidence.filter((e) => e.txHash).length;
  console.log(`On-chain tx hashes captured: ${hashes}`);
}

main().catch((err) => {
  console.error("\nFAILED:", err.message);
  writeEvidence();
  process.exit(1);
});
