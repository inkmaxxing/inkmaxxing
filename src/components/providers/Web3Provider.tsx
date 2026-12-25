"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { createConfig, fallback, http, WagmiProvider } from "wagmi";
import { ink } from "wagmi/chains";
import { injected } from "wagmi/connectors";
import { WalletConnectModalProvider } from "@/components/chrome/WalletConnectModal";
import { INK_BACKUP_RPC, INK_PRIMARY_RPC } from "@/lib/ink/constants";

const publicPrimaryRpc =
  process.env.NEXT_PUBLIC_INK_RPC_URL?.trim() || INK_PRIMARY_RPC;

interface InjectedEvmProvider {
  isMetaMask?: boolean;
  isTronLink?: boolean;
  providers?: InjectedEvmProvider[];
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
}

const safeFallbackInjected = injected({
  shimDisconnect: true,
  target() {
    return {
      id: "injected",
      name: "Browser EVM Wallet",
      provider(win) {
        const eth = (win as unknown as { ethereum?: InjectedEvmProvider })
          ?.ethereum;
        if (!eth) return undefined;
        if (Array.isArray(eth.providers) && eth.providers.length > 0) {
          const preferred =
            eth.providers.find((p) => p?.isMetaMask && !p?.isTronLink) ??
            eth.providers.find((p) => p && !p.isTronLink);
          return preferred as never;
        }
        if (eth.isTronLink) return undefined;
        return eth as never;
      },
    };
  },
});

export const wagmiConfig = createConfig({
  chains: [ink],
  multiInjectedProviderDiscovery: true,
  connectors: [safeFallbackInjected],
  ssr: true,
  transports: {
    [ink.id]: fallback([
      http(publicPrimaryRpc, { timeout: 12_000, retryCount: 1 }),
      http(INK_BACKUP_RPC, { timeout: 12_000, retryCount: 1 }),
    ]),
  },
});

export function Web3Provider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 20_000,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <WalletConnectModalProvider>{children}</WalletConnectModalProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
