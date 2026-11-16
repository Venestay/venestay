export type ReceiptPaymentMode = 'DEPOSIT_RECEIVED' | 'FULLY_PAID';

export interface StayReceiptFormData {
  receiptNumber: string;
  issueDate: string; // YYYY-MM-DD
  paymentMode: ReceiptPaymentMode;
  listingId: string;
  listingTitle: string;
  listingAddress: string;
  listingCity: string;
  hostName: string;
  checkInDate: string; // YYYY-MM-DD
  checkOutDate: string; // YYYY-MM-DD
  checkInTime: string;
  checkOutTime: string;
  guestsCount: number;
  guestName: string;
  guestDocumentId: string; // Ej: C.I. 8879802
  companyName: string;
  companyTaxId: string;
  accommodationAmountUsd: number; // Ej: 600
  cleaningFeeUsd: number; // Ej: 30
  depositAmountUsd: number; // Ej: 90 (editable manual o 20%)
  paymentReference: string;
  paymentMethodNote: string;
  additionalNotes: string;
}

export interface StayReceiptComputedTotals {
  totalNights: number;
  accommodationAmountUsd: number;
  cleaningFeeUsd: number;
  totalAmountUsd: number;
  depositAmountUsd: number;
  remainingBalanceUsd: number;
  paidToDateUsd: number;
  pendingBalanceUsd: number;
}

export interface PdfLogoImage {
  jpegBytes: Uint8Array;
  width: number;
  height: number;
}

export const computeStayReceiptTotals = (
  data: Pick<
    StayReceiptFormData,
    | 'checkInDate'
    | 'checkOutDate'
    | 'accommodationAmountUsd'
    | 'cleaningFeeUsd'
    | 'depositAmountUsd'
    | 'paymentMode'
  >
): StayReceiptComputedTotals => {
  const start = data.checkInDate ? new Date(`${data.checkInDate}T12:00:00`) : new Date();
  const end = data.checkOutDate ? new Date(`${data.checkOutDate}T12:00:00`) : new Date();
  const diffTime = end.getTime() - start.getTime();
  const totalNights = Math.max(1, Math.round(diffTime / (1000 * 60 * 60 * 24)) || 1);

  const accommodationAmountUsd = Math.max(0, Number(data.accommodationAmountUsd) || 0);
  const cleaningFeeUsd = Math.max(0, Number(data.cleaningFeeUsd) || 0);
  const totalAmountUsd = Number((accommodationAmountUsd + cleaningFeeUsd).toFixed(2));
  const depositAmountUsd = Math.min(
    totalAmountUsd,
    Math.max(0, Number(data.depositAmountUsd) || 0)
  );
  const remainingBalanceUsd = Number(Math.max(0, totalAmountUsd - depositAmountUsd).toFixed(2));

  const isFullyPaid = data.paymentMode === 'FULLY_PAID';

  return {
    totalNights,
    accommodationAmountUsd,
    cleaningFeeUsd,
    totalAmountUsd,
    depositAmountUsd,
    remainingBalanceUsd,
    paidToDateUsd: isFullyPaid ? totalAmountUsd : depositAmountUsd,
    pendingBalanceUsd: isFullyPaid ? 0 : remainingBalanceUsd,
  };
};

const hexToRgb01 = (hex: string): [number, number, number] => {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [Number(r.toFixed(4)), Number(g.toFixed(4)), Number(b.toFixed(4))];
};

/**
 * Convierte texto UTF-8 a escapado octal/WinAnsi seguro para fuentes Type1 de PDF 1.4
 */
const escapePdfText = (input: string): string => {
  const normalized = (input || '')
    .replace(/→/g, '-')
    .replace(/✓/g, '')
    .replace(/•/g, '\u00B7')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2013|\u2014/g, '-');

  let out = '';
  for (let i = 0; i < normalized.length; i++) {
    const code = normalized.charCodeAt(i);
    if (code === 40 || code === 41 || code === 92) {
      out += '\\' + normalized[i];
    } else if (code >= 32 && code <= 126) {
      out += normalized[i];
    } else if (code >= 160 && code <= 255) {
      out += '\\' + code.toString(8).padStart(3, '0');
    } else {
      out += ' ';
    }
  }
  return out;
};

