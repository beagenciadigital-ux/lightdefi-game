// Camada on-chain do LightDeFi Game — BNB Chain (chainId 56), LIGHT real
// (9 decimais). Desenho de escala: 16 tipos (cidades/artes), milhares de
// lotes NFT (supply por tipo, tokenId sequencial), mint em lote até
// MAX_BATCH. O contrato/ABI/bytecode vêm de "@/lib/contract-artifact".
// Leituras sempre limitadas: 16 tipos numa multicall, lotes do jogador
// paginados (tokensOfOwner offset/limit) — nunca varrer milhares de ids.
// Nenhuma chave/segredo aqui: quem assina é a carteira do jogador/dono.
import {
  createPublicClient,
  formatUnits,
  http,
  parseUnits,
  type Abi,
  type Address,
  type Hash,
  type PublicClient,
} from "viem";
import { bsc } from "viem/chains";
import {
  GAME_ABI,
  GAME_BYTECODE,
  LIGHT_TOKEN_ADDRESS,
  TYPE_SETUP,
} from "@/lib/contract-artifact";
import { TILES, type Rarity } from "@/lib/game-engine";

export const BSC_CHAIN_ID = 56;
export const LIGHT_DECIMALS = 9;
export const TYPE_COUNT = 16;
export const DEFAULT_MAX_BATCH = 50;
export const MY_LOTS_PAGE_SIZE = 24;
export const lightTokenAddress = LIGHT_TOKEN_ADDRESS as Address;
export const gameAbi = GAME_ABI as unknown as Abi;
export const gameBytecode = GAME_BYTECODE as `0x${string}`;

/** true só quando o artefato real (bytecode compilado) está no repo. */
export const hasRealBytecode =
  typeof GAME_BYTECODE === "string" &&
  GAME_BYTECODE.startsWith("0x") &&
  GAME_BYTECODE.length > 100;

export const bscScanTxUrl = (hash: string) => `https://bscscan.com/tx/${hash}`;
export const bscScanAddressUrl = (address: string) =>
  `https://bscscan.com/address/${address}`;

export const publicClient: PublicClient = createPublicClient({
  chain: bsc,
  transport: http("https://bsc-dataseed.binance.org"),
});

// ERC-20 mínimo do LIGHT (saldo, allowance, approve exato).
export const ERC20_ABI = [
  {
    type: "function", name: "balanceOf", stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function", name: "allowance", stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function", name: "approve", stateMutability: "nonpayable",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function", name: "decimals", stateMutability: "view",
    inputs: [], outputs: [{ name: "", type: "uint8" }],
  },
  {
    type: "function", name: "symbol", stateMutability: "view",
    inputs: [], outputs: [{ name: "", type: "string" }],
  },
] as const;

// ---------- formatação LIGHT (9 decimais) ----------
export function formatLight(wei: bigint | null | undefined): string {
  if (wei === null || wei === undefined) return "—";
  const raw = formatUnits(wei, LIGHT_DECIMALS);
  const [int, frac = ""] = raw.split(".");
  const intFmt = BigInt(int).toLocaleString("pt-BR");
  const fracTrim = frac.replace(/0+$/, "").slice(0, 4);
  return fracTrim ? `${intFmt},${fracTrim}` : intFmt;
}

export function formatBnb(wei: bigint | null | undefined): string {
  if (wei === null || wei === undefined) return "—";
  const n = Number(formatUnits(wei, 18));
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 6 });
}

/** "1.234,56" / "1234.56" -> wei (9 decimais). null se inválido/<=0. */
export function parseLightInput(value: string): bigint | null {
  const normalized = value.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,9})?$/.test(normalized)) return null;
  try {
    const wei = parseUnits(normalized, LIGHT_DECIMALS);
    return wei > 0n ? wei : null;
  } catch {
    return null;
  }
}

// ---------- tipos/cidades ----------
export const RARITY_BY_INDEX: Rarity[] = ["comum", "raro", "epico", "lendario"];
export function rarityFromIndex(index: number, boardPosition?: number): Rarity {
  if (index >= 0 && index < RARITY_BY_INDEX.length) return RARITY_BY_INDEX[index];
  if (boardPosition !== undefined) return TILES[boardPosition]?.rarity ?? "comum";
  return "comum";
}
export function boardPositionOfType(typeId: number): number {
  return TYPE_SETUP.boardPositions[typeId] ?? typeId;
}
export function typeName(typeId: number): string {
  return TILES[boardPositionOfType(typeId)]?.name ?? `Cidade ${typeId + 1}`;
}

