// Coleção NFT LightDeFi Game — arte única por terreno (public/nfts/).
// Metadados prontos pra fase on-chain em public/nfts/metadata/<id>.json.
export const NFT_ART: Record<number, string> = {
  1: "/nfts/nft-01-sao-carlos.jpg",
  2: "/nfts/nft-02-cerrado.jpg",
  4: "/nfts/nft-04-araraquara.jpg",
  6: "/nfts/nft-06-ribeirao-preto.jpg",
  8: "/nfts/nft-08-campinas.jpg",
  10: "/nfts/nft-10-curitiba.jpg",
  11: "/nfts/nft-11-fazenda.jpg",
  13: "/nfts/nft-13-belo-horizonte.jpg",
  15: "/nfts/nft-15-goiania.jpg",
  16: "/nfts/nft-16-sertao.jpg",
  18: "/nfts/nft-18-salvador.jpg",
  20: "/nfts/nft-20-fortaleza.jpg",
  22: "/nfts/nft-22-natal.jpg",
  24: "/nfts/nft-24-brasilia.jpg",
  25: "/nfts/nft-25-sao-paulo.jpg",
  27: "/nfts/nft-27-coroa-solar.jpg",
};

export const RARITY_FRAME: Record<string, { frame: string; glow: string; chip: string; label: string }> = {
  comum: {
    frame: "border-slate-400",
    glow: "shadow-[0_0_10px_rgba(148,163,184,.45)]",
    chip: "bg-slate-500 text-white",
    label: "Comum",
  },
  raro: {
    frame: "border-sky-400",
    glow: "shadow-[0_0_14px_rgba(56,189,248,.65)]",
    chip: "bg-sky-500 text-white",
    label: "Raro",
  },
  epico: {
    frame: "border-violet-500",
    glow: "shadow-[0_0_16px_rgba(139,92,246,.75)]",
    chip: "bg-violet-600 text-white",
    label: "Épico",
  },
  lendario: {
    frame: "border-amber-300",
    glow: "shadow-[0_0_20px_rgba(251,191,36,.9)]",
    chip: "bg-gradient-to-r from-amber-400 to-yellow-500 text-stone-900",
    label: "Lendário",
  },
};
