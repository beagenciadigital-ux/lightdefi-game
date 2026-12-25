"use client";
// Preço do LIGHT em dólar, pra mostrar sempre "LIGHT + ≈US$" e ancorar os
// preços dos lotes em US$ (decisão do dono, 25/12/2026).
//
// Método (mesmo da LightDex): pool LIGHT/WBNB da PancakeSwap V2 na BNB
// Chain (reservas on-chain via factory.getPair) × BNB/USD do CoinGecko
// (keyless). Fallback gracioso: se a pool ou o CoinGecko falharem, usa o
// preço de referência abaixo e a tela avisa que é referência, não ao vivo.
// Nada de chave/segredo aqui.
import { useQuery } from "@tanstack/react-query";
import { formatUnits, parseUnits, type Address } from "viem";
import { lightTokenAddress, publicClient } from "@/lib/onchain";

/** Referência 25/12/2026: LIGHT ≈ US$ 0,000019 (fallback, não é cotação). */
export const REFERENCE_USD_PER_LIGHT = 0.000019;

// PancakeSwap V2 na BNB Chain (endereços públicos e estáveis).
const PANCAKE_FACTORY = "0xcA143Ce32Fe78f1f7019d7d551a6402fC5350c73" as Address;
const WBNB = "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c" as Address;

const FACTORY_ABI = [
  {
    type: "function", name: "getPair", stateMutability: "view",
    inputs: [
      { name: "tokenA", type: "address" },
      { name: "tokenB", type: "address" },
    ],
    outputs: [{ name: "pair", type: "address" }],
  },
] as const;

const PAIR_ABI = [
  {
    type: "function", name: "token0", stateMutability: "view",
    inputs: [], outputs: [{ name: "", type: "address" }],
  },
  {
    type: "function", name: "getReserves", stateMutability: "view",
    inputs: [],
    outputs: [
      { name: "reserve0", type: "uint112" },
      { name: "reserve1", type: "uint112" },
      { name: "blockTimestampLast", type: "uint32" },
    ],
  },
] as const;

export type LightPriceSource = "pool" | "referencia";

export interface LightUsdPrice {
  /** US$ por 1 LIGHT. */
  usdPerLight: number;
  source: LightPriceSource;
  /** BNB/USD usado no cálculo (só quando source = "pool"). */
  bnbUsd: number | null;
}

const REFERENCE_PRICE: LightUsdPrice = {
  usdPerLight: REFERENCE_USD_PER_LIGHT,
  source: "referencia",
  bnbUsd: null,
};

async function fetchBnbUsd(): Promise<number> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6_000);
  try {
    const res = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=binancecoin&vs_currencies=usd",
      { signal: controller.signal },
    );
    if (!res.ok) throw new Error(`CoinGecko ${res.status}`);
    const json = (await res.json()) as { binancecoin?: { usd?: number } };
    const usd = json.binancecoin?.usd;
    if (!usd || !Number.isFinite(usd) || usd <= 0) throw new Error("BNB/USD inválido");
    return usd;
  } finally {
    clearTimeout(timer);
  }
}

/** LIGHT em BNB pela pool LIGHT/WBNB (reservas on-chain). */
async function fetchLightInBnb(): Promise<number> {
  const pair = (await publicClient.readContract({
    address: PANCAKE_FACTORY,
    abi: FACTORY_ABI,
    functionName: "getPair",
    args: [lightTokenAddress, WBNB],
  })) as Address;
  if (!pair || /^0x0{40}$/i.test(pair)) throw new Error("Pool LIGHT/WBNB não encontrada");
  const [token0, reserves] = await Promise.all([
    publicClient.readContract({ address: pair, abi: PAIR_ABI, functionName: "token0" }) as Promise<Address>,
    publicClient.readContract({ address: pair, abi: PAIR_ABI, functionName: "getReserves" }) as Promise<readonly [bigint, bigint, number]>,
  ]);
  const [reserve0, reserve1] = reserves;
  const lightIsToken0 = token0.toLowerCase() === lightTokenAddress.toLowerCase();
  const reserveLight = lightIsToken0 ? reserve0 : reserve1;
  const reserveWbnb = lightIsToken0 ? reserve1 : reserve0;
  if (reserveLight === 0n || reserveWbnb === 0n) throw new Error("Pool sem liquidez");
  // LIGHT tem 9 decimais, WBNB tem 18.
  const lightAmount = Number(formatUnits(reserveLight, 9));
  const wbnbAmount = Number(formatUnits(reserveWbnb, 18));
  if (!(lightAmount > 0) || !(wbnbAmount > 0)) throw new Error("Reservas inválidas");
  return wbnbAmount / lightAmount;
}

/** Preço ao vivo; qualquer falha cai pra referência (nunca quebra a tela). */
export async function fetchLightUsdPrice(): Promise<LightUsdPrice> {
  try {
    const [lightInBnb, bnbUsd] = await Promise.all([fetchLightInBnb(), fetchBnbUsd()]);
    const usdPerLight = lightInBnb * bnbUsd;
    if (!Number.isFinite(usdPerLight) || usdPerLight <= 0) return REFERENCE_PRICE;
    return { usdPerLight, source: "pool", bnbUsd };
  } catch {
    return REFERENCE_PRICE;
  }
}

/**
 * Preço vigente pra UI: enquanto carrega (ou se falhar) usa a referência,
 * pra sempre mostrar LIGHT + ≈US$; quando o ao vivo chega, troca sozinho.
 */
export function useLightUsdPrice(): LightUsdPrice & { isLiveLoading: boolean } {
  const query = useQuery({
    queryKey: ["light-usd-price"],
    queryFn: fetchLightUsdPrice,
    staleTime: 60_000,
    refetchInterval: 120_000,
    retry: 1,
  });
  const data = query.data ?? REFERENCE_PRICE;
  return { ...data, isLiveLoading: query.isLoading };
}

// ---------- conversões e formatação ----------
export function lightWeiToUsd(
  wei: bigint | null | undefined,
  usdPerLight: number,
): number | null {
  if (wei === null || wei === undefined || !(usdPerLight > 0)) return null;
  const usd = Number(formatUnits(wei, 9)) * usdPerLight;
  return Number.isFinite(usd) ? usd : null;
}

/** "≈ US$ 2,30" (pt-BR). Valores bem pequenos ganham mais casas. */
export function formatUsdApprox(
  wei: bigint | null | undefined,
  usdPerLight: number,
): string {
  const usd = lightWeiToUsd(wei, usdPerLight);
  if (usd === null) return "≈ US$ —";
  const decimals = usd > 0 && usd < 0.01 ? 4 : 2;
  return `≈ US$ ${usd.toLocaleString("pt-BR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

/** Formata um valor em US$ já calculado (ex.: alvo digitado). */
export function formatUsdValue(usd: number | null | undefined): string {
  if (usd === null || usd === undefined || !Number.isFinite(usd)) return "US$ —";
  return `US$ ${usd.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/** US$ alvo -> LIGHT (wei, 9 decimais), arredondado pra milhar de LIGHT. */
export function usdToLightWei(usd: number, usdPerLight: number): bigint | null {
  if (!(usd > 0) || !(usdPerLight > 0) || !Number.isFinite(usd)) return null;
  const light = usd / usdPerLight;
  const rounded = Math.max(1_000, Math.round(light / 1_000) * 1_000);
  return parseUnits(String(rounded), 9);
}

/** "10" / "10,50" / "10.50" -> número. null se inválido/<=0. */
export function parseUsdInput(value: string): number | null {
  const normalized = value.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const n = Number(normalized);
  return Number.isFinite(n) && n > 0 ? n : null;
}
