"use client";

import {
  AlertCircle,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { type Connector, useAccount, useConnect } from "wagmi";
import { INK_CHAIN_ID } from "@/lib/ink/constants";

interface WalletConnectModalContextValue {
  openWalletModal: () => void;
  closeWalletModal: () => void;
  isConnecting: boolean;
}

const WalletConnectModalContext =
  createContext<WalletConnectModalContextValue | null>(null);

interface EthereumWindowProvider {
  isTronLink?: boolean;
  isMetaMask?: boolean;
  providers?: EthereumWindowProvider[];
}

const PRIORITY_WALLET_PATTERNS: readonly RegExp[] = [
  /metamask/i,
  /rabby/i,
  /coinbase/i,
  /rainbow/i,
  /phantom/i,
];

function isTronConnector(connector: Connector): boolean {
  return (
    /tron/i.test(connector.id) ||
    /tron/i.test(connector.name) ||
    /tron/i.test(connector.type)
  );
}

function getWalletPriority(connector: Connector): number {
  const hay = `${connector.name} ${connector.id}`;
  for (let i = 0; i < PRIORITY_WALLET_PATTERNS.length; i++) {
    if (PRIORITY_WALLET_PATTERNS[i].test(hay)) return i;
  }
  return PRIORITY_WALLET_PATTERNS.length;
}

function hasNonTronInjectedProvider(): boolean {
  if (typeof window === "undefined") return false;
  const eth = (window as unknown as { ethereum?: EthereumWindowProvider })
    .ethereum;
  if (!eth) return false;
  if (Array.isArray(eth.providers) && eth.providers.length > 0) {
    return eth.providers.some((p) => Boolean(p && !p.isTronLink));
  }
  return !eth.isTronLink;
}

export function WalletConnectModalProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { isConnected } = useAccount();
  const { connectors, connectAsync, isPending } = useConnect();

  const { eip6963Connectors, availableConnectors } = useMemo(() => {
    const nonTron = connectors.filter((c) => !isTronConnector(c));

    // Deduplicate EIP-6963 connectors by id and sort priority EVM wallets first
    const eip6963Map = new Map<string, Connector>();
    let genericInjected: Connector | null = null;

    for (const c of nonTron) {
      if (c.id === "injected") {
        genericInjected = c;
      } else if (!eip6963Map.has(c.id)) {
        eip6963Map.set(c.id, c);
      }
    }

    const sortedEip6963 = Array.from(eip6963Map.values()).sort((a, b) => {
      const pa = getWalletPriority(a);
      const pb = getWalletPriority(b);
      if (pa !== pb) return pa - pb;
      return a.name.localeCompare(b.name);
    });

    if (sortedEip6963.length > 0) {
      return {
        eip6963Connectors: sortedEip6963,
        availableConnectors: sortedEip6963,
      };
    }

    // Only expose generic injected fallback if ZERO EIP-6963 EVM wallets were discovered
    // AND window.ethereum is present and not solely TronLink.
    if (genericInjected && hasNonTronInjectedProvider()) {
      return {
        eip6963Connectors: [],
        availableConnectors: [genericInjected],
      };
    }

    return {
      eip6963Connectors: [],
      availableConnectors: [],
    };
  }, [connectors]);

  const closeWalletModal = useCallback(() => {
    setOpen(false);
    setErrorMsg(null);
  }, []);

  const connectWithConnector = useCallback(
    async (connector: Connector, openOnFailure = true) => {
      setErrorMsg(null);
      setConnectingId(connector.uid);
      try {
        await connectAsync({ connector, chainId: INK_CHAIN_ID });
        setOpen(false);
      } catch (err) {
        const raw =
          err instanceof Error
            ? err.message
            : "Wallet connection or Ink 57073 network switch failed.";
        const concise = raw.split("\n")[0]?.slice(0, 160) ?? raw;
        setErrorMsg(concise);
        if (openOnFailure) {
          setOpen(true);
        }
      } finally {
        setConnectingId(null);
      }
    },
    [connectAsync]
  );

  const openWalletModal = useCallback(() => {
    setErrorMsg(null);
    // If exactly 1 EIP-6963 EVM wallet is installed, connect directly to that specific EIP-6963 connector.
    if (eip6963Connectors.length === 1) {
      void connectWithConnector(eip6963Connectors[0], true);
      return;
    }
    setOpen(true);
  }, [eip6963Connectors, connectWithConnector]);

  const isModalVisible = open && !isConnected;

  // Close on Escape
  useEffect(() => {
    if (!isModalVisible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeWalletModal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isModalVisible, closeWalletModal]);

  const value = useMemo<WalletConnectModalContextValue>(
    () => ({
      openWalletModal,
      closeWalletModal,
      isConnecting: isPending || connectingId !== null,
    }),
    [openWalletModal, closeWalletModal, isPending, connectingId]
  );

  return (
    <WalletConnectModalContext.Provider value={value}>
      {children}

      {isModalVisible && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="inkmaxxing-wallet-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0A10]/85 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeWalletModal();
          }}
        >
          <div className="w-full max-w-md rounded-[4px] border border-[#C4B0F8]/20 bg-[#111019] p-6 text-[#f5f5f7]">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#CBB8F9]">
                  INK MAINNET 57073 · EIP-6963
                </p>
                <h2
                  id="inkmaxxing-wallet-modal-title"
                  className="mt-1 font-display text-xl font-bold text-white"
                >
                  Connect EVM Wallet
                </h2>
              </div>
              <button
                type="button"
                onClick={closeWalletModal}
                aria-label="Close wallet picker"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-[3px] border border-white/10 bg-[#0C0B12] text-[#9a96ad] transition hover:border-[#A486EE]/50 hover:bg-[#171524] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-[#9a96ad]">
              Select your Ink Mainnet (57073) EVM wallet. Keys never leave your
              device and INKMAXXING charges 0% platform fee.
            </p>

            {/* Error Banner */}
            {errorMsg && (
              <div className="mt-4 flex items-start gap-2.5 rounded-[3px] border border-[#ff6b4a]/45 bg-[#1d1113] p-3 text-xs text-[#ffd1c5]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#ff6b4a]" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Detected EVM Wallets */}
            <div className="mt-5 space-y-2">
              {availableConnectors.length > 0 ? (
                availableConnectors.map((connector) => {
                  const busy = connectingId === connector.uid;
                  const isEip6963 = connector.id !== "injected";
                  return (
                    <button
                      key={connector.uid}
                      type="button"
                      disabled={connectingId !== null}
                      onClick={() => void connectWithConnector(connector, true)}
                      className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-[3px] border border-white/10 bg-[#0C0B12] px-4 py-3 text-left transition hover:border-[#A486EE]/50 hover:bg-[#171524] disabled:cursor-not-allowed disabled:opacity-55"
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[3px] border border-white/10 bg-[#111019]">
                          {connector.icon ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={connector.icon}
                              alt={`${connector.name} icon`}
                              className="h-6 w-6 object-contain"
                            />
                          ) : (
                            <Wallet className="h-4 w-4 text-[#CBB8F9]" />
                          )}
                        </span>
                        <div>
                          <div className="text-sm font-semibold text-white">
                            {connector.name}
                          </div>
                          <div className="font-mono text-[10px] uppercase tracking-wider text-[#9a96ad]">
                            {isEip6963 ? "EIP-6963 Detected" : "Browser EVM"}
                          </div>
                        </div>
                      </div>

                      {busy ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[#CBB8F9]" />
                      ) : (
                        <span className="rounded-[2px] border border-[#7C5CD6]/45 bg-[#171326] px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#CBB8F9]">
                          Connect
                        </span>
                      )}
                    </button>
                  );
                })
              ) : (
                <div className="space-y-3 rounded-[3px] border border-white/10 bg-[#0C0B12] p-4">
                  <p className="text-xs leading-relaxed text-[#f5f5f7]">
                    No Ink EVM wallet detected — install MetaMask, Rabby, or
                    Coinbase Wallet (TronLink is not supported on Ink 57073).
                  </p>
                  <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                    <a
                      href="https://metamask.io/download/"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-[2px] border border-white/10 bg-[#151320] px-3 py-1.5 text-[#CBB8F9] transition hover:border-[#A486EE]/50 hover:text-white"
                    >
                      <span>MetaMask</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <a
                      href="https://rabby.io/"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-[2px] border border-white/10 bg-[#151320] px-3 py-1.5 text-[#CBB8F9] transition hover:border-[#A486EE]/50 hover:text-white"
                    >
                      <span>Rabby</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <a
                      href="https://www.coinbase.com/wallet"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-[2px] border border-white/10 bg-[#151320] px-3 py-1.5 text-[#CBB8F9] transition hover:border-[#A486EE]/50 hover:text-white"
                    >
                      <span>Coinbase Wallet</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Note */}
            <div className="mt-5 flex items-center gap-2 border-t border-white/8 pt-3.5 font-mono text-[10.5px] text-[#9a96ad]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#3df57b]" />
              <span>Non-custodial · TronLink excluded · Chain ID 57073</span>
            </div>
          </div>
        </div>
      )}
    </WalletConnectModalContext.Provider>
  );
}

export function useWalletConnectModal(): WalletConnectModalContextValue {
  const ctx = useContext(WalletConnectModalContext);
  if (!ctx) {
    throw new Error(
      "useWalletConnectModal must be used inside WalletConnectModalProvider"
    );
  }
  return ctx;
}
