import { http, createConfig } from "wagmi";
import { bsc } from "wagmi/chains";
import { injected, walletConnect } from "wagmi/connectors";
import { fallback } from "viem";

const wcProjectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID;

// BNB Chain (56) é a única rede do jogo. WalletConnect só entra se houver
// project id configurado; sem ele, injected (MetaMask/Trust/Phantom) e os
// deep links do botão de conectar dão conta.
export const wagmiConfig = createConfig({
  chains: [bsc],
  connectors: [
    injected(),
    ...(wcProjectId ? [walletConnect({ projectId: wcProjectId })] : []),
  ],
  transports: {
    [bsc.id]: fallback([
      http("https://bsc-dataseed.binance.org"),
      http("https://bsc-dataseed1.defibit.io"),
      http(),
    ]),
  },
  ssr: true,
});
