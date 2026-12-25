import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";
import { type Address, isAddress } from "viem";
import { UpstreamError } from "@/lib/ink/client";
import { getInkWalletProgress } from "@/lib/ink/progress";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const artifactUriCache = new Map<string, string>();
let cachedLogoDataUri: string | null = null;

async function getLogoDataUri(): Promise<string | null> {
  if (cachedLogoDataUri) return cachedLogoDataUri;
  try {
    const filePath = path.join(process.cwd(), "public", "logo.png");
    const buf = await readFile(filePath);
    cachedLogoDataUri = `data:image/png;base64,${buf.toString("base64")}`;
    return cachedLogoDataUri;
  } catch {
    return null;
  }
}

async function getArtifactDataUri(
  variant: string
): Promise<{ dataUri: string | null; isFallback: boolean }> {
  const existing = artifactUriCache.get(variant);
  if (existing) return { dataUri: existing, isFallback: false };
  try {
    const filePath = path.join(
      process.cwd(),
      "public",
      "artifacts",
      `${variant}.png`
    );
    const buf = await readFile(filePath);
    const uri = `data:image/png;base64,${buf.toString("base64")}`;
    artifactUriCache.set(variant, uri);
    return { dataUri: uri, isFallback: false };
  } catch {
    try {
      const readinessPath = path.join(
        process.cwd(),
        "public",
        "artifacts",
        "readiness.png"
      );
      const buf = await readFile(readinessPath);
      const uri = `data:image/png;base64,${buf.toString("base64")}`;
      artifactUriCache.set("readiness", uri);
      return { dataUri: uri, isFallback: false };
    } catch {
      const logoFallback = await getLogoDataUri();
      return { dataUri: logoFallback, isFallback: true };
    }
  }
}

