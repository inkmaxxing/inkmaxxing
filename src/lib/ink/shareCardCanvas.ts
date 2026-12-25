import type { WalletProgressResult } from "./types";

function truncateMiddle(value: string, head = 8, tail = 6): string {
  if (value.length <= head + tail + 3) return value;
  return `${value.slice(0, head)}...${value.slice(-tail)}`;
}

function formatUsdCompact(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(2)}K`;
  return `$${value.toFixed(2)}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function exportTierCardPng(
  progress: WalletProgressResult
): Promise<void> {
  if (typeof document === "undefined") return;
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const [studioImg, logoImg] = await Promise.all([
    loadImage(`/artifacts/${progress.currentTier.artifactVariant}.png`),
    loadImage("/logo.png"),
  ]);

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // 1. Matte obsidian base
  ctx.fillStyle = "#0e0e12";
  ctx.fillRect(0, 0, W, H);

  // 2. Lifted pastel-violet radial wash over obsidian
  const radial = ctx.createRadialGradient(
    W * 0.5,
    H * 0.34,
    40,
    W * 0.5,
    H * 0.38,
    780
  );
  radial.addColorStop(0, "rgba(154, 122, 230, 0.42)");
  radial.addColorStop(0.5, "rgba(124, 92, 214, 0.24)");
  radial.addColorStop(1, "rgba(14, 14, 18, 0.98)");
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, W, H);

  const drawGlow = (cx: number, cy: number, radius: number, color: string) => {
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    grad.addColorStop(0, color);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  };

  drawGlow(210, 40, 360, "rgba(59, 130, 246, 0.42)");
  drawGlow(520, 20, 340, "rgba(61, 245, 123, 0.32)");
  drawGlow(840, 50, 360, "rgba(196, 176, 248, 0.36)");
  drawGlow(180, H - 30, 380, "rgba(59, 130, 246, 0.38)");
  drawGlow(520, H - 20, 360, "rgba(61, 245, 123, 0.3)");
  drawGlow(860, H - 40, 380, "rgba(154, 122, 230, 0.36)");

  // 3. Subtle film grain pass
  ctx.save();
  ctx.globalAlpha = 0.045;
  for (let i = 0; i < 6000; i++) {
    const gx = Math.random() * W;
    const gy = Math.random() * H;
    ctx.fillStyle = i % 2 === 0 ? "#ffffff" : "#000000";
    ctx.fillRect(gx, gy, 2, 2);
  }
  ctx.restore();

  // 4. Header: Logo + INKMAXXING + live block
  if (logoImg && logoImg.naturalWidth > 0) {
    ctx.save();
    drawRoundedRect(ctx, 76, 70, 58, 58, 16);
    ctx.clip();
    ctx.drawImage(logoImg, 76, 70, 58, 58);
    ctx.restore();
    ctx.strokeStyle = "rgba(203,184,249,0.45)";
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 76, 70, 58, 58, 16);
    ctx.stroke();
  }

  ctx.fillStyle = "#FFFFFF";
  ctx.font = '800 34px "Rubik", sans-serif';
  ctx.textAlign = "left";
  ctx.fillText("INKMAXXING", 150, 108);

  ctx.fillStyle = "#CBB8F9";
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText("INK MAINNET 57073 · NON-CUSTODIAL · 0% FEE", 150, 132);

  ctx.textAlign = "right";
  ctx.fillStyle = "#CBB8F9";
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText(`BLOCK #${progress.blockNumber.toLocaleString()}`, W - 76, 112);

  ctx.strokeStyle = "rgba(164,134,238,0.24)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(76, 158);
  ctx.lineTo(W - 76, 158);
  ctx.stroke();

  // 5. Studio 3D Chrome Artifact centerpiece
  const artSize = 420;
  const artX = (W - artSize) / 2;
  const artY = 180;

  drawGlow(W / 2, artY + artSize / 2, 280, "rgba(203, 184, 249, 0.36)");
  drawGlow(W / 2, artY + artSize / 2 + 20, 220, "rgba(124, 92, 214, 0.3)");

  if (studioImg && studioImg.naturalWidth > 0) {
    ctx.save();
    ctx.shadowColor = "rgba(124, 92, 214, 0.55)";
    ctx.shadowBlur = 46;
    ctx.shadowOffsetY = 18;
    ctx.drawImage(studioImg, artX, artY, artSize, artSize);
    ctx.restore();
  } else if (logoImg && logoImg.naturalWidth > 0) {
    const fallbackSize = 320;
    const fx = (W - fallbackSize) / 2;
    const fy = artY + (artSize - fallbackSize) / 2;
    ctx.save();
    ctx.shadowColor = "rgba(154, 122, 230, 0.55)";
    ctx.shadowBlur = 48;
    ctx.shadowOffsetY = 16;
    drawRoundedRect(ctx, fx, fy, fallbackSize, fallbackSize, 56);
    ctx.clip();
    ctx.drawImage(logoImg, fx, fy, fallbackSize, fallbackSize);
    ctx.restore();
    ctx.strokeStyle = "rgba(196, 176, 248, 0.42)";
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, fx, fy, fallbackSize, fallbackSize, 56);
    ctx.stroke();
  }

  // 6. Tier Badge + Headline + 5-Step Progression Bar
  ctx.textAlign = "center";
  ctx.fillStyle = "#CBB8F9";
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText(
    `MAXXING TIER · LEVEL ${progress.currentTier.level} OF 4`,
    W / 2,
    652
  );

  ctx.fillStyle = "#FFFFFF";
  ctx.font = '800 88px "Rubik", sans-serif';
  ctx.fillText(progress.currentTier.name.toUpperCase(), W / 2, 744);

  // Tier pill
  const tierPill = `TIER ${progress.currentTier.level} — ${progress.currentTier.name.toUpperCase()}`;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  const badgeW = Math.max(380, ctx.measureText(tierPill).width + 64);
  drawRoundedRect(ctx, (W - badgeW) / 2, 772, badgeW, 52, 26);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.fillStyle = "#0D0C12";
  ctx.fillText(tierPill, W / 2, 806);

  // 5-Step Progression Ladder Bar
  const barY = 852;
  const barGap = 14;
  const totalBarW = W - 260;
  const segW = (totalBarW - barGap * 4) / 5;
  for (let step = 0; step < 5; step++) {
    const sx = 130 + step * (segW + barGap);
    const active = step <= progress.currentTier.level;
    drawRoundedRect(ctx, sx, barY, segW, 12, 6);
    ctx.fillStyle = active
      ? step === 4
        ? "#FFFFFF"
        : "#A486EE"
      : "rgba(255,255,255,0.14)";
    ctx.fill();
  }

  // 7. 3-Column Live Activity Strip
  const { tydro, merkl, diversity } = progress.activityReport;
  const boxY = 900;
  const boxH = 152;
  const gap = 22;
  const boxW = (W - 152 - gap * 2) / 3;
  const metrics = [
    {
      label: "TYDRO SUPPLIED",
      value: formatUsdCompact(tydro.totalSuppliedUsd),
      sub: `HF ${tydro.healthFactorDisplay}`,
    },
    {
      label: "TYDROINKPOINTS",
      value: merkl.pointsDisplay,
      sub: tydro.kbtcBoost.active ? "kBTC +25% ACTIVE" : "kBTC +25% OFF",
    },
    {
      label: "INK ACTIVITY",
      value: `${diversity.txCount.toLocaleString()} TXS`,
      sub: `${diversity.nativeEth.toFixed(4)} ETH`,
    },
  ];

  metrics.forEach((metric, idx) => {
    const bx = 76 + idx * (boxW + gap);
    drawRoundedRect(ctx, bx, boxY, boxW, boxH, 22);
    ctx.fillStyle = "rgba(19, 18, 26, 0.84)";
    ctx.fill();
    ctx.strokeStyle = "rgba(164, 134, 238, 0.28)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#A8A3BA";
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText(metric.label, bx + 24, boxY + 42);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = '700 32px "Rubik", sans-serif';
    ctx.fillText(metric.value, bx + 24, boxY + 92);

    ctx.fillStyle =
      idx === 1 && tydro.kbtcBoost.active ? "#6ee7b7" : "#CBB8F9";
    ctx.font = '500 17px "JetBrains Mono", monospace';
    ctx.fillText(metric.sub, bx + 24, boxY + 126);
  });

  // 8. Wallet + Proof Hash + Mandatory Disclaimer Footer
  drawRoundedRect(ctx, 76, 1084, W - 152, 132, 20);
  ctx.fillStyle = "rgba(19, 18, 26, 0.88)";
  ctx.fill();
  ctx.strokeStyle = "rgba(164, 134, 238, 0.22)";
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#A8A3BA";
  ctx.font = '500 17px "JetBrains Mono", monospace';
  ctx.fillText(`WALLET: ${progress.address}`, 104, 1130);
  ctx.fillText(
    `PROOF:  ${truncateMiddle(progress.proofHash, 22, 14)}`,
    104,
    1166
  );
  ctx.fillStyle = "#CBB8F9";
  ctx.fillText(
    `EXPLORER: explorer.inkonchain.com/address/${truncateMiddle(progress.address, 8, 6)}`,
    104,
    1198
  );

  ctx.textAlign = "center";
  ctx.fillStyle = "#A8A3BA";
  ctx.font = '500 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(progress.disclaimer, W / 2, 1272);

  const dataUrl = canvas.toDataURL("image/png");
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = `inkmaxxing-tier${progress.currentTier.level}-${progress.address.slice(2, 8).toLowerCase()}-b${progress.blockNumber}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
