import { createPublicClient, fallback, http } from "viem";
import { ink } from "viem/chains";
import { INK_BACKUP_RPC, INK_PRIMARY_RPC } from "./constants";

export type UpstreamSource = "rpc" | "merkl" | "blockscout";

export class UpstreamError extends Error {
  readonly statusCode: 502 | 503;
  readonly source: UpstreamSource;

  constructor(
    source: UpstreamSource,
    message: string,
    statusCode: 502 | 503 = 502
  ) {
    super(message);
    this.name = "UpstreamError";
    this.source = source;
    this.statusCode = statusCode;
  }
}

const primaryRpcUrl =
  process.env.INK_RPC_URL?.trim() ||
  process.env.NEXT_PUBLIC_INK_RPC_URL?.trim() ||
  INK_PRIMARY_RPC;

const backupRpcUrl = process.env.INK_RPC_BACKUP_URL?.trim() || INK_BACKUP_RPC;

export const inkPublicClient = createPublicClient({
  chain: ink,
  transport: fallback(
    [
      http(primaryRpcUrl, { timeout: 12_000, retryCount: 1 }),
      http(backupRpcUrl, { timeout: 12_000, retryCount: 1 }),
    ],
    { rank: false }
  ),
  batch: {
    multicall: true,
  },
});

export function getConfiguredRpcEndpoints(): {
  primary: string;
  backup: string;
} {
  return {
    primary: primaryRpcUrl,
    backup: backupRpcUrl,
  };
}
