"use client";
// Endereço do contrato LightDeFiMarketplace na BNB Chain (chainId 56).
//
// ⚠️ DEPOIS DO DEPLOY (pai/dono): fixar o endereço oficial em
// PUBLISHED_MARKETPLACE_ADDRESS abaixo (trocar o `null` pelo "0x…") e
// republicar o site — aí vale pra todo visitante, igual ao contrato do jogo
// em lib/game-config.ts. Alternativa: NEXT_PUBLIC_MARKETPLACE_ADDRESS no
// build (tem prioridade sobre a constante).
//
// ATÉ LÁ (marketplace ainda não publicado/fixado): o endereço salvo pelo
// /admin NESTE navegador (localStorage) vale aqui — é o que permite o dono
// publicar pelo /admin e já usar/testar a vitrine na hora. Assim que a
// constante/env existir, o localStorage NÃO sobrescreve mais o oficial:
// ninguém troca o marketplace do site pelo navegador.
import { useCallback, useEffect, useState } from "react";
import { isAddress, type Address } from "viem";

export const MARKETPLACE_STORAGE_KEY = "lightdefi-marketplace-contract";
const CHANGE_EVENT = "lightdefi-marketplace-contract-changed";

export type MarketplaceSource = "local" | "env" | "official" | null;

/**
 * Marketplace oficial publicado na BNB Chain.
 * TODO(pós-deploy): trocar `null` pelo endereço publicado, ex.:
 * "0x…" as Address — e republicar o site.
 */
export const PUBLISHED_MARKETPLACE_ADDRESS: Address | null = null;

export interface MarketplaceConfig {
  address: Address | null;
  source: MarketplaceSource;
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
export function officialMarketplaceAddress(): Address | null {
  return (
    validAddress(process.env.NEXT_PUBLIC_MARKETPLACE_ADDRESS) ??
    PUBLISHED_MARKETPLACE_ADDRESS
  );
}

function officialSource(): MarketplaceSource {
  if (validAddress(process.env.NEXT_PUBLIC_MARKETPLACE_ADDRESS)) return "env";
  if (PUBLISHED_MARKETPLACE_ADDRESS) return "official";
  return null;
}

/** Endereço salvo neste navegador pelo /admin (vale só até fixar o oficial). */
export function storedMarketplaceAddress(): Address | null {
  if (typeof window === "undefined") return null;
  try {
    return validAddress(window.localStorage.getItem(MARKETPLACE_STORAGE_KEY));
  } catch {
    return null;
  }
}

/** Endereço vigente fora de componentes React (oficial ou salvo local). */
export function currentMarketplaceAddress(): Address | null {
  return officialMarketplaceAddress() ?? storedMarketplaceAddress();
}

export function saveMarketplaceAddress(address: string): boolean {
  const valid = validAddress(address);
  if (!valid || typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(MARKETPLACE_STORAGE_KEY, valid);
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
  return true;
}

export function clearMarketplaceAddress(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(MARKETPLACE_STORAGE_KEY);
  } catch {
    /* sem localStorage: nada a limpar */
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useMarketplaceAddress(): MarketplaceConfig {
  // Primeiro render = oficial/env (igual ao HTML estático); local entra no efeito.
  const [address, setAddress] = useState<Address | null>(() =>
    officialMarketplaceAddress(),
  );
  const [source, setSource] = useState<MarketplaceSource>(() => officialSource());
  const [ready, setReady] = useState(false);

  const refresh = useCallback(() => {
    const official = officialMarketplaceAddress();
    if (official) {
      // Oficial fixado: localStorage não troca o marketplace do site.
      setAddress(official);
      setSource(officialSource());
    } else {
      const local = storedMarketplaceAddress();
      setAddress(local);
      setSource(local ? "local" : null);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    refresh();
    const onStorage = (e: StorageEvent) => {
      if (e.key === MARKETPLACE_STORAGE_KEY || e.key === null) refresh();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(CHANGE_EVENT, refresh);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(CHANGE_EVENT, refresh);
    };
  }, [refresh]);

  const save = useCallback(
    (addr: string) => {
      const ok = saveMarketplaceAddress(addr);
      if (ok) refresh();
      return ok;
    },
    [refresh],
  );

  const clear = useCallback(() => {
    clearMarketplaceAddress();
    refresh();
  }, [refresh]);

  return { address, source, ready, save, clear };
}
