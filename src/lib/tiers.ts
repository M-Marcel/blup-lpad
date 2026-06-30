export type TierId = "elite" | "legend";

export type Tier = {
  id: TierId;
  name: string;
  price: number;
  nftName: string;
  nftVariant: "standard" | "gold";
  tagline: string;
  perks: string[];
  accent: "blue" | "gold";
  previewImage: string;
};

// IPFS sample images for the tier-preview cards (real Genesis Founder artwork).
// Real per-tokenId artwork is resolved via tokenURI on the contract; these are
// the canonical samples for marketing surfaces.
const ELITE_PREVIEW =
  "https://ipfs.filebase.io/ipfs/bafybeifmrybgjccoxgh63qufwssy62lmkfbsgbjm6xfe3x4hew2u76lgoq/elite-001.png";
const LEGEND_PREVIEW =
  "https://ipfs.filebase.io/ipfs/bafybeibwlgjo6qpzqlctkazc2nnuefdkrl3i7huwhizo2xfwb3znlhdb2a/legend-001.png";

export const TIERS: Record<TierId, Tier> = {
  elite: {
    id: "elite",
    name: "Elite",
    price: 999,
    nftName: "Genesis Founder Elite",
    nftVariant: "standard",
    tagline: "Founding access to the BlessUP Network.",
    perks: [
      "Full SaaS license",
      "Genesis Founder Elite NFT",
      "Founder dashboard access",
      "Priority support queue",
    ],
    accent: "blue",
    previewImage: ELITE_PREVIEW,
  },
  legend: {
    id: "legend",
    name: "Legend",
    price: 1999,
    nftName: "Genesis Founder Legend",
    nftVariant: "gold",
    tagline: "Top-tier founder with the Legend NFT and extended perks.",
    perks: [
      "Everything in Elite",
      "Genesis Founder Legend NFT (limited)",
      "Private founder council",
      "Revenue share beta access",
    ],
    accent: "gold",
    previewImage: LEGEND_PREVIEW,
  },
};

export const UPGRADE_DELTA = TIERS.legend.price - TIERS.elite.price;
export const GENESIS_MAX_SUPPLY = 1000;
