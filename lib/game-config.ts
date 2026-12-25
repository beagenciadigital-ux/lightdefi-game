"use client";
// Endereço do contrato LightDeFiGame publicado na BNB Chain (chainId 56).
// Fontes, nesta ordem:
//  1. localStorage "lightdefi-game-contract" — salvo pelo /admin logo após o
//     deploy (vale só neste navegador, pra já testar antes de commitar);
//  2. NEXT_PUBLIC_GAME_CONTRACT_ADDRESS — endereço oficial commitado no repo
//     (vale pra todo visitante).
// Sem nenhum dos dois = contratos ainda não publicados: o modo on-chain
// mostra o aviso e o treino grátis (créditos do jogo, sem valor) segue normal.
import { useCallback, useEffect, useState } from "react";
import { isAddress, type Address } from "viem";

export const GAME_CONTRACT_STORAGE_KEY = "lightdefi-game-contract";
const CHANGE_EVENT = "lightdefi-game-contract-changed";

export type GameContractSource = "local" | "env" | null;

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

/** Endereço oficial commitado (build-time). */
export function envGameContractAddress(): Address | null {
  return validAddress(process.env.NEXT_PUBLIC_GAME_CONTRACT_ADDRESS);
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

/** Endereço vigente fora de componentes React (localStorage > env). */
export function currentGameContractAddress(): Address | null {
  return storedGameContractAddress() ?? envGameContractAddress();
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
    envGameContractAddress() ? "env" : null,
  );
  const [ready, setReady] = useState(false);

  const refresh = useCallback(() => {
    const stored = storedGameContractAddress();
    if (stored) {
      setAddress(stored);
      setSource("local");
    } else {
      const env = envGameContractAddress();
      setAddress(env);
      setSource(env ? "env" : null);
    }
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