// ---------- tipos normalizados ----------
export interface LotTypeOnChain {
  typeId: number;
  boardPosition: number;
  name: string;
  rarity: Rarity;
  priceWei: bigint;
  baseRentWei: bigint;
  supply: bigint;
  minted: bigint;
  remaining: bigint;
}

export interface LotOnChain {
  tokenId: bigint;
  typeId: number;
  boardPosition: number;
  name: string;
  rarity: Rarity;
  priceWei: bigint;
  baseRentWei: bigint;
  level: number;
  energyUntil: bigint; // unix seconds; 0 = nunca pagou
  exists: boolean;
  owner: Address | null;
  upgradeCostWei: bigint | null;
  rentWei: bigint | null;
  energyCostWei: bigint | null;
  energyActive: boolean;
  listing: { seller: Address; priceWei: bigint; active: boolean } | null;
}

export interface OnChainState {
  contract: Address;
  paused: boolean | null;
  feeBps: bigint | null;
  treasury: Address | null;
  owner: Address | null;
  totalSupply: bigint | null;
  maxBatch: number;
  types: LotTypeOnChain[];
  lightBalanceWei: bigint | null;
  myLotCount: bigint | null;
}

export interface MyLotsPage {
  lots: LotOnChain[];
  total: bigint;
  offset: number;
  limit: number;
}

// Retornos de tuple podem vir como array (outputs sem nome) ou objeto
// (outputs com nome), dependendo da ABI compilada — aceita os dois.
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
const toNum = (v: unknown): number => Number(toBig(v));
const toBool = (v: unknown): boolean => v === true;
const toAddr = (v: unknown): Address | null =>
  typeof v === "string" && /^0x[0-9a-fA-F]{40}$/.test(v) ? (v as Address) : null;

type Call = {
  address: Address;
  abi: Abi;
  functionName: string;
  args?: readonly unknown[];
};
type MulticallResult = { status: "success" | "failure"; result?: unknown };

async function multicall(calls: Call[]): Promise<MulticallResult[]> {
  const results = await publicClient.multicall({
    contracts: calls as never,
    allowFailure: true,
  });
  return results as unknown as MulticallResult[];
}
const okValue = (results: MulticallResult[], i: number) =>
  results[i]?.status === "success" ? results[i].result : undefined;

/**
 * Estado geral: os 16 tipos (getType), totalSupply, MAX_BATCH, paused/
 * feeBps/tesouro/dono e, com carteira, saldo LIGHT + nº de lotes meus.
 * Uma multicall limitada — nada de varrer tokenIds.
 */
export async function fetchOnChainState(
  contract: Address,
  account?: Address | null,
): Promise<OnChainState> {
  const calls: Call[] = [
    { address: contract, abi: gameAbi, functionName: "paused" },
    { address: contract, abi: gameAbi, functionName: "feeBps" },
    { address: contract, abi: gameAbi, functionName: "treasury" },
    { address: contract, abi: gameAbi, functionName: "owner" },
    { address: contract, abi: gameAbi, functionName: "totalSupply" },
    { address: contract, abi: gameAbi, functionName: "MAX_BATCH" },
    ...(account
      ? [
          { address: lightTokenAddress, abi: ERC20_ABI as unknown as Abi, functionName: "balanceOf", args: [account] } as Call,
          { address: contract, abi: gameAbi, functionName: "balanceOf", args: [account] } as Call,
        ]
      : []),
    ...Array.from({ length: TYPE_COUNT }, (_, typeId) => ({
      address: contract, abi: gameAbi, functionName: "getType", args: [BigInt(typeId)],
    }) as Call),
  ];
  const results = await multicall(calls);
  let cursor = 0;
  const paused = okValue(results, cursor++);
  const feeBps = okValue(results, cursor++);
  const treasury = okValue(results, cursor++);
  const contractOwner = okValue(results, cursor++);
  const totalSupply = okValue(results, cursor++);
  const maxBatchRaw = okValue(results, cursor++);
  let lightBalanceWei: bigint | null = null;
  let myLotCount: bigint | null = null;
  if (account) {
    const bal = okValue(results, cursor++);
    lightBalanceWei = bal === undefined ? null : toBig(bal);
    const count = okValue(results, cursor++);
    myLotCount = count === undefined ? null : toBig(count);
  }
  const types: LotTypeOnChain[] = Array.from({ length: TYPE_COUNT }, (_, typeId) => {
    const t = okValue(results, cursor++);
    const boardPosition = boardPositionOfType(typeId);
    const supply = toBig(pick(t, 3, ["supply"]));
    const minted = toBig(pick(t, 4, ["minted"]));
    return {
      typeId,
      boardPosition,
      name: typeName(typeId),
      rarity: rarityFromIndex(toNum(pick(t, 0, ["rarity"])), boardPosition),
      priceWei: toBig(pick(t, 1, ["price"])),
      baseRentWei: toBig(pick(t, 2, ["baseRent"])),
      supply,
      minted,
      remaining: supply > minted ? supply - minted : 0n,
    };
  });
  const maxBatch = maxBatchRaw === undefined ? DEFAULT_MAX_BATCH : toNum(maxBatchRaw);
  return {
    contract,
    paused: paused === undefined ? null : toBool(paused),
    feeBps: feeBps === undefined ? null : toBig(feeBps),
    treasury: toAddr(treasury),
    owner: toAddr(contractOwner),
    totalSupply: totalSupply === undefined ? null : toBig(totalSupply),
    maxBatch: maxBatch > 0 ? maxBatch : DEFAULT_MAX_BATCH,
    types,
    lightBalanceWei,
    myLotCount,
  };
}

