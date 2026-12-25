import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { type Address, isAddress } from "viem";
import { getDb } from "@/db";
import { progressSnapshots } from "@/db/schema";
import { UpstreamError } from "@/lib/ink/client";
import { getInkWalletProgress } from "@/lib/ink/progress";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ address: string }> }
) {
  const { address: rawAddress } = await context.params;
  const trimmed = rawAddress?.trim() ?? "";

  if (!isAddress(trimmed)) {
    return NextResponse.json(
      {
        error:
          "Invalid Ink wallet address. Expected a 0x-prefixed 40-hex EVM address.",
        address: trimmed,
      },
      {
        status: 400,
        headers: { "Cache-Control": "no-store, max-age=0" },
      }
    );
  }

  try {
    const result = await getInkWalletProgress(trimmed as Address);

    let dbPersisted = false;
    const db = getDb();
    if (db) {
      try {
        await db.insert(progressSnapshots).values({
          id: randomUUID(),
          address: result.address.toLowerCase(),
          blockNumber: result.blockNumber,
          score: result.currentTier.level,
          grade: result.currentTier.name,
          proofHash: result.proofHash,
          tydroSuppliedUsdE2: Math.round(
            result.activityReport.tydro.totalSuppliedUsd * 100
          ),
          tydroBorrowedUsdE2: Math.round(
            result.activityReport.tydro.totalBorrowedUsd * 100
          ),
          merklPointsDisplay: result.activityReport.merkl.pointsDisplay,
          kbtcBoostActive: result.activityReport.tydro.kbtcBoost.active,
          payloadJson: JSON.stringify(result),
        });
        dbPersisted = true;
      } catch {
        dbPersisted = false;
      }
    }

    return NextResponse.json(
      {
        ...result,
        dbPersisted,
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
        error:
          err instanceof Error
            ? err.message
            : "Failed to fetch live Ink 57073 telemetry",
        source: err instanceof UpstreamError ? err.source : "unknown",
      },
      {
        status: statusCode,
        headers: { "Cache-Control": "no-store, max-age=0" },
      }
    );
  }
}
