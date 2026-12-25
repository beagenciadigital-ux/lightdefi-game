"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAccount } from "wagmi";
import {
  Dices, Coins, Zap, ZapOff, Trophy, History, Home, Flame, RotateCcw,
  Wrench, BatteryCharging, Wallet, UserRound, CircleHelp, TrendingUp, Gem, Crown,
} from "lucide-react";
import { Board, Die, RARITY_STYLE } from "@/components/board";
import { OnchainGame } from "@/components/onchain-game";
import { ShareButtons } from "@/components/share-buttons";
import { NFT_ART, RARITY_FRAME } from "@/lib/nfts";
import { shortAddress } from "@/lib/format";
import {
  TILES, LEVEL_NAMES, RECHARGE_COST, RECHARGE_ROLLS,
  createGame, ensureDailyReset, beginRoll, movePlayer, resolveLanding,
  buyProperty, evolveProperty, sellProperty, payEnergyBill, rechargeRolls,
  completeMission, requestMission, botActivity, myProperties, ranking,
  dailyRollLimit, rollsRemaining, rentFor, energyCostFor, evolveCostFor,
  sellValueFor, totalEnergyDue, netWorth, type GameState,
} from "@/lib/game-engine";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const CONFETTI_COLORS = ["#f59e0b", "#fbbf24", "#a78bfa", "#38bdf8", "#34d399", "#f472b6"];
function Confetti({ burst }: { burst: number }) {
  if (!burst) return null;
  return (
    <div key={burst} className="pointer-events-none fixed inset-0 z-[60] overflow-hidden" aria-hidden>
      {Array.from({ length: 70 }).map((_, i) => (
        <span key={i} className="confetti-piece absolute top-0 rounded-[2px]"
          style={{
            left: `${(i * 37) % 100}%`, width: 6 + (i % 4) * 2, height: 10 + (i % 3) * 4,
            background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
            animationDelay: `${(i % 12) * 0.09}s`,
          }} />
      ))}
    </div>
  );
}
const fmt = (n: number) => n.toLocaleString("pt-BR");

type GameMode = "treino" | "onchain";
function ModeTabs({ mode, onChange }: { mode: GameMode; onChange: (m: GameMode) => void }) {
  const tab = (active: boolean) =>
    `flex-1 rounded-full px-3 py-2.5 text-sm font-extrabold transition sm:text-base ${
      active ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:text-foreground"
    }`;
  return (
    <div className="mb-4" role="tablist" aria-label="Modo de jogo">
      <div className="mx-auto flex max-w-xl gap-1 rounded-full border border-border bg-card p-1">
        <button role="tab" aria-selected={mode === "treino"} onClick={() => onChange("treino")} className={tab(mode === "treino")}>
          Treino grátis
        </button>
        <button role="tab" aria-selected={mode === "onchain"} onClick={() => onChange("onchain")} className={tab(mode === "onchain")}>
          Jogar valendo LIGHT
        </button>
      </div>
      <p className="mt-1.5 text-center text-xs text-muted-foreground">
        {mode === "treino"
          ? "Treino: créditos do jogo, sem valor e sem gastar nada."
          : "Valendo LIGHT: terrenos NFT e LIGHT de verdade na BNB Chain — tem risco, sem promessa de retorno."}
      </p>
    </div>
  );
}

