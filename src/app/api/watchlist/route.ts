import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { type Address, formatUnits, getAddress, isAddress } from "viem";
import { z } from "zod";
import { getDb } from "@/db";
import { watchlistWallets } from "@/db/schema";
import { ERC20_ABI } from "@/lib/ink/abis";
import { inkPublicClient } from "@/lib/ink/client";
import { getMaxxGateConfig } from "@/lib/ink/constants";

export const dynamic = "force-dynamic";

const evmAddressSchema = z
  .string()
  .trim()
  .refine((val) => isAddress(val), "Must be a valid 0x EVM address")
  .transform((val) => getAddress(val) as Address);

const createWatchlistSchema = z.object({
  ownerAddress: evmAddressSchema,
  trackedAddress: evmAddressSchema,
  label: z.string().trim().max(48).optional().default(""),
});

const deleteWatchlistSchema = z.object({
  id: z.string().trim().min(1),
  ownerAddress: evmAddressSchema,
});

async function verifyMaxxAccess(ownerAddress: Address): Promise<{
  allowed: boolean;
  mode: "pre_tge_open" | "token_gated";
  balance: number | null;
  minRequired: number;
}> {
  const gate = getMaxxGateConfig();
  if (gate.mode === "pre_tge_open" || !gate.tokenAddress) {
    return {
      allowed: true,
      mode: "pre_tge_open",
      balance: null,
      minRequired: gate.minHolderBalance,
    };
  }

  const rawBalance = await inkPublicClient.readContract({
    address: gate.tokenAddress,
    abi: ERC20_ABI,
    functionName: "balanceOf",
    args: [ownerAddress],
  });

  const balance = Number(formatUnits(rawBalance, 18));
  return {
    allowed: balance >= gate.minHolderBalance,
    mode: "token_gated",
    balance,
    minRequired: gate.minHolderBalance,
  };
}

export async function GET(request: NextRequest) {
  const db = getDb();
  if (!db) {
    return NextResponse.json(
      {
        error: "Watchlist persistence requires DATABASE_URL (Neon Postgres) to be configured.",
        dbConfigured: false,
      },
      { status: 503 }
    );
  }

  const rawOwner = new URL(request.url).searchParams.get("ownerAddress") ?? "";
  const parsedOwner = evmAddressSchema.safeParse(rawOwner);
  if (!parsedOwner.success) {
    return NextResponse.json(
      { error: "Valid ownerAddress query parameter is required." },
      { status: 400 }
    );
  }

  const ownerAddress = parsedOwner.data;
  const gate = await verifyMaxxAccess(ownerAddress);
  if (!gate.allowed) {
    return NextResponse.json(
      {
        error: `Watchlist requires holding at least ${gate.minRequired} $MAXX on Ink 57073.`,
        maxxAccessMode: gate.mode,
        walletBalance: gate.balance,
        minRequired: gate.minRequired,
      },
      { status: 403 }
    );
  }

  const rows = await db
    .select()
    .from(watchlistWallets)
    .where(eq(watchlistWallets.ownerAddress, ownerAddress.toLowerCase()))
    .orderBy(desc(watchlistWallets.createdAt));

  return NextResponse.json(
    {
      ownerAddress,
      maxxAccessMode: gate.mode,
      count: rows.length,
      items: rows,
    },
    { status: 200 }
  );
}

export async function POST(request: NextRequest) {
  const db = getDb();
  if (!db) {
    return NextResponse.json(
      {
        error: "Watchlist persistence requires DATABASE_URL (Neon Postgres) to be configured.",
        dbConfigured: false,
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = createWatchlistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const { ownerAddress, trackedAddress, label } = parsed.data;
  const gate = await verifyMaxxAccess(ownerAddress);
  if (!gate.allowed) {
    return NextResponse.json(
      {
        error: `Watchlist requires holding at least ${gate.minRequired} $MAXX on Ink 57073.`,
        maxxAccessMode: gate.mode,
        walletBalance: gate.balance,
        minRequired: gate.minRequired,
      },
      { status: 403 }
    );
  }

  const id = randomUUID();
  const [created] = await db
    .insert(watchlistWallets)
    .values({
      id,
      ownerAddress: ownerAddress.toLowerCase(),
      trackedAddress: trackedAddress.toLowerCase(),
      label,
    })
    .returning();

  return NextResponse.json(
    {
      maxxAccessMode: gate.mode,
      item: created,
    },
    { status: 201 }
  );
}

export async function DELETE(request: NextRequest) {
  const db = getDb();
  if (!db) {
    return NextResponse.json(
      {
        error: "Watchlist persistence requires DATABASE_URL (Neon Postgres) to be configured.",
        dbConfigured: false,
      },
      { status: 503 }
    );
  }

  const url = new URL(request.url);
  let rawPayload: unknown = {
    id: url.searchParams.get("id") ?? "",
    ownerAddress: url.searchParams.get("ownerAddress") ?? "",
  };

  if (!url.searchParams.get("id")) {
    try {
      rawPayload = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Provide id and ownerAddress via query params or JSON body." },
        { status: 400 }
      );
    }
  }

  const parsed = deleteWatchlistSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const { id, ownerAddress } = parsed.data;
  const gate = await verifyMaxxAccess(ownerAddress);
  if (!gate.allowed) {
    return NextResponse.json(
      {
        error: `Watchlist requires holding at least ${gate.minRequired} $MAXX on Ink 57073.`,
        maxxAccessMode: gate.mode,
      },
      { status: 403 }
    );
  }

  const deleted = await db
    .delete(watchlistWallets)
    .where(
      and(
        eq(watchlistWallets.id, id),
        eq(watchlistWallets.ownerAddress, ownerAddress.toLowerCase())
      )
    )
    .returning();

  if (deleted.length === 0) {
    return NextResponse.json(
      { error: "Watchlist entry not found for this ownerAddress." },
      { status: 404 }
    );
  }

  return NextResponse.json(
    {
      deleted: true,
      id,
    },
    { status: 200 }
  );
}
