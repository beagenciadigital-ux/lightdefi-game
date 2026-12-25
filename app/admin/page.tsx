"use client";
// /admin — painel RESTRITO à carteira dona do contrato publicado.
// A trava lê owner() on-chain do contrato oficial fixado: visitante sem
// carteira ou carteira que não é a dona só vê "acesso restrito", sem painel,
// sem botões e sem detalhes internos. (A proteção de verdade das ações é o
// onlyOwner do contrato; esta tela nem mostra o painel pra quem não é dono.)
// Nada de chave privada aqui: quem assina é a carteira conectada.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useAccount, useBalance, useSwitchChain, useWalletClient } from "wagmi";
import { bsc } from "wagmi/chains";
import {
  AlertTriangle, CheckCircle2, Copy, Download, ExternalLink, Loader2,
  Lock, Rocket, Wallet,
} from "lucide-react";
import { encodeDeployData, formatEther, formatGwei, isAddress, type Address, type Hash } from "viem";
import { ConnectButton } from "@/components/connect-button";
import { MarketplaceAdmin } from "@/components/marketplace-admin";
import { PricesAdmin } from "@/components/prices-admin";
import { shortAddress } from "@/lib/format";
import { useGameContractAddress } from "@/lib/game-config";
import {
  BSC_CHAIN_ID, bscScanAddressUrl, bscScanTxUrl, buildDeployArgs,
  formatBnb, formatLight, friendlyError, gameAbi, gameBytecode,
  hasRealBytecode, lightTokenAddress, publicClient,
} from "@/lib/onchain";
import { DEFAULT_BASE_URI, TYPE_SETUP } from "@/lib/contract-artifact";

type Phase = "idle" | "wallet" | "confirming" | "done" | "error";

