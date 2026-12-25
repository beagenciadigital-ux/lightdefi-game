import type { Metadata } from "next";

// Painel restrito à carteira dona: fora dos buscadores.
export const metadata: Metadata = {
  title: "Admin — LightDeFi Game",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
