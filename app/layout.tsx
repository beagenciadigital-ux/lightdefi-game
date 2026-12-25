import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { Providers } from "@/components/providers";
import { Header } from "@/components/header";

export const metadata: Metadata = {
  title: "LightDeFi Game — tabuleiro solar: compre, evolua e produza energia limpa",
  description:
    "Jogo de tabuleiro estilo Banco Imobiliário do Light DeFi: terrenos com raridade, aluguel, evolução com queima de créditos do jogo, energia fotovoltaica, missões de serviço e patrocinadores. Saldo do jogo — não é o token LIGHT real.",
  icons: { icon: "/logo-light.png", apple: "/logo-light.png" },
  openGraph: {
    title: "LightDeFi Game — tabuleiro solar",
    description: "Compre terrenos, evolua casas em mansões e prédios, cobre aluguel e seja um dos maiores produtores de energia limpa.",
    images: ["/logo-light.png"],
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        <Providers>
          <Header />
          <main className="mx-auto w-full max-w-6xl px-3 pb-10 sm:px-4">{children}</main>
          <footer className="border-t border-border py-6">
            <div className="mx-auto max-w-6xl px-4 text-center text-xs text-muted-foreground">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-light.png" alt="Light DeFi" className="mx-auto mb-2 h-10 w-10 rounded-full" />
              <p>
                LightDeFi Game (MVP) — energia solar fotovoltaica + finanças descentralizadas.{" "}
                <a className="font-semibold text-primary hover:underline" target="_blank" rel="noreferrer"
                  href="https://dex.lightdefi.org">DEX LightDeFi</a>
                {" "}·{" "}
                <a className="font-semibold text-primary hover:underline" target="_blank" rel="noreferrer"
                  href="https://dex.lightdefi.org/certik-audit-light-defi.pdf">Auditoria CertiK</a>
              </p>
              <p className="mx-auto mt-2 max-w-2xl">
                No <strong>Treino grátis</strong>, o saldo é <strong>LIGHT do jogo</strong> (créditos de
                treino, sem valor). Na aba <strong>“Jogar valendo LIGHT”</strong>, terrenos NFT, queima e
                marketplace são reais na BNB Chain, com risco. Nada aqui é promessa de retorno nem
                recomendação de investimento.
              </p>
              <p className="mt-2">
                <a className="text-muted-foreground/70 hover:text-primary hover:underline" href="/admin/">
                  Admin
                </a>
              </p>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