export default function AdminPage() {
  const { address: account, isConnected, chainId } = useAccount();
  const { switchChain, isPending: switching } = useSwitchChain();
  const { data: walletClient } = useWalletClient({ chainId: BSC_CHAIN_ID });
  const config = useGameContractAddress();
  const wrongChain = isConnected && chainId !== BSC_CHAIN_ID;

  // Trava do painel: dono = owner() on-chain do contrato oficial fixado.
  const ownerQuery = useQuery({
    queryKey: ["admin-owner", config.address],
    enabled: Boolean(config.address),
    staleTime: 60_000,
    retry: 1,
    queryFn: async () =>
      (await publicClient.readContract({
        address: config.address as Address,
        abi: gameAbi,
        functionName: "owner",
      })) as Address,
  });
  const contractOwner = ownerQuery.data ?? null;
  const isOwner = Boolean(
    account && contractOwner &&
    account.toLowerCase() === contractOwner.toLowerCase(),
  );

  const [treasury, setTreasury] = useState("");
  const [treasuryTouched, setTreasuryTouched] = useState(false);
  const [baseURI, setBaseURI] = useState<string>(DEFAULT_BASE_URI);
  const [phase, setPhase] = useState<Phase>("idle");
  const [txHash, setTxHash] = useState<Hash | null>(null);
  const [deployed, setDeployed] = useState<Address | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const busy = phase === "wallet" || phase === "confirming";

  // Tesouro padrão = carteira conectada (até o dono digitar outro).
  useEffect(() => {
    if (account && !treasuryTouched) setTreasury(account);
  }, [account, treasuryTouched]);

  const bnbBalance = useBalance({
    address: account,
    chainId: BSC_CHAIN_ID,
    query: { enabled: Boolean(account) && !wrongChain },
  });

  const treasuryValid = isAddress(treasury.trim());
  const baseURIValid = baseURI.trim().length > 0;
  const canEstimate = hasRealBytecode && treasuryValid && baseURIValid;
  const canPublish =
    canEstimate && isConnected && !wrongChain && Boolean(walletClient) && !busy;

  // Estimativa de gas do deploy (antes de publicar): gas × preço do gas.
  const estimate = useQuery({
    queryKey: ["deploy-estimate", treasury.trim(), baseURI.trim(), account ?? null],
    enabled: canEstimate && isOwner,
    staleTime: 30_000,
    queryFn: async () => {
      const args = buildDeployArgs(treasury.trim() as Address, baseURI.trim());
      const data = encodeDeployData({ abi: gameAbi, bytecode: gameBytecode, args: args as never });
      const from = (account ?? treasury.trim()) as Address;
      const [gas, gasPrice] = await Promise.all([
        publicClient.estimateGas({ account: from, data }),
        publicClient.getGasPrice(),
      ]);
      return { gas, gasPrice, costWei: gas * gasPrice };
    },
  });

  // Leituras básicas do contrato já salvo/publicado.
  const savedInfo = useQuery({
    queryKey: ["admin-contract-info", config.address],
    enabled: Boolean(config.address) && isOwner,
    queryFn: async () => {
      const address = config.address as Address;
      const read = async (functionName: string) => {
        try {
          return await publicClient.readContract({ address, abi: gameAbi, functionName });
        } catch {
          return null;
        }
      };
      const [owner, paused, feeBps, treasuryOnChain] = await Promise.all([
        read("owner"), read("paused"), read("feeBps"), read("treasury"),
      ]);
      return { owner, paused, feeBps, treasury: treasuryOnChain };
    },
  });

  const totalLots = useMemo(
    () => TYPE_SETUP.supplies.reduce((acc, v) => acc + v, 0),
    [],
  );
  const totalSetupWei = useMemo(
    () =>
      TYPE_SETUP.pricesWei.reduce(
        (acc, v, i) => acc + BigInt(v) * BigInt(TYPE_SETUP.supplies[i] ?? 0),
        0n,
      ),
    [],
  );

  // Gas real de mint em lote (só estima se já houver contrato + carteira com
  // saldo/approve; se a simulação reverter, mostra o aviso honesto).
  const mintEstimate = useQuery({
    queryKey: ["mint-estimate", config.address, account ?? null],
    enabled: Boolean(config.address && account && !wrongChain) && isOwner,
    staleTime: 60_000,
    retry: false,
    queryFn: async () => {
      const address = config.address as Address;
      const estimateQty = async (quantity: bigint) => {
        const gas = await publicClient.estimateContractGas({
          address, abi: gameAbi, functionName: "mintLots",
          args: [0n, quantity] as never, account: account as Address,
        });
        return gas;
      };
      const [one, ten, fifty, gasPrice] = await Promise.all([
        estimateQty(1n), estimateQty(10n), estimateQty(50n),
        publicClient.getGasPrice(),
      ]);
      return { one, ten, fifty, gasPrice };
    },
  });
  const configText = deployed
    ? `NEXT_PUBLIC_GAME_CONTRACT_ADDRESS=${deployed}`
    : config.address
      ? `NEXT_PUBLIC_GAME_CONTRACT_ADDRESS=${config.address}`
      : "";

  async function publish() {
    if (!canPublish || !account || !walletClient) return;
    const ok = window.confirm(
      `Publicar o contrato do LightDeFi Game na BNB Chain (56) agora?\n\n` +
      `Tesouro: ${treasury.trim()}\nBase URI: ${baseURI.trim()}\n` +
      (estimate.data
        ? `Gas estimado: ~${formatEther(estimate.data.costWei)} BNB (pago pela sua carteira).\n`
        : `Você paga o gas em BNB.\n`) +
      `\nConfira a rede na carteira antes de confirmar. Deploy não tem volta.`,
    );
    if (!ok) return;
    setError(null);
    setCopied(false);
    try {
      setPhase("wallet");
      const args = buildDeployArgs(treasury.trim() as Address, baseURI.trim());
      const hash = await walletClient.deployContract({
        abi: gameAbi,
        bytecode: gameBytecode,
        args: args as never,
        account,
        chain: bsc,
      });
      setTxHash(hash);
      setPhase("confirming");
      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success" || !receipt.contractAddress) {
        throw new Error("O deploy foi revertido na BNB Chain. Nenhum contrato foi publicado.");
      }
      setDeployed(receipt.contractAddress);
      config.save(receipt.contractAddress);
      setPhase("done");
      bnbBalance.refetch();
    } catch (err) {
      setPhase("error");
      setError(friendlyError(err));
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

  function downloadConfig() {
    const blob = new Blob(
      [`# LightDeFi Game — contrato publicado na BNB Chain (56)\n${configText}\n`],
      { type: "text/plain;charset=utf-8" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lightdefi-game-contrato.env";
    a.click();
    URL.revokeObjectURL(url);
  }

  const stepCard = "rounded-3xl border border-border bg-card p-4 sm:p-5";
  const inputCls =
    "w-full rounded-2xl border border-border bg-background px-3.5 py-2.5 text-sm font-medium outline-none focus:border-primary";

  // ---- Trava: só a carteira dona vê o painel ----
  if (!config.ready || ownerQuery.isLoading) {
    return (
      <div className="mx-auto max-w-md pt-16 text-center">
        <Loader2 size={28} className="mx-auto animate-spin text-primary" />
        <p className="mt-3 text-sm font-semibold text-muted-foreground">
          Verificando acesso…
        </p>
      </div>
    );
  }
  if (!isOwner) {
    return (
      <div className="mx-auto max-w-md pt-10">
        <section className="rounded-3xl border border-border bg-card px-5 py-10 text-center">
          <Lock size={36} className="mx-auto text-primary" />
          <h1 className="mt-3 text-2xl font-black">Acesso restrito</h1>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
            {ownerQuery.isError
              ? "Não consegui verificar o acesso agora. Tente de novo em instantes."
              : isConnected
                ? "Esta carteira não é a dona do jogo."
                : "Conecte a carteira dona do jogo pra entrar."}
          </p>
          <div className="mt-5 flex justify-center">
            <ConnectButton />
          </div>
          {ownerQuery.isError && (
            <button onClick={() => ownerQuery.refetch()}
              className="mt-4 rounded-full border border-border px-4 py-2 text-sm font-bold">
              Tentar de novo
            </button>
          )}
          <p className="mt-6 text-xs text-muted-foreground">
            <Link href="/" className="font-semibold text-primary hover:underline">
              ← Voltar pro jogo
            </Link>
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="pt-4">
      <section className="relative mb-4 overflow-hidden rounded-[28px] border border-amber-300/40 bg-[#171208] px-4 py-6 text-center text-amber-50 sm:py-8">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-light.png" alt="Light DeFi" className="relative mx-auto h-14 w-14 rounded-full shadow-[0_0_36px_rgba(251,191,36,.8)] ring-2 ring-amber-300" />
        <h1 className="relative mt-3 text-2xl font-black tracking-tight sm:text-4xl">
          Publicar contratos na <span className="bg-gradient-to-r from-amber-300 to-yellow-500 bg-clip-text text-transparent">BNB Chain</span>
        </h1>
        <p className="relative mx-auto mt-2 max-w-xl text-sm text-amber-100/85">
          Um clique com a sua carteira publica o contrato único do jogo (16 cidades, milhares
          de lotes NFT + marketplace). Você paga só o gas em BNB.
        </p>
      </section>

      <p className="mb-4 rounded-2xl border border-red-300 bg-red-50 px-4 py-2 text-xs text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
        <strong>Antes de publicar:</strong> você paga o gas em BNB da sua carteira; confira se a rede é a{" "}
        <strong>BNB Chain (56)</strong> e se o tesouro está certo — deploy não tem volta. Nada aqui é
        promessa de retorno: LIGHT é cripto, com risco e preço que varia. Nunca digite sua chave privada
        ou frase secreta em site nenhum — a assinatura é só na sua carteira.
      </p>

      {!hasRealBytecode && (
        <p className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          O bytecode do contrato ainda não foi compilado neste build (artefato pendente), então o botão
          de publicar fica desligado. Assim que o artefato real entrar e o site for republicado, é só
          voltar aqui e clicar.
        </p>
      )}

      {/* contrato já salvo */}
      {config.ready && config.address && (
        <section className={`${stepCard} mb-4 border-emerald-300 dark:border-emerald-800`}>
          <h2 className="flex items-center gap-2 font-extrabold">
            <CheckCircle2 size={18} className="text-emerald-500" /> Contrato já publicado
            <span className="text-xs font-semibold text-muted-foreground">
              (oficial do site, fixado)
            </span>
          </h2>
          <p className="mt-2 break-all text-sm font-semibold">{config.address}</p>
          <p className="mt-1 text-sm">
            <a href={bscScanAddressUrl(config.address)} target="_blank" rel="noreferrer"
              className="font-bold text-primary hover:underline">
              Ver no BscScan <ExternalLink size={12} className="inline" />
            </a>
            {" · "}
            <Link href="/" className="font-bold text-primary hover:underline">Abrir o jogo</Link>
          </p>
          {savedInfo.data && (
            <ul className="mt-2 space-y-0.5 text-sm text-muted-foreground">
              <li>Dono (owner): <strong className="text-foreground">{typeof savedInfo.data.owner === "string" ? shortAddress(savedInfo.data.owner) : "—"}</strong></li>
              <li>Tesouro: <strong className="text-foreground">{typeof savedInfo.data.treasury === "string" ? shortAddress(savedInfo.data.treasury) : "—"}</strong></li>
              <li>Pausado: <strong className="text-foreground">{savedInfo.data.paused === null ? "—" : savedInfo.data.paused ? "sim" : "não"}</strong>
                {" · "}Taxa do marketplace: <strong className="text-foreground">{savedInfo.data.feeBps === null ? "—" : `${Number(savedInfo.data.feeBps as bigint) / 100}%`}</strong></li>
            </ul>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            Endereço fixado no site (vale pra todo visitante). Publicar de novo abaixo cria um
            contrato novo (outro endereço) — só faça se for de propósito.
          </p>
        </section>
      )}

      <div className="space-y-4">
        {/* passo 1 */}
        <section className={stepCard}>
          <h2 className="font-extrabold">1. Conecte sua carteira (BNB Chain)</h2>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Wallet size={16} className="text-primary" />
              {isConnected && account
                ? <>{shortAddress(account)} · saldo <strong>{formatBnb(bnbBalance.data?.value)} BNB</strong>{wrongChain ? " · rede errada" : " · BNB Chain"}</>
                : "Nenhuma carteira conectada"}
            </p>
            <ConnectButton />
          </div>
          {wrongChain && (
            <button disabled={switching} onClick={() => switchChain({ chainId: bsc.id })}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-red-500 px-4 py-2.5 text-sm font-extrabold text-white disabled:opacity-60">
              <AlertTriangle size={16} /> {switching ? "Trocando…" : "Trocar pra BNB Chain"}
            </button>
          )}
          {isConnected && !wrongChain && bnbBalance.data?.value === 0n && (
            <p className="mt-2 text-sm font-semibold text-red-500">
              Sua carteira está sem BNB: o deploy precisa de BNB pro gas.
            </p>
          )}
        </section>

        {/* passo 2 */}
        <section className={stepCard}>
          <h2 className="font-extrabold">2. Confira tesouro e artes (baseURI)</h2>
          <label className="mt-3 block text-sm font-semibold">
            Tesouro — recebe o LIGHT das compras de terreno
            <input value={treasury}
              onChange={(e) => { setTreasury(e.target.value); setTreasuryTouched(true); }}
              placeholder="0x… (padrão: sua carteira conectada)"
              className={`${inputCls} mt-1`} autoComplete="off" spellCheck={false} />
          </label>
          {treasury && !treasuryValid && (
            <p className="mt-1 text-xs font-semibold text-red-500">Endereço inválido: precisa ser um 0x… de 42 caracteres.</p>
          )}
          <label className="mt-3 block text-sm font-semibold">
            Base URI das artes/metadados dos NFTs
            <input value={baseURI} onChange={(e) => setBaseURI(e.target.value)}
              className={`${inputCls} mt-1`} autoComplete="off" spellCheck={false} />
          </label>
          {baseURIValid && !baseURI.trim().endsWith("/") && (
            <p className="mt-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
              Atenção: normalmente a base URI termina com “/”. Confira antes de publicar.
            </p>
          )}
          <ul className="mt-3 space-y-0.5 text-sm text-muted-foreground">
            <li>Token LIGHT real:{" "}
              <a href={bscScanAddressUrl(lightTokenAddress)} target="_blank" rel="noreferrer"
                className="font-semibold text-primary hover:underline">{shortAddress(lightTokenAddress)}</a>
              {" "}(9 decimais)</li>
            <li>Cidades/tipos no deploy: <strong className="text-foreground">{TYPE_SETUP.supplies.length}</strong>
              {" "}· lotes no total (supply): <strong className="text-foreground">{totalLots.toLocaleString("pt-BR")}</strong>
              {" "}· se vender tudo no preço inicial: <strong className="text-foreground">{formatLight(totalSetupWei)} LIGHT</strong> pro tesouro (sem garantia nenhuma de vender)</li>
          </ul>
        </section>

        {/* passo 3 */}
        <section className={stepCard}>
          <h2 className="font-extrabold">3. Custo estimado e publicar</h2>
          {!hasRealBytecode ? (
            <p className="mt-2 text-sm text-muted-foreground">Estimativa indisponível até o bytecode real entrar neste build.</p>
          ) : !treasuryValid ? (
            <p className="mt-2 text-sm text-muted-foreground">Conecte a carteira (ou digite o tesouro) pra estimar o gas do deploy.</p>
          ) : estimate.isLoading ? (
            <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 size={15} className="animate-spin" /> Estimando o gas na BNB Chain…
            </p>
          ) : estimate.isError ? (
            <p className="mt-2 text-sm font-semibold text-red-500">
              Não consegui estimar o gas (rede ou parâmetros). Confira tesouro/baseURI e tente de novo — sem estimativa, não publique no escuro.
            </p>
          ) : estimate.data ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Gas estimado: <strong className="text-foreground">{estimate.data.gas.toLocaleString("pt-BR")}</strong>
              {" "}· preço do gas: <strong className="text-foreground">{formatGwei(estimate.data.gasPrice)} gwei</strong>
              {" "}· custo aprox.: <strong className="text-foreground">{formatEther(estimate.data.costWei)} BNB</strong>
              {" "}(o valor final é o da confirmação na carteira)
            </p>
          ) : null}

          <button onClick={publish} disabled={!canPublish}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-3.5 text-base font-black text-primary-foreground shadow disabled:opacity-50">
            {busy ? <Loader2 size={18} className="animate-spin" /> : <Rocket size={18} />}
            {phase === "wallet"
              ? "Confirme na sua carteira…"
              : phase === "confirming"
                ? "Publicando… aguardando a BNB Chain"
                : "Publicar contratos na BNB Chain"}
          </button>
          {!isConnected && (
            <p className="mt-2 text-center text-xs text-muted-foreground">Conecte a carteira no passo 1 pra liberar o botão.</p>
          )}
          {txHash && (
            <p className="mt-3 text-center text-sm">
              Transação:{" "}
              <a href={bscScanTxUrl(txHash)} target="_blank" rel="noreferrer"
                className="font-bold text-primary hover:underline">
                ver no BscScan <ExternalLink size={12} className="inline" />
              </a>
            </p>
          )}
          {phase === "error" && error && (
            <p role="alert" className="mt-3 rounded-2xl border border-red-300 bg-red-50 px-4 py-2 text-sm font-semibold text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
              {error}
            </p>
          )}
        </section>

        {/* sucesso */}
        {phase === "done" && deployed && (
          <section className={`${stepCard} border-emerald-300 dark:border-emerald-800`}>
            <h2 className="flex items-center gap-2 font-extrabold">
              <CheckCircle2 size={18} className="text-emerald-500" /> Publicado na BNB Chain!
            </h2>
            <p className="mt-2 break-all text-sm">
              Contrato: <strong>{deployed}</strong>{" "}
              <a href={bscScanAddressUrl(deployed)} target="_blank" rel="noreferrer"
                className="font-bold text-primary hover:underline">
                BscScan <ExternalLink size={12} className="inline" />
              </a>
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              O endereço já ficou salvo <strong>neste navegador</strong> — o modo “Jogar valendo LIGHT”
              já abre aqui. Pra valer pra <strong>todo visitante</strong>, commite esta config no repo e
              republique o site:
            </p>
            <pre className="mt-2 overflow-x-auto rounded-2xl bg-[#171208] px-4 py-3 text-sm font-bold text-amber-200">{configText}</pre>
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={copyConfig}
                className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-extrabold text-primary-foreground">
                <Copy size={15} /> {copied ? "Copiado!" : "Copiar config"}
              </button>
              <button onClick={downloadConfig}
                className="flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm font-bold">
                <Download size={15} /> Baixar arquivo .env
              </button>
              <Link href="/"
                className="flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm font-bold">
                Jogar valendo LIGHT
              </Link>
            </div>
          </section>
        )}
      </div>

      {/* marketplace: publicar, taxas, tesouro/conversão */}
      {config.address && <MarketplaceAdmin gameContract={config.address} />}

      {/* preços dos lotes ancorados em US$ (piso US$ 10) */}
      {config.address && <PricesAdmin gameContract={config.address} />}

      {/* como escala */}
      <section className={`${stepCard} mt-4`}>
        <h2 className="font-extrabold">Como escala (desenho honesto)</h2>
        <div className="mt-3 space-y-3 text-sm text-muted-foreground">
          <p>
            <strong className="text-foreground">Milhares de lotes, um contrato só.</strong>{" "}
            São 16 cidades/tipos com supply próprio — {totalLots.toLocaleString("pt-BR")} lotes no
            total neste deploy — e tokenId sequencial. Não é um NFT único por cidade: cada holder
            pode ter vários lotes da mesma cidade, cada um com nível, energia e listagem próprios.
          </p>
          <p>
            <strong className="text-foreground">Mint em lote até 50 por transação</strong>{" "}
            (MAX_BATCH), com um approve único do total. Comprar 50 de uma vez paga um gas só de
            transação em vez de 50 — o custo por lote cai bastante no lote.
            {mintEstimate.data ? (
              <>
                {" "}Estimativa real agora, da sua carteira: 1 lote ≈{" "}
                <strong className="text-foreground">{mintEstimate.data.one.toLocaleString("pt-BR")} gas</strong>,
                10 lotes ≈ <strong className="text-foreground">{mintEstimate.data.ten.toLocaleString("pt-BR")} gas</strong>,
                50 lotes ≈ <strong className="text-foreground">{mintEstimate.data.fifty.toLocaleString("pt-BR")} gas</strong>{" "}
                (preço do gas {formatGwei(mintEstimate.data.gasPrice)} gwei; quem paga é o comprador).
              </>
            ) : (
              <>
                {" "}A estimativa real de gas do mint aparece aqui depois do deploy, com a carteira
                conectada (a simulação precisa de saldo/approve de LIGHT); antes de confirmar
                qualquer compra, a carteira mostra o gas exato.
              </>
            )}
          </p>
          <p>
            <strong className="text-foreground">Chain só pro que precisa ser público:</strong>{" "}
            NFT (dono do lote), LIGHT (compra, queima ao evoluir, aluguel, energia) e marketplace.
            O jogo rápido — dados, turnos, salas com muitos jogadores — <em>não</em> vai pra chain
            (seria lento e caro por jogada): o desenho é servidor Cloudflare com D1 (estado das
            partidas) + salas em tempo real, lendo da chain só quem é dono de quê. Isso ainda é
            desenho/próximo passo, não está no ar.
          </p>
          <p>
            <strong className="text-foreground">Indexação de eventos</strong> é o próximo passo
            pra vitrine global do marketplace e ranking de maiores produtores sem varrer a chain
            no navegador: um indexador lê os eventos do contrato (mint, listagem, venda, evolução)
            e serve listas paginadas. Hoje o marketplace funciona por número do lote (tokenId) e
            pelos lotes do próprio usuário, paginados no contrato.
          </p>
          <p>
            <strong className="text-foreground">Temporadas e cidades novas = novas coleções:</strong>{" "}
            quando o supply esgotar ou vier uma temporada nova, publica-se um contrato/coleção nova
            (mesmo 1 clique aqui), sem mexer nos lotes antigos — quem comprou mantém o NFT.
          </p>
          <p>
            <strong className="text-foreground">Custos, sem promessa:</strong> o deploy é um gas
            único (estimado no passo 3); mint/evolução/aluguel/energia são pagos por quem joga, em
            LIGHT + gas; a infra do jogo rápido (Cloudflare) escala por uso e precisa ser medida
            numa beta antes de qualquer número fechado. Nada disso garante venda, preço ou retorno
            — LIGHT é cripto, com risco.
          </p>
          <p>
            <strong className="text-foreground">Próximos passos de infra:</strong> 1) publicar o
            contrato e commitar o endereço; 2) indexador de eventos (marketplace global + ranking);
            3) servidor do jogo rápido (D1 + salas) ligado à posse dos lotes; 4) temporadas novas
            como coleções novas.
          </p>
        </div>
      </section>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        <Link href="/" className="font-semibold text-primary hover:underline">← Voltar pro jogo</Link>
      </p>
    </div>
  );
}
