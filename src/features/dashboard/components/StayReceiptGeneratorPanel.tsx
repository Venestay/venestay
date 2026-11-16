import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText,
  Download,
  Copy,
  Check,
  Building2,
  User,
  Calendar,
  DollarSign,
  CheckCircle2,
  Briefcase,
  Percent,
} from 'lucide-react';
import { toast } from 'sonner';
import { Listing } from '@/features/listings/types';
import {
  StayReceiptFormData,
  ReceiptPaymentMode,
  computeStayReceiptTotals,
  downloadStayReceiptPdf,
  buildWhatsAppSummaryMessage,
  formatGuestDocumentDisplay,
} from '../utils/buildStayReceiptPdf';

interface StayReceiptGeneratorPanelProps {
  listings: Listing[];
}

const generateReceiptCode = (): string => {
  const year = new Date().getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `VS-REC-${year}-${rand}`;
};

const StayReceiptGeneratorPanel: React.FC<StayReceiptGeneratorPanelProps> = ({ listings }) => {
  const firstListing = listings[0] || null;

  const [formData, setFormData] = useState<StayReceiptFormData>(() => ({
    receiptNumber: generateReceiptCode(),
    issueDate: new Date().toISOString().split('T')[0],
    paymentMode: 'DEPOSIT_RECEIVED',
    listingId: firstListing?.id || '',
    listingTitle: firstListing?.title || '',
    listingAddress: firstListing?.manualAddress || firstListing?.location || 'Lechería, Anzoátegui',
    listingCity: firstListing?.city || 'Lechería',
    hostName: firstListing?.hostName || 'Anfitrión VeneStay',
    checkInDate: '2026-12-30',
    checkOutDate: '2027-01-03',
    checkInTime: firstListing?.checkInTime || '15:00',
    checkOutTime: firstListing?.checkOutTime || '11:00',
    guestsCount: 2,
    guestName: '',
    guestDocumentId: '',
    companyName: '',
    companyTaxId: '',
    accommodationAmountUsd: 600,
    cleaningFeeUsd: 30,
    depositAmountUsd: 90,
    paymentReference: '',
    paymentMethodNote:
      'El saldo podrá abonarlo al momento de recibir las llaves. Si desea pagar en bolívares, se calculará según la tasa Binance vigente ese día o también puede ser en efectivo.',
    additionalNotes: '',
  }));

  const [copiedWa, setCopiedWa] = useState(false);

  // Sincronizar primera propiedad cuando carguen los listings de Firestore
  useEffect(() => {
    if (!formData.listingId && listings.length > 0) {
      const initial = listings[0];
      setFormData((prev) => ({
        ...prev,
        listingId: initial.id,
        listingTitle: initial.title,
        listingAddress: initial.manualAddress || initial.location || `${initial.city}, Venezuela`,
        listingCity: initial.city || 'Lechería',
        hostName: initial.hostName || 'Anfitrión VeneStay',
        checkInTime: initial.checkInTime || '15:00',
        checkOutTime: initial.checkOutTime || '11:00',
      }));
    }
  }, [listings, formData.listingId]);

  const handleSelectListing = (listingId: string) => {
    const selected = listings.find((l) => l.id === listingId);
    if (!selected) return;

    setFormData((prev) => ({
      ...prev,
      listingId: selected.id,
      listingTitle: selected.title,
      listingAddress: selected.manualAddress || selected.location || `${selected.city}, Venezuela`,
      listingCity: selected.city || 'Lechería',
      hostName: selected.hostName || 'Anfitrión VeneStay',
      checkInTime: selected.checkInTime || '15:00',
      checkOutTime: selected.checkOutTime || '11:00',
    }));
  };

  const totals = useMemo(() => computeStayReceiptTotals(formData), [formData]);

  const handleApply20PercentDeposit = () => {
    const twentyPercent = Number((totals.totalAmountUsd * 0.2).toFixed(2));
    setFormData((prev) => ({
      ...prev,
      depositAmountUsd: twentyPercent,
    }));
    toast.success(`Anticipo del 20% aplicado ($${twentyPercent.toFixed(2)} USD)`);
  };

  const handleDownloadPdf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.guestName.trim()) {
      toast.error('Por favor ingresa el nombre del huésped antes de generar el PDF');
      return;
    }
    if (!formData.listingTitle.trim()) {
      toast.error('Selecciona una propiedad para el comprobante');
      return;
    }
    if (totals.totalAmountUsd <= 0) {
      toast.error('El monto total de la estadía debe ser mayor a $0');
      return;
    }

    try {
      await downloadStayReceiptPdf(formData);
      toast.success('Comprobante PDF generado y descargado correctamente');
    } catch (error) {
      console.error('Error generando PDF:', error);
      toast.error('Ocurrió un problema al generar el PDF');
    }
  };

  const handleCopyWhatsApp = async () => {
    if (!formData.guestName.trim()) {
      toast.error('Ingresa primero el nombre del huésped');
      return;
    }
    const text = buildWhatsAppSummaryMessage(formData);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedWa(true);
      toast.success('Mensaje de resumen copiado para WhatsApp');
      setTimeout(() => setCopiedWa(false), 2500);
    } catch {
      toast.error('No se pudo copiar al portapapeles');
    }
  };

  const setMode = (paymentMode: ReceiptPaymentMode) => {
    setFormData((prev) => ({ ...prev, paymentMode }));
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Cabecera del módulo */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm md:flex-row md:items-center">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0b1120] text-[#c5a059]">
            <FileText className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xl font-black tracking-tight text-[#0b1120]">
                Generador de Comprobante / Recibo PDF
              </h3>
              <span className="rounded-full bg-[#c5a059]/15 px-3 py-0.5 text-[10px] font-black tracking-widest text-[#0b1120] uppercase">
                Sin RIF Fiscal · Medida Temporal
              </span>
            </div>
            <p className="mt-1 text-xs font-medium text-gray-500">
              Extrae los datos de la propiedad y genera al instante el comprobante en PDF con anticipo acordado o 100% liquidado (20% + 80%) para soporte de estadía o empresas.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Columna Izquierda: Formulario */}
        <form
          onSubmit={handleDownloadPdf}
          className="space-y-6 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm lg:col-span-7"
        >
          {/* 1. Modalidad del Comprobante */}
          <div className="space-y-2">
            <span className="block text-[11px] font-black tracking-widest text-[#0b1120] uppercase">
              1. Tipo de Comprobante a Emitir
            </span>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setMode('DEPOSIT_RECEIVED')}
                className={`flex min-h-[52px] flex-col items-start justify-center rounded-2xl border p-3.5 text-left transition-all focus-visible:ring-2 focus-visible:ring-[#c5a059] focus-visible:outline-none ${
                  formData.paymentMode === 'DEPOSIT_RECEIVED'
                    ? 'border-[#0b1120] bg-[#0b1120] text-white shadow-md'
                    : 'border-gray-200 bg-gray-50/60 text-[#0b1120] hover:border-[#c5a059]'
                }`}
              >
                <span className="text-xs font-black tracking-wide uppercase">
                  Reserva + Anticipo Recibido
                </span>
                <span
                  className={`mt-0.5 text-[11px] ${
                    formData.paymentMode === 'DEPOSIT_RECEIVED' ? 'text-[#c5a059]' : 'text-gray-500'
                  }`}
                >
                  Muestra anticipo pagado y saldo al ingresar
                </span>
              </button>

              <button
                type="button"
                onClick={() => setMode('FULLY_PAID')}
                className={`flex min-h-[52px] flex-col items-start justify-center rounded-2xl border p-3.5 text-left transition-all focus-visible:ring-2 focus-visible:ring-[#c5a059] focus-visible:outline-none ${
                  formData.paymentMode === 'FULLY_PAID'
                    ? 'border-[#0b1120] bg-[#0b1120] text-white shadow-md'
                    : 'border-gray-200 bg-gray-50/60 text-[#0b1120] hover:border-[#c5a059]'
                }`}
              >
                <span className="text-xs font-black tracking-wide uppercase">
                  Estadía 100% Pagada (20% + 80%)
                </span>
                <span
                  className={`mt-0.5 text-[11px] ${
                    formData.paymentMode === 'FULLY_PAID' ? 'text-[#c5a059]' : 'text-gray-500'
                  }`}
                >
                  Comprueba el pago total ($0.00 pendiente)
                </span>
              </button>
            </div>
          </div>

          {/* 2. Selección de Propiedad y Dirección */}
          <div className="space-y-4 border-t border-gray-100 pt-4">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[#c5a059]" />
              <span className="text-[11px] font-black tracking-widest text-[#0b1120] uppercase">
                2. Propiedad (Datos Extraídos Automáticamente)
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="receipt-listing-select"
                  className="mb-1.5 block text-xs font-bold text-[#0b1120]"
                >
                  Seleccionar Propiedad
                </label>
                <select
                  id="receipt-listing-select"
                  value={formData.listingId}
                  onChange={(e) => handleSelectListing(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm font-bold text-[#0b1120] focus:border-[#c5a059] focus:bg-white focus:outline-none"
                >
                  {listings.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title} — {item.city}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="receipt-address-input"
                  className="mb-1.5 block text-xs font-bold text-[#0b1120]"
                >
                  Dirección a mostrar en el PDF (Extraída de la propiedad · Editable)
                </label>
                <input
                  id="receipt-address-input"
                  type="text"
                  value={formData.listingAddress}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, listingAddress: e.target.value }))
                  }
                  placeholder="Ej: Conjunto Residencial Guaica Real, Lechería"
                  className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-medium text-[#0b1120] focus:border-[#c5a059] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* 3. Datos Manuales del Huésped y Empresa */}
          <div className="space-y-4 border-t border-gray-100 pt-4">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-[#c5a059]" />
              <span className="text-[11px] font-black tracking-widest text-[#0b1120] uppercase">
                3. Datos del Huésped / Empresa (Manual)
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="receipt-guest-name"
                  className="mb-1.5 block text-xs font-bold text-[#0b1120]"
                >
                  Nombre y Apellido del Huésped *
                </label>
                <input
                  id="receipt-guest-name"
                  type="text"
                  required
                  value={formData.guestName}
                  onChange={(e) => setFormData((prev) => ({ ...prev, guestName: e.target.value }))}
                  placeholder="Ej: Glenda Bates"
                  className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-bold text-[#0b1120] focus:border-[#c5a059] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="receipt-guest-doc"
                  className="mb-1.5 block text-xs font-bold text-[#0b1120]"
                >
                  Cédula / Pasaporte / DNI
                </label>
                <input
                  id="receipt-guest-doc"
                  type="text"
                  value={formData.guestDocumentId}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, guestDocumentId: e.target.value }))
                  }
                  placeholder="Ej: C.I. 8879802"
                  className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-medium text-[#0b1120] focus:border-[#c5a059] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="receipt-company-name"
                  className="mb-1.5 flex items-center gap-1 text-xs font-bold text-gray-600"
                >
                  <Briefcase className="h-3.5 w-3.5 text-gray-400" />
                  <span>Empresa / Razón Social (Opcional)</span>
                </label>
                <input
                  id="receipt-company-name"
                  type="text"
                  value={formData.companyName}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, companyName: e.target.value }))
                  }
                  placeholder="Solo si requiere nombre de empresa"
                  className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-medium text-[#0b1120] focus:border-[#c5a059] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="receipt-company-tax"
                  className="mb-1.5 block text-xs font-bold text-gray-600"
                >
                  RIF / NIT de la Empresa (Opcional)
                </label>
                <input
                  id="receipt-company-tax"
                  type="text"
                  value={formData.companyTaxId}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, companyTaxId: e.target.value }))
                  }
                  placeholder="Ej: J-12345678-9"
                  className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-medium text-[#0b1120] focus:border-[#c5a059] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* 4. Fechas de Estadía */}
          <div className="space-y-4 border-t border-gray-100 pt-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#c5a059]" />
                <span className="text-[11px] font-black tracking-widest text-[#0b1120] uppercase">
                  4. Fechas de la Estadía
                </span>
              </div>
              <span className="rounded-full bg-[#0b1120] px-3 py-1 text-[11px] font-black text-[#c5a059]">
                {totals.totalNights} {totals.totalNights === 1 ? 'Noche' : 'Noches'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="receipt-checkin-date"
                  className="mb-1.5 block text-xs font-bold text-[#0b1120]"
                >
                  Fecha de Entrada (Check-In)
                </label>
                <input
                  id="receipt-checkin-date"
                  type="date"
                  value={formData.checkInDate}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, checkInDate: e.target.value }))
                  }
                  className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-bold text-[#0b1120] focus:border-[#c5a059] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="receipt-checkout-date"
                  className="mb-1.5 block text-xs font-bold text-[#0b1120]"
                >
                  Fecha de Salida (Check-Out)
                </label>
                <input
                  id="receipt-checkout-date"
                  type="date"
                  value={formData.checkOutDate}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, checkOutDate: e.target.value }))
                  }
                  className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-bold text-[#0b1120] focus:border-[#c5a059] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="receipt-guests-count"
                  className="mb-1.5 block text-xs font-bold text-[#0b1120]"
                >
                  Nro. de Huéspedes
                </label>
                <input
                  id="receipt-guests-count"
                  type="number"
                  min={1}
                  max={20}
                  value={formData.guestsCount}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      guestsCount: Math.max(1, Number(e.target.value) || 1),
                    }))
                  }
                  className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-bold text-[#0b1120] focus:border-[#c5a059] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* 5. Montos Manuales Dinámicos */}
          <div className="space-y-4 border-t border-gray-100 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-[#c5a059]" />
                <span className="text-[11px] font-black tracking-widest text-[#0b1120] uppercase">
                  5. Precio Manual y Desglose (USD)
                </span>
              </div>

              <button
                type="button"
                onClick={handleApply20PercentDeposit}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-gray-200 bg-gray-50 px-3 py-1.5 text-[11px] font-bold text-[#0b1120] transition-colors hover:border-[#c5a059] hover:bg-[#c5a059]/10"
              >
                <Percent className="h-3.5 w-3.5 text-[#c5a059]" />
                <span>Autocalcular 20% (${(totals.totalAmountUsd * 0.2).toFixed(2)})</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="receipt-accommodation-usd"
                  className="mb-1.5 block text-xs font-bold text-[#0b1120]"
                >
                  Alojamiento ($ USD)
                </label>
                <input
                  id="receipt-accommodation-usd"
                  type="number"
                  step="0.01"
                  min={0}
                  value={formData.accommodationAmountUsd}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      accommodationAmountUsd: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-black text-[#0b1120] focus:border-[#c5a059] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="receipt-cleaning-usd"
                  className="mb-1.5 block text-xs font-bold text-[#0b1120]"
                >
                  Limpieza Pago Único ($ USD)
                </label>
                <input
                  id="receipt-cleaning-usd"
                  type="number"
                  step="0.01"
                  min={0}
                  value={formData.cleaningFeeUsd}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      cleaningFeeUsd: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-black text-[#0b1120] focus:border-[#c5a059] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="receipt-deposit-usd"
                  className="mb-1.5 block text-xs font-bold text-[#0b1120]"
                >
                  Anticipo Acordado ($ USD)
                </label>
                <input
                  id="receipt-deposit-usd"
                  type="number"
                  step="0.01"
                  min={0}
                  value={formData.depositAmountUsd}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      depositAmountUsd: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="min-h-[44px] w-full rounded-xl border border-[#c5a059] bg-[#c5a059]/5 px-3.5 py-2 text-sm font-black text-[#0b1120] focus:border-[#0b1120] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="receipt-payment-ref"
                  className="mb-1.5 block text-xs font-bold text-gray-600"
                >
                  Referencia / Método de Pago (Opcional)
                </label>
                <input
                  id="receipt-payment-ref"
                  type="text"
                  value={formData.paymentReference}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, paymentReference: e.target.value }))
                  }
                  placeholder="Ej: ZELLE / PAGO MOVIL / EFECTIVO"
                  className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-medium text-[#0b1120] focus:border-[#c5a059] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="receipt-control-number"
                  className="mb-1.5 block text-xs font-bold text-gray-600"
                >
                  Código de Control del Recibo
                </label>
                <input
                  id="receipt-control-number"
                  type="text"
                  value={formData.receiptNumber}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, receiptNumber: e.target.value }))
                  }
                  className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-mono font-bold text-[#0b1120] focus:border-[#c5a059] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="receipt-payment-note"
                className="mb-1.5 block text-xs font-bold text-gray-600"
              >
                Condición de Pago en el Comprobante
              </label>
              <textarea
                id="receipt-payment-note"
                rows={2}
                value={formData.paymentMethodNote}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, paymentMethodNote: e.target.value }))
                }
                className="w-full rounded-xl border border-gray-200 bg-white p-3 text-xs font-medium text-[#0b1120] focus:border-[#c5a059] focus:outline-none"
              />
            </div>
          </div>

          {/* Botones de Acción */}
          <div className="flex flex-col gap-3 border-t border-gray-100 pt-4 sm:flex-row">
            <button
              type="submit"
              className="flex min-h-[48px] flex-1 items-center justify-center gap-2.5 rounded-2xl bg-[#0b1120] px-6 py-3 text-xs font-black tracking-widest text-[#c5a059] uppercase shadow-lg transition-all hover:bg-[#c5a059] hover:text-[#0b1120] focus-visible:ring-2 focus-visible:ring-[#0b1120] focus-visible:outline-none"
            >
              <Download className="h-4 w-4" />
              <span>Generar y Descargar PDF</span>
            </button>

            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-gray-200 bg-white px-5 py-3 text-xs font-black tracking-widest text-[#0b1120] uppercase transition-all hover:border-[#0b1120] focus-visible:ring-2 focus-visible:ring-[#0b1120] focus-visible:outline-none"
            >
              {copiedWa ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  <span>Copiado WA</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-[#c5a059]" />
                  <span>Copiar Mensaje WhatsApp</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Columna Derecha: Vista Previa en Vivo del Documento PDF */}
        <div className="lg:col-span-5">
          <div className="sticky top-6 overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-xl">
            {/* Header PDF Preview */}
            <div className="bg-[#0b1120] p-6 text-white">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#c5a059] bg-white p-1.5 shadow-sm">
                    <img
                      src="/brand/isotype.png"
                      alt="VeneStay"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div>
                    <p className="text-xl font-black tracking-tight text-white">
                      Vene<span className="text-[#c5a059]">Stay</span>
                    </p>
                    <p className="mt-0.5 text-[9.5px] font-bold tracking-widest text-gray-300 uppercase">
                      Alquileres Premium · Comprobante de Estadía
                    </p>
                  </div>
                </div>
                <div className="shrink-0 rounded-lg border border-[#c5a059] bg-[#c5a059]/20 px-3 py-1 text-right">
                  <p className="text-[10px] font-black tracking-wider text-white uppercase">
                    {formData.paymentMode === 'FULLY_PAID'
                      ? 'ESTADÍA PAGADA 100%'
                      : 'RESERVA Y ANTICIPO'}
                  </p>
                  <p className="text-[9px] font-mono text-gray-300">{formData.receiptNumber}</p>
                </div>
              </div>
            </div>

            {/* Cuerpo Preview */}
            <div className="space-y-4 p-6">
              <div>
                <h4 className="text-base leading-snug font-black break-words text-[#0b1120]">
                  {formData.listingTitle || 'Propiedad VeneStay'}
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-gray-500">
                  Dirección: {formData.listingAddress}
                </p>
              </div>

              {/* Caja Titular */}
              <div className="rounded-2xl border border-[#c5a059]/50 bg-[#FAF5EB] p-3.5">
                <p className="text-[9px] font-black tracking-widest text-[#c5a059] uppercase">
                  Datos del Huésped / Titular de la Estadía
                </p>
                <p className="mt-1 text-sm font-black text-[#0b1120]">
                  {formData.guestName || 'Nombre del Huésped'}
                  {formData.guestDocumentId
                    ? ` · ${formatGuestDocumentDisplay(formData.guestDocumentId)}`
                    : ''}
                </p>
                {(formData.companyName || formData.companyTaxId) && (
                  <p className="mt-1 text-xs font-medium text-gray-600">
                    {formData.companyName}
                    {formData.companyTaxId ? ` · RIF: ${formData.companyTaxId}` : ''}
                  </p>
                )}
              </div>

              {/* Fechas y Horarios */}
              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-gray-200 bg-gray-50 p-3.5">
                <div>
                  <p className="text-[9px] font-black text-gray-500 uppercase">Estadía</p>
                  <p className="text-sm font-black text-[#0b1120]">
                    {totals.totalNights} {totals.totalNights === 1 ? 'Noche' : 'Noches'}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-gray-600">
                    {formData.checkInDate} → {formData.checkOutDate}
                  </p>
                </div>
                <div className="border-l border-gray-200 pl-3">
                  <p className="text-[9px] font-black text-gray-500 uppercase">Horarios</p>
                  <p className="mt-0.5 text-xs font-bold text-[#0b1120]">
                    Entrada: {formData.checkInTime}
                  </p>
                  <p className="text-xs font-bold text-[#0b1120]">
                    Salida: {formData.checkOutTime}
                  </p>
                </div>
              </div>

              {/* Estado verde */}
              <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <div>
                  <p className="text-xs font-black text-emerald-900">
                    {formData.paymentMode === 'FULLY_PAID'
                      ? 'Estadía verificada y pagada en su totalidad (100%)'
                      : `Reserva confirmada con anticipo acordado de $${totals.depositAmountUsd.toFixed(2)} USD`}
                  </p>
                  <p className="mt-0.5 text-[11px] text-emerald-800">
                    {formData.paymentMode === 'FULLY_PAID'
                      ? 'Comprobante de pago total de alojamiento sin saldo pendiente.'
                      : `Saldo pendiente al recibir las llaves: $${totals.remainingBalanceUsd.toFixed(2)} USD.`}
                  </p>
                </div>
              </div>

              {/* Tabla de Desglose */}
              <div className="space-y-2 rounded-2xl border border-gray-200 bg-gray-50 p-4 text-xs">
                <div className="flex justify-between font-medium text-gray-700">
                  <span>
                    Alojamiento ({totals.totalNights}{' '}
                    {totals.totalNights === 1 ? 'noche' : 'noches'})
                  </span>
                  <span className="font-bold">${totals.accommodationAmountUsd.toFixed(2)} USD</span>
                </div>

                {totals.cleaningFeeUsd > 0 && (
                  <div className="flex justify-between border-t border-gray-200 pt-2 font-medium text-gray-700">
                    <span>Limpieza (pago único)</span>
                    <span className="font-bold">${totals.cleaningFeeUsd.toFixed(2)} USD</span>
                  </div>
                )}

                <div className="flex justify-between border-t border-gray-300 pt-2 text-sm font-black text-[#0b1120]">
                  <span>Total Estadía</span>
                  <span>${totals.totalAmountUsd.toFixed(2)} USD</span>
                </div>

                <div className="flex justify-between border-t border-gray-200 pt-2 font-bold text-[#c5a059]">
                  <span>Anticipo Acordado (Recibido)</span>
                  <span>${totals.depositAmountUsd.toFixed(2)} USD</span>
                </div>

                {formData.paymentMode === 'FULLY_PAID' ? (
                  <div className="flex justify-between border-t border-gray-200 pt-2 font-black text-emerald-700">
                    <span>Liquidación Check-in (${totals.remainingBalanceUsd.toFixed(2)} pagado)</span>
                    <span>Saldo: $0.00 USD</span>
                  </div>
                ) : (
                  <div className="flex justify-between border-t border-gray-200 pt-2 font-black text-[#0b1120]">
                    <span>
                      Saldo pendiente al ingresar
                      {totals.cleaningFeeUsd > 0 ? ' (incl. limpieza)' : ''}
                    </span>
                    <span>${totals.remainingBalanceUsd.toFixed(2)} USD</span>
                  </div>
                )}
              </div>

              <p className="text-center text-[10px] text-gray-400">
                Comprobante administrativo de estadía · Sin información fiscal SENIAT
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StayReceiptGeneratorPanel;
