"use client";

import { AlertTriangle, LogOut, Wallet } from "lucide-react";
import { useSyncExternalStore } from "react";
import { formatEther } from "viem";
import {
  useAccount,
  useBalance,
  useChainId,
  useDisconnect,
  useSwitchChain,
} from "wagmi";
import { useWalletConnectModal } from "@/components/chrome/WalletConnectModal";
import { INK_CHAIN_ID } from "@/lib/ink/constants";

function shortAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function WalletPill() {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { openWalletModal, isConnecting } = useWalletConnectModal();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: isSwitching } = useSwitchChain();

  const { data: ethBalance } = useBalance({
    address,
    chainId: INK_CHAIN_ID,
    query: { enabled: Boolean(mounted && isConnected && address) },
  });

  if (!mounted) {
    return (
      <div className="h-9 w-36 rounded-[3px] border border-white/12 bg-[#111019]" />
    );
  }

  if (!isConnected || !address) {
    return (
      <button
        type="button"
        disabled={isConnecting}
        onClick={openWalletModal}
        className="pill-cta-white inline-flex h-9 cursor-pointer items-center gap-2 rounded-[3px] px-4 font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-50"
      >
        <Wallet className="h-3.5 w-3.5" />
        <span>{isConnecting ? "Connecting…" : "Connect Wallet"}</span>
      </button>
    );
  }

  if (chainId !== INK_CHAIN_ID) {
    return (
      <button
        type="button"
        disabled={isSwitching}
        onClick={() => switchChain({ chainId: INK_CHAIN_ID })}
        className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-[3px] border border-[#ff6b4a]/50 bg-[#1c1113] px-4 font-mono text-xs font-semibold uppercase tracking-wider text-[#ffd1c5] transition hover:border-[#ff6b4a] disabled:opacity-60"
      >
        <AlertTriangle className="h-3.5 w-3.5 text-[#ff6b4a]" />
        <span>{isSwitching ? "Switching…" : "Switch to Ink 57073"}</span>
      </button>
    );
  }

  const ethFormatted = ethBalance
    ? Number(formatEther(ethBalance.value)).toFixed(4)
    : "0.0000";

  return (
    <div className="inline-flex h-9 items-center gap-2 rounded-[3px] border border-[#C4B0F8]/22 bg-[#111019] pl-3 pr-1.5 text-xs">
      <span className="h-1.5 w-1.5 rounded-[1px] bg-[#3df57b]" />
      <span className="font-mono text-[#f5f5f7]">{shortAddress(address)}</span>
      <span className="hidden font-mono text-[#9a96ad] sm:inline">
        {ethFormatted} ETH
      </span>
      <button
        type="button"
        onClick={() => disconnect()}
        title="Disconnect wallet"
        aria-label="Disconnect wallet"
        className="ml-0.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-[2px] border border-white/10 bg-[#151320] text-[#d0d0dd] transition hover:border-[#A486EE]/50 hover:text-white"
      >
        <LogOut className="h-3 w-3" />
      </button>
    </div>
  );
}
