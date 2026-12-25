"use client";
// Endereço do contrato LightDeFiGame publicado na BNB Chain (chainId 56).
// Publicado pelo dono em 25/12/2026 e FIXADO aqui: vale pra todo visitante,
// sem depender de localStorage nem de variável de ambiente no build.
// NEXT_PUBLIC_GAME_CONTRACT_ADDRESS, se definida no build, tem prioridade
// (troca oficial de contrato/temporada). O localStorage antigo NÃO sobrescreve
// mais o endereço oficial — ninguém troca o contrato do jogo pelo navegador.
import { useCallback, useEffect, useState } from "react";
import { isAddress, type Address } from "viem";

export const GAME_CONTRACT_STORAGE_KEY = "lightdefi-game-contract";
const CHANGE_EVENT = "lightdefi-game-contract-changed";

export type GameContractSource = "local" | "env" | "official" | null;

/** Contrato oficial publicado na BNB Chain (25/12/2026). */
export const PUBLISHED_GAME_CONTRACT_ADDRESS =
  "0x2ad5338a0cd2335456dd909b1a2ebb67e1cff77c" as Address;

export interface GameContractConfig {
  address: Address | null;
  source: GameContractSource;
  /** false até ler o localStorage no cliente (evita piscar "não publicado"). */
  ready: boolean;
  save: (address: string) => boolean;
  clear: () => void;
}

function validAddress(value: string | null | undefined): Address | null {
  if (!value) return null;
  const trimmed = value.trim();
  return isAddress(trimmed) ? (trimmed as Address) : null;
}

/** Endereço oficial: env do build, se houver; senão o publicado e fixado. */
export function envGameContractAddress(): Address | null {
  return (
    validAddress(process.env.NEXT_PUBLIC_GAME_CONTRACT_ADDRESS) ??
    PUBLISHED_GAME_CONTRACT_ADDRESS
  );
}

/** Endereço salvo neste navegador pelo /admin. */
export function storedGameContractAddress(): Address | null {
  if (typeof window === "undefined") return null;
  try {
    return validAddress(window.localStorage.getItem(GAME_CONTRACT_STORAGE_KEY));
  } catch {
    return null;
  }
}

/** Endereço vigente fora de componentes React (oficial fixado). */
export function currentGameContractAddress(): Address | null {
  return envGameContractAddress();
}

export function saveGameContractAddress(address: string): boolean {
  const valid = validAddress(address);
  if (!valid || typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(GAME_CONTRACT_STORAGE_KEY, valid);
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
  return true;
}

export function clearGameContractAddress(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(GAME_CONTRACT_STORAGE_KEY);
  } catch {
    /* sem localStorage: nada a limpar */
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useGameContractAddress(): GameContractConfig {
  // Primeiro render = env (igual ao HTML estático); localStorage entra no efeito.
  const [address, setAddress] = useState<Address | null>(() => envGameContractAddress());
  const [source, setSource] = useState<GameContractSource>(() =>
    validAddress(process.env.NEXT_PUBLIC_GAME_CONTRACT_ADDRESS) ? "env" : "official",
  );
  const [ready, setReady] = useState(false);

  const refresh = useCallback(() => {
    // Endereço oficial fixado: localStorage não troca o contrato do jogo.
    setAddress(envGameContractAddress());
    setSource(
      validAddress(process.env.NEXT_PUBLIC_GAME_CONTRACT_ADDRESS) ? "env" : "official",
    );
    setReady(true);
  }, []);

  useEffect(() => {
    refresh();
    const onStorage = (e: StorageEvent) => {
      if (e.key === GAME_CONTRACT_STORAGE_KEY || e.key === null) refresh();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(CHANGE_EVENT, refresh);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(CHANGE_EVENT, refresh);
    };
  }, [refresh]);

  const save = useCallback((addr: string) => {
    const ok = saveGameContractAddress(addr);
    if (ok) refresh();
    return ok;
  }, [refresh]);

  const clear = useCallback(() => {
    clearGameContractAddress();
    refresh();
  }, [refresh]);

  return { address, source, ready, save, clear };
}
