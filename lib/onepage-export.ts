import {
  getDiseaseGroupColor,
  getHospitalColor,
  getIcd10Color,
} from "@/lib/surveillance-config";

export interface OnePageTop5Item {
  name: string;
  count: number;
}

export interface OnePageHospitalItem {
  hospcode: string;
  name: string;
  district: string;
  provname: string;
  totalCases: number;
}

export interface OnePageIcd10Item {
  order: number;
  icd10Label: string;
  name: string;
  category: string;
  totalCases: number;
}

export interface OnePageExportPayload {
  title: string;
  subtitle: string;
  generatedAt: string;
  filterSummary: string;
  trendsViewLabel: string;
  totalTargetHospitals: number;
  metrics: {
    totalCases: number;
    hospitalCount: number;
    topProvince: string;
    topGroup: string;
  };
  top5: {
    topProvinces: OnePageTop5Item[];
    topHospitals: OnePageTop5Item[];
    topGroups: OnePageTop5Item[];
  };
  hospitals: OnePageHospitalItem[];
  icd10Items: OnePageIcd10Item[];
}

function getChartCanvas(chartId: string): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  return document.querySelector<HTMLCanvasElement>(
    `[data-chart-id="${chartId}"] canvas`
  );
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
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

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

function drawContainedCanvas(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement | null,
  x: number,
  y: number,
  w: number,
  h: number
) {
  if (!source || source.width === 0 || source.height === 0) {
    ctx.fillStyle = "#94a3b8";
    ctx.font = "400 13px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("ไม่มีข้อมูลกราฟ", x + w / 2, y + h / 2);
    ctx.textAlign = "left";
    return;
  }
  const scale = Math.min(w / source.width, h / source.height);
  const drawW = source.width * scale;
  const drawH = source.height * scale;
  const dx = x + (w - drawW) / 2;
  const dy = y + (h - drawH) / 2;
  ctx.drawImage(source, dx, dy, drawW, drawH);
}

/**
 * Renders a 1-page A4 portrait report (1240 × 1754 px @ 150 DPI) and downloads
 * it as a PNG or JPEG image.
 */
