"use client";
// Marketplace do LightDeFi Game (contrato LightDeFiMarketplace separado,
// BNB Chain): vitrine paginada, anunciar/cancelar meus lotes, comprar,
// fazer/cancelar oferta (escrow em LIGHT) e aceitar oferta recebida.
// Sem indexador ainda: oferta recebida se consulta por número do lote +
// endereço do ofertante (avisado na tela, de forma simples).
// Preços sempre em LIGHT + ≈US$ (pool LIGHT/WBNB × BNB/USD, com fallback).
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccount, useSwitchChain, useWalletClient } from "wagmi";
import { bsc } from "wagmi/chains";
import {
  AlertTriangle, ChevronLeft, ChevronRight, Clock, Crown, ExternalLink,
  HandCoins, Loader2, Search, ShoppingBag, Store, Tag, XCircle,
} from "lucide-react";
import { isAddress, type Address, type Hash } from "viem";
import { RARITY_STYLE } from "./board";
import { NFT_ART, RARITY_FRAME } from "@/lib/nfts";
import { LEVEL_NAMES } from "@/lib/game-engine";
import { shortAddress } from "@/lib/format";
import { useMarketplaceAddress } from "@/lib/marketplace-config";
import { formatUsdApprox, useLightUsdPrice } from "@/lib/light-price";
import {
  BSC_CHAIN_ID, ERC20_ABI, MY_LOTS_PAGE_SIZE, bscScanAddressUrl,
  bscScanTxUrl, fetchLot, fetchMyLots, formatLight, lightTokenAddress,
  parseLightInput, readLightAllowance, waitTx, type LotOnChain,
} from "@/lib/onchain";
import {
  DURATION_OPTIONS, ERC721_ABI, LISTINGS_PAGE_SIZE, daysToSeconds,
  fetchActiveListings, fetchListing, fetchMarketplaceState,
  fetchMyMarketStatus, fetchOffer, formatBpsPercent, formatExpiry,
  marketplaceAbi, marketplaceFriendlyError, readNftApproval,
  type MarketListing, type MarketOffer,
} from "@/lib/marketplace";

type TxPhase = "approve-light" | "approve-nft" | "wallet" | "confirming" | "done" | "error";
interface TxStatus {
  key: string;
  label: string;
  phase: TxPhase;
  hash?: Hash;
  message?: string;
}
const PHASE_TEXT: Record<TxPhase, string> = {
  "approve-light": "Autorizando o LIGHT (approve do valor exato)… confirme na carteira.",
  "approve-nft": "Autorizando o marketplace a transferir o lote NFT (approve)… confirme na carteira.",
  wallet: "Confirme a transação na sua carteira…",
  confirming: "Transação enviada. Aguardando confirmação na BNB Chain…",
  done: "Confirmado na BNB Chain!",
  error: "Não deu.",
};

const btnPrimary =
  "flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-extrabold text-primary-foreground disabled:opacity-50";
const btnGhost =
  "flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-sm font-bold disabled:opacity-50";
const inputCls =
  "min-h-11 rounded-full border border-border bg-background px-4 py-2 text-sm font-semibold outline-none focus:border-primary";
const selectCls =
  "min-h-11 rounded-full border border-border bg-background px-3 py-2 text-sm font-semibold outline-none focus:border-primary";

interface AmountForm {
  amount: string;
  days: number;
}

