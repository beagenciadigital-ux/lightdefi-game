"use client";
import type { ReactNode } from "react";
import {
  Flag, Zap, Sparkles, MoonStar, Store, Wrench, LandPlot, Home, Castle,
  Building2, ZapOff,
} from "lucide-react";
import { TILES, LEVEL_NAMES, type GameState, type Tile } from "@/lib/game-engine";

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

function TileIcon({ tile, level }: { tile: Tile; level: number | null }) {
  const cls = "shrink-0";
  if (tile.kind === "inicio") return <Flag size={13} className={`${cls} text-primary`} />;
  if (tile.kind === "energia") return <Zap size={13} className={`${cls} text-amber-500`} />;
  if (tile.kind === "evento") return <Sparkles size={13} className={`${cls} text-violet-500`} />;
  if (tile.kind === "descanso") return <MoonStar size={13} className={`${cls} text-indigo-400`} />;
  if (tile.kind === "comercio") return <Store size={13} className={`${cls} text-emerald-500`} />;
  if (tile.kind === "servico") return <Wrench size={13} className={`${cls} text-orange-500`} />;
  if (level === 1) return <Home size={13} className={cls} />;
  if (level === 2) return <Castle size={13} className={cls} />;
  if (level === 3) return <Building2 size={13} className={cls} />;
  return <LandPlot size={13} className={cls} />;
}

export function Board({
  state,
  displayPosition,
  selectedTile,
  onSelect,
  center,
}: {
  state: GameState;
  displayPosition: number;
  selectedTile: number | null;
  onSelect: (id: number) => void;
  center: ReactNode;
}) {
  const ownerOf = (ownerId: string) =>
    ownerId === state.player.id ? state.player : state.bots.find((b) => b.id === ownerId);

  return (
    <div
      className="mx-auto grid w-full max-w-[720px] grid-cols-8 grid-rows-8 gap-[3px] rounded-3xl border border-border bg-muted/60 p-[6px] shadow-sm"
      role="grid"
      aria-label="Tabuleiro do LightDeFi Game"
    >
      {TILES.map((tile) => {
        const { row, col } = cellPos(tile.id);
        const prop = state.properties[tile.id];
        const owner = prop ? ownerOf(prop.ownerId) : undefined;
        const isCorner = tile.id % 7 === 0;
        const here = displayPosition === tile.id;
        const botsHere = state.bots.filter((b) => b.position === tile.id);
        return (
          <button
            key={tile.id}
            type="button"
            onClick={() => onSelect(tile.id)}
            title={`${tile.name}${tile.price ? ` — ${tile.price} LIGHT do jogo` : ""}${owner ? ` — dono: ${owner.name} (${LEVEL_NAMES[prop!.level]})` : ""}`}
            style={{ gridRow: row, gridColumn: col }}
            className={`relative flex aspect-square min-w-0 flex-col items-center justify-start overflow-hidden rounded-lg border bg-card px-[2px] pb-[2px] pt-0 text-center transition ${
              here ? "border-primary ring-2 ring-primary" : selectedTile === tile.id ? "border-primary" : "border-border"
            } ${isCorner ? "bg-muted" : ""}`}
          >
            {tile.rarity ? (
              <span className={`-mx-[2px] mb-[2px] h-[5px] w-[calc(100%+4px)] shrink-0 ${RARITY_STYLE[tile.rarity].bar}`} />
            ) : (
              <span className="mb-[2px] h-[5px] shrink-0" />
            )}
            <TileIcon tile={tile} level={prop ? prop.level : null} />
            <span className="mt-[1px] w-full truncate text-[8px] font-bold leading-tight sm:text-[10px]">
              {tile.short}
            </span>
            {tile.price && !prop && (
              <span className="text-[8px] font-semibold leading-tight text-muted-foreground sm:text-[9px]">
                {tile.price}
              </span>
            )}
            {prop && owner && (
              <span className="flex items-center gap-[2px] text-[8px] font-semibold leading-tight sm:text-[9px]">
                <span className="inline-block h-[7px] w-[7px] rounded-full border border-black/20" style={{ background: owner.color }} />
                {prop.level > 0 ? LEVEL_NAMES[prop.level] : "dono"}
              </span>
            )}
            {prop && !prop.powered && (
              <span className="absolute right-[2px] top-[7px] rounded-full bg-red-500 p-[1px] text-white" title="Sem energia">
                <ZapOff size={9} />
              </span>
            )}
            {(here || botsHere.length > 0) && (
              <span className="absolute bottom-[2px] left-1/2 flex -translate-x-1/2 items-center gap-[2px]">
                {here && (
                  <span
                    aria-label="Seu peão"
                    className="block h-[13px] w-[13px] rounded-full border-2 border-white shadow ring-1 ring-black/30 transition-all"
                    style={{ background: state.player.color }}
                  />
                )}
                {botsHere.map((b) => (
                  <span
                    key={b.id}
                    aria-label={`Peão de ${b.name}`}
                    className="block h-[9px] w-[9px] rounded-full border border-white shadow"
                    style={{ background: b.color }}
                  />
                ))}
              </span>
            )}
          </button>
        );
      })}
      <div
        className="flex min-w-0 flex-col items-center justify-center gap-2 rounded-2xl border border-border bg-card/80 px-2 py-2 text-center"
        style={{ gridRow: "2 / 8", gridColumn: "2 / 8" }}
      >
        {center}
      </div>
    </div>
  );
}

const PIPS: Record<number, number[]> = {
  1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8],
};

export function Die({ value, rolling }: { value: number; rolling: boolean }) {
  return (
    <div
      aria-label={`Dado: ${value}`}
      className={`grid h-12 w-12 grid-cols-3 grid-rows-3 gap-[2px] rounded-xl border border-border bg-card p-[6px] shadow sm:h-14 sm:w-14 ${
        rolling ? "animate-bounce" : ""
      }`}
    >
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={`rounded-full ${PIPS[value]?.includes(i) ? "bg-foreground" : "bg-transparent"}`} />
      ))}
    </div>
  );
}