const formatDisplayDate = (isoDate: string): string => {
  if (!isoDate) return '';
  const parsed = new Date(`${isoDate}T12:00:00`);
  if (isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('es-VE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const formatGuestDocumentDisplay = (rawDoc: string): string => {
  const trimmed = (rawDoc || '').trim();
  if (!trimmed) return '';
  if (/^(c\.?i\.?|v-|e-|j-|p-|dni|pasaporte|id\b)/i.test(trimmed)) {
    return trimmed;
  }
  return `C.I. / ID: ${trimmed}`;
};

type FontName = 'F1' | 'F2' | 'F3'; // F1: Helvetica, F2: Helvetica-Bold, F3: Courier-Bold

const estimateTextWidth = (text: string, fontSize: number, font: FontName): number => {
  if (font === 'F3') {
    return text.length * fontSize * 0.62;
  }
  let total = 0;
  const baseFactor = font === 'F2' ? 0.58 : 0.53;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === ' ') {
      total += fontSize * 0.29;
    } else if (ch >= 'A' && ch <= 'Z') {
      total += fontSize * (font === 'F2' ? 0.68 : 0.63);
    } else if ('mwMW@%&'.includes(ch)) {
      total += fontSize * 0.82;
    } else if ('ijlI1.,:;|!'.includes(ch)) {
      total += fontSize * 0.32;
    } else {
      total += fontSize * baseFactor;
    }
  }
  return total;
};

export const wrapTextLines = (
  text: string,
  maxWidth: number,
  fontSize: number,
  font: FontName
): string[] => {
  const paragraphs = (text || '')
    .split(/\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (paragraphs.length === 0) return [''];

  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;

    let currentLine = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${currentLine} ${words[i]}`;
      if (estimateTextWidth(candidate, fontSize, font) <= maxWidth) {
        currentLine = candidate;
      } else {
        lines.push(currentLine);
        currentLine = words[i];
      }
    }
    lines.push(currentLine);
  }

  return lines.length > 0 ? lines : [''];
};

/**
 * Carga el isotipo oficial `/brand/isotype.png` sobre un badge blanco redondeado
 * integrado con el fondo `#0B1120` del header para incrustarlo como XObject JPEG en el PDF.
 */
export const loadOfficialLogoForPdf = async (): Promise<PdfLogoImage | null> => {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return null;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }

        // Fondo exterior Navy del header para bordes perfectos
        ctx.fillStyle = '#0B1120';
        ctx.fillRect(0, 0, size, size);

        // Contenedor blanco redondeado con borde sutil Gold
        const pad = 6;
        const boxSize = size - pad * 2;
        const radius = 34;

        ctx.beginPath();
        ctx.moveTo(pad + radius, pad);
        ctx.lineTo(pad + boxSize - radius, pad);
        ctx.quadraticCurveTo(pad + boxSize, pad, pad + boxSize, pad + radius);
        ctx.lineTo(pad + boxSize, pad + boxSize - radius);
        ctx.quadraticCurveTo(
          pad + boxSize,
          pad + boxSize,
          pad + boxSize - radius,
          pad + boxSize
        );
        ctx.lineTo(pad + radius, pad + boxSize);
        ctx.quadraticCurveTo(pad, pad + boxSize, pad, pad + boxSize - radius);
        ctx.lineTo(pad, pad + radius);
        ctx.quadraticCurveTo(pad, pad, pad + radius, pad);
        ctx.closePath();

        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#C5A059';
        ctx.stroke();

        // Dibujar isotipo oficial centrado
        const iconPad = 24;
        ctx.drawImage(img, iconPad, iconPad, size - iconPad * 2, size - iconPad * 2);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.96);
        const base64 = dataUrl.split(',')[1];
        if (!base64) {
          resolve(null);
          return;
        }
        const binaryStr = window.atob(base64);
        const bytes = new Uint8Array(binaryStr.length);
        for (let i = 0; i < binaryStr.length; i++) {
          bytes[i] = binaryStr.charCodeAt(i) & 0xff;
        }
        resolve({ jpegBytes: bytes, width: size, height: size });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = '/brand/isotype.png';
  });
};

/**
 * Construye un documento PDF A4 vectorial (PDF 1.4) con el formato oficial de VeneStay,
 * incluyendo el logo oficial, salto de línea seguro y tipografía acentuada.
 */
