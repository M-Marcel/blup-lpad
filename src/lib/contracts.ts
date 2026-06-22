import type { Address } from "viem";
import { TARGET_CHAIN_ID } from "./chains";

const ZERO_ADDRESS: Address = "0x0000000000000000000000000000000000000000";

export type ContractAddresses = {
  genesisPresale: Address;
  presaleVesting: Address;
  actxToken: Address;
  usdc: Address;
  founderNft: Address;
  proofOfAction: Address;
};

const ADDRESSES: Record<number, ContractAddresses> = {
  // Base Sepolia — launch-kit deployment owned by 0x3949...6FFE (env-overridable; deployed 2026-06-19, branch e2e-full-test)
  84532: {
    genesisPresale: (process.env.NEXT_PUBLIC_GENESIS_PRESALE_ADDRESS ??
      "0x85BfB3ac8e721a4638D698a346A3712595f4F985") as Address,
    presaleVesting: (process.env.NEXT_PUBLIC_PRESALE_VESTING_ADDRESS ??
      "0x7DB1b62c68C17d44C63c0D94b68026F23Ca4E614") as Address,
    actxToken: (process.env.NEXT_PUBLIC_ACTX_TOKEN_ADDRESS ??
      "0x901703625566C59EC59C81FD700f1bC59c41Fb6A") as Address,
    usdc: (process.env.NEXT_PUBLIC_USDC_ADDRESS ??
      "0xb3fd4A459d261224C202ECc21a2438093b71E56f") as Address,
    founderNft: (process.env.NEXT_PUBLIC_FOUNDER_NFT_ADDRESS ??
      process.env.NEXT_PUBLIC_GENESIS_NFT_ADDRESS ??
      "0x667F0B92a0E31C062E953533Ca0A325Ac9AcB877") as Address,
    proofOfAction: (process.env.NEXT_PUBLIC_PROOF_OF_ACTION_ADDRESS ??
      "0x9B34D48dc79D9FA0A08005F89e6FE4d0AFB08B11") as Address,
  },
  8453: {
    genesisPresale: ZERO_ADDRESS,
    presaleVesting: ZERO_ADDRESS,
    actxToken: ZERO_ADDRESS,
    usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    founderNft: ZERO_ADDRESS,
    proofOfAction: ZERO_ADDRESS,
  },
};

export function getAddresses(): ContractAddresses {
  const addrs = ADDRESSES[TARGET_CHAIN_ID];
  if (!addrs) {
    throw new Error(
      `No contract addresses configured for chain ${TARGET_CHAIN_ID}`
    );
  }
  if (
    TARGET_CHAIN_ID === 8453 &&
    addrs.genesisPresale === ZERO_ADDRESS
  ) {
    throw new Error(
      "Mainnet deployment requires real contract addresses. " +
        "genesisPresale is still zero-address on Base mainnet."
    );
  }
  return addrs;
}
