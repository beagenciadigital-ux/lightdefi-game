"use client";
import Link from "next/link";
import { Sun, Moon, Gamepad2 } from "lucide-react";
import { useEffect, useState } from "react";
import { ConnectButton } from "./connect-button";

export function Header() {
  const [dark, setDark] = useState(false);
  useEffect(() => { setDark(document.documentElement.classList.contains("dark")); }, []);
  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("lightdefi-theme", next ? "dark" : "light");
  }
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-3 sm:px-4">
        <Link href="/" className="flex min-w-0 items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-light.png" alt="Light DeFi" className="h-9 w-9 shrink-0 rounded-full shadow" />
          <span className="truncate text-base font-extrabold tracking-tight sm:text-lg">
            Light<span className="text-primary">DeFi</span> Game
          </span>
          <Gamepad2 size={18} className="hidden shrink-0 text-primary sm:block" />
        </Link>
        <div className="flex shrink-0 items-center gap-2">
          <a href="https://dex.lightdefi.org" target="_blank" rel="noreferrer"
            className="hidden rounded-full px-3 py-2 text-sm font-semibold text-muted-foreground hover:text-foreground sm:block">
            DEX
          </a>
          <button aria-label="Alternar tema" onClick={toggleTheme}
            className="rounded-full border border-border bg-card p-2 text-muted-foreground hover:text-foreground">
            {dark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <ConnectButton />
        </div>
      </div>
    </header>
  );
}
