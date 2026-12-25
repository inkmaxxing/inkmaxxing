import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { type Address, getAddress, isAddress } from "viem";
import { z } from "zod";
import { getDb } from "@/db";
import { telegramBindings } from "@/db/schema";
import { INKMAXXING_DISCLAIMER } from "@/lib/ink/constants";
import { fetchLiveInkOpportunities } from "@/lib/ink/merkl";
import { getInkWalletProgress } from "@/lib/ink/progress";

export const dynamic = "force-dynamic";

const telegramUpdateSchema = z.object({
  message: z
    .object({
      chat: z.object({
        id: z.union([z.number(), z.string()]),
      }),
      text: z.string().optional(),
    })
    .optional(),
});

function verifySecretToken(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

async function sendTelegramReply(chatId: string, text: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return;

  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      disable_web_page_preview: true,
    }),
  }).catch(() => undefined);
}

export async function POST(request: NextRequest) {
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (!expectedSecret) {
    return NextResponse.json(
      {
        error:
          "Telegram webhook is not configured (TELEGRAM_WEBHOOK_SECRET unset).",
      },
      { status: 503 }
    );
  }

  const providedSecret =
    request.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!providedSecret || !verifySecretToken(providedSecret, expectedSecret)) {
    return NextResponse.json(
      { error: "Unauthorized Telegram webhook secret token." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const parsed = telegramUpdateSchema.safeParse(body);
  if (!parsed.success || !parsed.data.message) {
    return NextResponse.json({ ok: true, ignored: true }, { status: 200 });
  }

  const chatId = String(parsed.data.message.chat.id);
  const rawText = (parsed.data.message.text ?? "").trim();
  const [rawCommand = "", arg = ""] = rawText.split(/\s+/, 2);
  const command = rawCommand.split("@")[0].toLowerCase();

  let reply = "";

  if (command === "/start" || command === "/help") {
    reply = [
      "INKMAXXING — Read-Only Ink 57073 Telemetry Companion",
      "",
      "Commands:",
      "/progress <0x...> — Live Maxxing Tier, Tydro positions, kBTC boost & Merkl points",
      "/boosts — Top live TydroInkPoints campaigns on Merkl v4",
      "/watch <0x...> — Bind your read-only alert address",
      "",
      "Strictly non-custodial & read-only. Never share private keys.",
      INKMAXXING_DISCLAIMER,
    ].join("\n");
  } else if (command === "/progress") {
    if (!isAddress(arg)) {
      reply = "Usage: /progress <0xWalletAddress>";
    } else {
      try {
        const progress = await getInkWalletProgress(arg as Address);
        const { tydro, merkl, gm } = progress.activityReport;
        reply = [
          `INKMAXXING Live Progress — ${progress.address}`,
          `Tier: Tier ${progress.currentTier.level} — ${progress.currentTier.name}`,
          `Block: #${progress.blockNumber.toLocaleString()} (Ink 57073)`,
          `Tydro Supplied: $${tydro.totalSuppliedUsd.toLocaleString()} | Borrowed: $${tydro.totalBorrowedUsd.toLocaleString()} | HF: ${tydro.healthFactorDisplay}`,
          `kBTC Season 2 Boost (+25%): ${tydro.kbtcBoost.active ? "ACTIVE" : "INACTIVE"}`,
          `TydroInkPoints: ${merkl.pointsDisplay} | Claimable ERC-20: $${merkl.totalClaimableUsd.toFixed(2)}`,
          `InkGM: ${gm.canGmNow ? "READY NOW" : `Cooldown (${gm.hoursSinceLastGm ?? 0}h ago)`}`,
          `Explorer: ${progress.explorerUrl}`,
          INKMAXXING_DISCLAIMER,
        ].join("\n");
      } catch (err) {
        reply = `Live telemetry temporarily unavailable: ${err instanceof Error ? err.message : "upstream error"}`;
      }
    }
  } else if (command === "/boosts") {
    try {
      const opps = await fetchLiveInkOpportunities();
      const topPoints = opps
        .filter((o) => o.status === "LIVE" && o.isTydroInkPoints)
        .slice(0, 5);

      if (topPoints.length === 0) {
        reply =
          "No live TydroInkPoints campaigns returned right now on Ink 57073.";
      } else {
        reply = [
          "Top Live Ink 57073 TydroInkPoints Campaigns:",
          ...topPoints.map((o, idx) => {
            const rateStr =
              o.displayRatePct !== null && o.displayRateLabel
                ? `${o.displayRatePct.toFixed(2)}% ${o.displayRateLabel}`
                : o.incentiveLabel ?? "TydroInkPoints Active";
            return `${idx + 1}. ${o.name} — ${rateStr} | TVL $${Math.round(o.tvlUsd).toLocaleString()}`;
          }),
          "",
          INKMAXXING_DISCLAIMER,
        ].join("\n");
      }
    } catch (err) {
      reply = `Failed to load live Merkl campaigns: ${err instanceof Error ? err.message : "upstream error"}`;
    }
  } else if (command === "/watch") {
    if (!isAddress(arg)) {
      reply = "Usage: /watch <0xWalletAddress>";
    } else {
      const db = getDb();
      if (!db) {
        reply =
          "Read-only alert persistence is not configured yet on this deployment (DATABASE_URL unset).";
      } else {
        const normalizedOwner = getAddress(arg).toLowerCase();
        await db
          .insert(telegramBindings)
          .values({
            chatId,
            ownerAddress: normalizedOwner,
            alertsEnabled: true,
          })
          .onConflictDoUpdate({
            target: telegramBindings.chatId,
            set: {
              ownerAddress: normalizedOwner,
              alertsEnabled: true,
              updatedAt: new Date(),
            },
          });
        reply = `Read-only alerts bound to ${getAddress(arg)}. Zero keys stored.`;
      }
    }
  } else {
    reply =
      "Unknown command. Use /start, /progress <0x...>, /boosts, or /watch <0x...>.";
  }

  await sendTelegramReply(chatId, reply);

  return NextResponse.json(
    {
      ok: true,
      command: command || "unknown",
      reply,
    },
    { status: 200 }
  );
}