export function exportOnePageImage(
  payload: OnePageExportPayload,
  format: "png" | "jpeg"
): void {
  // A4 portrait @ 150 DPI
  const W = 1240;
  const H = 1754;
  const M = 40;
  const innerW = W - M * 2;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const fontFamily =
    '"Segoe UI", "Noto Sans Thai", "Tahoma", system-ui, sans-serif';

  // Background
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, W, H);

  // 1. Header Banner (blue gradient)
  const headerH = 90;
  const grad = ctx.createLinearGradient(M, M, W - M, M + headerH);
  grad.addColorStop(0, "#1e40af");
  grad.addColorStop(1, "#2563eb");
  drawRoundedRect(ctx, M, M, innerW, headerH, 14);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = `700 23px ${fontFamily}`;
  ctx.textBaseline = "top";
  ctx.fillText(payload.title, M + 24, M + 15);

  ctx.fillStyle = "#dbeafe";
  ctx.font = `400 13.5px ${fontFamily}`;
  ctx.fillText(payload.subtitle, M + 24, M + 45);

  ctx.fillStyle = "#bfdbfe";
  ctx.font = `400 12px ${fontFamily}`;
  ctx.fillText(
    fitText(ctx, `ตัวกรอง: ${payload.filterSummary}`, innerW - 260),
    M + 24,
    M + 66
  );

  ctx.textAlign = "right";
  ctx.fillStyle = "#e0f2fe";
  ctx.font = `500 12px ${fontFamily}`;
  ctx.fillText(`ออกรายงาน: ${payload.generatedAt}`, W - M - 22, M + 18);
  ctx.fillText("One-Page A4 Summary", W - M - 22, M + 38);
  ctx.textAlign = "left";

  // 2. KPI Row (4 cards)
  let y = M + headerH + 12;
  const kpiGap = 14;
  const kpiW = (innerW - kpiGap * 3) / 4;
  const kpiH = 74;
  const kpis = [
    {
      label: "ผู้ป่วยสะสมทั้งหมด",
      value: payload.metrics.totalCases.toLocaleString(),
      sub: "ราย (ตามตัวกรอง)",
      accent: "#0284c7",
    },
    {
      label: "จำนวน รพ. ที่รายงาน",
      value: `${payload.metrics.hospitalCount} / ${payload.totalTargetHospitals}`,
      sub: "สถานพยาบาลเฝ้าระวัง",
      accent: "#059669",
    },
    {
      label: "จังหวัดที่พบสูงสุด",
      value: payload.metrics.topProvince,
      sub: "พื้นที่เฝ้าระวัง",
      accent: "#7c3aed",
    },
    {
      label: "กลุ่มอาการที่พบสูงสุด",
      value: payload.metrics.topGroup,
      sub: "ตามรหัส ICD-10",
      accent: "#d97706",
    },
  ];

  kpis.forEach((k, idx) => {
    const x = M + idx * (kpiW + kpiGap);
    drawRoundedRect(ctx, x, y, kpiW, kpiH, 10);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Top accent bar
    drawRoundedRect(ctx, x, y, kpiW, 4, 2);
    ctx.fillStyle = k.accent;
    ctx.fill();

    ctx.fillStyle = "#64748b";
    ctx.font = `500 12px ${fontFamily}`;
    ctx.fillText(k.label, x + 14, y + 14);

    ctx.fillStyle = "#0f172a";
    ctx.font = `700 ${k.value.length > 14 ? 15 : 22}px ${fontFamily}`;
    ctx.fillText(fitText(ctx, k.value, kpiW - 28), x + 14, y + 34);

    ctx.fillStyle = "#94a3b8";
    ctx.font = `400 11px ${fontFamily}`;
    ctx.fillText(k.sub, x + 14, y + 56);
  });

  // 3. Overall Trends Chart
  y += kpiH + 12;
  const overallH = 248;
  drawRoundedRect(ctx, M, y, innerW, overallH, 12);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#e2e8f0";
  ctx.stroke();

  ctx.fillStyle = "#0f172a";
  ctx.font = `600 14.5px ${fontFamily}`;
  ctx.fillText(
    `แนวโน้มผู้ป่วยรวมตามช่วงเวลา (${payload.trendsViewLabel})`,
    M + 16,
    y + 12
  );
  drawContainedCanvas(
    ctx,
    getChartCanvas("overall"),
    M + 14,
    y + 34,
    innerW - 28,
    overallH - 42
  );

  // 4. Two Breakdown Charts side-by-side
  y += overallH + 12;
  const splitGap = 14;
  const halfW = (innerW - splitGap) / 2;
  const splitH = 252;

  const splitCharts = [
    {
      title: "แนวโน้มผู้ป่วยรายสัปดาห์ แยกรายโรงพยาบาล",
      id: "hospital",
      x: M,
    },
    {
      title: "แนวโน้มผู้ป่วยรายสัปดาห์ แยกรายกลุ่มโรค",
      id: "group",
      x: M + halfW + splitGap,
    },
  ];

  for (const sc of splitCharts) {
    drawRoundedRect(ctx, sc.x, y, halfW, splitH, 12);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "#e2e8f0";
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.font = `600 13.5px ${fontFamily}`;
    ctx.fillText(sc.title, sc.x + 14, y + 12);

    drawContainedCanvas(
      ctx,
      getChartCanvas(sc.id),
      sc.x + 10,
      y + 34,
      halfW - 20,
      splitH - 42
    );
  }

  // 5. Top 5 Rankings (3 cards side-by-side)
  y += splitH + 12;
  const top5Gap = 14;
  const thirdW = (innerW - top5Gap * 2) / 3;
  const top5H = 180;
  const hospNameToCode = new Map(
    payload.hospitals.map((h) => [h.name, h.hospcode])
  );

  const top5Cards: {
    title: string;
    items: OnePageTop5Item[];
    getColor?: (name: string) => string | undefined;
  }[] = [
    {
      title: "จังหวัดที่พบผู้ป่วยสูงสุด",
      items: payload.top5.topProvinces.slice(0, 5),
    },
    {
      title: "โรงพยาบาลที่พบผู้ป่วยสูงสุด",
      items: payload.top5.topHospitals.slice(0, 5),
      getColor: (name) => {
        const code = hospNameToCode.get(name);
        return code ? getHospitalColor(code) : undefined;
      },
    },
    {
      title: "กลุ่มอาการที่พบสูงสุด",
      items: payload.top5.topGroups.slice(0, 5),
      getColor: (name) => getDiseaseGroupColor(name),
    },
  ];

  top5Cards.forEach((card, idx) => {
    const cx = M + idx * (thirdW + top5Gap);
    drawRoundedRect(ctx, cx, y, thirdW, top5H, 12);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "#e2e8f0";
    ctx.stroke();

    ctx.fillStyle = "#1e3a8a";
    ctx.font = `700 13.5px ${fontFamily}`;
    ctx.fillText(card.title, cx + 14, y + 12);

    ctx.strokeStyle = "#f1f5f9";
    ctx.beginPath();
    ctx.moveTo(cx + 12, y + 34);
    ctx.lineTo(cx + thirdW - 12, y + 34);
    ctx.stroke();

    if (card.items.length === 0) {
      ctx.fillStyle = "#94a3b8";
      ctx.font = `400 12px ${fontFamily}`;
      ctx.fillText("ไม่มีข้อมูล", cx + 14, y + 48);
    } else {
      card.items.forEach((item, rIdx) => {
        const iy = y + 42 + rIdx * 26;
        const dotColor = card.getColor?.(item.name);
        let textX = cx + 14;
        if (dotColor) {
          ctx.beginPath();
          ctx.arc(cx + 20, iy + 9, 4, 0, Math.PI * 2);
          ctx.fillStyle = dotColor;
          ctx.fill();
          textX = cx + 30;
        }
        ctx.fillStyle = "#1e293b";
        ctx.font = `500 12px ${fontFamily}`;
        ctx.fillText(
          fitText(ctx, item.name, thirdW - (textX - cx) - 82),
          textX,
          iy + 2
        );

        // Count pill
        const countText = item.count.toLocaleString();
        ctx.font = `700 11.5px ${fontFamily}`;
        const pillW = Math.max(44, ctx.measureText(countText).width + 14);
        const pillX = cx + thirdW - 14 - pillW;
        drawRoundedRect(ctx, pillX, iy, pillW, 19, 9);
        ctx.fillStyle = "#f1f5f9";
        ctx.fill();

        ctx.textAlign = "center";
        ctx.fillStyle = "#0f172a";
        ctx.fillText(countText, pillX + pillW / 2, iy + 3);
        ctx.textAlign = "left";
      });
    }
  });

  // 6. Two Compact Summary Tables (Hospitals + Top ICD-10)
  y += top5H + 12;
  const tableH = H - y - 42;

  // Left: Hospitals Table
  drawRoundedRect(ctx, M, y, halfW, tableH, 12);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#e2e8f0";
  ctx.stroke();

  ctx.fillStyle = "#1e3a8a";
  ctx.font = `700 14px ${fontFamily}`;
  ctx.fillText(
    `สรุปสถานพยาบาลเฝ้าระวัง (${payload.hospitals.length} แห่ง)`,
    M + 16,
    y + 14
  );

  let rowY = y + 40;
  ctx.fillStyle = "#f1f5f9";
  ctx.fillRect(M + 12, rowY, halfW - 24, 26);
  ctx.fillStyle = "#475569";
  ctx.font = `600 12px ${fontFamily}`;
  ctx.fillText("โรงพยาบาล", M + 20, rowY + 7);
  ctx.fillText("จังหวัด", M + halfW - 185, rowY + 7);
  ctx.textAlign = "right";
  ctx.fillText("ผู้ป่วย", M + halfW - 20, rowY + 7);
  ctx.textAlign = "left";
  rowY += 28;

  const maxHospRows = Math.min(payload.hospitals.length, 15);
  const hospRowH = Math.min(34, Math.floor((tableH - 76) / Math.max(maxHospRows, 1)));
  for (let i = 0; i < maxHospRows; i++) {
    const h = payload.hospitals[i];
    if (i % 2 === 1) {
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(M + 12, rowY, halfW - 24, hospRowH);
    }
    // Color dot
    ctx.beginPath();
    ctx.arc(M + 26, rowY + hospRowH / 2, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = getHospitalColor(h.hospcode);
    ctx.fill();

    ctx.fillStyle = "#0f172a";
    ctx.font = `500 12px ${fontFamily}`;
    ctx.textBaseline = "middle";
    ctx.fillText(
      fitText(ctx, `${h.name} (${h.hospcode})`, halfW - 225),
      M + 38,
      rowY + hospRowH / 2
    );
    ctx.fillStyle = "#64748b";
    ctx.font = `400 11.5px ${fontFamily}`;
    ctx.fillText(h.provname, M + halfW - 185, rowY + hospRowH / 2);

    ctx.textAlign = "right";
    ctx.fillStyle = "#0f172a";
    ctx.font = `700 12px ${fontFamily}`;
    ctx.fillText(
      h.totalCases.toLocaleString(),
      M + halfW - 20,
      rowY + hospRowH / 2
    );
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    rowY += hospRowH;
  }

  // Right: Top ICD-10 Table
  const rx = M + halfW + splitGap;
  drawRoundedRect(ctx, rx, y, halfW, tableH, 12);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#e2e8f0";
  ctx.stroke();

  const topIcd = [...payload.icd10Items]
    .filter((i) => i.totalCases > 0)
    .sort((a, b) => b.totalCases - a.totalCases)
    .slice(0, 12);

  ctx.fillStyle = "#1e3a8a";
  ctx.font = `700 14px ${fontFamily}`;
  ctx.fillText(
    `สรุปรหัส ICD-10 ที่พบสูงสุด (${topIcd.length} รายการ)`,
    rx + 16,
    y + 14
  );

  rowY = y + 40;
  ctx.fillStyle = "#f1f5f9";
  ctx.fillRect(rx + 12, rowY, halfW - 24, 26);
  ctx.fillStyle = "#475569";
  ctx.font = `600 12px ${fontFamily}`;
  ctx.fillText("รหัส", rx + 20, rowY + 7);
  ctx.fillText("คำอธิบาย ICD-10 (อาการ/โรค)", rx + 96, rowY + 7);
  ctx.textAlign = "right";
  ctx.fillText("ผู้ป่วย", rx + halfW - 20, rowY + 7);
  ctx.textAlign = "left";
  rowY += 28;

  const icdRowH = Math.min(34, Math.floor((tableH - 76) / Math.max(topIcd.length, 1)));
  for (let i = 0; i < topIcd.length; i++) {
    const item = topIcd[i];
    if (i % 2 === 1) {
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(rx + 12, rowY, halfW - 24, icdRowH);
    }

    ctx.beginPath();
    ctx.arc(rx + 25, rowY + icdRowH / 2, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = getIcd10Color(item.icd10Label, item.category);
    ctx.fill();

    ctx.textBaseline = "middle";
    ctx.fillStyle = "#0f172a";
    ctx.font = `700 11.5px monospace`;
    ctx.fillText(item.icd10Label, rx + 35, rowY + icdRowH / 2);

    ctx.fillStyle = "#334155";
    ctx.font = `400 11.5px ${fontFamily}`;
    ctx.fillText(
      fitText(ctx, item.name, halfW - 180),
      rx + 96,
      rowY + icdRowH / 2
    );

    ctx.textAlign = "right";
    ctx.fillStyle = "#0f172a";
    ctx.font = `700 12px ${fontFamily}`;
    ctx.fillText(
      item.totalCases.toLocaleString(),
      rx + halfW - 20,
      rowY + icdRowH / 2
    );
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    rowY += icdRowH;
  }

  // 6. Footer
  ctx.fillStyle = "#64748b";
  ctx.font = `400 11px ${fontFamily}`;
  ctx.fillText(
    "ระบบเฝ้าระวังการเจ็บป่วยที่อาจเกี่ยวข้องกับการสัมผัสสารหนู เขตสุขภาพที่ 1",
    M,
    H - 28
  );
  ctx.textAlign = "right";
  ctx.fillText("@Editby copycoconut", W - M, H - 28);
  ctx.textAlign = "left";

  // Trigger download
  const mime = format === "jpeg" ? "image/jpeg" : "image/png";
  const ext = format === "jpeg" ? "jpg" : "png";
  const dateStamp = new Date().toISOString().split("T")[0];
  const link = document.createElement("a");
  link.href = canvas.toDataURL(mime, 0.95);
  link.download = `maekok-onepage-a4_${dateStamp}.${ext}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Generates a crisp 1-page A4 print-to-PDF layout in a hidden iframe and
 * invokes the browser print/Save-as-PDF dialog.
 */
export function exportOnePagePdf(payload: OnePageExportPayload): void {
  const overallCanvas = getChartCanvas("overall");
  const hospitalCanvas = getChartCanvas("hospital");
  const groupCanvas = getChartCanvas("group");

  const hasOverall = Boolean(overallCanvas && overallCanvas.width > 0 && overallCanvas.height > 0);
  const hasHospital = Boolean(hospitalCanvas && hospitalCanvas.width > 0 && hospitalCanvas.height > 0);
  const hasGroup = Boolean(groupCanvas && groupCanvas.width > 0 && groupCanvas.height > 0);

  const topIcd = [...payload.icd10Items]
    .filter((i) => i.totalCases > 0)
    .sort((a, b) => b.totalCases - a.totalCases)
    .slice(0, 12);

  const hospNameToCode = new Map(
    payload.hospitals.map((h) => [h.name, h.hospcode])
  );

  const renderTop5Html = (
    items: OnePageTop5Item[],
    getColor?: (name: string) => string | undefined
  ) =>
    items.length > 0
      ? items
          .slice(0, 5)
          .map((item) => {
            const c = getColor?.(item.name);
            return `<li class="top5-item"><span class="top5-name">${
              c ? `<span class="dot" style="background:${c}"></span>` : ""
            }${escapeHtml(item.name)}</span><span class="pill">${item.count.toLocaleString()}</span></li>`;
          })
          .join("")
      : `<li class="muted">ไม่มีข้อมูล</li>`;

  const topProvHtml = renderTop5Html(payload.top5.topProvinces);
  const topHospHtml = renderTop5Html(payload.top5.topHospitals, (name) => {
    const code = hospNameToCode.get(name);
    return code ? getHospitalColor(code) : undefined;
  });
  const topGroupHtml = renderTop5Html(payload.top5.topGroups, (name) =>
    getDiseaseGroupColor(name)
  );

  const hospitalRowsHtml = payload.hospitals
    .map(
      (h) => `
      <tr>
        <td><span class="dot" style="background:${getHospitalColor(h.hospcode)}"></span>${escapeHtml(h.name)} <span class="muted">(${escapeHtml(h.hospcode)})</span></td>
        <td class="muted">${escapeHtml(h.provname)}</td>
        <td class="num">${h.totalCases.toLocaleString()}</td>
      </tr>`
    )
    .join("");

  const icdRowsHtml = topIcd
    .map(
      (item) => `
      <tr>
        <td class="code"><span class="dot" style="background:${getIcd10Color(item.icd10Label, item.category)}"></span>${escapeHtml(item.icd10Label)}</td>
        <td>${escapeHtml(item.name)}</td>
        <td class="num">${item.totalCases.toLocaleString()}</td>
      </tr>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(payload.title)} - One Page A4</title>
  <style>
    @page { size: A4 portrait; margin: 8mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      margin: 0;
      font-family: "Segoe UI", "Noto Sans Thai", Tahoma, sans-serif;
      color: #0f172a;
      background: #ffffff;
      font-size: 10px;
      line-height: 1.35;
    }
    .page {
      width: 194mm;
      max-height: 281mm;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 3.2mm;
      overflow: hidden;
    }
    .header {
      background: linear-gradient(90deg, #1e40af, #2563eb);
      color: #fff;
      padding: 3.5mm 4.5mm;
      border-radius: 3mm;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 4mm;
    }
    .header h1 { margin: 0; font-size: 13.5px; font-weight: 700; }
    .header .sub { margin: 1mm 0 0; font-size: 9.5px; color: #dbeafe; }
    .header .filter { margin: 1mm 0 0; font-size: 8.5px; color: #bfdbfe; }
    .header .meta { text-align: right; font-size: 8.5px; color: #e0f2fe; white-space: nowrap; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2.5mm; }
    .kpi {
      border: 1px solid #e2e8f0;
      border-top: 2.5px solid #0284c7;
      border-radius: 2mm;
      padding: 2.2mm 3mm;
      background: #fff;
    }
    .kpi:nth-child(2) { border-top-color: #059669; }
    .kpi:nth-child(3) { border-top-color: #7c3aed; }
    .kpi:nth-child(4) { border-top-color: #d97706; }
    .kpi .label { font-size: 8.5px; color: #64748b; }
    .kpi .val { font-size: 13px; font-weight: 700; color: #0f172a; margin-top: 0.6mm; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .card {
      border: 1px solid #e2e8f0;
      border-radius: 2.5mm;
      padding: 2.5mm 3mm;
      background: #fff;
    }
    .card h2 { margin: 0 0 1.8mm; font-size: 10px; font-weight: 700; color: #1e3a8a; }
    .chart-lg canvas { width: 100%; height: 39mm; object-fit: contain; display: block; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 2.5mm; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 2.5mm; }
    .chart-sm canvas { width: 100%; height: 40mm; object-fit: contain; display: block; }
    .top5-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 1.2mm; }
    .top5-item { display: flex; justify-content: space-between; align-items: center; gap: 2mm; font-size: 8.3px; }
    .top5-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #1e293b; }
    .pill { background: #f1f5f9; color: #0f172a; font-weight: 700; font-size: 8px; padding: 0.4mm 1.8mm; border-radius: 999px; font-variant-numeric: tabular-nums; flex-shrink: 0; }
    table { width: 100%; border-collapse: collapse; font-size: 8.5px; }
    th { text-align: left; background: #f1f5f9; color: #475569; padding: 1.2mm 1.5mm; font-weight: 600; border-bottom: 1px solid #e2e8f0; }
    td { padding: 1.1mm 1.5mm; border-bottom: 1px solid #f1f5f9; vertical-align: middle; }
    .num { text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .code { font-family: ui-monospace, monospace; font-weight: 700; white-space: nowrap; }
    .muted { color: #64748b; }
    .dot { display: inline-block; width: 6px; height: 6px; border-radius: 999px; margin-right: 4px; vertical-align: middle; }
    .footer { display: flex; justify-content: space-between; font-size: 8px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 1.5mm; margin-top: auto; }
  </style>
</head>
<body>
  <div class="page">
    <div class="header">
      <div>
        <h1>${escapeHtml(payload.title)}</h1>
        <div class="sub">${escapeHtml(payload.subtitle)}</div>
        <div class="filter">ตัวกรอง: ${escapeHtml(payload.filterSummary)}</div>
      </div>
      <div class="meta">
        <div>ออกรายงาน: ${escapeHtml(payload.generatedAt)}</div>
        <div>One-Page A4 Summary</div>
      </div>
    </div>

    <div class="kpis">
      <div class="kpi"><div class="label">ผู้ป่วยสะสมทั้งหมด</div><div class="val">${payload.metrics.totalCases.toLocaleString()}</div></div>
      <div class="kpi"><div class="label">จำนวน รพ. ที่รายงาน</div><div class="val">${payload.metrics.hospitalCount} / ${payload.totalTargetHospitals}</div></div>
      <div class="kpi"><div class="label">จังหวัดที่พบสูงสุด</div><div class="val">${escapeHtml(payload.metrics.topProvince)}</div></div>
      <div class="kpi"><div class="label">กลุ่มอาการที่พบสูงสุด</div><div class="val">${escapeHtml(payload.metrics.topGroup)}</div></div>
    </div>

    <div class="card chart-lg">
      <h2>แนวโน้มผู้ป่วยรวมตามช่วงเวลา (${escapeHtml(payload.trendsViewLabel)})</h2>
      ${hasOverall ? `<canvas id="pdf-chart-overall"></canvas>` : `<div class="muted">ไม่มีข้อมูลกราฟ</div>`}
    </div>

    <div class="grid-2">
      <div class="card chart-sm">
        <h2>แนวโน้มผู้ป่วยรายสัปดาห์ แยกรายโรงพยาบาล</h2>
        ${hasHospital ? `<canvas id="pdf-chart-hospital"></canvas>` : `<div class="muted">ไม่มีข้อมูลกราฟ</div>`}
      </div>
      <div class="card chart-sm">
        <h2>แนวโน้มผู้ป่วยรายสัปดาห์ แยกรายกลุ่มโรค</h2>
        ${hasGroup ? `<canvas id="pdf-chart-group"></canvas>` : `<div class="muted">ไม่มีข้อมูลกราฟ</div>`}
      </div>
    </div>

    <div class="grid-3">
      <div class="card">
        <h2>จังหวัดที่พบผู้ป่วยสูงสุด</h2>
        <ul class="top5-list">${topProvHtml}</ul>
      </div>
      <div class="card">
        <h2>โรงพยาบาลที่พบผู้ป่วยสูงสุด</h2>
        <ul class="top5-list">${topHospHtml}</ul>
      </div>
      <div class="card">
        <h2>กลุ่มอาการที่พบสูงสุด</h2>
        <ul class="top5-list">${topGroupHtml}</ul>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <h2>สรุปสถานพยาบาลเฝ้าระวัง (${payload.hospitals.length} แห่ง)</h2>
        <table>
          <thead><tr><th>โรงพยาบาล</th><th>จังหวัด</th><th class="num">ผู้ป่วย</th></tr></thead>
          <tbody>${hospitalRowsHtml}</tbody>
        </table>
      </div>
      <div class="card">
        <h2>สรุปรหัส ICD-10 ที่พบสูงสุด (${topIcd.length} รายการ)</h2>
        <table>
          <thead><tr><th>รหัส</th><th>คำอธิบาย ICD-10</th><th class="num">ผู้ป่วย</th></tr></thead>
          <tbody>${icdRowsHtml}</tbody>
        </table>
      </div>
    </div>

    <div class="footer">
      <span>ระบบเฝ้าระวังการเจ็บป่วยที่อาจเกี่ยวข้องกับการสัมผัสสารหนู เขตสุขภาพที่ 1</span>
      <span>@Editby copycoconut</span>
    </div>
  </div>
</body>
</html>`;

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();

  // Copy chart pixels directly onto <canvas> inside the print iframe so CSP
  // img-src policies (blocking data:/blob: URIs in production) never break charts.
  const copyToCanvas = (
    targetId: string,
    source: HTMLCanvasElement | null
  ) => {
    if (!source || source.width === 0 || source.height === 0) return;
    const dest = doc.getElementById(targetId) as HTMLCanvasElement | null;
    if (!dest) return;
    dest.width = source.width;
    dest.height = source.height;
    const destCtx = dest.getContext("2d");
    if (!destCtx) return;
    destCtx.drawImage(source, 0, 0);
  };

  copyToCanvas("pdf-chart-overall", overallCanvas);
  copyToCanvas("pdf-chart-hospital", hospitalCanvas);
  copyToCanvas("pdf-chart-group", groupCanvas);

  const triggerPrint = () => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1500);
  };

  if (iframe.contentWindow?.requestAnimationFrame) {
    iframe.contentWindow.requestAnimationFrame(() => {
      setTimeout(triggerPrint, 80);
    });
  } else {
    setTimeout(triggerPrint, 150);
  }
}
