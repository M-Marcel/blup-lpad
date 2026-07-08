import type { Address } from "viem";
import { TARGET_CHAIN_ID, chainLabel } from "./chains";

const ZERO_ADDRESS: Address = "0x0000000000000000000000000000000000000000";

export type ContractAddresses = {
  genesisPresale: Address;
  presaleVesting: Address;
  actxToken: Address;
  usdc: Address;
  founderNft: Address;
  proofOfAction: Address;
};

// Contract addresses are deployment configuration, not source code: they live only
// in .env / .env.local (see .env.example for the full key list). Next.js statically
// inlines NEXT_PUBLIC_* vars at build time, so each must be referenced as a literal
// below — dynamic process.env[key] lookups are NOT inlined into the client bundle.
const asAddress = (value: string | undefined): Address =>
  (value ?? ZERO_ADDRESS) as Address;

const ADDRESSES: ContractAddresses = {
  genesisPresale: asAddress(process.env.NEXT_PUBLIC_GENESIS_PRESALE_ADDRESS),
  presaleVesting: asAddress(process.env.NEXT_PUBLIC_PRESALE_VESTING_ADDRESS),
  actxToken: asAddress(process.env.NEXT_PUBLIC_ACTX_TOKEN_ADDRESS),
  usdc: asAddress(process.env.NEXT_PUBLIC_USDC_ADDRESS),
  founderNft: asAddress(
    process.env.NEXT_PUBLIC_FOUNDER_NFT_ADDRESS ??
      process.env.NEXT_PUBLIC_GENESIS_NFT_ADDRESS
  ),
  proofOfAction: asAddress(process.env.NEXT_PUBLIC_PROOF_OF_ACTION_ADDRESS),
};

// Addresses the presale / claim flows cannot function without on any chain.
const REQUIRED_ADDRESSES: readonly (keyof ContractAddresses)[] = [
  "genesisPresale",
  "presaleVesting",
  "actxToken",
  "usdc",
];

export function getAddresses(): ContractAddresses {
  const missing = REQUIRED_ADDRESSES.filter(
    (key) => ADDRESSES[key] === ZERO_ADDRESS
  );
  if (missing.length > 0) {
    throw new Error(
      `Missing contract addresses for ${chainLabel(TARGET_CHAIN_ID)} ` +
        `(chain ${TARGET_CHAIN_ID}): ${missing.join(", ")}. ` +
        `Set the matching NEXT_PUBLIC_*_ADDRESS vars in .env.local.`
    );
  }
  return ADDRESSES;
}
