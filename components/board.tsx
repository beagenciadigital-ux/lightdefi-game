"use client";
import type { ReactNode } from "react";
import { Flag, Zap, Sparkles, MoonStar, Store, Wrench, ZapOff, Crown, Star } from "lucide-react";
import { TILES, LEVEL_NAMES, fmtTrainingUsd, type GameState } from "@/lib/game-engine";
import { NFT_ART, RARITY_FRAME } from "@/lib/nfts";

export const RARITY_STYLE: Record<string, { bar: string; label: string; text: string }> = {
  comum: { bar: "bg-slate-400", label: "Comum", text: "text-slate-500" },
  raro: { bar: "bg-sky-500", label: "Raro", text: "text-sky-600 dark:text-sky-400" },
  epico: { bar: "bg-violet-500", label: "Épico", text: "text-violet-600 dark:text-violet-400" },
  lendario: { bar: "bg-amber-500", label: "Lendário", text: "text-amber-600 dark:text-amber-400" },
};

function cellPos(id: number): { row: number; col: number } {
  if (id <= 7) return { row: 8, col: id + 1 };
  if (id <= 14) return { row: 15 - id, col: 8 };
  if (id <= 21) return { row: 1, col: 22 - id };
  return { row: id - 20, col: 1 };
}

const KIND_STYLE: Record<string, { bg: string; icon: typeof Flag }> = {
  inicio: { bg: "from-amber-400 via-orange-500 to-amber-600", icon: Flag },
  energia: { bg: "from-yellow-300 via-amber-500 to-orange-600", icon: Zap },
  evento: { bg: "from-violet-500 via-purple-600 to-fuchsia-600", icon: Sparkles },
  descanso: { bg: "from-indigo-500 via-blue-600 to-cyan-500", icon: MoonStar },
  comercio: { bg: "from-emerald-400 via-green-600 to-teal-600", icon: Store },
  servico: { bg: "from-orange-400 via-amber-600 to-red-500", icon: Wrench },
};