function normalizeLot(
  tokenId: bigint,
  lot: unknown,
  listing: unknown,
  upgrade: unknown,
  rent: unknown,
  energyCost: unknown,
  energyActive: unknown,
  owner: unknown,
): LotOnChain {
  const typeId = toNum(pick(lot, 0, ["typeId"]));
  const boardPosition = boardPositionOfType(typeId);
  const seller = toAddr(pick(listing, 0, ["seller"]));
  const listingActive = toBool(pick(listing, 2, ["active"]));
  return {
    tokenId,
    typeId,
    boardPosition,
    name: typeName(typeId),
    rarity: rarityFromIndex(toNum(pick(lot, 1, ["rarity"])), boardPosition),
    priceWei: toBig(pick(lot, 2, ["price"])),
    baseRentWei: toBig(pick(lot, 3, ["baseRent"])),
    level: toNum(pick(lot, 4, ["level"])),
    energyUntil: toBig(pick(lot, 5, ["energyUntil"])),
    exists: lot === undefined ? false : toBool(pick(lot, 6, ["exists"])),
    owner: toAddr(owner),
    upgradeCostWei: upgrade === undefined ? null : toBig(upgrade),
    rentWei: rent === undefined ? null : toBig(rent),
    energyCostWei: energyCost === undefined ? null : toBig(energyCost),
    energyActive: toBool(energyActive),
    listing:
      listingActive && seller
        ? { seller, priceWei: toBig(pick(listing, 1, ["price"])), active: true }
        : null,
  };
}

export async function fetchLotsByIds(
  contract: Address,
  tokenIds: bigint[],
  knownOwner?: Address | null,
): Promise<LotOnChain[]> {
  if (tokenIds.length === 0) return [];
  const perLot = ["getLot", "listingOf", "upgradeCost", "rentAmount", "energyCost", "energyActive", "ownerOf"] as const;
  const results = await multicall(
    tokenIds.flatMap((id) =>
      perLot.map((fn) => ({
        address: contract, abi: gameAbi, functionName: fn, args: [id],
      }) as Call),
    ),
  );
  let cursor = 0;
  return tokenIds.map((tokenId) => {
    const lot = okValue(results, cursor++);
    const listing = okValue(results, cursor++);
    const upgrade = okValue(results, cursor++);
    const rent = okValue(results, cursor++);
    const energyCost = okValue(results, cursor++);
    const energyActive = okValue(results, cursor++);
    const owner = okValue(results, cursor++);
    const normalized = normalizeLot(
      tokenId, lot, listing, upgrade, rent, energyCost, energyActive, owner,
    );
    if (!normalized.owner && knownOwner) normalized.owner = knownOwner;
    return normalized;
  });
}

/** Meus lotes, paginado no contrato (offset/limit) — nunca varre a chain. */
export async function fetchMyLots(
  contract: Address,
  account: Address,
  offset: number,
  limit: number = MY_LOTS_PAGE_SIZE,
): Promise<MyLotsPage> {
  const result = (await publicClient.readContract({
    address: contract,
    abi: gameAbi,
    functionName: "tokensOfOwner",
    args: [account, BigInt(offset), BigInt(limit)],
  })) as unknown;
  const pageRaw = pick(result, 0, ["page", "tokenIds", "ids"]);
  const totalRaw = pick(result, 1, ["total"]);
  const tokenIds = Array.isArray(pageRaw) ? pageRaw.map(toBig) : [];
  const lots = await fetchLotsByIds(contract, tokenIds, account);
  return {
    lots,
    total: totalRaw === undefined ? BigInt(tokenIds.length) : toBig(totalRaw),
    offset,
    limit,
  };
}

/** Um lote pelo tokenId (marketplace sem indexador: compra por id). */
export async function fetchLot(
  contract: Address,
  tokenId: bigint,
): Promise<LotOnChain> {
  const [lot] = await fetchLotsByIds(contract, [tokenId]);
  return lot;
}

