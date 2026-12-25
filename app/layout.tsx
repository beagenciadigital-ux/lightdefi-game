import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { Providers } from "@/components/providers";
import { Header } from "@/components/header";

const SITE = "https://game.lightdefi.org";
const TITULO = "LightDeFi Game — tabuleiro solar NFT na BNB Chain";
const DESCRICAO =
  "Jogo de tabuleiro solar do Light DeFi: compre terrenos NFT, evolua casas em mansões e prédios, cobre aluguel, pague energia fotovoltaica e cumpra missões. Jogue grátis no treino ou valendo LIGHT de verdade na BNB Chain.";

export const viewport: Viewport = {
  themeColor: "#0a0a0c",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: TITULO,
  description: DESCRICAO,
  applicationName: "LightDeFi Game",
  keywords: [
    "LightDeFi", "LIGHT", "jogo NFT", "tabuleiro", "energia solar",
    "BNB Chain", "terrenos NFT", "jogo blockchain", "Banco Imobiliário",
  ],
  alternates: { canonical: "/" },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: SITE,
    siteName: "LightDeFi Game",
    title: TITULO,
    description: DESCRICAO,
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "LightDeFi Game — tabuleiro solar NFT: cartas de terrenos solares e logo Light DeFi",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITULO,
    description: DESCRICAO,
    images: ["/og-image.jpg"],
  },
  robots: { index: true, follow: true },
};

const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "VideoGame",
  name: "LightDeFi Game",
  url: SITE,
  image: `${SITE}/og-image.jpg`,
  description: DESCRICAO,
  inLanguage: "pt-BR",
  genre: ["Board game", "NFT game"],
  gamePlatform: ["Web browser", "BNB Chain"],
  applicationCategory: "Game",
  operatingSystem: "Web",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "BRL",
    description: "Modo treino grátis, sem carteira e sem gastar nada.",
  },
  publisher: {
    "@type": "Organization",
    name: "Light DeFi",
    url: "https://lightdefi.org",
    logo: `${SITE}/logo-light.png`,
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
        />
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
