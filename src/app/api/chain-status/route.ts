import { NextResponse } from "next/server";
import { isDbConfigured } from "@/db";
import { inkPublicClient, UpstreamError } from "@/lib/ink/client";
import {
  explorerBlockUrl,
  getMaxxGateConfig,
  INK_CHAIN_ID,
  INK_EXPLORER_URL,
  INK_NETWORK_NAME,
  TYDRO_RESERVES,
} from "@/lib/ink/constants";
import { fetchLiveInkOpportunities } from "@/lib/ink/merkl";

export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = Date.now();
  const maxxConfig = getMaxxGateConfig();
  const indexerMode = process.env.BLOCKSCOUT_API_KEY?.trim()
    ? "blockscout-enriched"
    : "rpc-direct";

  try {
    const blockNumberBigInt = await inkPublicClient.getBlockNumber();
    const blockNumber = Number(blockNumberBigInt);
    const rpcLatencyMs = Date.now() - startedAt;

    let merklLiveCampaigns: number | null = null;
    let merklTydroPointsCampaigns: number | null = null;
    let merklHealthy = true;

    try {
      const opportunities = await fetchLiveInkOpportunities();
      const liveOpps = opportunities.filter((o) => o.status === "LIVE");
      merklLiveCampaigns = liveOpps.length;
      merklTydroPointsCampaigns = liveOpps.filter(
        (o) => o.isTydroInkPoints
      ).length;
    } catch {
      merklHealthy = false;
    }

    return NextResponse.json(
      {
        chainId: INK_CHAIN_ID,
        networkName: INK_NETWORK_NAME,
        blockNumber,
        blockUrl: explorerBlockUrl(blockNumber),
        rpcHealthy: true,
        rpcLatencyMs,
        tydroReserveCount: TYDRO_RESERVES.length,
        merklHealthy,
        merklLiveCampaigns,
        merklTydroPointsCampaigns,
        indexerMode,
        dbConfigured: isDbConfigured(),
        maxxAccessMode: maxxConfig.mode,
        explorerUrl: INK_EXPLORER_URL,
        checkedAt: new Date().toISOString(),
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store, max-age=0" },
      }
    );
  } catch (err) {
    const statusCode = err instanceof UpstreamError ? err.statusCode : 503;
    return NextResponse.json(
      {
        chainId: INK_CHAIN_ID,
        networkName: INK_NETWORK_NAME,
        blockNumber: null,
        rpcHealthy: false,
        tydroReserveCount: TYDRO_RESERVES.length,
        merklLiveCampaigns: null,
        indexerMode,
        dbConfigured: isDbConfigured(),
        maxxAccessMode: maxxConfig.mode,
        explorerUrl: INK_EXPLORER_URL,
        error:
          err instanceof Error
            ? err.message
            : "Ink 57073 RPC endpoint unavailable",
        checkedAt: new Date().toISOString(),
      },
      {
        status: statusCode,
        headers: { "Cache-Control": "no-store, max-age=0" },
      }
    );
  }
}
