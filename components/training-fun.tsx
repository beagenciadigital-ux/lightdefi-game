"use client";
// Peças de diversão do TREINO grátis: preço ≈US$, toast, tutorial,
// missões diárias, objetivos/selos e ranking da temporada.
// Treino é vitrine/aprendizado: crédito sem valor; valendo é com LIGHT
// de verdade na outra aba. Nada aqui promete retorno.
import { useState } from "react";
import {
  Award, CalendarCheck2, Check, ChevronLeft, ChevronRight, Coins, Crown,
  Dices, Flag, Flame, Gift, Home, Landmark, Map, Sparkles, Target,
  Trophy, Wrench, X, Zap,
} from "lucide-react";
import {
  fmtTrainingUsd, TRAINING_USD_NOTE, MAGNATA_TARGET, REGION_BONUS,
  dailyMissionStatus, milestoneStatus, regionProgress, seasonRanking,
  seasonLabel, netWorth, type GameState,
} from "@/lib/game-engine";

export const fmt = (n: number) => n.toLocaleString("pt-BR");

/** "1.000 LIGHT do jogo (≈US$ 0,019)" — régua visual honesta do treino. */
export function LightAmount({ amount, suffix = "LIGHT do jogo", className = "" }: {
  amount: number; suffix?: string; className?: string;
}) {
  return (
    <span className={className}>
      {fmt(amount)} {suffix}{" "}
      <span className="whitespace-nowrap text-[0.85em] font-semibold text-emerald-700 dark:text-emerald-400">
        ({fmtTrainingUsd(amount)})
      </span>
    </span>
  );
}

export function UsdNote() {
  return <span>{TRAINING_USD_NOTE}</span>;
}

/* ---------------- Toast / banner de feedback imediato ---------------- */
export interface ToastData {
  id: number;
  title: string;
  body?: string;
  tone: "good" | "bad" | "info" | "gold";
}

const TOAST_STYLE: Record<ToastData["tone"], string> = {
  good: "border-emerald-400 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-100",
  bad: "border-red-400 bg-red-50 text-red-900 dark:border-red-700 dark:bg-red-950 dark:text-red-100",
  info: "border-sky-400 bg-sky-50 text-sky-900 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-100",
  gold: "border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-600 dark:bg-amber-950 dark:text-amber-100",
};

export function Toast({ toast, onClose }: { toast: ToastData | null; onClose: () => void }) {
  if (!toast) return null;
  return (
    <div key={toast.id} role="status" aria-live="polite"
      className={`pop-in fixed inset-x-3 bottom-3 z-[70] mx-auto max-w-md rounded-2xl border-2 px-4 py-3 shadow-2xl sm:inset-x-auto sm:right-4 sm:mx-0 ${TOAST_STYLE[toast.tone]}`}>
      <div className="flex items-start gap-2">
        <Sparkles size={18} className="mt-0.5 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold leading-snug">{toast.title}</p>
          {toast.body && <p className="mt-0.5 text-xs leading-snug opacity-90">{toast.body}</p>}
        </div>
        <button onClick={onClose} aria-label="Fechar aviso" className="shrink-0 rounded-full p-1 opacity-70 hover:opacity-100">
          <X size={15} />
        </button>
      </div>
    </div>
  );
}

/* ---------------- Tutorial rápido (30s, pulável) ---------------- */
const TUTORIAL_STEPS = [
  {
    icon: Dices,
    title: "1. Role os dados e ande",
    body: "Você tem lançamentos todo dia (mais terrenos = mais lançamentos). Dupla nos dados dá lançamento extra grátis. Passar pelo Início paga bônus de volta.",
  },
  {
    icon: Home,
    title: "2. Compre, evolua, cobre aluguel",
    body: "Caia num terreno vazio pra comprar. Evolua terreno → casa → mansão → prédio queimando créditos do treino: quanto maior o nível, maior o aluguel de quem cair nele.",
  },
  {
    icon: Map,
    title: "3. Complete regiões e missões",
    body: `Junte os 4 lotes de uma região pra ganhar bônus de ${fmt(REGION_BONUS)} créditos (${fmtTrainingUsd(REGION_BONUS)}) e +50% de aluguel neles. Missões diárias e de serviço enchem seu saldo e pontuam na temporada semanal.`,
  },
  {
    icon: Crown,
    title: "4. Treino é vitrine — valendo é de verdade",
    body: "Aqui é treino grátis pra aprender: crédito sem valor nenhum. Pra jogar valendo, é com LIGHT de verdade (lote a partir de US$ 10 em LIGHT) na aba “Jogar valendo LIGHT”. Tem risco e ninguém promete retorno.",
  },
];

