"use client";
// Modo ON-CHAIN ("Jogar valendo LIGHT") em escala: 16 cidades/tipos com
// milhares de lotes NFT na BNB Chain, mint em lote (até MAX_BATCH numa tx),
// meus lotes paginados e marketplace por tokenId (listagem global depende
// do indexador de eventos — próximo passo, sem varrer a chain no navegador).
// Separado do treino grátis (créditos do jogo, sem valor).
import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  useAccount, useBalance, useSwitchChain, useWalletClient,
} from "wagmi";
import { bsc } from "wagmi/chains";
import {
  AlertTriangle, ChevronLeft, ChevronRight, Coins, Crown, ExternalLink,
  Flame, Gem, Loader2, Minus, Plus, RefreshCw, Search, ShoppingBag,
  Wallet, Zap, ZapOff,
} from "lucide-react";
import type { Abi, Address, Hash } from "viem";
import { ConnectButton } from "./connect-button";
import { Marketplace } from "./marketplace";
import { RARITY_STYLE } from "./board";
import { NFT_ART, RARITY_FRAME } from "@/lib/nfts";
import { LEVEL_NAMES } from "@/lib/game-engine";
import { shortAddress } from "@/lib/format";
import { useGameContractAddress } from "@/lib/game-config";
import { useMarketplaceAddress } from "@/lib/marketplace-config";
import { formatUsdApprox, useLightUsdPrice } from "@/lib/light-price";
import {
  fetchMarketplaceState, formatBpsPercent, marketplaceAbi,
  marketplaceAbiHas, splitRent,
} from "@/lib/marketplace";
import {
  BSC_CHAIN_ID, ERC20_ABI, MY_LOTS_PAGE_SIZE, bscScanAddressUrl,
  bscScanTxUrl, fetchLot, fetchMyLots, fetchOnChainState, formatBnb,
  formatLight, friendlyError, gameAbi, lightTokenAddress,
  readLightAllowance, waitTx, type LotOnChain, type LotTypeOnChain,
} from "@/lib/onchain";

type TxPhase = "approve" | "wallet" | "confirming" | "done" | "error";
interface TxStatus {
  key: string;
  label: string;
  phase: TxPhase;
  hash?: Hash;
  message?: string;
}
const PHASE_TEXT: Record<TxPhase, string> = {
  approve: "Autorizando o LIGHT (approve exato do total)… confirme na carteira.",
  wallet: "Confirme a transação na sua carteira…",
  confirming: "Transação enviada. Aguardando confirmação na BNB Chain…",
  done: "Confirmado na BNB Chain!",
  error: "Não deu.",
};

const fmtInt = (n: bigint | number) => Number(n).toLocaleString("pt-BR");

function energyLabel(lot: LotOnChain): { text: string; active: boolean } {
  if (lot.energyActive) {
    const until = Number(lot.energyUntil);
    const date = until > 0 ? new Date(until * 1000).toLocaleDateString("pt-BR") : null;
    return { text: date ? `energia ativa até ${date}` : "energia ativa", active: true };
  }
  return { text: "energia vencida", active: false };
}

