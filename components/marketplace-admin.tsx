"use client";
// Seção Marketplace do /admin (painel já trancado à carteira dona do jogo):
// publicar o marketplace na BNB Chain com a carteira do dono e, depois de
// publicado, ajustar taxas/tesouro/royalty/pausa e o fluxo do dinheiro
// (taxa de aluguel, conversão automática pra BNB, slippage, liquidez,
// LIGHT pendente + converter agora). Só a carteira dona do marketplace
// assina ajustes (onlyOwner no contrato; a tela também trava).
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccount, useSwitchChain, useWalletClient } from "wagmi";
import { bsc } from "wagmi/chains";
import {
  AlertTriangle, CheckCircle2, Copy, ExternalLink, Loader2, Pause,
  Play, RefreshCw, Rocket, Store,
} from "lucide-react";
import {
  encodeDeployData, formatEther, formatGwei, isAddress,
  type Address, type Hash,
} from "viem";
import { shortAddress } from "@/lib/format";
import { useMarketplaceAddress } from "@/lib/marketplace-config";
import { formatUsdApprox, useLightUsdPrice } from "@/lib/light-price";
import {
  BSC_CHAIN_ID, bscScanAddressUrl, bscScanTxUrl, formatLight,
  lightTokenAddress, publicClient, waitTx,
} from "@/lib/onchain";
import {
  DEFAULT_PLATFORM_FEE_BPS, DEFAULT_ROYALTY_BPS, MAX_FEE_BPS_EACH,
  MAX_FEE_BPS_TOTAL, MAX_RENT_FEE_BPS, MAX_SLIPPAGE_BPS,
  buildMarketplaceDeployArgs, fetchMarketplaceState, formatBpsPercent,
  hasMarketplaceRentFlow, hasRealMarketplaceBytecode, marketplaceAbi,
  marketplaceBytecode, marketplaceFriendlyError, parsePercentInput,
} from "@/lib/marketplace";

type Phase = "idle" | "wallet" | "confirming" | "done" | "error";
interface TxStatus {
  label: string;
  phase: Phase;
  hash?: Hash;
  message?: string;
}

const stepCard = "rounded-3xl border border-border bg-card p-4 sm:p-5";
const inputCls =
  "min-h-11 w-full rounded-2xl border border-border bg-background px-3.5 py-2.5 text-sm font-medium outline-none focus:border-primary";
const btnPrimary =
  "flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-extrabold text-primary-foreground disabled:opacity-50";
const btnGhost =
  "flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-sm font-bold disabled:opacity-50";

const bpsToInput = (bps: bigint | null | undefined) =>
  bps === null || bps === undefined ? "" : String(Number(bps) / 100).replace(".", ",");

