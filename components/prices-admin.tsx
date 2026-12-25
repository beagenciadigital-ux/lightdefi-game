"use client";
// Seção Preços do /admin (painel já trancado à carteira dona do jogo):
// preço inicial dos 16 tipos ancorado em dólar (piso US$ 10 por NFT).
// Mostra preço atual on-chain em LIGHT + ≈US$ (pool LIGHT/WBNB × BNB/USD,
// fallback de referência), campo alvo em US$ por tipo convertido pra LIGHT
// automaticamente e botão aplicar por tipo (setTypePrice assinado pela
// dona). NADA é aplicado sozinho: Ricardo aprova os valores antes.
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccount, useSwitchChain, useWalletClient } from "wagmi";
import { bsc } from "wagmi/chains";
import {
  AlertTriangle, DollarSign, ExternalLink, Loader2, RefreshCw,
} from "lucide-react";
import type { Address, Hash } from "viem";
import { RARITY_STYLE } from "./board";
import { NFT_ART, RARITY_FRAME } from "@/lib/nfts";
import type { Rarity } from "@/lib/game-engine";
import {
  formatUsdApprox, formatUsdValue, lightWeiToUsd, parseUsdInput,
  useLightUsdPrice, usdToLightWei,
} from "@/lib/light-price";
import {
  BSC_CHAIN_ID, bscScanTxUrl, fetchOnChainState, formatLight, gameAbi,
  waitTx, type LotTypeOnChain,
} from "@/lib/onchain";
import { marketplaceFriendlyError } from "@/lib/marketplace";

/**
 * Tabela proposta (25/12/2026) — piso US$ 10, subindo por raridade/cidade:
 * comum US$ 10–15, raro US$ 25–40, épico US$ 60–100, lendário US$ 150–250.
 * Só pré-preenche os campos; aplicar é manual, tipo a tipo.
 */
export const PROPOSED_USD_BY_TYPE: Record<number, number> = {
  0: 10, 1: 12, 2: 15, // comum
  3: 25, 4: 30, 5: 35, 6: 40, // raro
  7: 60, 8: 72, 9: 85, 10: 100, // épico
  11: 150, 12: 170, 13: 195, 14: 220, 15: 250, // lendário
};

const RARITIES: Array<{ key: Rarity; label: string; floorUsd: number }> = [
  { key: "comum", label: "Comum", floorUsd: 10 },
  { key: "raro", label: "Raro", floorUsd: 25 },
  { key: "epico", label: "Épico", floorUsd: 60 },
  { key: "lendario", label: "Lendário", floorUsd: 150 },
];

type Phase = "idle" | "wallet" | "confirming" | "done" | "error";
interface TxStatus {
  label: string;
  phase: Phase;
  hash?: Hash;
  message?: string;
}

const inputCls =
  "min-h-11 w-full rounded-2xl border border-border bg-background px-3.5 py-2.5 text-sm font-medium outline-none focus:border-primary";