function formatUsdCompact(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(2)}K`;
  return `$${value.toFixed(2)}`;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ address: string }> }
) {
  const { address: rawAddress } = await context.params;
  const trimmed = rawAddress?.trim() ?? "";

  if (!isAddress(trimmed)) {
    return NextResponse.json(
      { error: "Invalid Ink wallet address for OG image." },
      { status: 400 }
    );
  }

  try {
    const [progress, logoDataUri] = await Promise.all([
      getInkWalletProgress(trimmed as Address),
      getLogoDataUri(),
    ]);

    const artifactAsset = await getArtifactDataUri(
      progress.currentTier.artifactVariant
    );

    const shortAddr = `${progress.address.slice(0, 8)}...${progress.address.slice(-6)}`;
    const shortProof = `${progress.proofHash.slice(0, 18)}...${progress.proofHash.slice(-10)}`;
    const { tydro, merkl, diversity } = progress.activityReport;

    return new ImageResponse(
      (
        <div
          style={{
            width: "1200px",
            height: "630px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            position: "relative",
            backgroundColor: "#0e0e12",
            backgroundImage:
              "radial-gradient(circle at 50% 42%, rgba(154, 122, 230, 0.36) 0%, rgba(124, 92, 214, 0.22) 44%, rgba(14, 14, 18, 0.98) 84%)",
            color: "#FFFFFF",
            padding: "40px 52px",
            fontFamily: "sans-serif",
            overflow: "hidden",
          }}
        >
          {/* Top optical prism edge glow */}
          <div
            style={{
              position: "absolute",
              top: "-42px",
              left: "-40px",
              right: "-40px",
              height: "110px",
              display: "flex",
              backgroundImage:
                "linear-gradient(90deg, rgba(59,130,246,0.65) 0%, rgba(61,245,123,0.52) 35%, rgba(255,107,74,0.52) 70%, rgba(196,176,248,0.56) 100%)",
              filter: "blur(46px)",
            }}
          />

          {/* Bottom optical prism edge glow */}
          <div
            style={{
              position: "absolute",
              bottom: "-46px",
              left: "-40px",
              right: "-40px",
              height: "112px",
              display: "flex",
              backgroundImage:
                "linear-gradient(90deg, rgba(196,176,248,0.52) 0%, rgba(255,107,74,0.54) 32%, rgba(61,245,123,0.52) 68%, rgba(59,130,246,0.62) 100%)",
              filter: "blur(48px)",
            }}
          />

          {/* Top Bar */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              width: "100%",
              zIndex: 2,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              {logoDataUri && (
                <div
                  style={{
                    width: "44px",
                    height: "44px",
                    borderRadius: "12px",
                    overflow: "hidden",
                    display: "flex",
                    border: "1px solid rgba(203,184,249,0.4)",
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={logoDataUri}
                    alt="INKMAXXING"
                    width={44}
                    height={44}
                    style={{ objectFit: "cover" }}
                  />
                </div>
              )}
              <span
                style={{
                  fontSize: "28px",
                  fontWeight: 800,
                  letterSpacing: "-0.5px",
                  color: "#FFFFFF",
                }}
              >
                INKMAXXING
              </span>
              <span
                style={{
                  fontSize: "13px",
                  fontFamily: "monospace",
                  color: "#CBB8F9",
                  backgroundColor: "rgba(164,134,238,0.16)",
                  border: "1px solid rgba(164,134,238,0.32)",
                  borderRadius: "999px",
                  padding: "6px 14px",
                }}
              >
                INK MAINNET 57073 · 0% FEE
              </span>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                fontSize: "15px",
                fontFamily: "monospace",
                color: "#CBB8F9",
                backgroundColor: "rgba(19,18,26,0.78)",
                border: "1px solid rgba(164,134,238,0.36)",
                borderRadius: "999px",
                padding: "8px 18px",
              }}
            >
              <span>BLOCK #{progress.blockNumber.toLocaleString()}</span>
            </div>
          </div>

          {/* Center 3-Column Layout: Tier Badge | Studio Artifact | Activity Telemetry */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "24px",
              width: "100%",
              zIndex: 2,
            }}
          >
            {/* Left: Maxxing Tier */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "12px",
                width: "410px",
              }}
            >
              <span
                style={{
                  fontSize: "14px",
                  fontFamily: "monospace",
                  letterSpacing: "2px",
                  color: "#CBB8F9",
                }}
              >
                MAXXING TIER · LEVEL {progress.currentTier.level} OF 4
              </span>
              <span
                style={{
                  fontSize: "58px",
                  fontWeight: 800,
                  lineHeight: 1.04,
                  letterSpacing: "-1.5px",
                  color: "#FFFFFF",
                }}
              >
                {progress.currentTier.name}
              </span>

              {/* Stepped 5-Tier Ladder Bar */}
              <div style={{ display: "flex", gap: "8px", marginTop: "4px" }}>
                {[0, 1, 2, 3, 4].map((step) => {
                  const active = step <= progress.currentTier.level;
                  return (
                    <div
                      key={step}
                      style={{
                        height: "10px",
                        flex: 1,
                        borderRadius: "999px",
                        backgroundColor: active
                          ? step === 4
                            ? "#FFFFFF"
                            : "#A486EE"
                          : "rgba(255,255,255,0.14)",
                      }}
                    />
                  );
                })}
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "4px" }}>
                <span
                  style={{
                    fontSize: "15px",
                    fontWeight: 700,
                    fontFamily: "monospace",
                    color: "#0D0C12",
                    backgroundColor: "#FFFFFF",
                    borderRadius: "999px",
                    padding: "6px 16px",
                  }}
                >
                  TIER {progress.currentTier.level}
                </span>
                <span
                  style={{
                    fontSize: "15px",
                    fontFamily: "monospace",
                    color: "#CBB8F9",
                  }}
                >
                  {shortAddr}
                </span>
              </div>
            </div>

            {/* Center: Studio 3D Chrome Artifact */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                position: "relative",
                width: "280px",
                height: "280px",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  width: "240px",
                  height: "240px",
                  borderRadius: "999px",
                  display: "flex",
                  backgroundImage:
                    "radial-gradient(circle, rgba(203,184,249,0.48) 0%, rgba(164,134,238,0.34) 44%, rgba(124,92,214,0.2) 70%, transparent 80%)",
                  filter: "blur(28px)",
                }}
              />
              {artifactAsset.dataUri && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={artifactAsset.dataUri}
                  alt="INKMAXXING Tier Artifact"
                  width={artifactAsset.isFallback ? 210 : 270}
                  height={artifactAsset.isFallback ? 210 : 270}
                  style={{
                    objectFit: artifactAsset.isFallback ? "cover" : "contain",
                    borderRadius: artifactAsset.isFallback ? "36px" : "0px",
                    border: artifactAsset.isFallback
                      ? "2px solid rgba(196,176,248,0.42)"
                      : "none",
                    position: "relative",
                  }}
                />
              )}
            </div>

            {/* Right: 3 Live Activity Stats */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "12px",
                width: "360px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  backgroundColor: "rgba(19,18,26,0.82)",
                  border: "1px solid rgba(164,134,238,0.28)",
                  borderRadius: "18px",
                  padding: "16px 22px",
                }}
              >
                <span style={{ fontSize: "13px", fontFamily: "monospace", color: "#A8A3BA" }}>
                  TYDRO SUPPLIED
                </span>
                <span style={{ fontSize: "24px", fontWeight: 700, fontFamily: "monospace", color: "#FFFFFF" }}>
                  {formatUsdCompact(tydro.totalSuppliedUsd)}
                </span>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  backgroundColor: "rgba(19,18,26,0.82)",
                  border: "1px solid rgba(164,134,238,0.28)",
                  borderRadius: "18px",
                  padding: "16px 22px",
                }}
              >
                <span style={{ fontSize: "13px", fontFamily: "monospace", color: "#A8A3BA" }}>
                  TYDROINKPOINTS
                </span>
                <span style={{ fontSize: "24px", fontWeight: 700, fontFamily: "monospace", color: "#CBB8F9" }}>
                  {merkl.pointsDisplay}
                </span>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  backgroundColor: "rgba(19,18,26,0.82)",
                  border: "1px solid rgba(164,134,238,0.28)",
                  borderRadius: "18px",
                  padding: "16px 22px",
                }}
              >
                <span style={{ fontSize: "13px", fontFamily: "monospace", color: "#A8A3BA" }}>
                  INK ACTIVITY
                </span>
                <span
                  style={{
                    fontSize: "20px",
                    fontWeight: 700,
                    fontFamily: "monospace",
                    color: tydro.kbtcBoost.active ? "#6ee7b7" : "#FFFFFF",
                  }}
                >
                  {diversity.txCount.toLocaleString()} TXS
                  {tydro.kbtcBoost.active ? " · kBTC" : ""}
                </span>
              </div>
            </div>
          </div>

          {/* Footer: Proof Hash & Mandatory Disclaimer */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              borderTop: "1px solid rgba(164,134,238,0.22)",
              paddingTop: "16px",
              fontSize: "13px",
              fontFamily: "monospace",
              color: "#A8A3BA",
              zIndex: 2,
            }}
          >
            <span>PROOF: {shortProof}</span>
            <span>{progress.disclaimer}</span>
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (err) {
    const statusCode = err instanceof UpstreamError ? err.statusCode : 502;
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to render live INKMAXXING OG image",
      },
      { status: statusCode }
    );
  }
}
