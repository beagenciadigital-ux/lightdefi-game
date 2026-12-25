"use client";
import { useState } from "react";
import { Share2, Link2, Check, MessageCircle, Send } from "lucide-react";

const URL_JOGO = "https://game.lightdefi.org";
const TEXTO =
  "LightDeFi Game — tabuleiro solar NFT: compre terrenos, evolua, cobre aluguel e produza energia limpa na BNB Chain. Dá pra jogar grátis no treino!";

export function ShareButtons() {
  const [copiado, setCopiado] = useState(false);
  const enc = encodeURIComponent;

  async function compartilhar() {
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({ title: "LightDeFi Game", text: TEXTO, url: URL_JOGO });
        return;
      } catch {
        /* usuário cancelou ou sem suporte: cai pro copiar */
      }
    }
    copiar();
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(URL_JOGO);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      /* clipboard indisponível */
    }
  }

  const btn =
    "inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-2 text-sm font-bold transition hover:border-primary hover:text-primary";

  return (
    <div className="flex flex-wrap items-center justify-center gap-2" aria-label="Compartilhar o jogo">
      <button type="button" onClick={compartilhar} className={`${btn} bg-primary text-primary-foreground hover:text-primary-foreground`}>
        <Share2 size={16} /> Compartilhar
      </button>
      <a
        className={btn}
        target="_blank"
        rel="noreferrer"
        href={`https://wa.me/?text=${enc(`${TEXTO} ${URL_JOGO}`)}`}
        aria-label="Compartilhar no WhatsApp"
      >
        <MessageCircle size={16} /> WhatsApp
      </a>
      <a
        className={btn}
        target="_blank"
        rel="noreferrer"
        href={`https://t.me/share/url?url=${enc(URL_JOGO)}&text=${enc(TEXTO)}`}
        aria-label="Compartilhar no Telegram"
      >
        <Send size={16} /> Telegram
      </a>
      <a
        className={btn}
        target="_blank"
        rel="noreferrer"
        href={`https://twitter.com/intent/tweet?text=${enc(TEXTO)}&url=${enc(URL_JOGO)}`}
        aria-label="Compartilhar no X"
      >
        <span aria-hidden className="font-black">𝕏</span> Postar
      </a>
      <button type="button" onClick={copiar} className={btn} aria-label="Copiar link do jogo">
        {copiado ? <Check size={16} /> : <Link2 size={16} />}
        {copiado ? "Link copiado!" : "Copiar link"}
      </button>
    </div>
  );
}