export const buildStayReceiptPdfBytes = (
  data: StayReceiptFormData,
  logoImage?: PdfLogoImage | null
): Uint8Array => {
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const contentMaxWidth = pageWidth - 100; // 495.28pt (margen 50pt a cada lado)
  const ops: string[] = [];

  const totals = computeStayReceiptTotals(data);
  const isFullyPaid = data.paymentMode === 'FULLY_PAID';

  const colors = {
    navy: '#0B1120',
    gold: '#C5A059',
    goldLight: '#FAF5EB',
    gray: '#4B5563',
    lightGray: '#F3F4F6',
    borderGray: '#E5E7EB',
    lineGray: '#D1D5DB',
    text: '#1F2937',
    white: '#FFFFFF',
    emeraldBg: '#ECFDF5',
    emeraldBorder: '#A7F3D0',
    emeraldTitle: '#065F46',
    emeraldText: '#047857',
  };

  const toPdfY = (topY: number, height = 0) => Number((pageHeight - topY - height).toFixed(2));

  const fillRect = (x: number, topY: number, w: number, h: number, fillHex: string) => {
    const [r, g, b] = hexToRgb01(fillHex);
    ops.push(`${r} ${g} ${b} rg`);
    ops.push(`${x.toFixed(2)} ${toPdfY(topY, h)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  };

  const strokeRect = (
    x: number,
    topY: number,
    w: number,
    h: number,
    strokeHex: string,
    lineWidth = 1
  ) => {
    const [r, g, b] = hexToRgb01(strokeHex);
    ops.push(`${lineWidth.toFixed(2)} w`);
    ops.push(`${r} ${g} ${b} RG`);
    ops.push(`${x.toFixed(2)} ${toPdfY(topY, h)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
  };

  const fillAndStrokeRect = (
    x: number,
    topY: number,
    w: number,
    h: number,
    fillHex: string,
    strokeHex: string,
    lineWidth = 1
  ) => {
    fillRect(x, topY, w, h, fillHex);
    strokeRect(x, topY, w, h, strokeHex, lineWidth);
  };

  const drawLine = (
    x1: number,
    topY1: number,
    x2: number,
    topY2: number,
    strokeHex: string,
    lineWidth = 1
  ) => {
    const [r, g, b] = hexToRgb01(strokeHex);
    ops.push(`${lineWidth.toFixed(2)} w`);
    ops.push(`${r} ${g} ${b} RG`);
    ops.push(`${x1.toFixed(2)} ${toPdfY(topY1)} m ${x2.toFixed(2)} ${toPdfY(topY2)} l S`);
  };

  const drawText = (
    text: string,
    x: number,
    topY: number,
    options: {
      font?: FontName;
      size?: number;
      color?: string;
      align?: 'left' | 'center' | 'right';
      width?: number;
    } = {}
  ) => {
    const font = options.font || 'F1';
    const size = options.size || 11;
    const color = options.color || colors.text;
    const align = options.align || 'left';
    const [r, g, b] = hexToRgb01(color);

    let drawX = x;
    if (options.width && align !== 'left') {
      const estW = estimateTextWidth(text, size, font);
      if (align === 'center') {
        drawX = x + Math.max(0, (options.width - estW) / 2);
      } else if (align === 'right') {
        drawX = x + Math.max(0, options.width - estW);
      }
    }

    const baselineY = pageHeight - topY - size * 0.82;
    ops.push('BT');
    ops.push(`/${font} ${size.toFixed(2)} Tf`);
    ops.push(`${r} ${g} ${b} rg`);
    ops.push(`${drawX.toFixed(2)} ${baselineY.toFixed(2)} Td`);
    ops.push(`(${escapePdfText(text)}) Tj`);
    ops.push('ET');
  };

  // ==========================================
  // 1. HEADER CON LOGO OFICIAL VENESTAY
  // ==========================================
  fillRect(0, 0, pageWidth, 104, colors.navy);

  const logoX = 50;
  const logoTopY = 26;
  const logoSize = 46;

  if (logoImage && logoImage.jpegBytes.length > 0) {
    const pdfLogoY = toPdfY(logoTopY, logoSize);
    ops.push('q');
    ops.push(`${logoSize.toFixed(2)} 0 0 ${logoSize.toFixed(2)} ${logoX.toFixed(2)} ${pdfLogoY.toFixed(2)} cm`);
    ops.push('/Im1 Do');
    ops.push('Q');
  } else {
    // Fallback vectorial del isotipo oficial (casa dorada + check navy sobre insignia blanca)
    fillAndStrokeRect(logoX, logoTopY, logoSize, logoSize, colors.white, colors.gold, 1.2);
    // Techo dorado
    const [gr, gg, gb] = hexToRgb01(colors.gold);
    ops.push(`3.20 w 1 J 1 j ${gr} ${gg} ${gb} RG`);
    ops.push(
      `${(logoX + 9).toFixed(2)} ${toPdfY(logoTopY + 23)} m ${(logoX + 23).toFixed(2)} ${toPdfY(logoTopY + 11)} l ${(logoX + 37).toFixed(2)} ${toPdfY(logoTopY + 22)} l S`
    );
    // Check navy
    const [nr, ng, nb] = hexToRgb01(colors.navy);
    ops.push(`4.00 w 1 J 1 j ${nr} ${ng} ${nb} RG`);
    ops.push(
      `${(logoX + 14).toFixed(2)} ${toPdfY(logoTopY + 27)} m ${(logoX + 22).toFixed(2)} ${toPdfY(logoTopY + 37)} l ${(logoX + 36).toFixed(2)} ${toPdfY(logoTopY + 14)} l S`
    );
  }

  // Marca tipográfica bicolor idéntica al Navbar: "Vene" (Blanco) + "Stay" (Dorado)
  const brandTextX = logoX + logoSize + 12;
  drawText('Vene', brandTextX, 30, {
    font: 'F2',
    size: 23,
    color: colors.white,
  });
  drawText('Stay', brandTextX + 55, 30, {
    font: 'F2',
    size: 23,
    color: colors.gold,
  });

  drawText('ALQUILERES PREMIUM · COMPROBANTE DE ESTADÍA', brandTextX, 59, {
    font: 'F1',
    size: 9,
    color: '#D1D5DB',
  });

  // Etiqueta derecha en el header
  const badgeText = isFullyPaid ? 'ESTADÍA PAGADA 100%' : 'RESERVA Y ANTICIPO';
  fillAndStrokeRect(pageWidth - 225, 30, 175, 27, '#1B2436', colors.gold, 1.2);
  drawText(badgeText, pageWidth - 220, 38.5, {
    font: 'F2',
    size: 10,
    color: colors.white,
    width: 165,
    align: 'center',
  });

  drawText(`Nro. Control: ${data.receiptNumber || 'VS-REC-0001'}`, pageWidth - 225, 64, {
    font: 'F1',
    size: 8.5,
    color: '#D1D5DB',
    width: 175,
    align: 'right',
  });

  // ==========================================
  // 2. INFORMACIÓN DE PROPIEDAD Y HUÉSPED
  // ==========================================
  let currentY = 124;

  // Título de la propiedad con salto de línea automático para que NUNCA se corte
  const titleLines = wrapTextLines(
    data.listingTitle || 'Propiedad VeneStay',
    contentMaxWidth - 10,
    15,
    'F2'
  ).slice(0, 3);

  titleLines.forEach((line) => {
    drawText(line, 50, currentY, {
      font: 'F2',
      size: 15,
      color: colors.navy,
    });
    currentY += 20;
  });

  currentY += 2;

  // Dirección evitando repetir la ciudad si ya está incluida en la dirección
  const rawAddress = (data.listingAddress || '').trim();
  const rawCity = (data.listingCity || '').trim();
  const fullAddress =
    rawCity && !rawAddress.toLowerCase().includes(rawCity.toLowerCase())
      ? [rawAddress, rawCity].filter(Boolean).join(', ')
      : rawAddress || rawCity || 'Lechería, Anzoátegui';

  const addressLines = wrapTextLines(`Dirección: ${fullAddress}`, contentMaxWidth - 10, 10, 'F1').slice(
    0,
    3
  );
  addressLines.forEach((line) => {
    drawText(line, 50, currentY, { font: 'F1', size: 10, color: colors.gray });
    currentY += 14;
  });

  currentY += 6;

  // Caja de Datos del Huésped / Empresa Beneficiaria
  const hasCompany = Boolean(data.companyName.trim() || data.companyTaxId.trim());
  const formattedDoc = formatGuestDocumentDisplay(data.guestDocumentId);
  const guestIdentity = formattedDoc
    ? `${data.guestName || 'Huésped'}   ·   ${formattedDoc}`
    : data.guestName || 'Huésped';

  const guestIdentityLines = wrapTextLines(guestIdentity, contentMaxWidth - 35, 11, 'F2').slice(
    0,
    2
  );
  const companyLine = [
    data.companyName.trim() ? `Empresa / Razón Social: ${data.companyName.trim()}` : '',
    data.companyTaxId.trim() ? `RIF / ID Fiscal: ${data.companyTaxId.trim()}` : '',
  ]
    .filter(Boolean)
    .join('   |   ');
  const companyLines = hasCompany
    ? wrapTextLines(companyLine, contentMaxWidth - 35, 9.5, 'F1').slice(0, 2)
    : [];

  const guestBoxHeight =
    28 + guestIdentityLines.length * 15 + (companyLines.length > 0 ? companyLines.length * 13 + 6 : 6);

  fillAndStrokeRect(
    50,
    currentY,
    contentMaxWidth,
    guestBoxHeight,
    colors.goldLight,
    colors.gold,
    0.8
  );

  drawText('DATOS DEL HUÉSPED / TITULAR DE LA ESTADÍA', 66, currentY + 10, {
    font: 'F2',
    size: 8.5,
    color: colors.gold,
  });

  let guestTextY = currentY + 25;
  guestIdentityLines.forEach((line) => {
    drawText(line, 66, guestTextY, {
      font: 'F2',
      size: 11,
      color: colors.navy,
    });
    guestTextY += 15;
  });

  if (companyLines.length > 0) {
    guestTextY += 2;
    companyLines.forEach((line) => {
      drawText(line, 66, guestTextY, {
        font: 'F1',
        size: 9.5,
        color: colors.gray,
      });
      guestTextY += 13;
    });
  }

  currentY += guestBoxHeight + 14;

  // ==========================================
  // 3. DETALLES DE LA ESTADÍA (Caja Grid)
  // ==========================================
  fillAndStrokeRect(50, currentY, contentMaxWidth, 74, colors.lightGray, colors.borderGray, 1);

  drawText('PERÍODO DE ESTADÍA', 66, currentY + 12, {
    font: 'F2',
    size: 8.5,
    color: colors.gray,
  });

  drawText(
    `${totals.totalNights} ${totals.totalNights === 1 ? 'Noche' : 'Noches'}`,
    66,
    currentY + 27,
    {
      font: 'F2',
      size: 13.5,
      color: colors.navy,
    }
  );

  drawText(
    `Entrada: ${formatDisplayDate(data.checkInDate)}   |   Salida: ${formatDisplayDate(data.checkOutDate)}`,
    66,
    currentY + 48,
    {
      font: 'F1',
      size: 9.5,
      color: colors.gray,
    }
  );

  // Separador vertical
  drawLine(pageWidth / 2 + 15, currentY + 12, pageWidth / 2 + 15, currentY + 62, colors.lineGray, 1);

  drawText('HORARIOS OFICIALES', pageWidth / 2 + 32, currentY + 12, {
    font: 'F2',
    size: 8.5,
    color: colors.gray,
  });

  drawText(`Check-In (Entrada):  ${data.checkInTime || '15:00'}`, pageWidth / 2 + 32, currentY + 29, {
    font: 'F2',
    size: 10,
    color: colors.navy,
  });

  drawText(`Check-Out (Salida):  ${data.checkOutTime || '11:00'}`, pageWidth / 2 + 32, currentY + 47, {
    font: 'F2',
    size: 10,
    color: colors.navy,
  });

  currentY += 88;

  // ==========================================
  // 4. BANNER DE ESTADO DEL PAGO
  // ==========================================
  fillAndStrokeRect(50, currentY, contentMaxWidth, 52, colors.emeraldBg, colors.emeraldBorder, 1);

  if (isFullyPaid) {
    drawText('Estadía verificada y pagada en su totalidad (100%)', 66, currentY + 12, {
      font: 'F2',
      size: 11,
      color: colors.emeraldTitle,
    });
    drawText(
      'Se certifica la recepción total del alojamiento y cargos asociados sin saldo pendiente.',
      66,
      currentY + 30,
      {
        font: 'F1',
        size: 9.5,
        color: colors.emeraldText,
      }
    );
  } else {
    drawText(
      `Reserva confirmada con anticipo acordado de $${totals.depositAmountUsd.toFixed(2)} USD`,
      66,
      currentY + 12,
      {
        font: 'F2',
        size: 11,
        color: colors.emeraldTitle,
      }
    );
    drawText(
      `Fechas bloqueadas en calendario. Saldo restante al ingresar: $${totals.remainingBalanceUsd.toFixed(2)} USD.`,
      66,
      currentY + 30,
      {
        font: 'F1',
        size: 9.5,
        color: colors.emeraldText,
      }
    );
  }

  currentY += 68;

  // ==========================================
  // 5. DESGLOSE FINANCIERO DETALLADO
  // ==========================================
  drawText('DETALLE DE PAGO Y RESUMEN DE SALDO (USD)', 50, currentY, {
    font: 'F2',
    size: 11,
    color: colors.gold,
  });

  currentY += 16;

  const hasCleaning = totals.cleaningFeeUsd > 0;
  const summaryRows = hasCleaning ? 5 : 4;
  const summaryHeight = summaryRows * 27 + 16;

  fillAndStrokeRect(
    50,
    currentY,
    contentMaxWidth,
    summaryHeight,
    colors.lightGray,
    colors.borderGray,
    1
  );

  let rowY = currentY + 13;

  // Fila Alojamiento
  drawText(
    `Alojamiento (${totals.totalNights} ${totals.totalNights === 1 ? 'noche' : 'noches'})`,
    66,
    rowY,
    { font: 'F1', size: 10, color: colors.text }
  );
  drawText(`$${totals.accommodationAmountUsd.toFixed(2)} USD`, pageWidth - 170, rowY, {
    font: 'F2',
    size: 10,
    color: colors.text,
    width: 104,
    align: 'right',
  });
  drawLine(66, rowY + 16, pageWidth - 66, rowY + 16, colors.lineGray, 0.7);
  rowY += 25;

  // Fila Limpieza (si aplica)
  if (hasCleaning) {
    drawText('Limpieza (pago único)', 66, rowY, {
      font: 'F1',
      size: 10,
      color: colors.text,
    });
    drawText(`$${totals.cleaningFeeUsd.toFixed(2)} USD`, pageWidth - 170, rowY, {
      font: 'F2',
      size: 10,
      color: colors.text,
      width: 104,
      align: 'right',
    });
    drawLine(66, rowY + 16, pageWidth - 66, rowY + 16, colors.lineGray, 0.7);
    rowY += 25;
  }

  // Fila Total
  drawText('Total General de la Estadía', 66, rowY, {
    font: 'F2',
    size: 10.5,
    color: colors.navy,
  });
  drawText(`$${totals.totalAmountUsd.toFixed(2)} USD`, pageWidth - 170, rowY, {
    font: 'F2',
    size: 11,
    color: colors.navy,
    width: 104,
    align: 'right',
  });
  drawLine(66, rowY + 16, pageWidth - 66, rowY + 16, colors.lineGray, 1);
  rowY += 25;

  // Fila Anticipo
  drawText('Anticipo Acordado / Reserva (Pagado)', 66, rowY, {
    font: 'F2',
    size: 10,
    color: colors.gold,
  });
  drawText(`$${totals.depositAmountUsd.toFixed(2)} USD`, pageWidth - 170, rowY, {
    font: 'F2',
    size: 10,
    color: colors.gold,
    width: 104,
    align: 'right',
  });
  drawLine(66, rowY + 16, pageWidth - 66, rowY + 16, colors.lineGray, 0.7);
  rowY += 25;

  // Fila Liquidación / Saldo al Ingresar
  if (isFullyPaid) {
    drawText(
      `Liquidación en Check-in ($${totals.remainingBalanceUsd.toFixed(2)} USD abonado) · Saldo Pendiente:`,
      66,
      rowY + 1,
      { font: 'F2', size: 10, color: colors.emeraldTitle }
    );
    drawText('$0.00 USD', pageWidth - 170, rowY + 1, {
      font: 'F2',
      size: 11.5,
      color: colors.emeraldTitle,
      width: 104,
      align: 'right',
    });
  } else {
    drawText(
      `Saldo pendiente al ingresar (${hasCleaning ? 'incluyendo limpieza' : 'al recibir llaves'}):`,
      66,
      rowY + 1,
      { font: 'F2', size: 10.5, color: colors.navy }
    );
    drawText(`$${totals.remainingBalanceUsd.toFixed(2)} USD`, pageWidth - 170, rowY + 1, {
      font: 'F2',
      size: 11.5,
      color: colors.navy,
      width: 104,
      align: 'right',
    });
  }

  currentY += summaryHeight + 18;

  // ==========================================
  // 6. CONDICIONES DE PAGO (Sin "ANTICIPO VERIFICADO POR CONCIERGE")
  // ==========================================
  drawText('CONDICIONES DE PAGO', 50, currentY, {
    font: 'F2',
    size: 11,
    color: colors.gold,
  });

  currentY += 15;

  const hasCustomReference = Boolean(data.paymentReference.trim());
  const noteText =
    data.paymentMethodNote.trim() ||
    (isFullyPaid
      ? 'Pago total (100%) recibido y verificado satisfactoriamente.'
      : 'El saldo pendiente podrá abonarlo al momento de recibir las llaves. Si desea pagar en bolívares, se calculará según la tasa Binance vigente ese día o también puede ser en efectivo.');

  const noteLines = wrapTextLines(noteText, contentMaxWidth - 36, 9.5, 'F1').slice(0, 4);
  const conditionsBoxHeight =
    (hasCustomReference ? 22 : 0) + Math.max(2, noteLines.length) * 14 + 20;

  fillAndStrokeRect(
    50,
    currentY,
    contentMaxWidth,
    conditionsBoxHeight,
    colors.lightGray,
    colors.borderGray,
    1
  );

  let condY = currentY + 12;

  if (hasCustomReference) {
    drawText(`Referencia / Método: ${data.paymentReference.trim()}`, 66, condY, {
      font: 'F2',
      size: 9.5,
      color: colors.navy,
    });
    condY += 18;
  }

  noteLines.forEach((line) => {
    drawText(line, 66, condY, {
      font: 'F1',
      size: 9.5,
      color: colors.gray,
    });
    condY += 14;
  });

  currentY += conditionsBoxHeight + 12;

  if (data.additionalNotes.trim()) {
    const extraLines = wrapTextLines(
      `Nota adicional: ${data.additionalNotes.trim()}`,
      contentMaxWidth - 10,
      9,
      'F1'
    ).slice(0, 2);
    extraLines.forEach((line) => {
      drawText(line, 50, currentY, { font: 'F1', size: 9, color: colors.gray });
      currentY += 13;
    });
  }

  // ==========================================
  // 7. FOOTER ADMINISTRATIVO
  // ==========================================
  const footerY = pageHeight - 64;
  drawLine(50, footerY - 12, pageWidth - 50, footerY - 12, colors.borderGray, 1);

  drawText(
    'Comprobante administrativo de reserva y hospedaje emitido por VeneStay a solicitud del titular.',
    50,
    footerY - 2,
    {
      font: 'F1',
      size: 8.5,
      color: colors.gray,
    }
  );

  drawText(`Código: ${data.receiptNumber || 'VS-REC-0001'}`, 50, footerY + 13, {
    font: 'F2',
    size: 8.5,
    color: colors.navy,
  });

  drawText(
    `Fecha de Emisión: ${formatDisplayDate(data.issueDate)}`,
    pageWidth - 220,
    footerY + 13,
    {
      font: 'F1',
      size: 8.5,
      color: colors.gray,
      width: 170,
      align: 'right',
    }
  );

  // ==========================================
  // ENSAMBLAJE ESTRUCTURAL PDF 1.4 (Con XObject Im1 opcional)
  // ==========================================
  const contentStream = ops.join('\n');
  const hasLogoXObject = Boolean(logoImage && logoImage.jpegBytes.length > 0);

  const xObjectDict = hasLogoXObject ? ' /XObject << /Im1 8 0 R >>' : '';

  const textObjects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth.toFixed(2)} ${pageHeight.toFixed(2)}] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >>${xObjectDict} >> /Contents 7 0 R >>\nendobj\n`,
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>\nendobj\n',
    `7 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
  ];

  // Construcción por bytes para soportar stream binario JPEG en 8 0 obj sin corrupción
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let byteOffset = 0;

  const pushAscii = (str: string) => {
    const arr = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) {
      arr[i] = str.charCodeAt(i) & 0xff;
    }
    chunks.push(arr);
    byteOffset += arr.length;
  };

  const pushBinary = (arr: Uint8Array) => {
    chunks.push(arr);
    byteOffset += arr.length;
  };

  pushAscii('%PDF-1.4\n');

  for (const obj of textObjects) {
    offsets.push(byteOffset);
    pushAscii(obj);
  }

  if (hasLogoXObject && logoImage) {
    offsets.push(byteOffset);
    pushAscii(
      `8 0 obj\n<< /Type /XObject /Subtype /Image /Width ${logoImage.width} /Height ${logoImage.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logoImage.jpegBytes.length} >>\nstream\n`
    );
    pushBinary(logoImage.jpegBytes);
    pushAscii('\nendstream\nendobj\n');
  }

  const totalObjects = offsets.length;
  const xrefStart = byteOffset;

  let trailer = `xref\n0 ${totalObjects}\n`;
  trailer += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    trailer += `${offsets[i].toString().padStart(10, '0')} 00000 n \n`;
  }
  trailer += `trailer\n<< /Size ${totalObjects} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  pushAscii(trailer);

  const finalBytes = new Uint8Array(byteOffset);
  let cursor = 0;
  for (const chunk of chunks) {
    finalBytes.set(chunk, cursor);
    cursor += chunk.length;
  }

  return finalBytes;
};

export const downloadStayReceiptPdf = async (data: StayReceiptFormData): Promise<void> => {
  const logoImage = await loadOfficialLogoForPdf();
  const pdfBytes = buildStayReceiptPdfBytes(data, logoImage);
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);

  const safeGuest = (data.guestName || 'Huesped')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const filename = `Comprobante_VeneStay_${safeGuest || 'Estadia'}_${data.checkInDate || '2026'}.pdf`;

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
};

export const buildWhatsAppSummaryMessage = (data: StayReceiptFormData): string => {
  const totals = computeStayReceiptTotals(data);
  const fmtSlashDate = (iso: string) => {
    if (!iso) return '';
    const [y, m, d] = iso.split('-');
    return y && m && d ? `${d}/${m}/${y}` : iso;
  };

  const lines: string[] = [
    `Estimado(a) ${data.guestName || 'Huésped'}${data.guestDocumentId ? ` (${data.guestDocumentId})` : ''}, le comparto la actualización de su reserva en *${data.listingTitle || 'VeneStay'}* con el anticipo acordado de *$${totals.depositAmountUsd} USD*. 🏡`,
    '',
    `📅 Entrada: ${fmtSlashDate(data.checkInDate)}`,
    `📅 Salida: ${fmtSlashDate(data.checkOutDate)}`,
    `🌙 Estadía: ${totals.totalNights} ${totals.totalNights === 1 ? 'noche' : 'noches'}`,
    '',
    '💰 Detalle de pago:',
    '',
    `* Alojamiento: $${totals.accommodationAmountUsd} USD`,
  ];

  if (totals.cleaningFeeUsd > 0) {
    lines.push(`* Limpieza (pago único): $${totals.cleaningFeeUsd} USD`);
  }

  lines.push(`* Total: $${totals.totalAmountUsd} USD`);
  lines.push('');

  if (data.paymentMode === 'FULLY_PAID') {
    lines.push(`✅ Total abonado (100%): $${totals.totalAmountUsd} USD`);
    lines.push(`🔑 Saldo pendiente: $0 USD (Estadía totalmente pagada)`);
  } else {
    lines.push(`✅ Anticipo acordado: $${totals.depositAmountUsd} USD`);
    lines.push('');
    lines.push(
      `🔑 Saldo pendiente al ingresar: $${totals.remainingBalanceUsd} USD${totals.cleaningFeeUsd > 0 ? ', incluyendo la limpieza' : ''}.`
    );
    lines.push('');
    lines.push(
      data.paymentMethodNote.trim() ||
        'El saldo podrá abonarlo al momento de recibir las llaves. Si desea pagar en bolívares, se calculará según la tasa Binance vigente ese día o también puede ser en efectivo.'
    );
  }

  lines.push('');
  lines.push(`¡Será un placer recibirlos en ${data.listingCity || 'Lechería'}!`);

  return lines.join('\n');
};