export function Tutorial({ open, onClose, onPlayReal }: {
  open: boolean; onClose: () => void; onPlayReal: () => void;
}) {
  const [step, setStep] = useState(0);
  if (!open) return null;
  const current = TUTORIAL_STEPS[step];
  const Icon = current.icon;
  const last = step === TUTORIAL_STEPS.length - 1;
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label="Como jogar">
      <div className="pop-in w-full max-w-sm rounded-3xl border border-border bg-card p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <p className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
            Como jogar · {step + 1} de {TUTORIAL_STEPS.length}
          </p>
          <button onClick={onClose} className="rounded-full px-2 py-1 text-xs font-bold text-muted-foreground hover:text-foreground">
            Pular
          </button>
        </div>
        <div className="mt-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted">
          <Icon size={28} className="text-primary" />
        </div>
        <h2 className="mt-3 text-xl font-extrabold">{current.title}</h2>
        <p className="mt-2 min-h-[72px] text-sm leading-relaxed text-muted-foreground">{current.body}</p>
        <div className="mt-3 flex justify-center gap-1.5" aria-hidden>
          {TUTORIAL_STEPS.map((_, i) => (
            <span key={i} className={`h-2 rounded-full transition-all ${i === step ? "w-6 bg-primary" : "w-2 bg-border"}`} />
          ))}
        </div>
        <div className="mt-4 flex gap-2">
          {step > 0 && (
            <button onClick={() => setStep(step - 1)}
              className="flex items-center gap-1 rounded-full border border-border px-4 py-2.5 text-sm font-bold">
              <ChevronLeft size={16} /> Voltar
            </button>
          )}
          {last ? (
            <>
              <button onClick={onClose}
                className="flex-1 rounded-full bg-primary px-4 py-2.5 text-sm font-extrabold text-primary-foreground">
                Treinar grátis
              </button>
              <button onClick={() => { onClose(); onPlayReal(); }}
                className="flex-1 rounded-full border-2 border-primary px-4 py-2.5 text-sm font-extrabold">
                Jogar valendo LIGHT
              </button>
            </>
          ) : (
            <button onClick={() => setStep(step + 1)}
              className="flex flex-1 items-center justify-center gap-1 rounded-full bg-primary px-4 py-2.5 text-sm font-extrabold text-primary-foreground">
              Próximo <ChevronRight size={16} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Missões diárias ---------------- */
export function DailyMissionsPanel({ state, onClaim, busy }: {
  state: GameState; onClaim: (id: string) => void; busy: boolean;
}) {
  const missions = dailyMissionStatus(state);
  const claimable = missions.filter((m) => m.done && !m.claimed).length;
  return (
    <section className="rounded-3xl border border-border bg-card p-4">
      <h2 className="mb-1 flex items-center gap-2 font-extrabold">
        <CalendarCheck2 size={18} className="text-primary" /> Missões de hoje
        {claimable > 0 && (
          <span className="animate-bounce rounded-full bg-emerald-500 px-2 py-0.5 text-[11px] font-black text-white">
            {claimable} pra resgatar!
          </span>
        )}
      </h2>
      <p className="mb-3 text-xs text-muted-foreground">
        3 missões novas todo dia. Recompensa em créditos do treino + 20 pontos na temporada.
      </p>
      <ul className="space-y-3">
        {missions.map((m) => (
          <li key={m.id} className={`rounded-2xl border p-3 ${m.claimed ? "border-border opacity-60" : m.done ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-950/40" : "border-border"}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-sm font-extrabold">
                  {m.claimed ? <Check size={15} className="shrink-0 text-emerald-500" /> : <Target size={15} className="shrink-0 text-primary" />}
                  {m.title}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">{m.description}</p>
              </div>
              <span className="shrink-0 rounded-full bg-muted px-2 py-1 text-[11px] font-extrabold">
                +{fmt(m.reward)} ({fmtTrainingUsd(m.reward)})
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted" role="progressbar"
                aria-valuenow={m.progress} aria-valuemin={0} aria-valuemax={m.target} aria-label={m.title}>
                <div className={`h-full rounded-full transition-all duration-500 ${m.done ? "bg-emerald-500" : "bg-primary"}`}
                  style={{ width: `${Math.round((m.progress / m.target) * 100)}%` }} />
              </div>
              <span className="shrink-0 text-xs font-bold text-muted-foreground">{fmt(m.progress)}/{fmt(m.target)}</span>
              {m.done && !m.claimed && (
                <button onClick={() => onClaim(m.id)} disabled={busy}
                  className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-white shadow disabled:opacity-50">
                  <Gift size={13} /> Resgatar
                </button>
              )}
              {m.claimed && <span className="shrink-0 text-xs font-bold text-emerald-600 dark:text-emerald-400">Resgatado</span>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------------- Objetivos, regiões e selos ---------------- */
const BADGE_ICONS: Record<string, typeof Award> = {
  "primeiro-lote": Home,
  "trio-solar": Home,
  "regiao-completa": Map,
  "primeira-evolucao": Flame,
  "predio-solar": Landmark,
  rentista: Coins,
  prestador: Wrench,
  "volta-5": Flag,
  queimador: Flame,
  "magnata-solar": Crown,
};

export function ObjectivesPanel({ state }: { state: GameState }) {
  const regions = regionProgress(state, state.player.id);
  const badges = milestoneStatus(state);
  const worth = netWorth(state, state.player);
  const magnataPct = Math.min(100, Math.round((worth / MAGNATA_TARGET) * 100));
  return (
    <section className="rounded-3xl border border-border bg-card p-4">
      <h2 className="mb-3 flex items-center gap-2 font-extrabold">
        <Target size={18} className="text-primary" /> Objetivos &amp; selos
      </h2>

      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/40">
        <p className="flex items-center justify-between gap-2 text-sm font-extrabold">
          <span className="flex items-center gap-1.5"><Crown size={16} className="text-amber-500" /> Magnata Solar</span>
          <span className="text-xs">{magnataPct}%</span>
        </p>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-amber-200/70 dark:bg-amber-900" role="progressbar"
          aria-valuenow={worth} aria-valuemin={0} aria-valuemax={MAGNATA_TARGET} aria-label="Progresso Magnata Solar">
          <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-yellow-500 transition-all duration-500"
            style={{ width: `${magnataPct}%` }} />
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">
          Patrimônio <LightAmount amount={worth} suffix="" /> de {fmt(MAGNATA_TARGET)} ({fmtTrainingUsd(MAGNATA_TARGET)})
        </p>
      </div>

      <h3 className="mb-2 mt-4 flex items-center gap-1.5 text-sm font-extrabold">
        <Map size={15} className="text-primary" /> Regiões (4 lotes = bônus {fmt(REGION_BONUS)} ({fmtTrainingUsd(REGION_BONUS)}) + aluguel +50%)
      </h3>
      <ul className="space-y-2">
        {regions.map(({ region, owned, total, complete, missing }) => (
          <li key={region.id} className={`rounded-2xl border px-3 py-2 ${complete ? "border-amber-400 bg-amber-50 dark:bg-amber-950/40" : "border-border"}`}>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="font-bold">{region.name}{complete ? " — completa!" : ""}</span>
              <span className="flex shrink-0 gap-1" aria-label={`${owned} de ${total} lotes`}>
                {Array.from({ length: total }).map((_, i) => (
                  <span key={i} className={`h-2.5 w-2.5 rounded-full border ${i < owned ? "border-amber-500 bg-amber-400" : "border-border bg-muted"}`} />
                ))}
              </span>
            </div>
            {!complete && owned > 0 && (
              <p className="mt-0.5 text-[11px] text-muted-foreground">Faltam: {missing.join(", ")}</p>
            )}
          </li>
        ))}
      </ul>

      <h3 className="mb-2 mt-4 flex items-center gap-1.5 text-sm font-extrabold">
        <Award size={15} className="text-primary" /> Selos ({badges.filter((b) => b.earned).length}/{badges.length})
      </h3>
      <ul className="grid grid-cols-2 gap-2">
        {badges.map((b) => {
          const Icon = BADGE_ICONS[b.id] ?? Award;
          return (
            <li key={b.id} title={`${b.description} (${fmt(b.current)}/${fmt(b.target)})`}
              className={`rounded-2xl border p-2.5 ${b.earned ? "border-amber-400 bg-amber-50 dark:bg-amber-950/40" : "border-border opacity-70"}`}>
              <p className="flex items-center gap-1.5 text-xs font-extrabold">
                <Icon size={14} className={b.earned ? "shrink-0 text-amber-500" : "shrink-0 text-muted-foreground"} />
                <span className="truncate">{b.title}</span>
              </p>
              <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{b.description}</p>
              <p className="mt-1 text-[11px] font-bold">
                {b.earned
                  ? <span className="text-emerald-600 dark:text-emerald-400">Conquistado</span>
                  : <span className="text-muted-foreground">{fmt(b.current)}/{fmt(b.target)}</span>}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------------- Ranking da temporada ---------------- */
const STYLE_LABEL: Record<string, string> = {
  agressivo: "Agressivo",
  conservador: "Conservador",
  colecionador: "Colecionador",
  equilibrado: "Equilibrado",
};

export function SeasonRankingPanel({ state }: { state: GameState }) {
  const rank = seasonRanking(state);
  return (
    <section className="rounded-3xl border border-border bg-card p-4">
      <h2 className="mb-1 flex items-center gap-2 font-extrabold">
        <Trophy size={18} className="text-primary" /> Temporada da semana
      </h2>
      <p className="mb-3 text-xs text-muted-foreground">
        {seasonLabel(state.rollsDate)} · pontos zeram toda segunda. Comprar, evoluir,
        missões e aluguéis pontuam — os bots também estão na disputa.
      </p>
      <ol className="space-y-2">
        {rank.map((r, i) => (
          <li key={r.who.id}
            className={`rounded-2xl border px-3 py-2 text-sm ${
              r.who.id === state.player.id ? "border-primary bg-muted font-bold" : "border-border"
            }`}>
            <div className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2">
                <span className="font-extrabold text-muted-foreground">{i + 1}º</span>
                {i === 0 && <Crown size={14} className="shrink-0 text-amber-500" />}
                <span className="h-3 w-3 shrink-0 rounded-full border border-black/20" style={{ background: r.who.color }} />
                <span className="truncate">{r.who.name}{r.who.id === state.player.id ? " (você)" : ""}</span>
                {r.who.style && (
                  <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
                    {STYLE_LABEL[r.who.style] ?? r.who.style}
                  </span>
                )}
              </span>
              <span className="shrink-0 text-right">
                <strong>{fmt(r.points)} pts</strong>
              </span>
            </div>
            <p className="mt-0.5 pl-8 text-[11px] text-muted-foreground">
              {r.who.tagline ? `${r.who.tagline} · ` : ""}
              {r.props} prop. · patrimônio <LightAmount amount={r.worth} suffix="" />
            </p>
          </li>
        ))}
      </ol>
      <p className="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground">
        <Zap size={13} className="mt-0.5 shrink-0 text-primary" />
        Aluguéis recebidos por você no treino: <LightAmount amount={state.totalRentEarned} />.
      </p>
    </section>
  );
}