export function MarketplaceAdmin({ gameContract }: { gameContract: Address }) {
  const config = useMarketplaceAddress();
  const market = config.address;
  const { address: account, isConnected, chainId } = useAccount();
  const { switchChain, isPending: switching } = useSwitchChain();
  const { data: walletClient } = useWalletClient({ chainId: BSC_CHAIN_ID });
  const queryClient = useQueryClient();
  const lightPrice = useLightUsdPrice();
  const wrongChain = isConnected && chainId !== BSC_CHAIN_ID;

  const [tx, setTx] = useState<TxStatus | null>(null);
  const busy = tx?.phase === "wallet" || tx?.phase === "confirming";
  const [deployed, setDeployed] = useState<Address | null>(null);
  const [copied, setCopied] = useState(false);

  const stateQuery = useQuery({
    queryKey: ["marketplace-state", market],
    queryFn: () => fetchMarketplaceState(market as Address),
    enabled: Boolean(market),
    refetchInterval: 30_000,
  });
  const state = stateQuery.data;
  const isMarketOwner = Boolean(
    account && state?.owner &&
    account.toLowerCase() === state.owner.toLowerCase(),
  );
  const canSign = isConnected && !wrongChain && Boolean(walletClient) && !busy;

  // Formulários de ajuste (preenchidos do estado on-chain ao carregar).
  const [platformPct, setPlatformPct] = useState("");
  const [royaltyPct, setRoyaltyPct] = useState("");
  const [treasuryInput, setTreasuryInput] = useState("");
  const [royaltyReceiverInput, setRoyaltyReceiverInput] = useState("");
  const [rentFeePct, setRentFeePct] = useState("");
  const [slippagePct, setSlippagePct] = useState("");
  const [formsLoadedFor, setFormsLoadedFor] = useState<string | null>(null);
  useEffect(() => {
    if (state && market && formsLoadedFor !== market) {
      setPlatformPct(bpsToInput(state.platformFeeBps));
      setRoyaltyPct(bpsToInput(state.royaltyBps));
      setTreasuryInput(state.treasury ?? "");
      setRoyaltyReceiverInput(state.royaltyReceiver ?? "");
      setRentFeePct(bpsToInput(state.rentFeeBps));
      setSlippagePct(bpsToInput(state.slippageBps));
      setFormsLoadedFor(market);
    }
  }, [state, market, formsLoadedFor]);

  // Estimativa de gas do deploy (só quando ainda não publicado).
  const canDeploy = hasRealMarketplaceBytecode && hasMarketplaceRentFlow;
  const estimate = useQuery({
    queryKey: ["marketplace-deploy-estimate", gameContract, account ?? null],
    enabled: !market && canDeploy && Boolean(account),
    staleTime: 30_000,
    queryFn: async () => {
      const args = buildMarketplaceDeployArgs(gameContract, account as Address);
      const data = encodeDeployData({
        abi: marketplaceAbi, bytecode: marketplaceBytecode, args: args as never,
      });
      const [gas, gasPrice] = await Promise.all([
        publicClient.estimateGas({ account: account as Address, data }),
        publicClient.getGasPrice(),
      ]);
      return { gas, gasPrice, costWei: gas * gasPrice };
    },
  });

  // Saldos resgatáveis do contrato (resgate total, só dono — decisão do dono).
  const rescueQuery = useQuery({
    queryKey: ["marketplace-rescue", market],
    enabled: Boolean(market),
    refetchInterval: 30_000,
    queryFn: async () => {
      const [lightWei, bnbWei] = await Promise.all([
        publicClient.readContract({
          address: market as Address, abi: marketplaceAbi,
          functionName: "rescuableLight",
        }) as Promise<bigint>,
        publicClient.readContract({
          address: market as Address, abi: marketplaceAbi,
          functionName: "rescuableBNB",
        }) as Promise<bigint>,
      ]);
      return { lightWei, bnbWei };
    },
  });
  const [rescueToken, setRescueToken] = useState("");
  const [rescueNftId, setRescueNftId] = useState("");

  const configText = market
    ? `NEXT_PUBLIC_MARKETPLACE_ADDRESS=${market}`
    : deployed
      ? `NEXT_PUBLIC_MARKETPLACE_ADDRESS=${deployed}`
      : "";

  async function refreshAll() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["marketplace-state"] }),
      queryClient.invalidateQueries({ queryKey: ["marketplace-listings"] }),
    ]);
    setFormsLoadedFor(null);
  }

  async function runTx(
    label: string,
    confirmText: string,
    send: () => Promise<Hash>,
    onDone?: (hash: Hash) => Promise<void>,
  ) {
    if (!canSign || !account || !walletClient) return;
    if (!window.confirm(confirmText)) return;
    setCopied(false);
    try {
      setTx({ label, phase: "wallet" });
      const hash = await send();
      setTx({ label, phase: "confirming", hash });
      const receipt = await waitTx(hash);
      if (onDone) await onDone(hash);
      void receipt;
      setTx({ label, phase: "done", hash });
      await refreshAll();
    } catch (error) {
      setTx({ label, phase: "error", message: marketplaceFriendlyError(error) });
    }
  }

  function adminWrite(label: string, functionName: string, args: unknown[], confirmText: string) {
    if (!market || !account || !walletClient) return;
    runTx(label, confirmText, () =>
      walletClient.writeContract({
        address: market,
        abi: marketplaceAbi,
        functionName,
        args: args as never,
        account,
        chain: bsc,
      }),
    );
  }

  async function publish() {
    if (!account || !walletClient || !canDeploy) return;
    const label = "Publicar marketplace";
    const ok = window.confirm(
      `Publicar o Marketplace do LightDeFi Game na BNB Chain (56) agora?\n\n` +
      `NFT dos lotes: ${gameContract}\n` +
      `LIGHT: ${lightTokenAddress}\n` +
      `Tesouro: ${account} (sua carteira)\n` +
      `Taxa da plataforma: ${formatBpsPercent(DEFAULT_PLATFORM_FEE_BPS)} · royalty: ${formatBpsPercent(DEFAULT_ROYALTY_BPS)}\n` +
      `Aluguel: taxa do jogo 5% convertida em BNB pro tesouro (automático ligado, slippage 3%, liquidez desligada)\n` +
      (estimate.data
        ? `\nGas estimado: ~${formatEther(estimate.data.costWei)} BNB (pago pela sua carteira).\n`
        : `\nVocê paga o gas em BNB.\n`) +
      `\nConfira a rede na carteira antes de confirmar. Deploy não tem volta.`,
    );
    if (!ok) return;
    setCopied(false);
    try {
      setTx({ label, phase: "wallet" });
      const args = buildMarketplaceDeployArgs(gameContract, account);
      const hash = await walletClient.deployContract({
        abi: marketplaceAbi,
        bytecode: marketplaceBytecode,
        args: args as never,
        account,
        chain: bsc,
      });
      setTx({ label, phase: "confirming", hash });
      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success" || !receipt.contractAddress) {
        throw new Error("O deploy foi revertido na BNB Chain. Nenhum marketplace foi publicado.");
      }
      setDeployed(receipt.contractAddress);
      config.save(receipt.contractAddress);
      setTx({ label, phase: "done", hash });
      await refreshAll();
    } catch (error) {
      setTx({ label, phase: "error", message: marketplaceFriendlyError(error) });
    }
  }

  async function copyConfig() {
    try {
      await navigator.clipboard.writeText(configText);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  // Validações dos formulários de taxa.
  const platformBpsInput = parsePercentInput(platformPct);
  const royaltyBpsInput = parsePercentInput(royaltyPct);
  const feesValid =
    platformBpsInput !== null && royaltyBpsInput !== null &&
    platformBpsInput <= MAX_FEE_BPS_EACH && royaltyBpsInput <= MAX_FEE_BPS_EACH &&
    platformBpsInput + royaltyBpsInput <= MAX_FEE_BPS_TOTAL;
  const rentFeeBpsInput = parsePercentInput(rentFeePct);
  const rentFeeValid = rentFeeBpsInput !== null && rentFeeBpsInput <= MAX_RENT_FEE_BPS;
  const slippageBpsInput = parsePercentInput(slippagePct);
  const slippageValid = slippageBpsInput !== null && slippageBpsInput <= MAX_SLIPPAGE_BPS;

  function txBanner() {
    if (!tx) return null;
    return (
      <div role="status"
        className={`mt-3 flex flex-wrap items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold ${
          tx.phase === "error"
            ? "border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"
            : tx.phase === "done"
              ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
              : "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        }`}>
        {busy && <Loader2 size={16} className="animate-spin" />}
        <span>
          {tx.label}:{" "}
          {tx.phase === "error"
            ? tx.message
            : tx.phase === "done"
              ? "Confirmado na BNB Chain!"
              : tx.phase === "wallet"
                ? "Confirme na sua carteira…"
                : "Aguardando confirmação na BNB Chain…"}
        </span>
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
    );
  }

  return (
    <section className={`${stepCard} mt-4`}>
      <h2 className="flex items-center gap-2 font-extrabold">
        <Store size={18} className="text-primary" /> Marketplace
        {state?.paused && (
          <span className="rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-black uppercase text-white">
            Pausado
          </span>
        )}
      </h2>

      {!config.ready ? (
        <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 size={15} className="animate-spin" /> Carregando…
        </p>
      ) : !market ? (
        <>
          <p className="mt-2 text-sm text-muted-foreground">
            O marketplace ainda não foi publicado. Um clique com a sua carteira publica
            o contrato na BNB Chain: NFT oficial dos lotes, LIGHT real, tesouro = sua
            carteira, taxa da plataforma {formatBpsPercent(DEFAULT_PLATFORM_FEE_BPS)} +
            royalty {formatBpsPercent(DEFAULT_ROYALTY_BPS)}. O aluguel passa a reter a
            taxa do jogo (5%) e converter em BNB pro tesouro automaticamente.
          </p>
          {!hasRealMarketplaceBytecode ? (
            <p className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              O bytecode do marketplace ainda não foi compilado neste build (artefato
              pendente), então o botão de publicar fica desligado. Assim que o artefato
              real entrar e o site for republicado, é só voltar aqui e clicar.
            </p>
          ) : !hasMarketplaceRentFlow ? (
            <p className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              O artefato do marketplace neste build ainda não traz o fluxo de aluguel/
              conversão (payRent). Publicar assim criaria um marketplace incompleto —
              botão desligado até o artefato atualizado entrar e o site ser republicado.
            </p>
          ) : estimate.isLoading ? (
            <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 size={15} className="animate-spin" /> Estimando o gas do deploy…
            </p>
          ) : estimate.isError ? (
            <p className="mt-3 text-sm font-semibold text-red-500">
              Não consegui estimar o gas do deploy. Sem estimativa, não publique no escuro —
              confira a rede e tente de novo.
            </p>
          ) : estimate.data ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Gas estimado: <strong className="text-foreground">{estimate.data.gas.toLocaleString("pt-BR")}</strong>
              {" "}· preço do gas: <strong className="text-foreground">{formatGwei(estimate.data.gasPrice)} gwei</strong>
              {" "}· custo aprox.: <strong className="text-foreground">{formatEther(estimate.data.costWei)} BNB</strong>
              {" "}(o valor final é o da confirmação na carteira)
            </p>
          ) : null}
          {wrongChain && (
            <button disabled={switching} onClick={() => switchChain({ chainId: bsc.id })}
              className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-red-500 px-4 py-2.5 text-sm font-extrabold text-white disabled:opacity-60">
              <AlertTriangle size={16} /> {switching ? "Trocando…" : "Trocar pra BNB Chain"}
            </button>
          )}
          <button onClick={publish} disabled={!canDeploy || !canSign || estimate.isError}
            className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-3.5 text-base font-black text-primary-foreground shadow disabled:opacity-50">
            {busy ? <Loader2 size={18} className="animate-spin" /> : <Rocket size={18} />}
            {tx?.phase === "wallet"
              ? "Confirme na sua carteira…"
              : tx?.phase === "confirming"
                ? "Publicando… aguardando a BNB Chain"
                : "Publicar marketplace na BNB Chain"}
          </button>
          {txBanner()}
        </>
      ) : (
        <>
          <p className="mt-2 break-all text-sm">
            <strong>{market}</strong>{" "}
            <a href={bscScanAddressUrl(market)} target="_blank" rel="noreferrer"
              className="font-bold text-primary hover:underline">
              BscScan <ExternalLink size={12} className="inline" />
            </a>
          </p>
          {config.source === "local" && (
            <div className="mt-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <p className="font-semibold">
                Publicado e salvo só neste navegador. Pra valer pra todo visitante,
                fixe o endereço: commite a config abaixo (ou preencha
                PUBLISHED_MARKETPLACE_ADDRESS em lib/marketplace-config.ts) e republique o site.
              </p>
              <pre className="mt-2 overflow-x-auto rounded-2xl bg-[#171208] px-4 py-3 text-sm font-bold text-amber-200">{configText}</pre>
              <button onClick={copyConfig} className={`${btnPrimary} mt-2`}>
                <Copy size={15} /> {copied ? "Copiado!" : "Copiar config"}
              </button>
            </div>
          )}
          {deployed && (
            <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 size={16} /> Marketplace publicado na BNB Chain!
            </p>
          )}
          {stateQuery.isLoading ? (
            <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 size={15} className="animate-spin" /> Lendo o marketplace…
            </p>
          ) : stateQuery.isError ? (
            <p className="mt-3 text-sm font-semibold text-red-500">
              Não consegui ler o marketplace.{" "}
              <button onClick={() => stateQuery.refetch()} className="min-h-11 underline">
                Tentar de novo
              </button>
            </p>
          ) : state ? (
            <>
              <ul className="mt-2 space-y-0.5 text-sm text-muted-foreground">
                <li>Dono (owner): <strong className="text-foreground">{state.owner ? shortAddress(state.owner) : "—"}</strong>
                  {isMarketOwner ? " (você)" : ""}</li>
                <li>Taxas vigentes: plataforma <strong className="text-foreground">{formatBpsPercent(state.platformFeeBps)}</strong>
                  {" "}+ royalty <strong className="text-foreground">{formatBpsPercent(state.royaltyBps)}</strong>
                  {state.platformFeeBps !== null && state.royaltyBps !== null && (
                    <> — vendedor recebe <strong className="text-foreground">
                      {(100 - Number(state.platformFeeBps + state.royaltyBps) / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%
                    </strong></>
                  )}</li>
                <li>Tesouro: <strong className="text-foreground">{state.treasury ? shortAddress(state.treasury) : "—"}</strong>
                  {" "}· royalty pra: <strong className="text-foreground">{state.royaltyReceiver ? shortAddress(state.royaltyReceiver) : "—"}</strong>
                  {" "}· pausado: <strong className="text-foreground">{state.paused === null ? "—" : state.paused ? "sim" : "não"}</strong></li>
              </ul>
              {!isMarketOwner && (
                <p className="mt-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                  A carteira conectada não é a dona do marketplace: ajustes ficam
                  desligados (só a dona assina).
                </p>
              )}
              {wrongChain && (
                <button disabled={switching} onClick={() => switchChain({ chainId: bsc.id })}
                  className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-red-500 px-4 py-2.5 text-sm font-extrabold text-white disabled:opacity-60">
                  <AlertTriangle size={16} /> {switching ? "Trocando…" : "Trocar pra BNB Chain"}
                </button>
              )}

              {/* taxas de venda/oferta */}
              <h3 className="mt-5 font-extrabold">Taxas de venda e oferta</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Teto de 10% cada, soma até 20% (o contrato também trava).
                {state.autoConvert
                  ? " Conversão automática ligada: a taxa da plataforma é convertida em BNB pro tesouro."
                  : ""}
              </p>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <label className="block text-sm font-semibold">
                  Taxa da plataforma (%)
                  <input value={platformPct} inputMode="decimal"
                    onChange={(e) => setPlatformPct(e.target.value)}
                    className={`${inputCls} mt-1`} />
                </label>
                <label className="block text-sm font-semibold">
                  Royalty (%)
                  <input value={royaltyPct} inputMode="decimal"
                    onChange={(e) => setRoyaltyPct(e.target.value)}
                    className={`${inputCls} mt-1`} />
                </label>
              </div>
              {(platformPct || royaltyPct) && !feesValid && (
                <p className="mt-1 text-xs font-semibold text-red-500">
                  Confira: cada taxa até 10%, soma até 20% (ex.: 2,5).
                </p>
              )}
              <div className="mt-2 flex flex-wrap gap-2">
                <button disabled={!canSign || !isMarketOwner || !feesValid}
                  onClick={() => platformBpsInput !== null && adminWrite(
                    "Taxa da plataforma", "setPlatformFeeBps", [BigInt(platformBpsInput)],
                    `Mudar a taxa da plataforma pra ${formatBpsPercent(platformBpsInput)}? Vale pras próximas vendas/ofertas. Só gas em BNB.`,
                  )}
                  className={btnPrimary}>
                  Salvar taxa da plataforma
                </button>
                <button disabled={!canSign || !isMarketOwner || !feesValid}
                  onClick={() => royaltyBpsInput !== null && adminWrite(
                    "Royalty", "setRoyaltyBps", [BigInt(royaltyBpsInput)],
                    `Mudar o royalty pra ${formatBpsPercent(royaltyBpsInput)}? Vale pras próximas vendas/ofertas. Só gas em BNB.`,
                  )}
                  className={btnGhost}>
                  Salvar royalty
                </button>
              </div>

              {/* destinos */}
              <h3 className="mt-5 font-extrabold">Destinos</h3>
              <label className="mt-2 block text-sm font-semibold">
                Tesouro (recebe a taxa da plataforma / BNB convertido)
                <input value={treasuryInput}
                  onChange={(e) => setTreasuryInput(e.target.value)}
                  placeholder="0x…" autoComplete="off" spellCheck={false}
                  className={`${inputCls} mt-1`} />
              </label>
              <button disabled={!canSign || !isMarketOwner || !isAddress(treasuryInput.trim())}
                onClick={() => adminWrite(
                  "Tesouro", "setTreasury", [treasuryInput.trim()],
                  `Mudar o tesouro do marketplace pra ${treasuryInput.trim()}? Confira o endereço com calma — taxa futura vai pra lá. Só gas em BNB.`,
                )}
                className={`${btnGhost} mt-2`}>
                Salvar tesouro
              </button>
              <label className="mt-3 block text-sm font-semibold">
                Royalty receiver (recebe o royalty)
                <input value={royaltyReceiverInput}
                  onChange={(e) => setRoyaltyReceiverInput(e.target.value)}
                  placeholder="0x…" autoComplete="off" spellCheck={false}
                  className={`${inputCls} mt-1`} />
              </label>
              <button disabled={!canSign || !isMarketOwner || !isAddress(royaltyReceiverInput.trim())}
                onClick={() => adminWrite(
                  "Royalty receiver", "setRoyaltyReceiver", [royaltyReceiverInput.trim()],
                  `Mudar o royalty receiver pra ${royaltyReceiverInput.trim()}? Confira o endereço com calma. Só gas em BNB.`,
                )}
                className={`${btnGhost} mt-2`}>
                Salvar royalty receiver
              </button>

              {/* pausa */}
              <h3 className="mt-5 font-extrabold">Pausa</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Pausado: ninguém compra/anuncia/oferta/aceita/paga aluguel pelo
                marketplace. Cancelamentos e ajustes continuam funcionando.
              </p>
              {state.paused ? (
                <button disabled={!canSign || !isMarketOwner}
                  onClick={() => adminWrite(
                    "Despausar marketplace", "unpause", [],
                    "Despausar o marketplace? Compras, anúncios, ofertas e aluguel voltam a funcionar. Só gas em BNB.",
                  )}
                  className={`${btnPrimary} mt-2`}>
                  <Play size={15} /> Despausar marketplace
                </button>
              ) : (
                <button disabled={!canSign || !isMarketOwner}
                  onClick={() => adminWrite(
                    "Pausar marketplace", "pause", [],
                    "Pausar o marketplace? Compras, anúncios, ofertas e aluguel param até despausar. Só gas em BNB.",
                  )}
                  className="mt-2 flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-red-500 px-4 py-2 text-sm font-extrabold text-white disabled:opacity-50">
                  <Pause size={15} /> Pausar marketplace
                </button>
              )}

              {/* tesouro / conversão */}
              <h3 className="mt-6 font-extrabold">Tesouro / Conversão (fluxo do dinheiro)</h3>
              {state.rentFeeBps === null && state.autoConvert === null ? (
                <p className="mt-1 text-sm text-muted-foreground">
                  Este contrato publicado ainda não expõe taxa de aluguel/conversão
                  (versão anterior ao payRent). Pra ter o fluxo novo, é publicar um
                  marketplace novo com o artefato atualizado.
                </p>
              ) : (
                <>
                  <ul className="mt-1 space-y-0.5 text-sm text-muted-foreground">
                    <li>Taxa de aluguel do jogo: <strong className="text-foreground">{formatBpsPercent(state.rentFeeBps)}</strong>
                      {" "}(dono do lote recebe o resto em LIGHT direto)</li>
                    <li>Conversão automática pra BNB: <strong className="text-foreground">{state.autoConvert === null ? "—" : state.autoConvert ? "ligada" : "desligada"}</strong>
                      {" "}· slippage: <strong className="text-foreground">{formatBpsPercent(state.slippageBps)}</strong>
                      {" "}· adicionar à liquidez: <strong className="text-foreground">{state.addToLiquidity === null ? "—" : state.addToLiquidity ? "ligado" : "desligado"}</strong></li>
                    <li>LIGHT retido pendente de conversão:{" "}
                      <strong className="text-foreground">
                        {formatLight(state.pendingTreasuryLightWei)} LIGHT
                        {state.pendingTreasuryLightWei !== null &&
                          ` (${formatUsdApprox(state.pendingTreasuryLightWei, lightPrice.usdPerLight)})`}
                      </strong>
                    </li>
                  </ul>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label className="block text-sm font-semibold">
                      Taxa de aluguel do jogo (%) — teto 20%
                      <input value={rentFeePct} inputMode="decimal"
                        onChange={(e) => setRentFeePct(e.target.value)}
                        className={`${inputCls} mt-1`} />
                    </label>
                    <label className="block text-sm font-semibold">
                      Slippage da conversão (%) — teto 20%
                      <input value={slippagePct} inputMode="decimal"
                        onChange={(e) => setSlippagePct(e.target.value)}
                        className={`${inputCls} mt-1`} />
                    </label>
                  </div>
                  {rentFeePct && !rentFeeValid && (
                    <p className="mt-1 text-xs font-semibold text-red-500">
                      Taxa de aluguel inválida: de 0% a 20% (ex.: 5).
                    </p>
                  )}
                  {slippagePct && !slippageValid && (
                    <p className="mt-1 text-xs font-semibold text-red-500">
                      Slippage inválido: de 0% a 20% (ex.: 3).
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button disabled={!canSign || !isMarketOwner || !rentFeeValid}
                      onClick={() => rentFeeBpsInput !== null && adminWrite(
                        "Taxa de aluguel", "setRentFeeBps", [BigInt(rentFeeBpsInput)],
                        `Mudar a taxa de aluguel do jogo pra ${formatBpsPercent(rentFeeBpsInput)}? O dono do lote passa a receber ${(100 - rentFeeBpsInput / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}% em LIGHT e a taxa é retida/conver­tida em BNB pro tesouro. Só gas em BNB.`,
                      )}
                      className={btnPrimary}>
                      Salvar taxa de aluguel
                    </button>
                    <button disabled={!canSign || !isMarketOwner || !slippageValid}
                      onClick={() => slippageBpsInput !== null && adminWrite(
                        "Slippage", "setSlippageBps", [BigInt(slippageBpsInput)],
                        `Mudar o slippage da conversão pra ${formatBpsPercent(slippageBpsInput)}? Só gas em BNB.`,
                      )}
                      className={btnGhost}>
                      Salvar slippage
                    </button>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button disabled={!canSign || !isMarketOwner || state.autoConvert === null}
                      onClick={() => adminWrite(
                        state.autoConvert ? "Desligar conversão automática" : "Ligar conversão automática",
                        "setAutoConvert", [!state.autoConvert],
                        state.autoConvert
                          ? "Desligar a conversão automática? As taxas passam a ficar retidas em LIGHT pendente até converter manualmente aqui. Só gas em BNB."
                          : "Ligar a conversão automática? Taxas de venda/oferta/aluguel passam a ser convertidas em BNB pro tesouro na hora. Só gas em BNB.",
                      )}
                      className={btnGhost}>
                      <RefreshCw size={15} />
                      {state.autoConvert ? "Desligar conversão automática" : "Ligar conversão automática"}
                    </button>
                    <button disabled={!canSign || !isMarketOwner || state.addToLiquidity === null}
                      onClick={() => adminWrite(
                        state.addToLiquidity ? "Desligar adicionar à liquidez" : "Ligar adicionar à liquidez",
                        "setAddToLiquidity", [!state.addToLiquidity],
                        state.addToLiquidity
                          ? "Desligar o adicionar à liquidez? Só gas em BNB."
                          : "Ligar o adicionar à liquidez? Atenção: isso fica DESLIGADO até você aprovar de propósito — parte da conversão passa a ir pra pool de liquidez em vez de BNB direto pro tesouro. Só gas em BNB.",
                      )}
                      className={btnGhost}>
                      {state.addToLiquidity ? "Desligar adicionar à liquidez" : "Ligar adicionar à liquidez"}
                    </button>
                    <button
                      disabled={!canSign || !state.pendingTreasuryLightWei || state.pendingTreasuryLightWei === 0n}
                      onClick={() => adminWrite(
                        "Converter LIGHT pendente", "convertPending", [],
                        `Converter agora os ${formatLight(state.pendingTreasuryLightWei)} LIGHT retidos (${formatUsdApprox(state.pendingTreasuryLightWei, lightPrice.usdPerLight)}) em BNB pro tesouro, dentro do slippage de ${formatBpsPercent(state.slippageBps)}? Só gas em BNB.`,
                      )}
                      className={btnPrimary}>
                      <RefreshCw size={15} /> Converter agora
                      {state.pendingTreasuryLightWei !== null &&
                        ` (${formatLight(state.pendingTreasuryLightWei)} LIGHT)`}
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Adicionar à liquidez fica desligado até você aprovar. Converter agora
                    pode ser chamado pela sua carteira quando houver LIGHT pendente.
                  </p>
                </>
              )}
              {/* resgate total (só dono) */}
              <h3 className="mt-6 font-extrabold">Resgate (só você, dono)</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Se alguém enviar BNB, LIGHT ou outro token por engano pro contrato,
                você resgata o saldo inteiro pra sua carteira. Atenção: isso inclui
                até LIGHT de ofertas em aberto — use só pra fundos enviados por engano.
              </p>
              <ul className="mt-1 space-y-0.5 text-sm text-muted-foreground">
                <li>LIGHT no contrato: <strong className="text-foreground">{formatLight(rescueQuery.data?.lightWei)} LIGHT</strong></li>
                <li>BNB no contrato: <strong className="text-foreground">{rescueQuery.data ? formatEther(rescueQuery.data.bnbWei) : "—"} BNB</strong></li>
              </ul>
              <div className="mt-2 flex flex-wrap gap-2">
                <button disabled={!canSign || !isMarketOwner || !rescueQuery.data?.lightWei}
                  onClick={() => rescueQuery.data && adminWrite(
                    "Resgatar LIGHT", "rescueTokens",
                    [lightTokenAddress, rescueQuery.data.lightWei],
                    `Resgatar TODOS os ${formatLight(rescueQuery.data.lightWei)} LIGHT do contrato pra sua carteira? Inclui ofertas em aberto. Só gas em BNB.`,
                  )}
                  className={btnGhost}>
                  Resgatar LIGHT
                </button>
                <button disabled={!canSign || !isMarketOwner || !rescueQuery.data?.bnbWei}
                  onClick={() => rescueQuery.data && adminWrite(
                    "Resgatar BNB", "rescueBNB", [rescueQuery.data.bnbWei],
                    `Resgatar TODO o BNB do contrato (${formatEther(rescueQuery.data.bnbWei)} BNB) pra sua carteira? Só gas em BNB.`,
                  )}
                  className={btnGhost}>
                  Resgatar BNB
                </button>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="block text-sm font-semibold">
                  Outro token (endereço do contrato do token)
                  <input value={rescueToken} placeholder="0x…"
                    onChange={(e) => setRescueToken(e.target.value)}
                    className={`${inputCls} mt-1`} />
                </label>
                <label className="block text-sm font-semibold">
                  NFT do jogo enviado por engano (tokenId)
                  <input value={rescueNftId} inputMode="numeric" placeholder="Ex.: 42"
                    onChange={(e) => setRescueNftId(e.target.value)}
                    className={`${inputCls} mt-1`} />
                </label>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button disabled={!canSign || !isMarketOwner || !isAddress(rescueToken.trim())}
                  onClick={async () => {
                    const token = rescueToken.trim() as Address;
                    const bal = (await publicClient.readContract({
                      address: token,
                      abi: [{ type: "function", name: "balanceOf", stateMutability: "view",
                        inputs: [{ name: "a", type: "address" }],
                        outputs: [{ name: "", type: "uint256" }] }] as const,
                      functionName: "balanceOf", args: [market as Address],
                    })) as bigint;
                    adminWrite("Resgatar token", "rescueTokens", [token, bal],
                      `Resgatar todo o saldo desse token do contrato pra sua carteira? Só gas em BNB.`);
                  }}
                  className={btnGhost}>
                  Resgatar esse token
                </button>
                <button disabled={!canSign || !isMarketOwner || !/^\d+$/.test(rescueNftId.trim())}
                  onClick={() => adminWrite(
                    "Resgatar NFT", "rescueNFT", [BigInt(rescueNftId.trim())],
                    `Resgatar o lote #${rescueNftId.trim()} do contrato pra sua carteira? Só gas em BNB.`,
                  )}
                  className={btnGhost}>
                  Resgatar NFT
                </button>
              </div>
              {txBanner()}
            </>
          ) : null}
        </>
      )}
    </section>
  );
}
