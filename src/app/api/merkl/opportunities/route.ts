import { NextRequest, NextResponse } from "next/server";
import { UpstreamError } from "@/lib/ink/client";
import { INK_CHAIN_ID, INK_CONTRACTS } from "@/lib/ink/constants";
import {
  fetchLiveInkOpportunities,
  fetchTydroReserveRateSummaries,
} from "@/lib/ink/merkl";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const pointsOnly = searchParams.get("pointsOnly") === "true";
  const liveOnly = searchParams.get("liveOnly") === "true";

  try {
    const allOpportunities = await fetchLiveInkOpportunities();
    const reserveRates = await fetchTydroReserveRateSummaries(allOpportunities);
    let items = allOpportunities;

    if (pointsOnly) {
      items = items.filter((opp) => opp.isTydroInkPoints);
    }
    if (liveOnly) {
      items = items.filter((opp) => opp.status === "LIVE");
    }

    return NextResponse.json(
      {
        chainId: INK_CHAIN_ID,
        tydroInkPointsToken: INK_CONTRACTS.TYDRO_INK_POINTS_TOKEN,
        pointsOnly,
        liveOnly,
        totalCount: items.length,
        liveCount: items.filter((opp) => opp.status === "LIVE").length,
        pointsCount: items.filter((opp) => opp.isTydroInkPoints).length,
        reserveRates,
        items,
        fetchedAt: new Date().toISOString(),
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store, max-age=0" },
      }
    );
  } catch (err) {
    const statusCode = err instanceof UpstreamError ? err.statusCode : 502;
    return NextResponse.json(
      {
        chainId: INK_CHAIN_ID,
        error:
          err instanceof Error
            ? err.message
            : "Merkl v4 opportunities upstream unavailable",
      },
      {
        status: statusCode,
        headers: { "Cache-Control": "no-store, max-age=0" },
      }
    );
  }
}
