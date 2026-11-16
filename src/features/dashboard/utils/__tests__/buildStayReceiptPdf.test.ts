import { describe, it, expect } from 'vitest';
import {
  computeStayReceiptTotals,
  buildStayReceiptPdfBytes,
  buildWhatsAppSummaryMessage,
  wrapTextLines,
  formatGuestDocumentDisplay,
  StayReceiptFormData,
} from '../buildStayReceiptPdf';

describe('buildStayReceiptPdf — Caso Glenda Bates, Wrapping y Limpieza Visual', () => {
  const glendaFormData: StayReceiptFormData = {
    receiptNumber: 'VS-REC-2026-8879',
    issueDate: '2026-11-16',
    paymentMode: 'DEPOSIT_RECEIVED',
    listingId: 'listing-lecheria-01',
    listingTitle: 'Penthouse Vista Bahía - Terraza Rooftop Privada con BBQ & Vista al Mar',
    listingAddress:
      'Carrera 7, Casco Central, Lechería, Anzoátegui, Venezuela (Plus Code Google Maps: 58X5+JM6)',
    listingCity: 'Lechería',
    hostName: 'Luis Zabala',
    checkInDate: '2026-12-30',
    checkOutDate: '2027-01-03',
    checkInTime: '15:00',
    checkOutTime: '11:00',
    guestsCount: 4,
    guestName: 'Glenda Bates',
    guestDocumentId: 'C.I. 8879802',
    companyName: '',
    companyTaxId: '',
    accommodationAmountUsd: 600,
    cleaningFeeUsd: 30,
    depositAmountUsd: 90,
    paymentReference: '',
    paymentMethodNote:
      'El saldo podrá abonarlo al momento de recibir las llaves. Si desea pagar en bolívares, se calculará según la tasa Binance vigente ese día o también puede ser en efectivo.',
    additionalNotes: '',
  };

  it('calcula 4 noches, total $630, anticipo $90 y saldo pendiente $540 para Glenda Bates', () => {
    const totals = computeStayReceiptTotals(glendaFormData);
    expect(totals.totalNights).toBe(4);
    expect(totals.accommodationAmountUsd).toBe(600);
    expect(totals.cleaningFeeUsd).toBe(30);
    expect(totals.totalAmountUsd).toBe(630);
    expect(totals.depositAmountUsd).toBe(90);
    expect(totals.remainingBalanceUsd).toBe(540);
    expect(totals.paidToDateUsd).toBe(90);
    expect(totals.pendingBalanceUsd).toBe(540);
  });

  it('calcula saldo pendiente $0.00 en modalidad FULLY_PAID (20% + 80% liquidado)', () => {
    const totals = computeStayReceiptTotals({
      ...glendaFormData,
      paymentMode: 'FULLY_PAID',
    });
    expect(totals.totalAmountUsd).toBe(630);
    expect(totals.paidToDateUsd).toBe(630);
    expect(totals.pendingBalanceUsd).toBe(0);
  });

  it('divide títulos largos en múltiples líneas sin truncar palabras y no duplica C.I.', () => {
    const lines = wrapTextLines(glendaFormData.listingTitle, 485, 15, 'F2');
    expect(lines.length).toBeGreaterThanOrEqual(2);
    expect(lines.join(' ')).toBe(glendaFormData.listingTitle);
    expect(formatGuestDocumentDisplay('C.I. 8879802')).toBe('C.I. 8879802');
    expect(formatGuestDocumentDisplay('8879802')).toBe('C.I. / ID: 8879802');
  });

  it('genera un binario PDF 1.4 válido sin ANTICIPO VERIFICADO POR CONCIERGE y con marca VeneStay', () => {
    const pdfBytes = buildStayReceiptPdfBytes(glendaFormData);
    expect(pdfBytes.byteLength).toBeGreaterThan(1000);

    const pdfText = new TextDecoder('latin1').decode(pdfBytes);
    expect(pdfText.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfText).toContain('(Vene) Tj');
    expect(pdfText).toContain('(Stay) Tj');
    expect(pdfText).toContain('Glenda Bates');
    expect(pdfText).toContain('C.I. 8879802');
    expect(pdfText).not.toContain('Doc. ID / C.I.: C.I.');
    expect(pdfText).not.toContain('Capacidad:');
    expect(pdfText).not.toContain('Responsable:');
    expect(pdfText).not.toContain('CONCIERGE');
    expect(pdfText).toContain('$600.00 USD');
    expect(pdfText).toContain('$30.00 USD');
    expect(pdfText).toContain('$630.00 USD');
    expect(pdfText).toContain('$90.00 USD');
    expect(pdfText).toContain('$540.00 USD');
    expect(pdfText.trim().endsWith('%%EOF')).toBe(true);
  });

  it('construye el mensaje de WhatsApp con las fechas 30/12/2026 - 03/01/2027 y montos exactos', () => {
    const msg = buildWhatsAppSummaryMessage(glendaFormData);
    expect(msg).toContain('Glenda Bates');
    expect(msg).toContain('30/12/2026');
    expect(msg).toContain('03/01/2027');
    expect(msg).toContain('4 noches');
    expect(msg).toContain('$600 USD');
    expect(msg).toContain('$30 USD');
    expect(msg).toContain('$630 USD');
    expect(msg).toContain('$90 USD');
    expect(msg).toContain('$540 USD');
  });
});