export function PricesAdmin({ gameContract }: { gameContract: Address }) {
  const { address: account, isConnected, chainId } = useAccount();
  const { switchChain, isPending: switching } = useSwitchChain();
  const { data: walletClient } = useWalletClient({ chainId: BSC_CHAIN_ID });
  const queryClient = useQueryClient();
  const lightPrice = useLightUsdPrice();
  const wrongChain = isConnected && chainId !== BSC_CHAIN_ID;

  const [tx, setTx] = useState<TxStatus | null>(null);
  const busy = tx?.phase === "wallet" || tx?.phase === "confirming";
  const [targets, setTargets] = useState<Record<number, string>>(() =>
    Object.fromEntries(
      Object.entries(PROPOSED_USD_BY_TYPE).map(([typeId, usd]) => [
        Number(typeId),
        String(usd),
      ]),
    ),
  );
  const [rarityFill, setRarityFill] = useState<Record<Rarity, string>>({
    comum: "10", raro: "25", epico: "60", lendario: "150",
  });

  const stateQuery = useQuery({
    queryKey: ["onchain-state", gameContract, account ?? null],
    queryFn: () => fetchOnChainState(gameContract, account ?? null),
    refetchInterval: 30_000,
  });
  const types = stateQuery.data?.types ?? [];

  const rows = useMemo(
    () =>
      types.map((type) => {
        const targetUsd = parseUsdInput(targets[type.typeId] ?? "");
        const targetWei =
          targetUsd !== null
            ? usdToLightWei(targetUsd, lightPrice.usdPerLight)
            : null;
        return { type, targetUsd, targetWei };
      }),
    [types, targets, lightPrice.usdPerLight],
  );

  const totals = useMemo(() => {
    let currentWei = 0n;
    let targetWeiTotal = 0n;
    let remainingCurrentWei = 0n;
    let remainingTargetWei = 0n;
    for (const { type, targetWei } of rows) {
      currentWei += type.supply * type.priceWei;
      remainingCurrentWei += type.remaining * type.priceWei;
      if (targetWei !== null) {
        targetWeiTotal += type.supply * targetWei;
        remainingTargetWei += type.remaining * targetWei;
      }
    }
    return { currentWei, targetWeiTotal, remainingCurrentWei, remainingTargetWei };
  }, [rows]);

  async function applyPrice(type: LotTypeOnChain, targetUsd: number, targetWei: bigint) {
    if (!account || !walletClient || wrongChain) return;
    const label = `Preço de ${type.name}`;
    const ok = window.confirm(
      `Aplicar preço novo em ${type.name} (${RARITY_FRAME[type.rarity].label})?\n\n` +
      `Atual: ${formatLight(type.priceWei)} LIGHT (${formatUsdApprox(type.priceWei, lightPrice.usdPerLight)})\n` +
      `Novo: ${formatLight(targetWei)} LIGHT (alvo ${formatUsdValue(targetUsd)}; ` +
      `${formatUsdApprox(targetWei, lightPrice.usdPerLight)} no preço ` +
      `${lightPrice.source === "pool" ? "ao vivo" : "de referência"} do LIGHT)\n\n` +
      `Isso muda o preço de compra (mint) desse tipo e o custo de evoluir os lotes dele. ` +
      `Aluguel base e energia não mudam (são outro parâmetro). Só gas em BNB.`,
    );
    if (!ok) return;
    try {
      setTx({ label, phase: "wallet" });
      const hash = await walletClient.writeContract({
        address: gameContract,
        abi: gameAbi,
        functionName: "setTypePrice",
        args: [type.typeId, targetWei] as never,
        account,
        chain: bsc,
      });
      setTx({ label, phase: "confirming", hash });
      await waitTx(hash);
      setTx({ label, phase: "done", hash });
      await queryClient.invalidateQueries({ queryKey: ["onchain-state"] });
    } catch (error) {
      setTx({ label, phase: "error", message: marketplaceFriendlyError(error) });
    }
  }

  function fillRarity(rarity: Rarity) {
    const value = rarityFill[rarity];
    if (parseUsdInput(value) === null) return;
    setTargets((prev) => {
      const next = { ...prev };
      for (const type of types) {
        if (type.rarity === rarity) next[type.typeId] = value;
      }
      return next;
    });
  }

  const canSign = isConnected && !wrongChain && Boolean(walletClient) && !busy;

  return (
    <section className="mt-4 rounded-3xl border border-border bg-card p-4 sm:p-5">
      <h2 className="flex items-center gap-2 font-extrabold">
        <DollarSign size={18} className="text-primary" /> Preços dos lotes (ancorados em US$)
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Cada NFT no <strong>mínimo US$ 10 em LIGHT</strong> — jogar valendo exige ter
        LIGHT, e a taxa por transação é o coração do modelo. Os campos já vêm
        pré-preenchidos com a tabela proposta (comum US$ 10–15, raro US$ 25–40,
        épico US$ 60–100, lendário US$ 150–250). <strong>Nada é aplicado
        sozinho</strong>: confira, ajuste o alvo em US$ e aplique tipo a tipo,
        assinando na carteira.
      </p>
      <p className="mt-2 text-sm text-muted-foreground">
        LIGHT agora:{" "}
        <strong className="text-foreground">
          ≈ US$ {lightPrice.usdPerLight.toLocaleString("pt-BR", { maximumFractionDigits: 8 })}
        </strong>{" "}
        ({lightPrice.source === "pool"
          ? "ao vivo: pool LIGHT/WBNB × BNB/USD do CoinGecko"
          : "preço de referência — cotação ao vivo indisponível; confira antes de aplicar"}
        ). A conversão arredonda pra milhar de LIGHT.
      </p>
      {wrongChain && (
        <button disabled={switching} onClick={() => switchChain({ chainId: bsc.id })}
          className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-red-500 px-4 py-2.5 text-sm font-extrabold text-white disabled:opacity-60">
          <AlertTriangle size={16} /> {switching ? "Trocando…" : "Trocar pra BNB Chain"}
        </button>
      )}

      {/* preencher por raridade */}
      <div className="mt-4 grid gap-3 sm:grid-cols-4">
        {RARITIES.map(({ key, label, floorUsd }) => (
          <div key={key} className="rounded-2xl border border-border bg-background p-3">
            <label className="block text-sm font-semibold">
              {label} — alvo US$ (piso {floorUsd})
              <input value={rarityFill[key]} inputMode="decimal"
                onChange={(e) =>
                  setRarityFill((f) => ({ ...f, [key]: e.target.value }))}
                className={`${inputCls} mt-1`} />
            </label>
            <button
              disabled={parseUsdInput(rarityFill[key]) === null || types.length === 0}
              onClick={() => fillRarity(key)}
              className="mt-2 flex min-h-11 w-full items-center justify-center rounded-full border border-border bg-card px-3 py-2 text-sm font-bold disabled:opacity-50">
              Preencher faixa {label}
            </button>
          </div>
        ))}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        “Preencher faixa” só mexe nos campos abaixo — não grava nada on-chain.
      </p>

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
      )}

      {stateQuery.isLoading ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 size={15} className="animate-spin" /> Lendo os 16 tipos na BNB Chain…
        </p>
      ) : stateQuery.isError ? (
        <p className="mt-4 text-sm font-semibold text-red-500">
          Não consegui ler os tipos/preços.{" "}
          <button onClick={() => stateQuery.refetch()} className="min-h-11 underline">
            Tentar de novo
          </button>
        </p>
      ) : (
        <>
          <div className="mt-4 grid gap-3">
            {rows.map(({ type, targetUsd, targetWei }) => {
              const fr = RARITY_FRAME[type.rarity];
              const belowFloor = targetUsd !== null && targetUsd < 10;
              const unchanged = targetWei !== null && targetWei === type.priceWei;
              return (
                <article key={type.typeId}
                  className="flex flex-wrap items-center gap-3 rounded-3xl border border-border bg-background p-3">
                  {NFT_ART[type.boardPosition] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={NFT_ART[type.boardPosition]} alt={type.name} loading="lazy"
                      className={`h-14 w-20 shrink-0 rounded-2xl border-2 object-cover ${fr.frame}`} />
                  ) : (
                    <div className="h-14 w-20 shrink-0 rounded-2xl bg-[#171208]" />
                  )}
                  <div className="min-w-44 flex-1">
                    <h3 className="font-extrabold">
                      {type.name}
                      <span className={`ml-2 text-[11px] font-bold uppercase ${RARITY_STYLE[type.rarity].text}`}>
                        {fr.label}
                      </span>
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Supply {Number(type.supply).toLocaleString("pt-BR")} · mintados{" "}
                      {Number(type.minted).toLocaleString("pt-BR")} · restam{" "}
                      {Number(type.remaining).toLocaleString("pt-BR")}
                    </p>
                    <p className="mt-0.5 text-sm">
                      Atual: <strong>{formatLight(type.priceWei)} LIGHT</strong>{" "}
                      <span className="font-semibold text-muted-foreground">
                        {formatUsdApprox(type.priceWei, lightPrice.usdPerLight)}
                      </span>
                    </p>
                  </div>
                  <label className="block w-32 text-xs font-semibold">
                    Alvo (US$)
                    <input value={targets[type.typeId] ?? ""} inputMode="decimal"
                      aria-label={`Preço alvo de ${type.name} em dólares`}
                      onChange={(e) =>
                        setTargets((t) => ({ ...t, [type.typeId]: e.target.value }))}
                      className={`${inputCls} mt-1`} />
                  </label>
                  <div className="min-w-44 flex-1 text-sm">
                    {targetWei !== null && targetUsd !== null ? (
                      <>
                        <p>
                          Novo: <strong>{formatLight(targetWei)} LIGHT</strong>{" "}
                          <span className="font-semibold text-muted-foreground">
                            {formatUsdApprox(targetWei, lightPrice.usdPerLight)}
                          </span>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Potencial do tipo:{" "}
                          {formatLight(type.supply * targetWei)} LIGHT (
                          {formatUsdValue(
                            lightWeiToUsd(type.supply * targetWei, lightPrice.usdPerLight),
                          )}
                          ) se vender o supply inteiro — sem garantia de vender.
                        </p>
                        {belowFloor && (
                          <p className="text-xs font-bold text-red-500">
                            Abaixo do piso de US$ 10 por NFT.
                          </p>
                        )}
                        {unchanged && (
                          <p className="text-xs font-semibold text-muted-foreground">
                            Igual ao preço atual.
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="text-xs font-semibold text-red-500">
                        Alvo inválido: informe um valor em US$ (ex.: 25 ou 25,50).
                      </p>
                    )}
                  </div>
                  <button
                    disabled={!canSign || targetWei === null || targetUsd === null || unchanged}
                    onClick={() =>
                      targetWei !== null && targetUsd !== null &&
                      applyPrice(type, targetUsd, targetWei)}
                    className="flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-extrabold text-primary-foreground disabled:opacity-50">
                    Aplicar
                  </button>
                </article>
              );
            })}
          </div>

          <div className="mt-4 rounded-3xl border border-border bg-background p-4 text-sm">
            <h3 className="font-extrabold">Total potencial da coleção (supply × preço)</h3>
            <ul className="mt-2 space-y-1 text-muted-foreground">
              <li>
                Com preços atuais:{" "}
                <strong className="text-foreground">{formatLight(totals.currentWei)} LIGHT</strong>{" "}
                ({formatUsdValue(lightWeiToUsd(totals.currentWei, lightPrice.usdPerLight))})
                {" "}· só o que resta mintar:{" "}
                <strong className="text-foreground">{formatLight(totals.remainingCurrentWei)} LIGHT</strong>{" "}
                ({formatUsdValue(lightWeiToUsd(totals.remainingCurrentWei, lightPrice.usdPerLight))})
              </li>
              <li>
                Com os alvos acima:{" "}
                <strong className="text-foreground">{formatLight(totals.targetWeiTotal)} LIGHT</strong>{" "}
                ({formatUsdValue(lightWeiToUsd(totals.targetWeiTotal, lightPrice.usdPerLight))})
                {" "}· só o que resta mintar:{" "}
                <strong className="text-foreground">{formatLight(totals.remainingTargetWei)} LIGHT</strong>{" "}
                ({formatUsdValue(lightWeiToUsd(totals.remainingTargetWei, lightPrice.usdPerLight))})
              </li>
            </ul>
            <p className="mt-2 text-xs">
              Potencial é teto teórico se vender tudo no preço cheio — sem garantia
              nenhuma de venda, preço ou retorno. Aplicar preço muda o mint e o custo
              de evoluir (deriva do preço); aluguel base e energia ficam como estão.
            </p>
            <button onClick={() => stateQuery.refetch()} disabled={stateQuery.isFetching}
              className="mt-3 flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-sm font-bold disabled:opacity-50">
              <RefreshCw size={15} className={stateQuery.isFetching ? "animate-spin" : ""} />
              Atualizar preços on-chain
            </button>
          </div>
        </>
      )}
    </section>
  );
}
