import { NextResponse } from "next/server";
import { isDbConfigured } from "@/db";
import { inkPublicClient, UpstreamError } from "@/lib/ink/client";
import {
  explorerAddressUrl,
  explorerBlockUrl,
  explorerTokenUrl,
  getMaxxGateConfig,
  INK_CHAIN_ID,
  INK_CONTRACTS,
  INK_EXPLORER_URL,
  INK_GM_COOLDOWN_SECONDS,
  INK_NETWORK_NAME,
  INKMAXXING_DISCLAIMER,
  TYDRO_RESERVES,
} from "@/lib/ink/constants";
import { fetchLiveInkOpportunities } from "@/lib/ink/merkl";

export const dynamic = "force-dynamic";

export async function GET() {
  const maxxConfig = getMaxxGateConfig();
  const indexerMode = process.env.BLOCKSCOUT_API_KEY?.trim()
    ? "blockscout-enriched"
    : "rpc-direct";

  try {
    const [blockNumberBigInt, opportunities] = await Promise.all([
      inkPublicClient.getBlockNumber(),
      fetchLiveInkOpportunities().catch(() => null),
    ]);

    const blockNumber = Number(blockNumberBigInt);
    const liveOpps = opportunities
      ? opportunities.filter((o) => o.status === "LIVE")
      : null;

    return NextResponse.json(
      {
        protocol: "INKMAXXING",
        chainId: INK_CHAIN_ID,
        networkName: INK_NETWORK_NAME,
        explorerUrl: INK_EXPLORER_URL,
        custodial: false,
        platformSwapFeeBps: 0,
        disclaimer: INKMAXXING_DISCLAIMER,
        liveSnapshot: {
          blockNumber,
          blockUrl: explorerBlockUrl(blockNumber),
          rpcHealthy: true,
          merklLiveCampaigns: liveOpps ? liveOpps.length : null,
          merklTydroPointsCampaigns: liveOpps
            ? liveOpps.filter((o) => o.isTydroInkPoints).length
            : null,
          indexerMode,
          dbConfigured: isDbConfigured(),
          maxxAccessMode: maxxConfig.mode,
        },
        contracts: {
          tydroPool: {
            address: INK_CONTRACTS.TYDRO_POOL,
            explorerUrl: explorerAddressUrl(INK_CONTRACTS.TYDRO_POOL),
          },
          tydroAddressesProvider: {
            address: INK_CONTRACTS.TYDRO_ADDRESSES_PROVIDER,
            explorerUrl: explorerAddressUrl(
              INK_CONTRACTS.TYDRO_ADDRESSES_PROVIDER
            ),
          },
          tydroPoolDataProvider: {
            address: INK_CONTRACTS.TYDRO_POOL_DATA_PROVIDER,
            explorerUrl: explorerAddressUrl(
              INK_CONTRACTS.TYDRO_POOL_DATA_PROVIDER
            ),
          },
          tydroPriceOracle: {
            address: INK_CONTRACTS.TYDRO_PRICE_ORACLE,
            explorerUrl: explorerAddressUrl(INK_CONTRACTS.TYDRO_PRICE_ORACLE),
          },
          inkGm: {
            address: INK_CONTRACTS.INK_GM,
            explorerUrl: explorerAddressUrl(INK_CONTRACTS.INK_GM),
            cooldownSeconds: INK_GM_COOLDOWN_SECONDS,
            feeWei: "0",
            verifiedSelectors: {
              "lastGM(address)": "0x85f080c2",
              "gm()": "0xc0129d43",
              "gmTo(address)": "0xe884624b",
            },
          },
          merklDistributor: {
            address: INK_CONTRACTS.MERKL_DISTRIBUTOR,
            explorerUrl: explorerAddressUrl(INK_CONTRACTS.MERKL_DISTRIBUTOR),
          },
          uniswapUniversalRouter: {
            address: INK_CONTRACTS.UNISWAP_UNIVERSAL_ROUTER,
            explorerUrl: explorerAddressUrl(
              INK_CONTRACTS.UNISWAP_UNIVERSAL_ROUTER
            ),
          },
          tydroInkPointsToken: {
            address: INK_CONTRACTS.TYDRO_INK_POINTS_TOKEN,
            explorerUrl: explorerTokenUrl(INK_CONTRACTS.TYDRO_INK_POINTS_TOKEN),
          },
        },
        tydroReserves: TYDRO_RESERVES.map((reserve) => ({
          symbol: reserve.symbol,
          decimals: reserve.decimals,
          address: reserve.address,
          isKbtcBoost: reserve.isKbtcBoost,
          explorerUrl: explorerTokenUrl(reserve.address),
        })),
        endpoints: {
          chainStatus: "/api/chain-status",
          progress: "/api/progress/[address]",
          merklOpportunities: "/api/merkl/opportunities",
          watchlist: "/api/watchlist",
          telegramWebhook: "/api/tg/webhook",
          proof: "/api/proof.json",
        },
        generatedAt: new Date().toISOString(),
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
        protocol: "INKMAXXING",
        chainId: INK_CHAIN_ID,
        custodial: false,
        platformSwapFeeBps: 0,
        disclaimer: INKMAXXING_DISCLAIMER,
        error:
          err instanceof Error
            ? err.message
            : "Failed to build live INKMAXXING verification manifest",
      },
      {
        status: statusCode,
        headers: { "Cache-Control": "no-store, max-age=0" },
      }
    );
  }
}