export function Marketplace({ gameContract }: { gameContract: Address }) {
  const config = useMarketplaceAddress();
  const market = config.address;
  const { address: account, isConnected, chainId } = useAccount();
  const { switchChain, isPending: switching } = useSwitchChain();
  const { data: walletClient } = useWalletClient({ chainId: BSC_CHAIN_ID });
  const queryClient = useQueryClient();
  const lightPrice = useLightUsdPrice();
  const wrongChain = isConnected && chainId !== BSC_CHAIN_ID;

  const [tx, setTx] = useState<TxStatus | null>(null);
  const busy = tx !== null && tx.phase !== "done" && tx.phase !== "error";
  const [page, setPage] = useState(0);
  const [myPage, setMyPage] = useState(0);
  const [listForms, setListForms] = useState<Record<string, AmountForm>>({});
  const [offerForms, setOfferForms] = useState<Record<string, AmountForm>>({});
  const [openOffer, setOpenOffer] = useState<string | null>(null);
  const [standaloneOffer, setStandaloneOffer] = useState({ tokenId: "", amount: "", days: 30 });
  const [myOfferLookupId, setMyOfferLookupId] = useState("");
  const [myOfferLookup, setMyOfferLookup] = useState<bigint | null>(null);
  const [acceptForm, setAcceptForm] = useState({ tokenId: "", bidder: "" });
  const [acceptLookup, setAcceptLookup] = useState<{ tokenId: bigint; bidder: Address } | null>(null);

  const stateQuery = useQuery({
    queryKey: ["marketplace-state", market],
    queryFn: () => fetchMarketplaceState(market as Address),
    enabled: Boolean(market),
    refetchInterval: 30_000,
  });
  const listingsQuery = useQuery({
    queryKey: ["marketplace-listings", market, page, account ?? null],
    queryFn: () =>
      fetchActiveListings(
        market as Address, gameContract, page * LISTINGS_PAGE_SIZE,
        LISTINGS_PAGE_SIZE, account ?? null,
      ),
    enabled: Boolean(market),
    refetchInterval: 30_000,
  });
  const myLotsQuery = useQuery({
    queryKey: ["my-lots", gameContract, account ?? null, myPage],
    queryFn: () =>
      fetchMyLots(gameContract, account as Address, myPage * MY_LOTS_PAGE_SIZE),
    enabled: Boolean(market && account),
  });
  const myLotIds = (myLotsQuery.data?.lots ?? []).map((l) => l.tokenId);
  const myStatusQuery = useQuery({
    queryKey: [
      "marketplace-my-status", market, account ?? null,
      myLotIds.map((id) => id.toString()).join(","),
    ],
    queryFn: () =>
      fetchMyMarketStatus(market as Address, account as Address, myLotIds),
    enabled: Boolean(market && account && myLotIds.length > 0),
  });
  const myOfferQuery = useQuery({
    queryKey: ["marketplace-my-offer", market, account ?? null, myOfferLookup?.toString() ?? null],
    queryFn: async () => {
      const [offer, lot] = await Promise.all([
        fetchOffer(market as Address, myOfferLookup as bigint, account as Address),
        fetchLot(gameContract, myOfferLookup as bigint).catch(() => null),
      ]);
      return { offer, lot };
    },
    enabled: Boolean(market && account && myOfferLookup !== null),
  });
  const acceptQuery = useQuery({
    queryKey: [
      "marketplace-accept-lookup", market,
      acceptLookup?.tokenId.toString() ?? null, acceptLookup?.bidder ?? null,
    ],
    queryFn: async () => {
      const { tokenId, bidder } = acceptLookup as { tokenId: bigint; bidder: Address };
      const [offer, listing, lot] = await Promise.all([
        fetchOffer(market as Address, tokenId, bidder),
        fetchListing(market as Address, tokenId).catch(() => null),
        fetchLot(gameContract, tokenId).catch(() => null),
      ]);
      return { offer, listing, lot };
    },
    enabled: Boolean(market && acceptLookup),
  });

  const state = stateQuery.data;
  const paused = state?.paused === true;
  const platformBps = state?.platformFeeBps ?? null;
  const royaltyBps = state?.royaltyBps ?? null;
  const sellerPct =
    platformBps !== null && royaltyBps !== null
      ? 100 - Number(platformBps + royaltyBps) / 100
      : null;

  function priceText(wei: bigint | null | undefined): string {
    return `${formatLight(wei)} LIGHT (${formatUsdApprox(wei, lightPrice.usdPerLight)})`;
  }

  async function refreshAll() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["marketplace-state"] }),
      queryClient.invalidateQueries({ queryKey: ["marketplace-listings"] }),
      queryClient.invalidateQueries({ queryKey: ["marketplace-my-status"] }),
      queryClient.invalidateQueries({ queryKey: ["marketplace-my-offer"] }),
      queryClient.invalidateQueries({ queryKey: ["marketplace-accept-lookup"] }),
      queryClient.invalidateQueries({ queryKey: ["my-lots"] }),
      queryClient.invalidateQueries({ queryKey: ["onchain-state"] }),
    ]);
  }

  async function runAction(opts: {
    key: string;
    label: string;
    functionName: string;
    args: unknown[];
    /** LIGHT exato a aprovar pro marketplace antes (comprar/ofertar). */
    lightApproveWei?: bigint | null;
    /** Lote NFT a aprovar pro marketplace antes (anunciar/aceitar oferta). */
    nftApproveTokenId?: bigint | null;
    confirmText: string;
  }) {
    if (!market) return;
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
    if (!window.confirm(opts.confirmText)) return;
    try {
      if (opts.lightApproveWei != null && opts.lightApproveWei > 0n) {
        const allowance = await readLightAllowance(account, market);
        if (allowance < opts.lightApproveWei) {
          setTx({ key: opts.key, label: opts.label, phase: "approve-light" });
          const approveHash = await walletClient.writeContract({
            address: lightTokenAddress,
            abi: ERC20_ABI,
            functionName: "approve",
            args: [market, opts.lightApproveWei],
            account,
            chain: bsc,
          });
          setTx({ key: opts.key, label: opts.label, phase: "confirming", hash: approveHash });
          await waitTx(approveHash);
        }
      }
      if (opts.nftApproveTokenId != null) {
        const approved = await readNftApproval(
          gameContract, opts.nftApproveTokenId, account, market,
        );
        if (!approved) {
          setTx({ key: opts.key, label: opts.label, phase: "approve-nft" });
          const approveHash = await walletClient.writeContract({
            address: gameContract,
            abi: ERC721_ABI,
            functionName: "approve",
            args: [market, opts.nftApproveTokenId],
            account,
            chain: bsc,
          });
          setTx({ key: opts.key, label: opts.label, phase: "confirming", hash: approveHash });
          await waitTx(approveHash);
        }
      }
      setTx({ key: opts.key, label: opts.label, phase: "wallet" });
      const hash = await walletClient.writeContract({
        address: market,
        abi: marketplaceAbi,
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
      setTx({ key: opts.key, label: opts.label, phase: "error", message: marketplaceFriendlyError(error) });
    }
  }

  // ---------- ações ----------
  function buyListing(listing: MarketListing) {
    const name = listing.lot ? `${listing.lot.name} #${listing.tokenId}` : `lote #${listing.tokenId}`;
    runAction({
      key: `buy-${listing.tokenId}`,
      label: `Comprar ${name}`,
      functionName: "buy",
      args: [listing.tokenId],
      lightApproveWei: listing.priceWei,
      confirmText:
        `Comprar ${name} de ${shortAddress(listing.seller)} por ${priceText(listing.priceWei)} de verdade + gas em BNB?\n\n` +
        (sellerPct !== null
          ? `Taxas vigentes: plataforma ${formatBpsPercent(platformBps)} + royalty ${formatBpsPercent(royaltyBps)} — vendedor recebe ${sellerPct.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%.\n\n`
          : "") +
        `O NFT vem pra sua carteira. Confira a rede (BNB Chain) na carteira.`,
    });
  }

  function cancelListing(tokenId: bigint, priceWei?: bigint) {
    runAction({
      key: `cancel-listing-${tokenId}`,
      label: `Cancelar anúncio do lote #${tokenId}`,
      functionName: "cancelListing",
      args: [tokenId],
      confirmText: `Cancelar o anúncio do lote #${tokenId}${priceWei ? ` (${priceText(priceWei)})` : ""}? O lote continua seu. Só gas em BNB.`,
    });
  }

  function listLot(lot: LotOnChain) {
    const form = listForms[lot.tokenId.toString()] ?? { amount: "", days: 30 };
    const priceWei = parseLightInput(form.amount);
    if (priceWei === null) return;
    runAction({
      key: `list-${lot.tokenId}`,
      label: `Anunciar lote #${lot.tokenId}`,
      functionName: "list",
      args: [lot.tokenId, priceWei, daysToSeconds(form.days)],
      nftApproveTokenId: lot.tokenId,
      confirmText:
        `Anunciar ${lot.name} #${lot.tokenId} por ${priceText(priceWei)} durante ${form.days} dias?\n\n` +
        `O NFT continua na sua carteira até vender. Se precisar, a carteira pede antes um approve autorizando o marketplace a transferir esse lote na venda. Só gas em BNB.`,
    });
  }

  function makeOffer(tokenId: bigint, lotName: string, form: AmountForm) {
    const amountWei = parseLightInput(form.amount);
    if (amountWei === null) return;
    runAction({
      key: `offer-${tokenId}`,
      label: `Oferta no lote #${tokenId}`,
      functionName: "makeOffer",
      args: [tokenId, amountWei, daysToSeconds(form.days)],
      lightApproveWei: amountWei,
      confirmText:
        `Fazer oferta de ${priceText(amountWei)} em ${lotName} #${tokenId}, válida por ${form.days} dias?\n\n` +
        `O LIGHT fica guardado no contrato (escrow) até o dono aceitar, você cancelar (reembolso) ou a oferta expirar. + gas em BNB.`,
    });
  }

  function cancelOffer(offer: MarketOffer) {
    runAction({
      key: `cancel-offer-${offer.tokenId}`,
      label: `Cancelar oferta no lote #${offer.tokenId}`,
      functionName: "cancelOffer",
      args: [offer.tokenId],
      confirmText: `Cancelar sua oferta de ${priceText(offer.amountWei)} no lote #${offer.tokenId}? O LIGHT guardado volta pra sua carteira. Só gas em BNB.`,
    });
  }

  function acceptOffer(offer: MarketOffer, lot: LotOnChain | null) {
    const name = lot ? `${lot.name} #${offer.tokenId}` : `lote #${offer.tokenId}`;
    runAction({
      key: `accept-offer-${offer.tokenId}`,
      label: `Aceitar oferta no lote #${offer.tokenId}`,
      functionName: "acceptOffer",
      args: [offer.tokenId, offer.bidder],
      nftApproveTokenId: offer.tokenId,
      confirmText:
        `Aceitar a oferta de ${priceText(offer.amountWei)} de ${shortAddress(offer.bidder)} por ${name}?\n\n` +
        (sellerPct !== null
          ? `Você recebe ${sellerPct.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}% (taxa da plataforma ${formatBpsPercent(platformBps)} + royalty ${formatBpsPercent(royaltyBps)}). `
          : "") +
        `O NFT vai pra carteira do ofertante. Se precisar, a carteira pede antes o approve do lote. Só gas em BNB.`,
    });
  }

  // ---------- blocos de tela ----------
  function durationSelect(
    value: number,
    onChange: (days: number) => void,
    label: string,
  ) {
    return (
      <select value={value} aria-label={label} className={selectCls}
        onChange={(e) => onChange(Number(e.target.value))}>
        {DURATION_OPTIONS.map((o) => (
          <option key={o.days} value={o.days}>{o.label}</option>
        ))}
      </select>
    );
  }

  function offerForm(tokenId: bigint, lotName: string) {
    const key = tokenId.toString();
    const form = offerForms[key] ?? { amount: "", days: 30 };
    const amountWei = parseLightInput(form.amount);
    return (
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input value={form.amount} inputMode="decimal" placeholder="Oferta em LIGHT"
          aria-label={`Valor da oferta no lote ${key} em LIGHT`}
          onChange={(e) =>
            setOfferForms((f) => ({ ...f, [key]: { ...form, amount: e.target.value } }))}
          className={`${inputCls} w-40`} />
        {durationSelect(form.days, (days) =>
          setOfferForms((f) => ({ ...f, [key]: { ...form, days } })),
          `Duração da oferta no lote ${key}`)}
        <button disabled={busy || paused || amountWei === null}
          onClick={() => makeOffer(tokenId, lotName, form)} className={btnPrimary}>
          <HandCoins size={15} /> Enviar oferta
          {amountWei !== null ? ` (${formatUsdApprox(amountWei, lightPrice.usdPerLight)})` : ""}
        </button>
        <p className="w-full text-xs text-muted-foreground">
          O LIGHT da oferta fica guardado no contrato até aceitar, cancelar (reembolso) ou expirar.
        </p>
      </div>
    );
  }

  function listingCard(listing: MarketListing) {
    const lot = listing.lot;
    const key = listing.tokenId.toString();
    const mine = Boolean(
      account && listing.seller.toLowerCase() === account.toLowerCase(),
    );
    const fr = lot ? RARITY_FRAME[lot.rarity] : null;
    return (
      <article key={key}
        className={`overflow-hidden rounded-3xl border-[3px] bg-card ${fr ? `${fr.frame} ${fr.glow}` : "border-border"}`}>
        <div className="relative">
          {lot && NFT_ART[lot.boardPosition] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={NFT_ART[lot.boardPosition]} alt={lot.name} loading="lazy"
              className="aspect-[16/9] w-full object-cover" />
          ) : (
            <div className="aspect-[16/9] w-full bg-[#171208]" />
          )}
          {fr && lot && (
            <span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${fr.chip}`}>
              {fr.label} · lote #{key}
            </span>
          )}
          {lot?.rarity === "lendario" && (
            <Crown size={16} className="absolute right-2 top-2 text-amber-300 drop-shadow" />
          )}
        </div>
        <div className="p-3.5">
          <h3 className="font-extrabold">
            {lot ? lot.name : "Lote"} <span className="text-muted-foreground">#{key}</span>
            {lot && (
              <span className={`ml-2 text-[11px] font-bold uppercase ${RARITY_STYLE[lot.rarity].text}`}>
                {fr?.label} · {LEVEL_NAMES[lot.level]}
              </span>
            )}
          </h3>
          <p className="mt-1 text-sm">
            <strong>{formatLight(listing.priceWei)} LIGHT</strong>{" "}
            <span className="font-semibold text-muted-foreground">
              {formatUsdApprox(listing.priceWei, lightPrice.usdPerLight)}
            </span>
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
            <Clock size={12} /> {formatExpiry(listing.expiresAt)}
            <span>· vendedor {mine ? "você" : shortAddress(listing.seller)}</span>
            {sellerPct !== null && (
              <span>· vendedor recebe {sellerPct.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%</span>
            )}
          </p>
          {listing.myOffer && (
            <p className="mt-2 rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              Sua oferta: {priceText(listing.myOffer.amountWei)} · {formatExpiry(listing.myOffer.expiresAt)}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {!isConnected ? (
              <p className="text-xs text-muted-foreground">Conecte a carteira pra comprar ou ofertar.</p>
            ) : wrongChain ? (
              <button disabled={switching} onClick={() => switchChain({ chainId: bsc.id })}
                className="flex min-h-11 items-center gap-1.5 rounded-full bg-red-500 px-4 py-2 text-sm font-extrabold text-white disabled:opacity-60">
                <AlertTriangle size={15} /> Trocar pra BNB Chain
              </button>
            ) : mine ? (
              <button disabled={busy} onClick={() => cancelListing(listing.tokenId, listing.priceWei)}
                className={btnGhost}>
                <XCircle size={15} /> Cancelar meu anúncio
              </button>
            ) : (
              <>
                <button disabled={busy || paused} onClick={() => buyListing(listing)}
                  className="flex min-h-11 items-center gap-1.5 rounded-full bg-emerald-500 px-4 py-2 text-sm font-extrabold text-white disabled:opacity-50">
                  <ShoppingBag size={15} /> Comprar — {formatLight(listing.priceWei)} LIGHT
                </button>
                {listing.myOffer ? (
                  <button disabled={busy} onClick={() => cancelOffer(listing.myOffer as MarketOffer)}
                    className={btnGhost}>
                    <XCircle size={15} /> Cancelar minha oferta (reembolso)
                  </button>
                ) : (
                  <button disabled={busy || paused}
                    onClick={() => setOpenOffer(openOffer === key ? null : key)}
                    className={btnGhost}>
                    <HandCoins size={15} className="text-primary" /> Fazer oferta
                  </button>
                )}
              </>
            )}
          </div>
          {openOffer === key && isConnected && !wrongChain && !mine && !listing.myOffer &&
            offerForm(listing.tokenId, lot?.name ?? "lote")}
        </div>
      </article>
    );
  }

  function myLotRow(lot: LotOnChain) {
    const key = lot.tokenId.toString();
    const fr = RARITY_FRAME[lot.rarity];
    const listing = myStatusQuery.data?.listings[key] ?? null;
    const form = listForms[key] ?? { amount: "", days: 30 };
    const priceWei = parseLightInput(form.amount);
    return (
      <article key={key}
        className="flex gap-3 rounded-3xl border border-border bg-background p-3">
        {NFT_ART[lot.boardPosition] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={NFT_ART[lot.boardPosition]} alt={lot.name} loading="lazy"
            className={`h-16 w-24 shrink-0 rounded-2xl border-2 object-cover ${fr.frame}`} />
        ) : (
          <div className="h-16 w-24 shrink-0 rounded-2xl bg-[#171208]" />
        )}
        <div className="min-w-0 flex-1">
          <h3 className="font-extrabold">
            {lot.name} <span className="text-muted-foreground">#{key}</span>
            <span className={`ml-2 text-[11px] font-bold uppercase ${RARITY_STYLE[lot.rarity].text}`}>
              {fr.label} · {LEVEL_NAMES[lot.level]}
            </span>
          </h3>
          {listing ? (
            <>
              <p className="mt-0.5 text-sm">
                Anunciado por <strong>{priceText(listing.priceWei)}</strong>
                <span className="text-muted-foreground"> · {formatExpiry(listing.expiresAt)}</span>
              </p>
              <button disabled={busy}
                onClick={() => cancelListing(lot.tokenId, listing.priceWei)}
                className={`${btnGhost} mt-2`}>
                <XCircle size={15} /> Cancelar anúncio
              </button>
            </>
          ) : (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input value={form.amount} inputMode="decimal" placeholder="Preço em LIGHT"
                aria-label={`Preço de venda do lote ${key} em LIGHT`}
                onChange={(e) =>
                  setListForms((f) => ({ ...f, [key]: { ...form, amount: e.target.value } }))}
                className={`${inputCls} w-40`} />
              {durationSelect(form.days, (days) =>
                setListForms((f) => ({ ...f, [key]: { ...form, days } })),
                `Duração do anúncio do lote ${key}`)}
              <button disabled={busy || paused || priceWei === null}
                onClick={() => listLot(lot)} className={btnPrimary}>
                <Tag size={15} /> Anunciar
                {priceWei !== null ? ` (${formatUsdApprox(priceWei, lightPrice.usdPerLight)})` : ""}
              </button>
            </div>
          )}
        </div>
      </article>
    );
  }

  // ---------- estados sem marketplace ----------
  if (!config.ready) {
    return (
      <section className="mb-6 rounded-3xl border border-border bg-card p-4">
        <h2 className="flex items-center gap-2 text-xl font-black">
          <Store size={20} className="text-primary" /> Marketplace
        </h2>
        <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 size={15} className="animate-spin" /> Carregando o marketplace…
        </p>
      </section>
    );
  }
  if (!market) {
    return (
      <section className="mb-6 rounded-3xl border border-amber-300/40 bg-[#171208] px-4 py-8 text-center text-amber-50">
        <Store size={32} className="mx-auto text-amber-300" />
        <h2 className="mt-3 text-xl font-black">Marketplace ainda não publicado</h2>
        <p className="mx-auto mt-2 max-w-lg text-sm text-amber-100/85">
          A vitrine de lotes entre jogadores abre assim que o contrato do marketplace
          for publicado na BNB Chain. O resto do jogo segue normal: comprar lotes das
          cidades, evoluir, energia e aluguel.
        </p>
      </section>
    );
  }

  const listings = listingsQuery.data?.listings ?? [];
  const listingsTotal = listingsQuery.data?.total ?? 0n;
  const listingsPages = Math.max(1, Math.ceil(Number(listingsTotal) / LISTINGS_PAGE_SIZE));
  const myTotal = myLotsQuery.data?.total ?? null;
  const myPages = myTotal !== null
    ? Math.max(1, Math.ceil(Number(myTotal) / MY_LOTS_PAGE_SIZE))
    : 1;
  const standaloneAmountWei = parseLightInput(standaloneOffer.amount);
  const standaloneIdValid = /^\d+$/.test(standaloneOffer.tokenId.trim());
  const acceptOfferData = acceptQuery.data?.offer ?? null;
  const acceptLot = acceptQuery.data?.lot ?? null;
  const acceptMine = Boolean(
    acceptLot && account && acceptLot.owner?.toLowerCase() === account.toLowerCase(),
  );
  const myOfferData = myOfferQuery.data?.offer ?? null;

  return (
    <section className="mb-6 rounded-3xl border border-border bg-card p-4">
      <h2 className="flex flex-wrap items-center gap-2 text-xl font-black">
        <Store size={20} className="text-primary" /> Marketplace
        {paused && (
          <span className="rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-black uppercase text-white">
            Pausado
          </span>
        )}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Compre e venda lotes NFT entre jogadores, em LIGHT de verdade. Contrato:{" "}
        <a href={bscScanAddressUrl(market)} target="_blank" rel="noreferrer"
          className="font-semibold text-primary hover:underline">
          {shortAddress(market)} <ExternalLink size={11} className="inline" />
        </a>
        {config.source === "local" && " (publicado neste navegador; endereço oficial em breve)"}
      </p>
      {platformBps !== null && royaltyBps !== null && sellerPct !== null ? (
        <p className="mt-2 rounded-2xl border border-border bg-background px-3 py-2 text-sm font-semibold">
          Taxa da plataforma {formatBpsPercent(platformBps)} + royalty {formatBpsPercent(royaltyBps)}{" "}
          — vendedor recebe {sellerPct.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%
          {state?.autoConvert
            ? " · taxa convertida em BNB pro tesouro"
            : ""}
          <span className="block text-xs font-medium text-muted-foreground">
            Preços em LIGHT + dólar aproximado (
            {lightPrice.source === "pool"
              ? "preço ao vivo da pool LIGHT/WBNB"
              : "preço de referência — cotação ao vivo indisponível agora"}
            ). O valor que vale é o em LIGHT.
          </span>
        </p>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">Lendo as taxas vigentes…</p>
      )}
      {paused && (
        <p className="mt-2 rounded-2xl border border-red-300 bg-red-50 px-3 py-2 text-sm font-semibold text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
          O marketplace está pausado no momento: comprar, anunciar e ofertar estão
          desligados. Cancelar anúncio/oferta continua funcionando.
        </p>
      )}
      {wrongChain && (
        <button disabled={switching} onClick={() => switchChain({ chainId: bsc.id })}
          className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-red-500 px-4 py-2.5 text-sm font-extrabold text-white disabled:opacity-60">
          <AlertTriangle size={16} /> {switching ? "Trocando…" : "Trocar pra BNB Chain"}
        </button>
      )}

      {tx && (
        <div role="status"
          className={`mt-3 flex flex-wrap items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold ${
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
            <button onClick={() => setTx(null)} className="ml-auto min-h-11 px-2 text-xs font-bold underline">
              Fechar
            </button>
          )}
        </div>
      )}

      {/* vitrine */}
      <h3 className="mt-5 text-base font-black">Vitrine de anúncios</h3>
      {listingsQuery.isLoading ? (
        <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 size={15} className="animate-spin" /> Lendo os anúncios na BNB Chain…
        </p>
      ) : listingsQuery.isError ? (
        <p className="mt-2 text-sm font-semibold text-red-500">
          Não consegui ler a vitrine.{" "}
          <button onClick={() => listingsQuery.refetch()} className="min-h-11 underline">
            Tentar de novo
          </button>
        </p>
      ) : listings.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Nenhum lote anunciado agora{page > 0 ? " nesta página" : ""}. Anuncie um dos
          seus lotes abaixo ou faça uma oferta pelo número do lote.
        </p>
      ) : (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {listings.map(listingCard)}
        </div>
      )}
      {listingsPages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm font-bold">
          <button disabled={page <= 0} onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="flex min-h-11 items-center gap-1 rounded-full border border-border px-3 py-1.5 disabled:opacity-40">
            <ChevronLeft size={15} /> Anterior
          </button>
          <span>Página {page + 1} de {listingsPages}</span>
          <button disabled={page >= listingsPages - 1} onClick={() => setPage((p) => p + 1)}
            className="flex min-h-11 items-center gap-1 rounded-full border border-border px-3 py-1.5 disabled:opacity-40">
            Próxima <ChevronRight size={15} />
          </button>
        </div>
      )}

      {/* anunciar meus lotes */}
      <h3 className="mt-6 text-base font-black">Anunciar meus lotes</h3>
      {!isConnected ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Conecte a carteira pra anunciar seus lotes NFT.
        </p>
      ) : myLotsQuery.isLoading ? (
        <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 size={15} className="animate-spin" /> Carregando seus lotes…
        </p>
      ) : myLotsQuery.isError ? (
        <p className="mt-2 text-sm font-semibold text-red-500">
          Não consegui carregar seus lotes.{" "}
          <button onClick={() => myLotsQuery.refetch()} className="min-h-11 underline">
            Tentar de novo
          </button>
        </p>
      ) : (myLotsQuery.data?.lots.length ?? 0) === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Você ainda não tem lotes. Compre um lote de uma cidade acima pra poder anunciar.
        </p>
      ) : (
        <>
          <div className="mt-3 grid gap-3">
            {myLotsQuery.data?.lots.map(myLotRow)}
          </div>
          {myPages > 1 && (
            <div className="mt-4 flex items-center justify-center gap-3 text-sm font-bold">
              <button disabled={myPage <= 0} onClick={() => setMyPage((p) => Math.max(0, p - 1))}
                className="flex min-h-11 items-center gap-1 rounded-full border border-border px-3 py-1.5 disabled:opacity-40">
                <ChevronLeft size={15} /> Anterior
              </button>
              <span>Página {myPage + 1} de {myPages}</span>
              <button disabled={myPage >= myPages - 1} onClick={() => setMyPage((p) => p + 1)}
                className="flex min-h-11 items-center gap-1 rounded-full border border-border px-3 py-1.5 disabled:opacity-40">
                Próxima <ChevronRight size={15} />
              </button>
            </div>
          )}
        </>
      )}

      {/* ofertas */}
      <h3 className="mt-6 text-base font-black">Ofertas</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Oferta é LIGHT guardado no contrato (escrow): se o dono aceitar, o lote é seu;
        se você cancelar, o LIGHT volta. Ainda não há lista automática de ofertas
        recebidas — pra aceitar uma, informe o número do lote e o endereço de quem ofertou.
      </p>

      <div className="mt-3 rounded-3xl border border-border bg-background p-3.5">
        <h4 className="font-extrabold">Fazer oferta num lote</h4>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input value={standaloneOffer.tokenId} inputMode="numeric"
            placeholder="Número do lote (tokenId)"
            aria-label="Número do lote pra ofertar"
            onChange={(e) => setStandaloneOffer((f) => ({ ...f, tokenId: e.target.value }))}
            className={`${inputCls} w-52`} />
          <input value={standaloneOffer.amount} inputMode="decimal" placeholder="Oferta em LIGHT"
            aria-label="Valor da oferta em LIGHT"
            onChange={(e) => setStandaloneOffer((f) => ({ ...f, amount: e.target.value }))}
            className={`${inputCls} w-40`} />
          {durationSelect(standaloneOffer.days, (days) =>
            setStandaloneOffer((f) => ({ ...f, days })), "Duração da oferta")}
          <button
            disabled={busy || paused || !isConnected || wrongChain || !standaloneIdValid || standaloneAmountWei === null}
            onClick={() =>
              makeOffer(BigInt(standaloneOffer.tokenId.trim()), "lote", {
                amount: standaloneOffer.amount, days: standaloneOffer.days,
              })}
            className={btnPrimary}>
            <HandCoins size={15} /> Enviar oferta
            {standaloneAmountWei !== null
              ? ` (${formatUsdApprox(standaloneAmountWei, lightPrice.usdPerLight)})`
              : ""}
          </button>
        </div>
        {!isConnected && (
          <p className="mt-2 text-xs text-muted-foreground">Conecte a carteira pra ofertar.</p>
        )}
      </div>

      <div className="mt-3 rounded-3xl border border-border bg-background p-3.5">
        <h4 className="font-extrabold">Minha oferta (consultar / cancelar)</h4>
        <form className="mt-2 flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const raw = myOfferLookupId.trim();
            if (/^\d+$/.test(raw)) setMyOfferLookup(BigInt(raw));
          }}>
          <input value={myOfferLookupId} inputMode="numeric"
            placeholder="Número do lote (tokenId)"
            aria-label="Número do lote da minha oferta"
            onChange={(e) => setMyOfferLookupId(e.target.value)}
            className={`${inputCls} w-52`} />
          <button type="submit" disabled={!isConnected || !/^\d+$/.test(myOfferLookupId.trim())}
            className={btnGhost}>
            <Search size={15} /> Consultar minha oferta
          </button>
        </form>
        {myOfferLookup !== null && myOfferQuery.isLoading && (
          <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 size={15} className="animate-spin" /> Consultando…
          </p>
        )}
        {myOfferLookup !== null && myOfferQuery.isSuccess && !myOfferData && (
          <p className="mt-2 text-sm text-muted-foreground">
            Você não tem oferta ativa no lote #{myOfferLookup.toString()}.
          </p>
        )}
        {myOfferData && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span>
              Sua oferta no lote #{myOfferData.tokenId.toString()}
              {myOfferQuery.data?.lot ? ` (${myOfferQuery.data.lot.name})` : ""}:{" "}
              <strong>{priceText(myOfferData.amountWei)}</strong> · {formatExpiry(myOfferData.expiresAt)}
            </span>
            <button disabled={busy} onClick={() => cancelOffer(myOfferData)} className={btnGhost}>
              <XCircle size={15} /> Cancelar oferta (reembolso)
            </button>
          </div>
        )}
      </div>

      <div className="mt-3 rounded-3xl border border-border bg-background p-3.5">
        <h4 className="font-extrabold">Aceitar oferta recebida</h4>
        <p className="mt-1 text-xs text-muted-foreground">
          Sem indexador por enquanto: quem ofertou te passa o endereço da carteira dele;
          você informa aqui junto do número do lote e confere o valor antes de aceitar.
        </p>
        <form className="mt-2 flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const raw = acceptForm.tokenId.trim();
            const bidder = acceptForm.bidder.trim();
            if (/^\d+$/.test(raw) && isAddress(bidder)) {
              setAcceptLookup({ tokenId: BigInt(raw), bidder: bidder as Address });
            }
          }}>
          <input value={acceptForm.tokenId} inputMode="numeric"
            placeholder="Número do lote (tokenId)"
            aria-label="Número do lote da oferta recebida"
            onChange={(e) => setAcceptForm((f) => ({ ...f, tokenId: e.target.value }))}
            className={`${inputCls} w-52`} />
          <input value={acceptForm.bidder} placeholder="Endereço de quem ofertou (0x…)"
            aria-label="Endereço de quem ofertou"
            onChange={(e) => setAcceptForm((f) => ({ ...f, bidder: e.target.value }))}
            autoComplete="off" spellCheck={false}
            className={`${inputCls} min-w-64 flex-1`} />
          <button type="submit"
            disabled={!/^\d+$/.test(acceptForm.tokenId.trim()) || !isAddress(acceptForm.bidder.trim())}
            className={btnGhost}>
            <Search size={15} /> Consultar oferta
          </button>
        </form>
        {acceptForm.bidder.trim() && !isAddress(acceptForm.bidder.trim()) && (
          <p className="mt-1 text-xs font-semibold text-red-500">
            Endereço inválido: precisa ser um 0x… de 42 caracteres.
          </p>
        )}
        {acceptLookup && acceptQuery.isLoading && (
          <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 size={15} className="animate-spin" /> Consultando a oferta…
          </p>
        )}
        {acceptLookup && acceptQuery.isSuccess && !acceptOfferData && (
          <p className="mt-2 text-sm text-muted-foreground">
            Nenhuma oferta ativa de {shortAddress(acceptLookup.bidder)} no lote #
            {acceptLookup.tokenId.toString()}. Confira o número e o endereço.
          </p>
        )}
        {acceptOfferData && (
          <div className="mt-2 text-sm">
            <p>
              Oferta de {shortAddress(acceptOfferData.bidder)} no lote #
              {acceptOfferData.tokenId.toString()}
              {acceptLot ? ` (${acceptLot.name}, ${LEVEL_NAMES[acceptLot.level]})` : ""}:{" "}
              <strong>{priceText(acceptOfferData.amountWei)}</strong> · {formatExpiry(acceptOfferData.expiresAt)}
              {acceptOfferData.expired && (
                <span className="font-bold text-red-500"> — expirada, não dá pra aceitar.</span>
              )}
            </p>
            {acceptLot && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                Dono atual do lote: {acceptMine ? "você" : acceptLot.owner ? shortAddress(acceptLot.owner) : "—"}
                {acceptQuery.data?.listing
                  ? ` · anunciado por ${priceText(acceptQuery.data.listing.priceWei)}`
                  : ""}
              </p>
            )}
            {!isConnected ? (
              <p className="mt-2 text-xs text-muted-foreground">
                Conecte a carteira dona do lote pra aceitar.
              </p>
            ) : !acceptMine ? (
              <p className="mt-2 text-xs font-semibold text-red-500">
                Só a carteira dona do lote pode aceitar essa oferta.
              </p>
            ) : (
              <button disabled={busy || paused || wrongChain || acceptOfferData.expired}
                onClick={() => acceptOffer(acceptOfferData, acceptLot)}
                className={`${btnPrimary} mt-2`}>
                <HandCoins size={15} /> Aceitar oferta — {formatLight(acceptOfferData.amountWei)} LIGHT
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
