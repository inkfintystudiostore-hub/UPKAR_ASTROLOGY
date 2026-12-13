import type { ChartCalculationResponse } from "../types/jyotish";
import { computeRemedies } from "./lifeInsights";

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 4
): number {
  const words = text.split(/\s+/);
  let line = "";
  let curY = y;
  let count = 0;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      line = w;
      curY += lineHeight;
      count += 1;
      if (count >= maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

export async function downloadCosmicShareCard(chart: ChartCalculationResponse): Promise<void> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Heritage Parchment & Deep Olive Gradient Background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#1c2214");
  bg.addColorStop(0.55, "#28301b");
  bg.addColorStop(1, "#161a10");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative gold border frame
  ctx.strokeStyle = "rgba(214, 173, 96, 0.55)";
  ctx.lineWidth = 3;
  ctx.strokeRect(44, 44, W - 88, H - 88);
  ctx.strokeStyle = "rgba(214, 173, 96, 0.25)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(58, 58, W - 116, H - 116);

  // Header Brand
  ctx.textAlign = "center";
  ctx.fillStyle = "#d6ad60";
  ctx.font = "700 26px Georgia, serif";
  ctx.fillText("UPKAR ASTROLOGY", W / 2, 130);

  ctx.fillStyle = "rgba(244, 238, 224, 0.72)";
  ctx.font = "500 20px system-ui, sans-serif";
  ctx.fillText("VEDIC JYOTISH · SINCE 1990 · BY TARUN SENGUPTA", W / 2, 166);

  // Divider
  ctx.strokeStyle = "rgba(214, 173, 96, 0.45)";
  ctx.beginPath();
  ctx.moveTo(220, 200);
  ctx.lineTo(W - 220, 200);
  ctx.stroke();

  // Person Name & Archetype
  ctx.fillStyle = "#faf6ee";
  ctx.font = "700 54px Georgia, serif";
  ctx.fillText(chart.birth_data.name, W / 2, 285);

  ctx.fillStyle = "#e6c37a";
  ctx.font = "italic 34px Georgia, serif";
  wrapText(ctx, chart.character.headline_archetype, W / 2, 345, W - 180, 44, 2);

  // Core Essence
  ctx.fillStyle = "rgba(245, 240, 228, 0.88)";
  ctx.font = "400 25px system-ui, sans-serif";
  const nextY = wrapText(ctx, chart.character.core_essence, W / 2, 445, W - 190, 36, 4);

  // Big Three Cards
  const moon = chart.planets[1];
  const sun = chart.planets[0];
  const remedies = computeRemedies(chart);
  const cards = [
    ["RISING (LAGNA)", `${chart.lagna.rashi_name}`, `${chart.lagna.dms}`],
    ["MOON (JANMA RASHI)", `${moon.rashi_name}`, `${moon.nakshatra_name} · Pada ${moon.pada}`],
    ["SUN (ATMA)", `${sun.rashi_name}`, `${sun.dignity}`],
    ["ACTIVE DASHA", `${chart.active_dasha_chain.mahadasha} / ${chart.active_dasha_chain.antardasha}`, `Pratyantara: ${chart.active_dasha_chain.pratyantardasha}`],
    ["ISHTA DEVATA", remedies.ishta_devata, remedies.gemstones[0] ? `Life Stone: ${remedies.gemstones[0].gem}` : "Vedic Guidance"],
    ["NATURE", `${chart.character.gana} Gana`, `${chart.character.nadi} Nadi · ${chart.character.yoni} Yoni`],
  ];

  const startY = Math.max(nextY + 34, 610);
  const colW = 450;
  const rowH = 148;
  cards.forEach(([label, val, sub], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 80 + col * (colW + 20);
    const y = startY + row * (rowH + 18);

    ctx.fillStyle = "rgba(255, 252, 244, 0.06)";
    ctx.fillRect(x, y, colW, rowH);
    ctx.strokeStyle = "rgba(214, 173, 96, 0.32)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, colW, rowH);

    ctx.textAlign = "left";
    ctx.fillStyle = "#d6ad60";
    ctx.font = "700 17px system-ui, sans-serif";
    ctx.fillText(label, x + 22, y + 36);

    ctx.fillStyle = "#faf6ee";
    ctx.font = "700 26px Georgia, serif";
    ctx.fillText(val.slice(0, 26), x + 22, y + 78);

    ctx.fillStyle = "rgba(244, 238, 224, 0.72)";
    ctx.font = "400 19px system-ui, sans-serif";
    ctx.fillText(sub.slice(0, 38), x + 22, y + 114);
  });

  // Footer
  ctx.textAlign = "center";
  ctx.fillStyle = "#d6ad60";
  ctx.font = "600 22px system-ui, sans-serif";
  ctx.fillText("upkar-jyotish-suite.vercel.app  ·  WhatsApp +91 70019 14791", W / 2, H - 90);

  const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) return;

  const fileName = `upkar-cosmic-card-${chart.birth_data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}