export function Board({ state, displayPosition, selectedTile, onSelect, center }: {
  state: GameState; displayPosition: number; selectedTile: number | null;
  onSelect: (id: number) => void; center: ReactNode;
}) {
  const ownerOf = (ownerId: string) =>
    ownerId === state.player.id ? state.player : state.bots.find((b) => b.id === ownerId);
  return (
    <div className="relative mx-auto w-full max-w-[760px] rounded-[28px] bg-gradient-to-br from-amber-300 via-yellow-600 to-amber-800 p-[6px] shadow-[0_24px_60px_-18px_rgba(217,119,6,.65)] sm:p-2">
      <div className="grid grid-cols-8 grid-rows-8 gap-[3px] rounded-[22px] bg-[#171208] p-[5px] sm:gap-1 sm:p-1.5"
        role="grid" aria-label="Tabuleiro do LightDeFi Game">
        {TILES.map((tile) => {
          const { row, col } = cellPos(tile.id);
          const prop = state.properties[tile.id];
          const owner = prop ? ownerOf(prop.ownerId) : undefined;
          const here = displayPosition === tile.id;
          const botsHere = state.bots.filter((b) => b.position === tile.id);
          const art = NFT_ART[tile.id];
          const frame = tile.rarity ? RARITY_FRAME[tile.rarity] : null;
          const kind = KIND_STYLE[tile.kind];
          const KindIcon = kind?.icon;
          return (
            <button key={tile.id} type="button" onClick={() => onSelect(tile.id)}
              title={`${tile.name}${tile.price ? ` — ${tile.price} LIGHT do jogo (${fmtTrainingUsd(tile.price)})` : ""}${owner ? ` — dono: ${owner.name} (${LEVEL_NAMES[prop!.level]})` : ""}`}
              style={{ gridRow: row, gridColumn: col }}
              className={`group relative aspect-square min-w-0 overflow-hidden rounded-[10px] border-2 text-center transition duration-200 hover:z-20 hover:scale-[1.12] ${
                frame ? `${frame.frame} ${frame.glow}` : "border-amber-200/40"
              } ${here ? "z-10 scale-[1.08] !border-white ring-4 ring-amber-300" : ""} ${
                selectedTile === tile.id && !here ? "ring-2 ring-white" : ""}`}>
              {art ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={art} alt={tile.name} loading="lazy"
                  className={`absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-110 ${prop && !prop.powered ? "grayscale" : ""}`} />
              ) : (
                <span className={`absolute inset-0 bg-gradient-to-br ${kind?.bg ?? "from-stone-600 to-stone-800"}`} />
              )}
              <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
              {KindIcon && !art && (
                <KindIcon className="absolute left-1/2 top-[16%] -translate-x-1/2 text-white drop-shadow-[0_2px_4px_rgba(0,0,0,.6)]" size={20} />
              )}
              {tile.rarity === "lendario" && (
                <Crown size={12} className="absolute right-[3px] top-[3px] text-amber-300 drop-shadow-[0_1px_3px_rgba(0,0,0,.9)]" />
              )}
              {prop && prop.level > 0 && (
                <span className="absolute left-[3px] top-[3px] flex gap-[1px]" title={LEVEL_NAMES[prop.level]}>
                  {Array.from({ length: prop.level }).map((_, i) => (
                    <Star key={i} size={9} className="fill-amber-300 text-amber-300 drop-shadow-[0_1px_2px_rgba(0,0,0,.9)]" />
                  ))}
                </span>
              )}
              {prop && !prop.powered && (
                <span className="absolute right-[3px] top-[3px] rounded-full bg-red-500 p-[2px] text-white shadow" title="Sem energia">
                  <ZapOff size={10} />
                </span>
              )}
              <span className="absolute inset-x-0 bottom-0 px-[2px] pb-[3px]">
                <span className="block truncate text-[8px] font-black uppercase leading-tight tracking-wide text-white drop-shadow-[0_1px_2px_rgba(0,0,0,1)] sm:text-[10px]">
                  {tile.short}
                </span>
                {tile.price && !prop && (
                  <span className="mt-[1px] inline-block rounded-full bg-amber-400 px-1.5 text-[8px] font-black leading-[14px] text-stone-900 shadow sm:text-[9px]">
                    {tile.price}
                  </span>
                )}
                {prop && owner && (
                  <span className="mt-[1px] inline-flex max-w-full items-center gap-[3px] rounded-full bg-black/70 px-1.5 text-[8px] font-bold leading-[14px] text-white sm:text-[9px]">
                    <span className="inline-block h-[7px] w-[7px] shrink-0 rounded-full border border-white/70" style={{ background: owner.color }} />
                    <span className="truncate">{LEVEL_NAMES[prop.level]}</span>
                  </span>
                )}
              </span>
              {(here || botsHere.length > 0) && (
                <span className="absolute left-1/2 top-[38%] flex -translate-x-1/2 -translate-y-1/2 items-end gap-[2px]">
                  {here && (
                    <span aria-label="Seu peão" className="pawn-bounce block">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src="/logo-light.png" alt="" className="h-6 w-6 rounded-full border-2 border-white shadow-[0_4px_10px_rgba(0,0,0,.7)] ring-2 ring-amber-300 sm:h-8 sm:w-8" />
                    </span>
                  )}
                  {botsHere.map((b) => (
                    <span key={b.id} aria-label={`Peão de ${b.name}`}
                      className="block h-3 w-3 rounded-full border-2 border-white shadow-[0_2px_6px_rgba(0,0,0,.7)] sm:h-4 sm:w-4"
                      style={{ background: b.color }} />
                  ))}
                </span>
              )}
            </button>
          );
        })}
        <div className="relative flex min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-[18px] border border-amber-300/30 bg-[radial-gradient(circle_at_50%_30%,#3a2a08,#171208_70%)] px-2 py-2 text-center text-amber-50"
          style={{ gridRow: "2 / 8", gridColumn: "2 / 8" }}>
          <span className="pointer-events-none absolute inset-0 opacity-25 [background:repeating-conic-gradient(from_0deg_at_50%_42%,rgba(251,191,36,.35)_0deg_6deg,transparent_6deg_14deg)]" />
          <div className="relative flex flex-col items-center gap-2">{center}</div>
        </div>
      </div>
    </div>
  );
}

const PIPS: Record<number, number[]> = {
  1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8],
};

export function Die({ value, rolling }: { value: number; rolling: boolean }) {
  return (
    <div aria-label={`Dado: ${value}`}
      className={`grid h-12 w-12 grid-cols-3 grid-rows-3 gap-[3px] rounded-2xl border border-amber-200 bg-gradient-to-br from-white to-amber-100 p-[7px] shadow-[0_8px_18px_rgba(0,0,0,.55),inset_0_-3px_6px_rgba(217,119,6,.35)] sm:h-16 sm:w-16 ${rolling ? "die-roll" : ""}`}>
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={`rounded-full ${PIPS[value]?.includes(i) ? "bg-stone-900 shadow-inner" : "bg-transparent"}`} />
      ))}
    </div>
  );
}