export function OnchainGame() {
  const { address: contract, ready } = useGameContractAddress();
  const { address: account, isConnected, chainId } = useAccount();
  const { switchChain, isPending: switching } = useSwitchChain();
  const { data: walletClient } = useWalletClient({ chainId: BSC_CHAIN_ID });
  const queryClient = useQueryClient();
  const [tx, setTx] = useState<TxStatus | null>(null);
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [myPage, setMyPage] = useState(0);
  const [lookupInput, setLookupInput] = useState("");
  const [lookupId, setLookupId] = useState<bigint | null>(null);
  const wrongChain = isConnected && chainId !== BSC_CHAIN_ID;
  const marketplace = useMarketplaceAddress();
  const lightPrice = useLightUsdPrice();
  const marketStateQuery = useQuery({
    queryKey: ["marketplace-state", marketplace.address],
    queryFn: () => fetchMarketplaceState(marketplace.address as Address),
    enabled: Boolean(marketplace.address),
    refetchInterval: 30_000,
  });
  const busy = tx !== null && tx.phase !== "done" && tx.phase !== "error";

  const stateQuery = useQuery({
    queryKey: ["onchain-state", contract, account ?? null],
    queryFn: () => fetchOnChainState(contract as Address, account ?? null),
    enabled: Boolean(contract),
    refetchInterval: 30_000,
  });
  const myLotsQuery = useQuery({
    queryKey: ["my-lots", contract, account ?? null, myPage],
    queryFn: () =>
      fetchMyLots(contract as Address, account as Address, myPage * MY_LOTS_PAGE_SIZE),
    enabled: Boolean(contract && account),
  });
  const lookupQuery = useQuery({
    queryKey: ["lot-lookup", contract, lookupId?.toString() ?? null],
    queryFn: () => fetchLot(contract as Address, lookupId as bigint),
    enabled: Boolean(contract && lookupId !== null),
  });
  const bnbBalance = useBalance({
    address: account,
    chainId: BSC_CHAIN_ID,
    query: { enabled: Boolean(account) && !wrongChain },
  });

  if (!ready) {
    return <p className="py-16 text-center text-sm text-muted-foreground">Carregando o modo on-chain…</p>;
  }
  if (!contract) {
    return (
      <section className="rounded-3xl border border-amber-300/40 bg-[#171208] px-4 py-10 text-center text-amber-50">
        <Gem size={36} className="mx-auto text-amber-300" />
        <h2 className="mt-3 text-2xl font-black">Contratos ainda não publicados na BNB Chain</h2>
        <p className="mx-auto mt-2 max-w-lg text-sm text-amber-100/85">
          O modo <strong>“Jogar valendo LIGHT”</strong> abre assim que o contrato dos lotes NFT
          (16 cidades, milhares de lotes) for publicado na BNB Chain. Enquanto isso, o{" "}
          <strong>Treino grátis</strong> está liberado: créditos do jogo, sem valor e sem carteira.
        </p>
      </section>
    );
  }

  const data = stateQuery.data;
  const maxBatch = data?.maxBatch ?? 50;
  const myTotal = myLotsQuery.data?.total ?? data?.myLotCount ?? null;
  const myPages = myTotal !== null
    ? Math.max(1, Math.ceil(Number(myTotal) / MY_LOTS_PAGE_SIZE))
    : 1;

  async function refreshAll() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["onchain-state"] }),
      queryClient.invalidateQueries({ queryKey: ["my-lots"] }),
      queryClient.invalidateQueries({ queryKey: ["lot-lookup"] }),
      queryClient.invalidateQueries({ queryKey: ["marketplace-state"] }),
      queryClient.invalidateQueries({ queryKey: ["marketplace-listings"] }),
      bnbBalance.refetch(),
    ]);
  }

  async function runAction(opts: {
    key: string;
    label: string;
    functionName: string;
    args: unknown[];
    amountWei?: bigint | null;
    confirmText: string;
    /** Contrato alvo (padrão: jogo). Aluguel usa o marketplace, se publicado. */
    target?: Address;
    abi?: Abi;
  }) {
    if (!account || !isConnected) {
      setTx({ key: opts.key, label: opts.label, phase: "error", message: "Conecte sua carteira primeiro." });
      return;
    }
    if (wrongChain) {
      setTx({ key: opts.key, label: opts.label, phase: "error", message: "Rede errada: troque pra BNB Chain (56) e tente de novo." });
      switchChain({ chainId: bsc.id });
      return;
    }
    if (!walletClient) {
      setTx({ key: opts.key, label: opts.label, phase: "error", message: "Carteira não pronta. Reconecte e tente de novo." });
      return;
    }
    if (opts.amountWei != null) {
      const balance = data?.lightBalanceWei;
      if (balance != null && balance < opts.amountWei) {
        setTx({
          key: opts.key, label: opts.label, phase: "error",
          message: `Sem saldo de LIGHT: precisa de ${formatLight(opts.amountWei)} LIGHT e você tem ${formatLight(balance)} LIGHT.`,
        });
        return;
      }
    }
    if (!window.confirm(opts.confirmText)) return;
    try {
      if (opts.amountWei != null && opts.amountWei > 0n) {
        const spender = opts.target ?? (contract as Address);
        const allowance = await readLightAllowance(account, spender);
        if (allowance < opts.amountWei) {
          setTx({ key: opts.key, label: opts.label, phase: "approve" });
          const approveHash = await walletClient.writeContract({
            address: lightTokenAddress,
            abi: ERC20_ABI,
            functionName: "approve",
            args: [spender, opts.amountWei],
            account,
            chain: bsc,
          });
          setTx({ key: opts.key, label: opts.label, phase: "confirming", hash: approveHash });
          await waitTx(approveHash);
        }
      }
      setTx({ key: opts.key, label: opts.label, phase: "wallet" });
      const hash = await walletClient.writeContract({
        address: opts.target ?? (contract as Address),
        abi: opts.abi ?? gameAbi,
        functionName: opts.functionName,
        args: opts.args as never,
        account,
        chain: bsc,
      });
      setTx({ key: opts.key, label: opts.label, phase: "confirming", hash });
      await waitTx(hash);
      setTx({ key: opts.key, label: opts.label, phase: "done", hash });
      await refreshAll();
    } catch (error) {
      setTx({ key: opts.key, label: opts.label, phase: "error", message: friendlyError(error) });
    }
  }

  const btn = "flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-extrabold disabled:opacity-50";

  function quantityFor(type: LotTypeOnChain): number {
    const cap = Math.max(0, Math.min(maxBatch, Number(type.remaining)));
    const wanted = quantities[type.typeId] ?? 1;
    return Math.min(Math.max(1, wanted), Math.max(1, cap));
  }

  function typeCard(type: LotTypeOnChain) {
    const fr = RARITY_FRAME[type.rarity];
    const qty = quantityFor(type);
    const cap = Math.min(maxBatch, Number(type.remaining));
    const soldOut = type.remaining === 0n;
    const totalWei = type.priceWei * BigInt(qty);
    const pct = type.supply > 0n
      ? Math.min(100, Number((type.minted * 100n) / type.supply))
      : 0;
    return (
      <article key={type.typeId}
        className={`overflow-hidden rounded-3xl border-[3px] bg-card ${fr.frame} ${fr.glow}`}>
        <div className="relative">
          {NFT_ART[type.boardPosition] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={NFT_ART[type.boardPosition]} alt={type.name} loading="lazy"
              className={`aspect-[16/9] w-full object-cover ${soldOut ? "grayscale" : ""}`} />
          ) : (
            <div className="aspect-[16/9] w-full bg-[#171208]" />
          )}
          <span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${fr.chip}`}>
            {fr.label}
          </span>
          {type.rarity === "lendario" && <Crown size={16} className="absolute right-2 top-2 text-amber-300 drop-shadow" />}
          {soldOut && (
            <span className="absolute bottom-2 left-2 rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-black uppercase text-white">
              Esgotado
            </span>
          )}
        </div>
        <div className="p-3.5">
          <h3 className="flex flex-wrap items-center gap-2 font-extrabold">
            {type.name}
            <span className={`text-[11px] font-bold uppercase ${RARITY_STYLE[type.rarity].text}`}>{fr.label}</span>
          </h3>
          <p className="mt-1 text-sm">
            <strong>{formatLight(type.priceWei)} LIGHT</strong>{" "}
            <span className="font-semibold text-muted-foreground">
              {formatUsdApprox(type.priceWei, lightPrice.usdPerLight)}
            </span>
            <span className="text-muted-foreground"> / lote · aluguel base {formatLight(type.baseRentWei)} LIGHT ({formatUsdApprox(type.baseRentWei, lightPrice.usdPerLight)})</span>
          </p>
          <div className="mt-2">
            <div className="flex justify-between text-[11px] font-semibold text-muted-foreground">
              <span>{fmtInt(type.minted)} de {fmtInt(type.supply)} lotes</span>
              <span>{soldOut ? "esgotado" : `restam ${fmtInt(type.remaining)}`}</span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted" role="progressbar"
              aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}
              aria-label={`${type.name}: ${pct}% mintado`}>
              <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-yellow-500"
                style={{ width: `${pct}%` }} />
            </div>
          </div>
          {!soldOut && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="flex items-center gap-1 rounded-full border border-border px-1 py-0.5">
                <button aria-label="Diminuir quantidade" disabled={busy || qty <= 1}
                  onClick={() => setQuantities((q) => ({ ...q, [type.typeId]: qty - 1 }))}
                  className="rounded-full p-1.5 disabled:opacity-40"><Minus size={14} /></button>
                <input
                  value={qty}
                  onChange={(e) => {
                    const n = Math.trunc(Number(e.target.value));
                    if (Number.isFinite(n)) {
                      setQuantities((q) => ({ ...q, [type.typeId]: Math.min(Math.max(1, n), Math.max(1, cap)) }));
                    }
                  }}
                  inputMode="numeric" aria-label={`Quantidade de lotes de ${type.name}`}
                  className="w-12 bg-transparent text-center text-sm font-extrabold outline-none" />
                <button aria-label="Aumentar quantidade" disabled={busy || qty >= cap}
                  onClick={() => setQuantities((q) => ({ ...q, [type.typeId]: qty + 1 }))}
                  className="rounded-full p-1.5 disabled:opacity-40"><Plus size={14} /></button>
              </span>
              <span className="text-xs font-semibold text-muted-foreground">
                máx. {maxBatch}/tx · total <strong className="text-foreground">{formatLight(totalWei)} LIGHT</strong>
              </span>
            </div>
          )}
          <div className="mt-2.5">
            {!isConnected ? (
              <p className="text-xs text-muted-foreground">Conecte a carteira pra comprar lotes.</p>
            ) : wrongChain ? (
              <button disabled={switching} onClick={() => switchChain({ chainId: bsc.id })}
                className={`${btn} bg-red-500 text-white`}>
                <AlertTriangle size={13} /> Trocar pra BNB Chain
              </button>
            ) : soldOut ? (
              <p className="text-xs font-semibold text-muted-foreground">
                Supply esgotado — só no marketplace, se alguém listar.
              </p>
            ) : (
              <button disabled={busy}
                onClick={() => runAction({
                  key: `mint-${type.typeId}`,
                  label: `Comprar ${qty} lote(s) de ${type.name}`,
                  functionName: "mintLots",
                  args: [BigInt(type.typeId), BigInt(qty)],
                  amountWei: totalWei,
                  confirmText: `Comprar ${qty} lote(s) NFT de ${type.name} por ${formatLight(totalWei)} LIGHT de verdade (vai pro tesouro do jogo) + gas em BNB, numa transação só? Os NFTs vão pra sua carteira.`,
                })}
                className={`${btn} bg-primary text-primary-foreground`}>
                <ShoppingBag size={13} /> Comprar {qty} lote{qty > 1 ? "s" : ""} — {formatLight(totalWei)} LIGHT
              </button>
            )}
          </div>
        </div>
      </article>
    );
  }

  function lotActions(lot: LotOnChain, mine: boolean) {
    if (!isConnected) return null;
    if (wrongChain) {
      return (
        <button disabled={switching} onClick={() => switchChain({ chainId: bsc.id })}
          className={`${btn} bg-red-500 text-white`}>
          <AlertTriangle size={13} /> Trocar pra BNB Chain
        </button>
      );
    }
    const id = lot.tokenId;
    const key = id.toString();
    const actions: React.ReactNode[] = [];
    if (mine) {
      if (lot.level < 3 && lot.upgradeCostWei != null) {
        actions.push(
          <button key="upgrade" disabled={busy}
            onClick={() => runAction({
              key: `upgrade-${key}`, label: `Evoluir lote #${key}`,
              functionName: "upgrade", args: [id], amountWei: lot.upgradeCostWei,
              confirmText: `Evoluir o lote #${key} (${lot.name}) pra ${LEVEL_NAMES[lot.level + 1]} queimando ${formatLight(lot.upgradeCostWei)} LIGHT de verdade (sai de circulação) + gas em BNB?`,
            })}
            className={`${btn} bg-orange-500 text-white`}>
            <Flame size={13} /> Evoluir — queimar {formatLight(lot.upgradeCostWei)}
          </button>,
        );
      }
      if (lot.energyCostWei != null) {
        actions.push(
          <button key="energy" disabled={busy}
            onClick={() => runAction({
              key: `energy-${key}`, label: `Energia do lote #${key}`,
              functionName: "payEnergy", args: [id], amountWei: lot.energyCostWei,
              confirmText: `Pagar ${formatLight(lot.energyCostWei)} LIGHT de energia do lote #${key} (${lot.name}) + gas em BNB?`,
            })}
            className={`${btn} border border-border bg-card`}>
            <Zap size={13} className="text-primary" />
            {lot.energyActive ? "Renovar energia" : "Pagar energia"} ({formatLight(lot.energyCostWei)})
          </button>,
        );
      }
      if (lot.listing) {
        const listing = lot.listing;
        actions.push(
          <button key="cancel" disabled={busy}
            onClick={() => runAction({
              key: `cancel-${key}`, label: `Cancelar venda do lote #${key}`,
              functionName: "cancelListing", args: [id],
              confirmText: `Cancelar a listagem antiga do lote #${key} no contrato do jogo (listado por ${formatLight(listing.priceWei)} LIGHT)? Pra vender de novo, use o Marketplace. Só gas em BNB.`,
            })}
            className={`${btn} border border-border bg-card`}>
            Cancelar venda antiga ({formatLight(listing.priceWei)} LIGHT)
          </button>,
        );
      } else {
        actions.push(
          <span key="sell-hint" className="text-xs font-semibold text-muted-foreground">
            Pra vender: seção Marketplace abaixo (Anunciar meus lotes).
          </span>,
        );
      }
    } else {
      if (lot.listing) {
        const listing = lot.listing;
        actions.push(
          <button key="buy" disabled={busy}
            onClick={() => runAction({
              key: `buy-${key}`, label: `Comprar lote #${key} no marketplace`,
              functionName: "buyListing", args: [id], amountWei: listing.priceWei,
              confirmText: `Comprar o lote #${key} (${lot.name}) de ${shortAddress(listing.seller)} por ${formatLight(listing.priceWei)} LIGHT de verdade + gas em BNB? O NFT vem pra sua carteira.`,
            })}
            className={`${btn} bg-emerald-500 text-white`}>
            <ShoppingBag size={13} /> Comprar listagem antiga — {formatLight(listing.priceWei)} LIGHT
          </button>,
        );
      }
      if (lot.rentWei != null && lot.energyActive) {
        const rentWei = lot.rentWei;
        const market = marketplaceAbiHas("payRent") ? marketplace.address : null;
        if (market) {
          const rentFeeBps = marketStateQuery.data?.rentFeeBps ?? null;
          const split = splitRent(rentWei, rentFeeBps);
          actions.push(
            <span key="rent" className="flex flex-wrap items-center gap-1.5">
              <button disabled={busy}
                onClick={() => runAction({
                  key: `rent-${key}`, label: `Aluguel do lote #${key}`,
                  functionName: "payRent", args: [id], amountWei: rentWei,
                  target: market, abi: marketplaceAbi,
                  confirmText:
                    `Pagar ${formatLight(rentWei)} LIGHT (${formatUsdApprox(rentWei, lightPrice.usdPerLight)}) de aluguel do lote #${key} (${lot.name}) + gas em BNB?\n\n` +
                    `Dono recebe ${formatLight(split.ownerWei)} LIGHT (${formatUsdApprox(split.ownerWei, lightPrice.usdPerLight)}) direto na carteira dele · ` +
                    `taxa do jogo ${formatBpsPercent(rentFeeBps ?? 500)} (${formatLight(split.feeWei)} LIGHT) convertida em BNB pro tesouro.`,
                })}
                className={`${btn} border border-border bg-card`}>
                <Coins size={13} className="text-primary" /> Pagar aluguel ({formatLight(rentWei)} LIGHT · {formatUsdApprox(rentWei, lightPrice.usdPerLight)})
              </button>
              <span className="w-full text-xs text-muted-foreground">
                Dono recebe {formatLight(split.ownerWei)} LIGHT ({formatUsdApprox(split.ownerWei, lightPrice.usdPerLight)})
                {" "}· taxa do jogo {formatBpsPercent(rentFeeBps ?? 500)} convertida em BNB pro tesouro
              </span>
            </span>,
          );
        } else {
          actions.push(
            <span key="rent" className="flex flex-wrap items-center gap-1.5">
              <button disabled={busy}
                onClick={() => runAction({
                  key: `rent-${key}`, label: `Aluguel do lote #${key}`,
                  functionName: "payRent", args: [id], amountWei: rentWei,
                  confirmText: `Pagar ${formatLight(rentWei)} LIGHT (${formatUsdApprox(rentWei, lightPrice.usdPerLight)}) de aluguel do lote #${key} (${lot.name}) pro dono + gas em BNB?`,
                })}
                className={`${btn} border border-border bg-card`}>
                <Coins size={13} className="text-primary" /> Pagar aluguel ({formatLight(rentWei)} LIGHT · {formatUsdApprox(rentWei, lightPrice.usdPerLight)})
              </button>
              <span className="w-full text-xs text-muted-foreground">
                Marketplace ainda não publicado: aluguel pelo contrato do jogo, sem a
                conversão automática da taxa em BNB.
              </span>
            </span>,
          );
        }
      }
    }
    return <div className="flex flex-wrap gap-1.5">{actions}</div>;
  }

  function lotCard(lot: LotOnChain, mine: boolean) {
    const fr = RARITY_FRAME[lot.rarity];
    const energy = energyLabel(lot);
    return (
      <article key={lot.tokenId.toString()}
        className={`overflow-hidden rounded-3xl border-[3px] bg-card ${fr.frame} ${fr.glow}`}>
        <div className="relative">
          {NFT_ART[lot.boardPosition] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={NFT_ART[lot.boardPosition]} alt={lot.name} loading="lazy"
              className={`aspect-[16/9] w-full object-cover ${lot.exists && !lot.energyActive ? "grayscale" : ""}`} />
          ) : (
            <div className="aspect-[16/9] w-full bg-[#171208]" />
          )}
          <span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${fr.chip}`}>
            {fr.label} · lote #{lot.tokenId.toString()}
          </span>
          {lot.listing && (
            <span className="absolute bottom-2 left-2 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-black uppercase text-white">
              À venda · {formatLight(lot.listing.priceWei)} LIGHT
            </span>
          )}
        </div>
        <div className="p-3.5">
          <h3 className="font-extrabold">{lot.name} <span className="text-muted-foreground">#{lot.tokenId.toString()}</span></h3>
          {!lot.exists ? (
            <p className="mt-1 text-sm font-semibold text-red-500">Esse lote ainda não foi mintado.</p>
          ) : (
            <>
              <ul className="mt-1.5 space-y-0.5 text-xs text-muted-foreground">
                <li>
                  Dono: <strong className="text-foreground">{mine ? "você" : lot.owner ? shortAddress(lot.owner) : "—"}</strong>
                  {" "}· {LEVEL_NAMES[lot.level]}
                </li>
                <li>Aluguel: {formatLight(lot.rentWei ?? lot.baseRentWei)} LIGHT ({formatUsdApprox(lot.rentWei ?? lot.baseRentWei, lightPrice.usdPerLight)}) · base {formatLight(lot.baseRentWei)} LIGHT</li>
                <li className="flex items-center gap-1">
                  {energy.active
                    ? <Zap size={12} className="text-emerald-500" />
                    : <ZapOff size={12} className="text-red-500" />}
                  <span className={!energy.active ? "font-semibold text-red-500" : ""}>{energy.text}</span>
                  {lot.energyCostWei != null ? ` · conta ${formatLight(lot.energyCostWei)} LIGHT` : ""}
                </li>
                {lot.listing && (
                  <li>Listagem antiga (contrato do jogo): <strong className="text-foreground">{formatLight(lot.listing.priceWei)} LIGHT ({formatUsdApprox(lot.listing.priceWei, lightPrice.usdPerLight)})</strong> (vendedor {shortAddress(lot.listing.seller)})</li>
                )}
              </ul>
              <div className="mt-2.5">{lotActions(lot, mine)}</div>
            </>
          )}
        </div>
      </article>
    );
  }

  const lookupLot = lookupQuery.data;
  const lookupMine = Boolean(
    lookupLot && account && lookupLot.owner?.toLowerCase() === account.toLowerCase(),
  );

  return (
    <div>
      <section className="relative mb-4 overflow-hidden rounded-[28px] border border-amber-300/40 bg-[#171208] px-4 py-6 text-center text-amber-50 shadow-[0_20px_50px_-20px_rgba(217,119,6,.7)] sm:py-8">
        <span className="pointer-events-none absolute inset-0 opacity-30 [background:repeating-conic-gradient(from_0deg_at_50%_120%,rgba(251,191,36,.4)_0deg_5deg,transparent_5deg_12deg)]" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-light.png" alt="Light DeFi" className="relative mx-auto h-16 w-16 rounded-full shadow-[0_0_36px_rgba(251,191,36,.8)] ring-2 ring-amber-300 sm:h-20 sm:w-20" />
        <h1 className="relative mt-3 text-3xl font-black tracking-tight sm:text-5xl">
          Jogar valendo <span className="bg-gradient-to-r from-amber-300 to-yellow-500 bg-clip-text text-transparent">LIGHT</span>
        </h1>
        <p className="relative mx-auto mt-2 max-w-xl text-sm text-amber-100/85 sm:text-base">
          <strong className="text-amber-300">16 cidades, milhares de lotes NFT</strong> na BNB Chain:
          compre em lote, evolua queimando LIGHT, pague energia e aluguel, venda no marketplace.
          {data?.totalSupply != null && (
            <> Já são <strong className="text-amber-300">{fmtInt(data.totalSupply)} lotes</strong> mintados.</>
          )}
        </p>
      </section>

      <p className="mb-4 rounded-2xl border border-red-300 bg-red-50 px-4 py-2 text-xs text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
        <strong>Aviso de risco:</strong> aqui é LIGHT de verdade, com valor de mercado que sobe e desce.
        Comprar lotes, evoluir (queima), aluguel e energia gastam LIGHT + gas em BNB, sem promessa de
        retorno e sem garantia de revenda. Confira sempre o contrato e a rede (BNB Chain, 56) antes de
        confirmar na carteira.
      </p>

      <p className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
        <strong>Jogar valendo exige ter LIGHT</strong> na carteira (cada lote custa no
        mínimo o equivalente a US$ 10 em LIGHT, e as taxas por transação são em LIGHT)
        + um pouco de BNB pro gas. Sem LIGHT ainda? Compre na{" "}
        <a href="https://dex.lightdefi.org" target="_blank" rel="noreferrer"
          className="font-extrabold underline">
          LightDex (dex.lightdefi.org)
        </a>
        {isConnected && data?.lightBalanceWei != null && (
          <> · seu saldo agora: <strong>{formatLight(data.lightBalanceWei)} LIGHT ({formatUsdApprox(data.lightBalanceWei, lightPrice.usdPerLight)})</strong></>
        )}
        . O <strong>Treino grátis</strong> é só vitrine/aprendizado, com créditos sem
        valor — não é o jogo valendo.
      </p>

      {/* carteira + saldos + contrato */}
      <section className="mb-4 rounded-3xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm">
            <p className="flex items-center gap-2 font-bold">
              <Wallet size={16} className="text-primary" />
              {isConnected && account
                ? <>Carteira {shortAddress(account)}{wrongChain ? " — rede errada" : " · BNB Chain"}</>
                : "Carteira não conectada"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Contrato:{" "}
              <a href={bscScanAddressUrl(contract)} target="_blank" rel="noreferrer"
                className="font-semibold text-primary hover:underline">
                {shortAddress(contract)} <ExternalLink size={11} className="inline" />
              </a>
              {data?.paused ? " · PAUSADO" : ""}
              {data?.feeBps != null ? ` · taxa marketplace ${Number(data.feeBps) / 100}%` : ""}
              {` · mint até ${maxBatch} lotes/tx`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={refreshAll} disabled={stateQuery.isFetching}
              className="flex items-center gap-1 rounded-full border border-border px-3 py-2 text-xs font-bold disabled:opacity-50">
              <RefreshCw size={13} className={stateQuery.isFetching ? "animate-spin" : ""} /> Atualizar
            </button>
            <ConnectButton />
          </div>
        </div>
        {wrongChain && (
          <button disabled={switching} onClick={() => switchChain({ chainId: bsc.id })}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-red-500 px-4 py-2.5 text-sm font-extrabold text-white disabled:opacity-60">
            <AlertTriangle size={16} /> {switching ? "Trocando…" : "Trocar pra BNB Chain"}
          </button>
        )}
        {isConnected && account && !wrongChain && (
          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="rounded-2xl border border-border px-3 py-2">
              <p className="text-[11px] font-semibold text-muted-foreground">Saldo BNB (gas)</p>
              <p className="text-lg font-extrabold leading-tight">{formatBnb(bnbBalance.data?.value)}</p>
            </div>
            <div className="rounded-2xl border border-border px-3 py-2">
              <p className="text-[11px] font-semibold text-muted-foreground">Saldo LIGHT real</p>
              <p className="text-lg font-extrabold leading-tight">{formatLight(data?.lightBalanceWei)}</p>
            </div>
            <div className="rounded-2xl border border-border px-3 py-2">
              <p className="text-[11px] font-semibold text-muted-foreground">Seus lotes NFT</p>
              <p className="text-lg font-extrabold leading-tight">{myTotal !== null ? fmtInt(myTotal) : "—"}</p>
            </div>
          </div>
        )}
      </section>

      {tx && (
        <div role="status"
          className={`mb-4 flex flex-wrap items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold ${
            tx.phase === "error"
              ? "border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"
              : tx.phase === "done"
                ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                : "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
          }`}>
          {busy && <Loader2 size={16} className="animate-spin" />}
          <span>{tx.label}: {tx.phase === "error" ? tx.message : PHASE_TEXT[tx.phase]}</span>
          {tx.hash && (
            <a href={bscScanTxUrl(tx.hash)} target="_blank" rel="noreferrer" className="font-bold underline">
              Ver no BscScan <ExternalLink size={12} className="inline" />
            </a>
          )}
          {!busy && (
            <button onClick={() => setTx(null)} className="ml-auto text-xs font-bold underline">Fechar</button>
          )}
        </div>
      )}

      {stateQuery.isLoading && (
        <p className="py-12 text-center text-sm text-muted-foreground">Lendo as cidades na BNB Chain…</p>
      )}
      {stateQuery.isError && (
        <div className="mb-4 rounded-3xl border border-red-300 bg-red-50 p-4 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
          <p className="font-bold">Não consegui ler o contrato na BNB Chain.</p>
          <p className="mt-1">Confira se o endereço publicado está certo e tente atualizar. O treino grátis segue funcionando.</p>
          <button onClick={() => stateQuery.refetch()}
            className="mt-3 rounded-full bg-red-500 px-4 py-2 text-sm font-bold text-white">Tentar de novo</button>
        </div>
      )}

      {/* vitrine das 16 cidades */}
      {data && (
        <section className="mb-6">
          <h2 className="mb-3 flex items-center gap-2 text-xl font-black">
            <Gem size={20} className="text-primary" /> Cidades — compre lotes
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {data.types.map(typeCard)}
          </div>
        </section>
      )}

      {/* meus lotes paginados */}
      <section className="mb-6 rounded-3xl border border-border bg-card p-4">
        <h2 className="flex items-center gap-2 text-xl font-black">
          <Wallet size={20} className="text-primary" /> Meus lotes
          {myTotal !== null && <span className="text-sm font-bold text-muted-foreground">({fmtInt(myTotal)})</span>}
        </h2>
        {!isConnected ? (
          <p className="mt-2 text-sm text-muted-foreground">Conecte a carteira pra ver seus lotes NFT.</p>
        ) : myLotsQuery.isLoading ? (
          <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 size={15} className="animate-spin" /> Carregando seus lotes…
          </p>
        ) : myLotsQuery.isError ? (
          <p className="mt-2 text-sm font-semibold text-red-500">
            Não consegui carregar seus lotes.{" "}
            <button onClick={() => myLotsQuery.refetch()} className="underline">Tentar de novo</button>
          </p>
        ) : (myLotsQuery.data?.lots.length ?? 0) === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Nenhum lote ainda. Escolha uma cidade acima e compre de 1 a {maxBatch} lotes numa transação só.
          </p>
        ) : (
          <>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {myLotsQuery.data?.lots.map((lot) => lotCard(lot, true))}
            </div>
            {myPages > 1 && (
              <div className="mt-4 flex items-center justify-center gap-3 text-sm font-bold">
                <button disabled={myPage <= 0} onClick={() => setMyPage((p) => Math.max(0, p - 1))}
                  className="flex items-center gap-1 rounded-full border border-border px-3 py-1.5 disabled:opacity-40">
                  <ChevronLeft size={15} /> Anterior
                </button>
                <span>Página {myPage + 1} de {myPages} · {MY_LOTS_PAGE_SIZE}/página</span>
                <button disabled={myPage >= myPages - 1} onClick={() => setMyPage((p) => p + 1)}
                  className="flex items-center gap-1 rounded-full border border-border px-3 py-1.5 disabled:opacity-40">
                  Próxima <ChevronRight size={15} />
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* marketplace (contrato separado: vitrine, anúncios, ofertas) */}
      <Marketplace gameContract={contract} />

      {/* buscar lote pelo número (aluguel, listagem antiga) */}
      <section className="mb-6 rounded-3xl border border-border bg-card p-4">
        <h2 className="flex items-center gap-2 text-xl font-black">
          <Search size={20} className="text-primary" /> Buscar lote pelo número
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Consulte um lote pelo <strong>número (tokenId)</strong>: dono, nível, energia,
          aluguel e listagem antiga do contrato do jogo, se houver. Pra comprar/vender
          entre jogadores, use o <strong>Marketplace</strong> acima.
        </p>
        <form
          className="mt-3 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const raw = lookupInput.trim();
            if (/^\d+$/.test(raw)) setLookupId(BigInt(raw));
          }}>
          <input value={lookupInput} onChange={(e) => setLookupInput(e.target.value)}
            inputMode="numeric" placeholder="Número do lote (tokenId), ex.: 123"
            aria-label="Número do lote (tokenId)"
            className="min-w-56 flex-1 rounded-full border border-border bg-background px-4 py-2.5 text-sm font-semibold outline-none focus:border-primary" />
          <button type="submit" disabled={!/^\d+$/.test(lookupInput.trim())}
            className="flex items-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-sm font-extrabold text-primary-foreground disabled:opacity-50">
            <Search size={15} /> Buscar lote
          </button>
        </form>
        {lookupId !== null && lookupQuery.isLoading && (
          <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 size={15} className="animate-spin" /> Buscando o lote #{lookupId.toString()}…
          </p>
        )}
        {lookupId !== null && lookupQuery.isError && (
          <p className="mt-3 text-sm font-semibold text-red-500">
            Não consegui buscar esse lote. Confira o número e tente de novo.
          </p>
        )}
        {lookupLot && (
          <div className="mt-3 max-w-xl">{lotCard(lookupLot, lookupMine)}</div>
        )}
      </section>

      <p className="mt-4 text-center text-xs text-muted-foreground">
        LIGHT real:{" "}
        <a href={bscScanAddressUrl(lightTokenAddress)} target="_blank" rel="noreferrer"
          className="font-semibold text-primary hover:underline">
          {shortAddress(lightTokenAddress)}
        </a>{" "}
        · Comprar LIGHT:{" "}
        <a href="https://dex.lightdefi.org" target="_blank" rel="noreferrer"
          className="font-semibold text-primary hover:underline">
          dex.lightdefi.org
        </a>{" "}
        · Evoluir queima LIGHT de verdade · Sem promessa de retorno.
      </p>
    </div>
  );
}