export default function GamePage() {
  const [mode, setMode] = useState<GameMode>("treino");
  const { address, isConnected } = useAccount();
  const [visitorId, setVisitorId] = useState<string | null>(null);
  const [state, setState] = useState<GameState | null>(null);
  const [displayPos, setDisplayPos] = useState(0);
  const [dice, setDice] = useState<[number, number]>([1, 6]);
  const [rolling, setRolling] = useState(false);
  const [offerTileId, setOfferTileId] = useState<number | null>(null);
  const [selectedTile, setSelectedTile] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [missionResult, setMissionResult] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState(0);
  const stateRef = useRef<GameState | null>(null);
  stateRef.current = state;

  useEffect(() => {
    let id = localStorage.getItem("lightdefi-game:visitor-id");
    if (!id) {
      id = `visitante-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem("lightdefi-game:visitor-id", id);
    }
    setVisitorId(id);
  }, []);

  const identity = isConnected && address ? address.toLowerCase() : visitorId;
  const playerName = isConnected && address ? shortAddress(address) : "Visitante";

  // Carrega (ou cria) o jogo da identidade atual: carteira ou visitante.
  useEffect(() => {
    if (!identity) return;
    const key = `lightdefi-game:v1:${identity}`;
    let loaded: GameState | null = null;
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as GameState;
        if (parsed.version === 1 && parsed.player?.id === identity) loaded = parsed;
      }
    } catch { loaded = null; }
    const game = ensureDailyReset(loaded ?? createGame(identity, playerName));
    if (game.player.name !== playerName) game.player.name = playerName;
    setState(game);
    setDisplayPos(game.player.position);
    setOfferTileId(null);
    setMissionResult(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identity]);

  useEffect(() => {
    if (!state || !identity || state.player.id !== identity) return;
    localStorage.setItem(`lightdefi-game:v1:${identity}`, JSON.stringify(state));
  }, [state, identity]);

  const mine = useMemo(() => (state ? myProperties(state) : []), [state]);
  const rank = useMemo(() => (state ? ranking(state) : []), [state]);

  if (!state) {
    return (
      <div className="pt-4">
        <ModeTabs mode={mode} onChange={setMode} />
        {mode === "onchain"
          ? <OnchainGame />
          : <p className="py-16 text-center text-sm text-muted-foreground">Carregando o tabuleiro…</p>}
      </div>
    );
  }

  const remaining = rollsRemaining(state);
  const limit = dailyRollLimit(state);
  const energyDue = totalEnergyDue(state);
  const busy = rolling || offerTileId !== null || state.pendingMission !== null;

  async function roll() {
    const current = stateRef.current;
    if (!current || busy) return;
    if (rollsRemaining(ensureDailyReset(current)) <= 0) {
      setNotice("Sem lançamentos hoje. Recarregue com créditos ou volte amanhã — suas posses aumentam o limite diário.");
      return;
    }
    setNotice(null);
    setRolling(true);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const d1 = 1 + Math.floor(Math.random() * 6);
    const d2 = 1 + Math.floor(Math.random() * 6);
    if (!reduced) {
      for (let i = 0; i < 7; i++) {
        setDice([1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)]);
        await sleep(80);
      }
    }
    setDice([d1, d2]);
    const begun = beginRoll(current, d1, d2);
    if (!begun.ok) {
      setNotice(begun.reason ?? "Não deu pra rolar.");
      setRolling(false);
      return;
    }
    const start = current.player.position;
    const total = d1 + d2;
    if (!reduced) {
      await sleep(250);
      for (let i = 1; i <= total; i++) {
        setDisplayPos((start + i) % TILES.length);
        await sleep(260);
      }
    } else {
      setDisplayPos((start + total) % TILES.length);
    }
    const moved = movePlayer(begun.state, total);
    const landed = resolveLanding(moved.state);
    const withBots = botActivity(landed.state);
    setState(withBots);
    setDisplayPos(withBots.player.position);
    setSelectedTile(withBots.player.position);
    if (landed.offerTileId !== null) setOfferTileId(landed.offerTileId);
    setRolling(false);
  }

  function act(result: { state: GameState; ok: boolean; reason?: string }) {
    if (!result.ok) {
      setNotice(result.reason ?? "Não deu.");
      return false;
    }
    setNotice(null);
    setState(result.state);
    return true;
  }

  function resetGame() {
    if (!identity) return;
    if (!window.confirm("Reiniciar o jogo? Seu saldo, terrenos e histórico desta identidade serão apagados.")) return;
    const fresh = createGame(identity, playerName);
    setState(fresh);
    setDisplayPos(0);
    setOfferTileId(null);
    setSelectedTile(null);
    setNotice("Jogo reiniciado. Boas-vindas de novo!");
  }

  const offerTile = offerTileId !== null ? TILES[offerTileId] : null;
  const selTile = selectedTile !== null ? TILES[selectedTile] : null;
  const selProp = selectedTile !== null ? state.properties[selectedTile] : undefined;
  const selOwner = selProp
    ? selProp.ownerId === state.player.id ? state.player : state.bots.find((b) => b.id === selProp.ownerId)
    : undefined;

  return (
    <div className="pt-4">
      <ModeTabs mode={mode} onChange={setMode} />
      <div className="mb-4">
        <ShareButtons />
      </div>
      {mode === "onchain" ? (
        <OnchainGame />
      ) : (
      <>
      <Confetti burst={celebrate} />
      <section className="relative mb-4 overflow-hidden rounded-[28px] border border-amber-300/40 bg-[#171208] px-4 py-6 text-center text-amber-50 shadow-[0_20px_50px_-20px_rgba(217,119,6,.7)] sm:py-8">
        <span className="pointer-events-none absolute inset-0 opacity-30 [background:repeating-conic-gradient(from_0deg_at_50%_120%,rgba(251,191,36,.4)_0deg_5deg,transparent_5deg_12deg)]" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-light.png" alt="Light DeFi" className="relative mx-auto h-16 w-16 rounded-full shadow-[0_0_36px_rgba(251,191,36,.8)] ring-2 ring-amber-300 sm:h-20 sm:w-20" />
        <h1 className="relative mt-3 text-3xl font-black tracking-tight sm:text-5xl">
          Light<span className="bg-gradient-to-r from-amber-300 to-yellow-500 bg-clip-text text-transparent">DeFi</span> Game
        </h1>
        <p className="relative mx-auto mt-2 max-w-xl text-sm text-amber-100/85 sm:text-base">
          O tabuleiro solar: colecione lotes das <strong className="text-amber-300">16 cidades NFT</strong>, evolua casas em
          mansões e prédios, cobre aluguel e vire um dos maiores produtores de energia limpa do Brasil.
        </p>
      </section>
      {/* identidade + aviso de saldo do jogo */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card px-4 py-3">
        <p className="flex items-center gap-2 text-sm font-semibold">
          {isConnected && address ? <Wallet size={16} className="text-primary" /> : <UserRound size={16} className="text-primary" />}
          {isConnected && address
            ? <>Carteira conectada: {shortAddress(address)} <span className="font-normal text-muted-foreground">(BNB Chain)</span></>
            : <>Modo visitante grátis <span className="font-normal text-muted-foreground">— conecte a carteira pra jogar com seu endereço</span></>}
        </p>
        <button onClick={resetGame}
          className="flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground">
          <RotateCcw size={13} /> Reiniciar jogo
        </button>
      </div>
      <p className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
        <strong>Treino grátis:</strong> saldo em <strong>LIGHT do jogo</strong> (créditos de treino): não é o
        token LIGHT real, não tem valor nenhum e não promete retorno. Evoluir “queima” só créditos do
        treino. Pra jogar com os terrenos NFT e LIGHT de verdade, use a aba{" "}
        <strong>“Jogar valendo LIGHT”</strong> (BNB Chain, com risco).
      </p>

      {/* placar */}
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {[
          { icon: <Coins size={16} className="text-primary" />, label: "Saldo (LIGHT do jogo)", value: fmt(state.player.balance) },
          { icon: <Dices size={16} className="text-primary" />, label: `Lançamentos hoje (limite ${limit}${state.bonusRolls ? ` +${state.bonusRolls} extra` : ""})`, value: String(remaining) },
          { icon: <TrendingUp size={16} className="text-primary" />, label: "Volta / patrimônio", value: `${state.player.lap} · ${fmt(netWorth(state, state.player))}` },
          { icon: <Home size={16} className="text-primary" />, label: "Suas propriedades", value: String(mine.length) },
          { icon: <Flame size={16} className="text-orange-500" />, label: "Queimado evoluindo", value: fmt(state.totalBurned) },
        ].map((c) => (
          <div key={c.label} className="rounded-2xl border border-border bg-card px-3 py-2">
            <p className="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">{c.icon}{c.label}</p>
            <p className="text-lg font-extrabold leading-tight">{c.value}</p>
          </div>
        ))}
      </div>

      {notice && (
        <p role="status" className="mb-3 rounded-2xl border border-red-300 bg-red-50 px-4 py-2 text-sm font-medium text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
          {notice}
        </p>
      )}
      {energyDue > 0 && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
          <span className="flex items-center gap-2 font-semibold">
            <ZapOff size={16} /> Propriedades sem energia: conta de {fmt(energyDue)} LIGHT do jogo. Sem energia, não cobram aluguel.
          </span>
          <button onClick={() => act(payEnergyBill(state))}
            className="rounded-full bg-red-500 px-4 py-1.5 text-sm font-bold text-white hover:bg-red-600">
            Pagar conta de energia
          </button>
        </div>
      )}

      <Board
        state={state}
        displayPosition={displayPos}
        selectedTile={selectedTile}
        onSelect={setSelectedTile}
        center={
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-light.png" alt="Light DeFi" className="h-10 w-10 rounded-full shadow sm:h-14 sm:w-14" />
            <p className="text-sm font-black tracking-tight text-amber-50 sm:text-xl">
              Light<span className="text-primary">DeFi</span> Game
            </p>
            <div className="flex items-center gap-2 sm:gap-3">
              <Die value={dice[0]} rolling={rolling} />
              <Die value={dice[1]} rolling={rolling} />
            </div>
            <button onClick={roll} disabled={busy || remaining <= 0}
              className="flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-extrabold text-primary-foreground shadow disabled:opacity-50 sm:px-6 sm:py-2.5 sm:text-base">
              <Dices size={18} /> {rolling ? "Rolando…" : remaining > 0 ? `Rolar dados (${remaining})` : "Sem lançamentos"}
            </button>
            <p className="line-clamp-2 max-w-[300px] text-[11px] font-semibold leading-snug text-amber-100/90 sm:text-xs">
              {state.history[0] ?? "Role os dados pra começar."}
            </p>
          </>
        }
      />

      {/* ações rápidas */}
      <div className="mx-auto mt-3 flex max-w-[720px] flex-wrap justify-center gap-2">
        <button onClick={() => act(rechargeRolls(state))} disabled={rolling}
          className="flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-bold disabled:opacity-50">
          <BatteryCharging size={16} className="text-primary" />
          Recarregar +{RECHARGE_ROLLS} lançamentos ({RECHARGE_COST})
        </button>
        <button
          onClick={() => { setMissionResult(null); setState(requestMission(state)); }}
          disabled={busy}
          className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold disabled:opacity-50 ${
            state.player.balance < 100
              ? "bg-emerald-500 text-white shadow"
              : "border border-border bg-card"
          }`}>
          <Wrench size={16} className={state.player.balance < 100 ? "" : "text-emerald-500"} />
          Missões de serviço (ganhar créditos)
        </button>
      </div>
      <p className="mx-auto mt-2 max-w-[720px] text-center text-xs text-muted-foreground">
        Dupla nos dados = lançamento extra grátis. Limite diário: 10 + 2 por propriedade + 1 por nível somado.
        Toque numa casa pra ver os detalhes.
      </p>

      {/* detalhe da casa selecionada */}
      {selTile && (
        <section className="mx-auto mt-4 flex max-w-[760px] gap-4 rounded-3xl border border-border bg-card p-4">
          {NFT_ART[selTile.id] && (
            <div className={`nft-shine relative w-28 shrink-0 overflow-hidden rounded-2xl border-4 sm:w-44 ${RARITY_FRAME[selTile.rarity ?? "comum"].frame} ${RARITY_FRAME[selTile.rarity ?? "comum"].glow}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={NFT_ART[selTile.id]} alt={selTile.name} className="aspect-square w-full object-cover" />
              <span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${RARITY_FRAME[selTile.rarity ?? "comum"].chip}`}>
                {RARITY_FRAME[selTile.rarity ?? "comum"].label}
              </span>
            </div>
          )}
          <div className="min-w-0">
          <h2 className="flex flex-wrap items-center gap-2 text-base font-extrabold sm:text-xl">
            {selTile.name}
            {selTile.rarity && (
              <span className={`text-xs font-bold uppercase ${RARITY_STYLE[selTile.rarity].text}`}>
                {RARITY_STYLE[selTile.rarity].label}
              </span>
            )}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {selTile.kind === "terreno" && (
              selProp && selOwner
                ? <>Dono: <strong className="text-foreground">{selOwner.name}</strong> · {LEVEL_NAMES[selProp.level]} ·
                    aluguel {fmt(rentFor(selTile, selProp))} LIGHT do jogo/visita · energia {fmt(energyCostFor(selTile, selProp))}/volta ·
                    {selProp.powered ? " ligada" : " SEM ENERGIA (não cobra aluguel)"}</>
                : <>Terreno vazio por <strong className="text-foreground">{fmt(selTile.price ?? 0)} LIGHT do jogo</strong> ·
                    aluguel base {fmt(selTile.baseRent ?? 0)}/visita. Caia nele pra comprar.</>
            )}
            {selTile.kind === "inicio" && "Passar pelo Início paga bônus de volta e cobra a energia das suas propriedades."}
            {selTile.kind === "energia" && "Central de Energia: conta em dia rende bônus; conta pendente precisa ser paga pra religar suas propriedades."}
            {selTile.kind === "evento" && "Sorte/Evento: bônus de patrocinador, dia de sol forte, manutenção… surpresa boa ou ruim."}
            {selTile.kind === "descanso" && "Descanso Solar: recarregue as baterias e ganhe um bônus pequeno."}
            {selTile.kind === "comercio" && "Comércio de patrocinador: caia aqui e preste um serviço (mini-missão) pra ganhar créditos."}
            {selTile.kind === "servico" && "Casa de serviço: jogador grátis ganha créditos prestando serviço pra vizinhança e comércios."}
          </p>
          </div>
        </section>
      )}

      {/* painéis */}
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <section className="rounded-3xl border border-border bg-card p-4">
          <h2 className="mb-3 flex items-center gap-2 font-extrabold"><Home size={18} className="text-primary" /> Suas propriedades</h2>
          {mine.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma ainda. Role os dados e caia num terreno vazio pra comprar — ou faça missões de serviço
              pra juntar créditos, como jogador grátis.
            </p>
          ) : (
            <ul className="space-y-3">
              {mine.map(({ tile, prop }) => {
                const cost = evolveCostFor(tile, prop);
                return (
                  <li key={tile.id} className={`overflow-hidden rounded-2xl border-2 ${RARITY_FRAME[tile.rarity ?? "comum"].frame}`}>
                    <div className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={NFT_ART[tile.id]} alt={tile.name} loading="lazy" className={`aspect-[16/9] w-full object-cover ${prop.powered ? "" : "grayscale"}`} />
                      <span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${RARITY_FRAME[tile.rarity ?? "comum"].chip}`}>
                        {RARITY_FRAME[tile.rarity ?? "comum"].label} · {LEVEL_NAMES[prop.level]}
                      </span>
                    </div>
                    <div className="p-3">
                    <p className="flex items-center justify-between gap-2 text-sm font-bold">
                      <span>{tile.name}</span>
                      <span className={`text-[11px] font-bold uppercase ${RARITY_STYLE[tile.rarity ?? "comum"].text}`}>
                        {RARITY_STYLE[tile.rarity ?? "comum"].label}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {LEVEL_NAMES[prop.level]} · aluguel {fmt(rentFor(tile, prop))}/visita · energia {fmt(energyCostFor(tile, prop))}/volta ·{" "}
                      {prop.powered
                        ? <span className="font-semibold text-emerald-600 dark:text-emerald-400">ligada</span>
                        : <span className="font-semibold text-red-500">sem energia (deve {fmt(prop.energyDue)})</span>}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {cost !== null ? (
                        <button onClick={() => { if (act(evolveProperty(state, tile.id))) setCelebrate(Date.now()); }} disabled={rolling}
                          className="flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-extrabold text-primary-foreground disabled:opacity-50">
                          <Flame size={13} /> Evoluir pra {LEVEL_NAMES[prop.level + 1]} — queimar {fmt(cost)}
                        </button>
                      ) : (
                        <span className="rounded-full bg-muted px-3 py-1.5 text-xs font-bold">Nível máximo (Prédio)</span>
                      )}
                      <button
                        onClick={() => {
                          if (window.confirm(`Vender ${tile.name} de volta ao banco por ${fmt(sellValueFor(tile, prop))} LIGHT do jogo?`)) {
                            act(sellProperty(state, tile.id));
                          }
                        }}
                        disabled={rolling}
                        className="rounded-full border border-border px-3 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground disabled:opacity-50">
                        Vender ao banco ({fmt(sellValueFor(tile, prop))})
                      </button>
                    </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {energyDue > 0 && (
            <button onClick={() => act(payEnergyBill(state))}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-red-500 px-4 py-2 text-sm font-bold text-white hover:bg-red-600">
              <Zap size={16} /> Pagar conta de energia ({fmt(energyDue)})
            </button>
          )}
        </section>

        <section className="rounded-3xl border border-border bg-card p-4">
          <h2 className="mb-3 flex items-center gap-2 font-extrabold"><Trophy size={18} className="text-primary" /> Maiores produtores</h2>
          <ol className="space-y-2">
            {rank.map((r, i) => (
              <li key={r.who.id}
                className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-sm ${
                  r.who.id === state.player.id ? "border-primary bg-muted font-bold" : "border-border"
                }`}>
                <span className="flex min-w-0 items-center gap-2">
                  <span className="font-extrabold text-muted-foreground">{i + 1}º</span>
                  <span className="h-3 w-3 shrink-0 rounded-full border border-black/20" style={{ background: r.who.color }} />
                  <span className="truncate">{r.who.name}{r.who.id === state.player.id ? " (você)" : ""}</span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {r.props} prop. · <strong className="text-foreground">{fmt(r.worth)}</strong>
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-muted-foreground">
            Patrimônio = saldo + valor dos terrenos e evoluções, em LIGHT do jogo. Aluguéis recebidos por você
            até agora: {fmt(state.totalRentEarned)}.
          </p>
        </section>

        <section className="rounded-3xl border border-border bg-card p-4">
          <h2 className="mb-3 flex items-center gap-2 font-extrabold"><History size={18} className="text-primary" /> Histórico</h2>
          <ul className="max-h-80 space-y-2 overflow-y-auto pr-1 text-sm">
            {state.history.map((h, i) => (
              <li key={i} className={`rounded-xl px-3 py-2 ${i === 0 ? "bg-muted font-semibold" : "text-muted-foreground"}`}>{h}</li>
            ))}
          </ul>
        </section>
      </div>

      {/* coleção NFT */}
      <section className="mt-6 rounded-3xl border border-amber-300/40 bg-[#171208] p-4 text-amber-50 sm:p-6">
        <h2 className="mb-1 flex items-center gap-2 text-xl font-black"><Gem size={20} className="text-amber-300" /> Coleção NFT — 16 cidades, milhares de lotes</h2>
        <p className="mb-4 text-sm text-amber-100/80">
          Cada terreno é uma arte única da coleção LightDeFi. Moldura cinza = comum, azul = raro, roxa = épico,
          dourada brilhante = lendário. Toque numa arte pra ver no tabuleiro. Na aba “Jogar valendo LIGHT”, são NFT de verdade na BNB Chain.
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {TILES.filter((t) => NFT_ART[t.id]).map((tile) => {
            const prop = state.properties[tile.id];
            const owner = prop ? (prop.ownerId === state.player.id ? state.player : state.bots.find((b) => b.id === prop.ownerId)) : undefined;
            const fr = RARITY_FRAME[tile.rarity ?? "comum"];
            return (
              <button key={tile.id} onClick={() => { setSelectedTile(tile.id); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                className={`group relative overflow-hidden rounded-2xl border-[3px] text-left transition hover:scale-[1.03] ${fr.frame} ${fr.glow}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={NFT_ART[tile.id]} alt={tile.name} loading="lazy" className="aspect-square w-full object-cover transition duration-300 group-hover:scale-110" />
                <span className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent" />
                <span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${fr.chip}`}>{fr.label}</span>
                {tile.rarity === "lendario" && <Crown size={16} className="absolute right-2 top-2 text-amber-300 drop-shadow" />}
                <span className="absolute inset-x-0 bottom-0 p-2.5">
                  <span className="block truncate text-sm font-black text-white">{tile.name}</span>
                  <span className="mt-0.5 flex items-center justify-between text-[11px] font-bold text-amber-200">
                    <span>{owner ? `${owner.name} · ${LEVEL_NAMES[prop!.level]}` : "Livre pra comprar"}</span>
                    <span className="rounded-full bg-amber-400 px-1.5 text-stone-900">{tile.price}</span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* como joga */}
      <section className="mt-6 rounded-3xl border border-border bg-card p-4 sm:p-6">
        <h2 className="mb-3 flex items-center gap-2 font-extrabold"><CircleHelp size={18} className="text-primary" /> Como joga</h2>
        <div className="grid gap-3 text-sm text-muted-foreground sm:grid-cols-2 lg:grid-cols-3">
          <p><strong className="text-foreground">1. Role 2 dados</strong> e ande pelo tabuleiro. Lançamentos por dia dependem das suas posses: quanto mais terrenos e maior o nível, mais você joga. Dupla dá lançamento extra.</p>
          <p><strong className="text-foreground">2. Terreno vazio?</strong> Compre. Terreno de outro produtor? Pague aluguel. Raridades: comum, raro, épico e lendário — mais raro, mais caro e maior o aluguel.</p>
          <p><strong className="text-foreground">3. Evolua</strong> terreno → casa → mansão → prédio queimando LIGHT do jogo. Mais evoluído, mais aluguel. “No pay, no gain”.</p>
          <p><strong className="text-foreground">4. Energia fotovoltaica:</strong> cada volta completa cobra a energia das suas propriedades (e paga bônus). Sem saldo, elas desligam e não cobram aluguel até pagar a conta.</p>
          <p><strong className="text-foreground">5. Jogador grátis</strong> presta serviços: caia em comércios de patrocinadores e casas de serviço, complete a missão e ganhe créditos pra começar.</p>
          <p><strong className="text-foreground">6. Seja um dos maiores produtores</strong> de energia limpa do ranking — você contra Maria do Sol, Zé da Placa, Luzia Energia e o Rei do Telhado.</p>
        </div>
      </section>

      {/* modal comprar */}
      {offerTile && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 sm:items-center" role="dialog" aria-modal="true">
          <div className="pop-in w-full max-w-sm overflow-hidden rounded-3xl border border-border bg-card shadow-2xl">
            <div className="nft-shine relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={NFT_ART[offerTile.id]} alt={offerTile.name} className="aspect-[16/10] w-full object-cover" />
              <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-black uppercase ${RARITY_FRAME[offerTile.rarity ?? "comum"].chip}`}>
                NFT {RARITY_FRAME[offerTile.rarity ?? "comum"].label}
              </span>
            </div>
            <div className="p-5">
            <p className={`text-xs font-extrabold uppercase ${RARITY_STYLE[offerTile.rarity ?? "comum"].text}`}>
              Terreno {RARITY_STYLE[offerTile.rarity ?? "comum"].label} vazio
            </p>
            <h2 className="mt-1 text-xl font-extrabold">{offerTile.name}</h2>
            <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
              <li>Preço: <strong className="text-foreground">{fmt(offerTile.price ?? 0)} LIGHT do jogo</strong></li>
              <li>Aluguel base: {fmt(offerTile.baseRent ?? 0)}/visita (sobe ao evoluir)</li>
              <li>Energia: {fmt(energyCostFor(offerTile, { ownerId: state.player.id, level: 0, powered: true, energyDue: 0, invested: 0 }))}/volta</li>
              <li>Seu saldo: {fmt(state.player.balance)} LIGHT do jogo</li>
            </ul>
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => { if (act(buyProperty(state, offerTile.id))) { setOfferTileId(null); setCelebrate(Date.now()); } }}
                disabled={state.player.balance < (offerTile.price ?? 0)}
                className="flex-1 rounded-full bg-primary px-4 py-2.5 font-extrabold text-primary-foreground disabled:opacity-50">
                {state.player.balance < (offerTile.price ?? 0) ? "Saldo insuficiente" : "Comprar terreno"}
              </button>
              <button onClick={() => setOfferTileId(null)}
                className="flex-1 rounded-full border border-border px-4 py-2.5 font-bold text-muted-foreground hover:text-foreground">
                Agora não
              </button>
            </div>
            </div>
          </div>
        </div>
      )}

      {/* modal missão */}
      {missionResult && !state.pendingMission && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 sm:items-center" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-3xl border border-border bg-card p-5 shadow-2xl">
            <h2 className="text-xl font-extrabold">Missão de serviço</h2>
            <p className="mt-4 rounded-2xl bg-muted px-4 py-3 text-sm font-semibold">{missionResult}</p>
            <button onClick={() => setMissionResult(null)}
              className="mt-4 w-full rounded-full bg-primary px-4 py-2.5 font-extrabold text-primary-foreground">
              Continuar jogando
            </button>
          </div>
        </div>
      )}
      {state.pendingMission && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 sm:items-center" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-3xl border border-border bg-card p-5 shadow-2xl">
            <p className="flex items-center gap-2 text-xs font-extrabold uppercase text-emerald-600 dark:text-emerald-400">
              <Wrench size={14} /> Missão de serviço · recompensa {fmt(state.pendingMission.reward)} LIGHT do jogo
            </p>
            <h2 className="mt-1 text-xl font-extrabold">{state.pendingMission.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{state.pendingMission.prompt}</p>
            {(
              <div className="mt-4 space-y-2">
                {state.pendingMission.options.map((opt, i) => (
                  <button key={opt}
                    onClick={() => {
                      const r = completeMission(state, i);
                      setState(r.state);
                      setMissionResult(r.correct
                        ? `Acertou! +${fmt(state.pendingMission!.reward)} LIGHT do jogo no seu saldo.`
                        : "Não foi dessa vez. Sem recompensa — tente outra missão.");
                    }}
                    className="w-full rounded-2xl border border-border px-4 py-2.5 text-left text-sm font-semibold hover:bg-muted">
                    {opt}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
}
