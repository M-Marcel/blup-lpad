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
  84532: {
    genesisPresale: "0xCA80AD5451A16a5CA839c1479bb204BD08b7Ea14",
    presaleVesting: "0x272e13c481988c6C9063bd03A7E821d8C14C3C95",
    actxToken: "0xBB0C800d8Ab9B9c9B27A9adf1D00500E17186FCB",
    usdc: "0x629918522953CA634F4d3D2e70cdf8eAe5118870",
    founderNft: (process.env.NEXT_PUBLIC_FOUNDER_NFT_ADDRESS ??
      "0xCcd6e292802eF5A6bC89E2Bf35ef690EB9b36A1a") as Address,
    proofOfAction: (process.env.NEXT_PUBLIC_PROOF_OF_ACTION_ADDRESS ??
      ZERO_ADDRESS) as Address,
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
