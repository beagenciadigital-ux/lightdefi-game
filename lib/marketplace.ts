// Camada on-chain do Marketplace LightDeFi (contrato separado do jogo,
// BNB Chain 56, LIGHT real 9 decimais). Interface combinada com o contrato
// LightDeFiMarketplace.sol; ABI/bytecode vêm de "@/lib/marketplace-artifact"
// (gerado pelo script de compilação — não editar na mão).
//
// Leituras limitadas: vitrine paginada no contrato (getActiveListings),
// meus anúncios/ofertas só dos meus lotes (listingOf/offerOf em multicall).
// Sem indexador: oferta recebida se consulta por tokenId + endereço do
// ofertante. Nenhuma chave aqui: quem assina é a carteira do jogador/dono.
import type { Abi, Address } from "viem";
import {
  MARKETPLACE_ABI,
  MARKETPLACE_BYTECODE,
} from "@/lib/marketplace-artifact";
import {
  fetchLotsByIds,
  friendlyError,
  lightTokenAddress,
  publicClient,
  type LotOnChain,
} from "@/lib/onchain";

export const marketplaceAbi = MARKETPLACE_ABI as unknown as Abi;
export const marketplaceBytecode = MARKETPLACE_BYTECODE as `0x${string}`;

/** true só quando o artefato real (bytecode compilado) está no repo. */
export const hasRealMarketplaceBytecode =
  typeof MARKETPLACE_BYTECODE === "string" &&
  MARKETPLACE_BYTECODE.startsWith("0x") &&
  MARKETPLACE_BYTECODE.length > 100;

const abiFunctionNames = new Set(
  (marketplaceAbi as unknown as Array<Record<string, unknown>>)
    .filter((item) => item.type === "function")
    .map((item) => String(item.name)),
);
export const marketplaceAbiHas = (functionName: string) =>
  abiFunctionNames.has(functionName);

/**
 * true quando o artefato já traz o fluxo do dinheiro (aluguel com taxa +
 * conversão). Sem isso, o /admin NÃO publica: publicar artefato velho
 * criaria um marketplace sem payRent/conversão.
 */
export const hasMarketplaceRentFlow =
  marketplaceAbiHas("payRent") &&
  marketplaceAbiHas("convertPending") &&
  marketplaceAbiHas("setRentFeeBps") &&
  marketplaceAbiHas("setAutoConvert");

/** Taxas iniciais do deploy: 2,5% plataforma + 2,5% royalty. */
export const DEFAULT_PLATFORM_FEE_BPS = 250;
export const DEFAULT_ROYALTY_BPS = 250;
/** Teto da tela do admin: 10% cada, soma até 20%. */
export const MAX_FEE_BPS_EACH = 1_000;
export const MAX_FEE_BPS_TOTAL = 2_000;

export const LISTINGS_PAGE_SIZE = 12;
export const DURATION_OPTIONS = [
  { days: 7, label: "7 dias" },
  { days: 30, label: "30 dias" },
  { days: 90, label: "90 dias" },
] as const;
export const daysToSeconds = (days: number) => BigInt(days * 24 * 60 * 60);

// ERC-721 mínimo do NFT do jogo (approve do lote pro marketplace).
export const ERC721_ABI = [
  {
    type: "function", name: "getApproved", stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ name: "", type: "address" }],
  },
  {
    type: "function", name: "isApprovedForAll", stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "operator", type: "address" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function", name: "approve", stateMutability: "nonpayable",
    inputs: [
      { name: "to", type: "address" },
      { name: "tokenId", type: "uint256" },
    ],
    outputs: [],
  },
] as const;