export async function readLightAllowance(
  owner: Address,
  spender: Address,
): Promise<bigint> {
  const value = await publicClient.readContract({
    address: lightTokenAddress,
    abi: ERC20_ABI,
    functionName: "allowance",
    args: [owner, spender],
  });
  return value as bigint;
}

export async function waitTx(hash: Hash) {
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") {
    throw new Error("A transação foi revertida na BNB Chain. Nada foi cobrado além do gas.");
  }
  return receipt;
}

// ---------- deploy (admin) ----------
/**
 * Monta os args do constructor a partir da ABI real: converte cada array do
 * TYPE_SETUP pro tipo exato que a ABI pede (uint8 -> number, uint256 ->
 * bigint), sem presumir a largura dos inteiros.
 * Constructor: (lightToken, treasury, baseURI, rarities[], prices[],
 * baseRents[], supplies[]).
 */
export function buildDeployArgs(treasury: Address, baseURI: string): unknown[] {
  const ctor = (gameAbi as unknown as Array<Record<string, unknown>>).find(
    (item) => item.type === "constructor",
  );
  const inputs = (ctor?.inputs as Array<{ type: string }> | undefined) ?? [];
  const arrays: ReadonlyArray<readonly unknown[]> = [
    TYPE_SETUP.rarities,
    TYPE_SETUP.pricesWei,
    TYPE_SETUP.baseRentsWei,
    TYPE_SETUP.supplies,
  ];
  const convertArray = (values: readonly unknown[], abiType: string) => {
    const bits = Number(abiType.replace(/[^0-9]/g, "")) || 256;
    return values.map((v) => (bits <= 32 ? Number(v) : BigInt(String(v))));
  };
  const args: unknown[] = [lightTokenAddress, treasury, baseURI];
  arrays.forEach((values, i) => {
    const abiType = inputs[3 + i]?.type ?? "uint256[]";
    args.push(convertArray(values, abiType));
  });
  return args;
}

// ---------- erros em pt-BR simples ----------
export function friendlyError(error: unknown): string {
  const raw =
    error instanceof Error
      ? `${error.message} ${(error as { shortMessage?: string }).shortMessage ?? ""}`
      : String(error ?? "");
  const msg = raw.toLowerCase();
  if (
    msg.includes("user rejected") || msg.includes("user denied") ||
    msg.includes("rejected the request") || msg.includes("4001")
  ) {
    return "Você recusou na carteira. Nada foi enviado.";
  }
  if (msg.includes("insufficient funds") || msg.includes("exceeds the balance")) {
    return "Saldo insuficiente: confira seu BNB (pro gas) e seu LIGHT.";
  }
  if (
    msg.includes("chain mismatch") || msg.includes("wrong chain") ||
    msg.includes("chain id") || msg.includes("network")
  ) {
    return "Rede errada: troque pra BNB Chain (56) na carteira e tente de novo.";
  }
  if (msg.includes("allowance") || msg.includes("transfer amount exceeds")) {
    return "Sem LIGHT suficiente ou sem autorização (approve) pro contrato gastar. Confira o saldo e aprove o valor exato.";
  }
  if (msg.includes("paused")) return "O contrato está pausado no momento.";
  if (
    msg.includes("sold out") || msg.includes("supply") ||
    msg.includes("exceeds") || msg.includes("remaining")
  ) {
    return "Não há lotes suficientes restantes dessa cidade pra essa quantidade.";
  }
  if (msg.includes("batch") || msg.includes("quantity") || msg.includes("too many")) {
    return "Quantidade acima do limite por transação (máx. 50 lotes). Diminua e tente de novo.";
  }
  if (msg.includes("not owner") || msg.includes("only owner") || msg.includes("not the owner")) {
    return "Essa ação só pode ser feita pelo dono do lote.";
  }
  if (msg.includes("not listed") || msg.includes("listing")) {
    return "Esse lote não está (mais) listado no marketplace.";
  }
  if (msg.includes("max level") || msg.includes("maximum")) {
    return "Esse lote já está no nível máximo (Prédio).";
  }
  if (msg.includes("nonexistent") || msg.includes("does not exist") || msg.includes("invalid token")) {
    return "Esse tokenId não existe (ainda não foi mintado).";
  }
  if (msg.includes("revertida") || msg.includes("reverted")) {
    return "A transação foi revertida na BNB Chain. Confira saldo/rede e tente de novo.";
  }
  const short = (error as { shortMessage?: string })?.shortMessage;
  if (short) return `Não deu: ${short}`;
  return "Não deu pra concluir. Confira a carteira, a rede (BNB Chain) e o saldo, e tente de novo.";
}