// ---------- bps <-> % ----------
/** 250 -> "2,5%"; 1000 -> "10%". */
export function formatBpsPercent(bps: bigint | number | null | undefined): string {
  if (bps === null || bps === undefined) return "—";
  const pct = Number(bps) / 100;
  return `${pct.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
}

/** "2,5" / "2.5" / "10" -> bps (250/250/1000). null se inválido. */
export function parsePercentInput(value: string): number | null {
  const normalized = value.trim().replace(/\s/g, "").replace(",", ".").replace(/%$/, "");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const bps = Math.round(Number(normalized) * 100);
  return Number.isFinite(bps) && bps >= 0 ? bps : null;
}

// ---------- tipos normalizados ----------
export interface MarketplaceState {
  address: Address;
  owner: Address | null;
  nft: Address | null;
  lightToken: Address | null;
  treasury: Address | null;
  royaltyReceiver: Address | null;
  platformFeeBps: bigint | null;
  royaltyBps: bigint | null;
  paused: boolean | null;
  // Tesouro/conversão (fluxo do dinheiro, 25/12/2026). null = contrato
  // publicado ainda não expõe (leitura tolerante, tela avisa).
  rentFeeBps: bigint | null;
  autoConvert: boolean | null;
  slippageBps: bigint | null;
  addToLiquidity: boolean | null;
  pendingTreasuryLightWei: bigint | null;
}

/** Padrões do contrato: taxa de aluguel 5%, slippage 3%. */
export const DEFAULT_RENT_FEE_BPS = 500;
export const DEFAULT_SLIPPAGE_BPS = 300;
/** Tetos do contrato: taxa de aluguel e slippage até 20% cada. */
export const MAX_RENT_FEE_BPS = 2_000;
export const MAX_SLIPPAGE_BPS = 2_000;

/** Split do aluguel: dono do lote recebe o resto, taxa do jogo é retida. */
export function splitRent(
  rentWei: bigint,
  rentFeeBps: bigint | number | null | undefined,
): { ownerWei: bigint; feeWei: bigint } {
  const bps = rentFeeBps === null || rentFeeBps === undefined
    ? BigInt(DEFAULT_RENT_FEE_BPS)
    : BigInt(rentFeeBps);
  const feeWei = (rentWei * bps) / 10_000n;
  return { ownerWei: rentWei - feeWei, feeWei };
}

export interface MarketListing {
  tokenId: bigint;
  seller: Address;
  priceWei: bigint;
  expiresAt: bigint; // unix seconds
  active: boolean;
  expired: boolean;
  /** Arte/nome/raridade/nível do lote (null se a leitura do lote falhar). */
  lot: LotOnChain | null;
  /** Minha oferta ativa nesse lote, quando carteira conectada. */
  myOffer: MarketOffer | null;
}

export interface MarketOffer {
  tokenId: bigint;
  bidder: Address;
  amountWei: bigint;
  expiresAt: bigint;
  active: boolean;
  expired: boolean;
}

export interface ListingsPage {
  listings: MarketListing[];
  total: bigint;
  offset: number;
  limit: number;
}

export interface MyMarketStatus {
  /** tokenId (string) -> meu anúncio ativo nesse lote. */
  listings: Record<string, MarketListing>;
  /** tokenId (string) -> minha oferta ativa nesse lote. */
  offers: Record<string, MarketOffer>;
}

// Retornos podem vir como array ou objeto conforme a ABI — aceita os dois.
function pick(result: unknown, index: number, names: string[]): unknown {
  if (Array.isArray(result)) return result[index];
  if (result && typeof result === "object") {
    const obj = result as Record<string, unknown>;
    for (const name of names) if (name in obj) return obj[name];
    return Object.values(obj)[index];
  }
  return undefined;
}
const toBig = (v: unknown): bigint => {
  if (typeof v === "bigint") return v;
  if (typeof v === "number") return BigInt(Math.trunc(v));
  if (typeof v === "string" && /^-?\d+$/.test(v)) return BigInt(v);
  return 0n;
};
const toBool = (v: unknown): boolean => v === true;
const toAddr = (v: unknown): Address | null =>
  typeof v === "string" && /^0x[0-9a-fA-F]{40}$/.test(v) ? (v as Address) : null;
const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

type Call = {
  address: Address;
  abi: Abi;
  functionName: string;
  args?: readonly unknown[];
};
type MulticallResult = { status: "success" | "failure"; result?: unknown };

async function multicall(calls: Call[]): Promise<MulticallResult[]> {
  if (calls.length === 0) return [];
  // Função fora da ABI (artefato ainda não regenerado): falha tolerante
  // naquele item, sem derrubar a leitura inteira.
  const present = calls.map(
    (call) =>
      call.abi !== marketplaceAbi || marketplaceAbiHas(call.functionName),
  );
  const runnable = calls.filter((_, i) => present[i]);
  const results = runnable.length
    ? ((await publicClient.multicall({
        contracts: runnable as never,
        allowFailure: true,
      })) as unknown as MulticallResult[])
    : [];
  let cursor = 0;
  return present.map((ok) =>
    ok ? results[cursor++] : { status: "failure" as const },
  );
}
const okValue = (results: MulticallResult[], i: number) =>
  results[i]?.status === "success" ? results[i].result : undefined;

const nowSeconds = () => BigInt(Math.floor(Date.now() / 1000));

function normalizeListing(
  tokenId: bigint,
  raw: unknown,
): Omit<MarketListing, "lot" | "myOffer"> | null {
  const seller = toAddr(pick(raw, 0, ["seller"]));
  const active = toBool(pick(raw, 3, ["active"]));
  if (!active || !seller || seller.toLowerCase() === ZERO_ADDRESS) return null;
  const expiresAt = toBig(pick(raw, 2, ["expiresAt"]));
  return {
    tokenId,
    seller,
    priceWei: toBig(pick(raw, 1, ["price"])),
    expiresAt,
    active,
    expired: expiresAt > 0n && expiresAt <= nowSeconds(),
  };
}

function normalizeOffer(
  tokenId: bigint,
  bidder: Address,
  raw: unknown,
): MarketOffer | null {
  const active = toBool(pick(raw, 2, ["active"]));
  const amountWei = toBig(pick(raw, 0, ["amount"]));
  if (!active || amountWei === 0n) return null;
  const expiresAt = toBig(pick(raw, 1, ["expiresAt"]));
  return {
    tokenId,
    bidder,
    amountWei,
    expiresAt,
    active,
    expired: expiresAt > 0n && expiresAt <= nowSeconds(),
  };
}

// ---------- leituras ----------
/** Estado do marketplace: dono, NFT, LIGHT, tesouro, royalty, taxas, pausa. */
export async function fetchMarketplaceState(
  market: Address,
): Promise<MarketplaceState> {
  const fns = [
    "owner", "nft", "lightToken", "treasury", "royaltyReceiver",
    "platformFeeBps", "royaltyBps", "paused",
    "rentFeeBps", "autoConvert", "slippageBps", "addToLiquidity",
    "pendingTreasuryLight",
  ] as const;
  const results = await multicall(
    fns.map((functionName) => ({ address: market, abi: marketplaceAbi, functionName })),
  );
  const get = (i: number) => okValue(results, i);
  const bigOrNull = (i: number) => (get(i) === undefined ? null : toBig(get(i)));
  const boolOrNull = (i: number) => (get(i) === undefined ? null : toBool(get(i)));
  return {
    address: market,
    owner: toAddr(get(0)),
    nft: toAddr(get(1)),
    lightToken: toAddr(get(2)),
    treasury: toAddr(get(3)),
    royaltyReceiver: toAddr(get(4)),
    platformFeeBps: bigOrNull(5),
    royaltyBps: bigOrNull(6),
    paused: boolOrNull(7),
    rentFeeBps: bigOrNull(8),
    autoConvert: boolOrNull(9),
    slippageBps: bigOrNull(10),
    addToLiquidity: boolOrNull(11),
    pendingTreasuryLightWei: bigOrNull(12),
  };
}

/**
 * Vitrine paginada (getActiveListings), filtrando expirados e enriquecendo
 * cada anúncio com arte/nome/raridade/nível do lote. Com carteira, traz
 * também minha oferta em cada lote da página.
 */
export async function fetchActiveListings(
  market: Address,
  gameContract: Address,
  offset: number,
  limit: number = LISTINGS_PAGE_SIZE,
  account?: Address | null,
): Promise<ListingsPage> {
  const result = (await publicClient.readContract({
    address: market,
    abi: marketplaceAbi,
    functionName: "getActiveListings",
    args: [BigInt(offset), BigInt(limit)],
  })) as unknown;
  const idsRaw = pick(result, 0, ["tokenIds", "ids"]);
  const sellersRaw = pick(result, 1, ["sellers"]);
  const pricesRaw = pick(result, 2, ["prices"]);
  const expiresRaw = pick(result, 3, ["expiresAts", "expiresAt"]);
  const totalRaw = pick(result, 4, ["total"]);
  const tokenIds = Array.isArray(idsRaw) ? idsRaw.map(toBig) : [];
  const sellers = Array.isArray(sellersRaw) ? sellersRaw : [];
  const prices = Array.isArray(pricesRaw) ? pricesRaw : [];
  const expires = Array.isArray(expiresRaw) ? expiresRaw : [];
  const now = nowSeconds();

  const base = tokenIds
    .map((tokenId, i) => {
      const seller = toAddr(sellers[i]);
      const expiresAt = toBig(expires[i]);
      if (!seller || seller.toLowerCase() === ZERO_ADDRESS) return null;
      return {
        tokenId,
        seller,
        priceWei: toBig(prices[i]),
        expiresAt,
        active: true,
        expired: expiresAt > 0n && expiresAt <= now,
      };
    })
    .filter((l): l is NonNullable<typeof l> => l !== null && !l.expired);

  const [lots, myOffers] = await Promise.all([
    fetchLotsByIds(gameContract, base.map((l) => l.tokenId)).catch(() => []),
    account
      ? multicall(
          base.map((l) => ({
            address: market, abi: marketplaceAbi, functionName: "offerOf",
            args: [l.tokenId, account],
          })),
        )
      : Promise.resolve([] as MulticallResult[]),
  ]);
  const lotById = new Map(lots.map((lot) => [lot.tokenId.toString(), lot]));

  return {
    listings: base.map((l, i) => ({
      ...l,
      lot: lotById.get(l.tokenId.toString()) ?? null,
      myOffer: account
        ? normalizeOffer(l.tokenId, account, okValue(myOffers, i))
        : null,
    })),
    total: totalRaw === undefined ? BigInt(base.length) : toBig(totalRaw),
    offset,
    limit,
  };
}

/** Um anúncio pelo tokenId (null se não houver anúncio ativo). */
export async function fetchListing(
  market: Address,
  tokenId: bigint,
): Promise<Omit<MarketListing, "lot" | "myOffer"> | null> {
  const raw = await publicClient.readContract({
    address: market,
    abi: marketplaceAbi,
    functionName: "listingOf",
    args: [tokenId],
  });
  return normalizeListing(tokenId, raw);
}

/** Uma oferta pelo tokenId + ofertante (null se não houver oferta ativa). */
export async function fetchOffer(
  market: Address,
  tokenId: bigint,
  bidder: Address,
): Promise<MarketOffer | null> {
  const raw = await publicClient.readContract({
    address: market,
    abi: marketplaceAbi,
    functionName: "offerOf",
    args: [tokenId, bidder],
  });
  return normalizeOffer(tokenId, bidder, raw);
}

/** Meus anúncios e minhas ofertas nos lotes informados (multicall limitada). */
export async function fetchMyMarketStatus(
  market: Address,
  account: Address,
  tokenIds: bigint[],
): Promise<MyMarketStatus> {
  if (tokenIds.length === 0) return { listings: {}, offers: {} };
  const results = await multicall(
    tokenIds.flatMap((tokenId) => [
      { address: market, abi: marketplaceAbi, functionName: "listingOf", args: [tokenId] } as Call,
      { address: market, abi: marketplaceAbi, functionName: "offerOf", args: [tokenId, account] } as Call,
    ]),
  );
  const listings: MyMarketStatus["listings"] = {};
  const offers: MyMarketStatus["offers"] = {};
  tokenIds.forEach((tokenId, i) => {
    const listing = normalizeListing(tokenId, okValue(results, i * 2));
    if (listing && listing.seller.toLowerCase() === account.toLowerCase()) {
      listings[tokenId.toString()] = { ...listing, lot: null, myOffer: null };
    }
    const offer = normalizeOffer(tokenId, account, okValue(results, i * 2 + 1));
    if (offer) offers[tokenId.toString()] = offer;
  });
  return { listings, offers };
}

/** Divisão de um preço: taxa da plataforma, royalty e quanto o vendedor recebe. */
export async function fetchQuoteFees(
  market: Address,
  priceWei: bigint,
): Promise<{ platformFeeWei: bigint; royaltyWei: bigint; sellerWei: bigint } | null> {
  try {
    const raw = await publicClient.readContract({
      address: market,
      abi: marketplaceAbi,
      functionName: "quoteFees",
      args: [priceWei],
    });
    return {
      platformFeeWei: toBig(pick(raw, 0, ["platformFee"])),
      royaltyWei: toBig(pick(raw, 1, ["royalty"])),
      sellerWei: toBig(pick(raw, 2, ["sellerAmount"])),
    };
  } catch {
    return null;
  }
}

/** O marketplace já pode transferir esse lote? (approve do token ou geral) */
export async function readNftApproval(
  gameContract: Address,
  tokenId: bigint,
  owner: Address,
  spender: Address,
): Promise<boolean> {
  const results = await multicall([
    { address: gameContract, abi: ERC721_ABI as unknown as Abi, functionName: "getApproved", args: [tokenId] },
    { address: gameContract, abi: ERC721_ABI as unknown as Abi, functionName: "isApprovedForAll", args: [owner, spender] },
  ]);
  const approved = toAddr(okValue(results, 0));
  if (approved && approved.toLowerCase() === spender.toLowerCase()) return true;
  return toBool(okValue(results, 1));
}

// ---------- deploy (admin) ----------
/**
 * Args do constructor (nft, lightToken, treasury, platformFeeBps,
 * royaltyBps) com o tipo inteiro exato que a ABI pede (uint16 -> number,
 * uint256 -> bigint), sem presumir a largura.
 */
export function buildMarketplaceDeployArgs(
  nft: Address,
  treasury: Address,
  platformFeeBps: number = DEFAULT_PLATFORM_FEE_BPS,
  royaltyBps: number = DEFAULT_ROYALTY_BPS,
): unknown[] {
  const ctor = (marketplaceAbi as unknown as Array<Record<string, unknown>>).find(
    (item) => item.type === "constructor",
  );
  const inputs = (ctor?.inputs as Array<{ type: string }> | undefined) ?? [];
  const intArg = (value: number, index: number) => {
    const bits = Number((inputs[index]?.type ?? "uint256").replace(/[^0-9]/g, "")) || 256;
    return bits <= 32 ? value : BigInt(value);
  };
  return [
    nft,
    lightTokenAddress,
    treasury,
    intArg(platformFeeBps, 3),
    intArg(royaltyBps, 4),
  ];
}

// ---------- exibição ----------
/** "expira em 12/01/2027 (faltam 5 dias)" / "expirado em …". */
export function formatExpiry(expiresAt: bigint): string {
  if (expiresAt <= 0n) return "sem expiração";
  const date = new Date(Number(expiresAt) * 1000);
  const dateText = date.toLocaleDateString("pt-BR");
  const diffSeconds = Number(expiresAt) - Math.floor(Date.now() / 1000);
  if (diffSeconds <= 0) return `expirou em ${dateText}`;
  const days = Math.floor(diffSeconds / 86_400);
  if (days >= 1) return `expira em ${dateText} (faltam ${days} dia${days > 1 ? "s" : ""})`;
  const hours = Math.max(1, Math.floor(diffSeconds / 3_600));
  return `expira em ${dateText} (faltam ${hours}h)`;
}

// ---------- erros em pt-BR ----------
/** Erros do marketplace em pt-BR simples, reaproveitando friendlyError. */
export function marketplaceFriendlyError(error: unknown): string {
  const raw =
    error instanceof Error
      ? `${error.message} ${(error as { shortMessage?: string }).shortMessage ?? ""}`
      : String(error ?? "");
  const msg = raw.toLowerCase();
  if (msg.includes("expired")) {
    return "Esse anúncio/oferta já expirou. Atualize a página e tente outro.";
  }
  if (msg.includes("offer already active")) {
    return "Você já tem uma oferta ativa nesse lote. Cancele a atual (o LIGHT volta) antes de ofertar de novo.";
  }
  if (msg.includes("already listed")) {
    return "Esse lote já tem anúncio ativo. Cancele o atual antes de anunciar de novo.";
  }
  if (msg.includes("not seller") || msg.includes("not the seller")) {
    return "Só quem anunciou pode cancelar esse anúncio.";
  }
  if (msg.includes("seller cannot buy") || msg.includes("own listing")) {
    return "Você não pode comprar o seu próprio anúncio.";
  }
  if (msg.includes("cannot offer on own") || msg.includes("cannot accept own")) {
    return "Esse lote é seu: não dá pra ofertar nem aceitar a própria oferta nele.";
  }
  if (msg.includes("not token owner")) {
    return "Esse lote não é da sua carteira (ou não é mais). Só o dono pode anunciar/aceitar oferta.";
  }
  if (msg.includes("seller no longer owns")) {
    return "O vendedor não é mais o dono desse lote. Esse anúncio não vale mais.";
  }
  if (msg.includes("not listed")) {
    return "Esse lote não está (mais) anunciado no marketplace.";
  }
  if (msg.includes("no active offer") || msg.includes("no offer")) {
    return "Não achei oferta ativa desse endereço nesse lote. Confira o número do lote e o endereço do ofertante.";
  }
  if (msg.includes("already paused")) return "O marketplace já está pausado.";
  if (msg.includes("not paused")) return "O marketplace não está pausado.";
  if (msg.includes("fee") && (msg.includes("high") || msg.includes("max") || msg.includes("exceed"))) {
    return "Taxa acima do teto permitido pelo contrato.";
  }
  if (msg.includes("duration")) {
    return "Duração inválida pro anúncio/oferta. Escolha 7, 30 ou 90 dias.";
  }
  if (
    (msg.includes("price") || msg.includes("amount")) &&
    (msg.includes("zero") || msg.includes("invalid"))
  ) {
    return "Valor inválido: informe um valor em LIGHT maior que zero.";
  }
  if (
    msg.includes("not approved") || msg.includes("approval") ||
    msg.includes("transfer caller") || msg.includes("erc721")
  ) {
    return "Falta autorizar (approve) o marketplace a transferir esse lote NFT. Aprove na carteira e tente de novo.";
  }
  if (msg.includes("paused")) return "O marketplace está pausado no momento.";
  if (msg.includes("owner cannot pay rent")) {
    return "Você é o dono desse lote: aluguel é pago por quem joga no lote dos outros.";
  }
  if (msg.includes("energy")) {
    return "A energia desse lote está vencida: aluguel só com energia ativa (o dono precisa pagar a conta de energia).";
  }
  if (msg.includes("slippage") && msg.includes("too high")) {
    return "Slippage acima do teto do contrato (20%).";
  }
  if (msg.includes("rent fee") && msg.includes("too high")) {
    return "Taxa de aluguel acima do teto do contrato (20%).";
  }
  if (msg.includes("slippage") || msg.includes("insufficient output") || msg.includes("conversion failed")) {
    return "A conversão pra BNB não fechou dentro do slippage. O LIGHT fica pendente — tente converter de novo em instantes.";
  }
  if (msg.includes("nothing pending") || msg.includes("nothing to convert") || msg.includes("no pending")) {
    return "Não há LIGHT retido pendente pra converter agora.";
  }
  if (msg.includes("rent") && (msg.includes("zero") || msg.includes("invalid"))) {
    return "Aluguel desse lote está zerado/inválido no contrato do jogo.";
  }
  return friendlyError(error);
}
