import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  X,
  Lock,
  Unlock,
  CheckCircle,
  CalendarX,
  CalendarCheck,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import { Listing } from '@/features/listings/types';
import { getListingByIdAndToken } from '@/services/listing-service';
import { useHostCalendarByToken } from '@/features/dashboard/hooks/useHostCalendarByToken';
import { cn } from '@/lib/utils';

// ─── Constants ───────────────────────────────────────────────────────────────

const WEEK_DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

// ─── Component ───────────────────────────────────────────────────────────────

const HostCalendarCalendar: React.FC<{ listing: Listing; token: string }> = ({ listing, token }) => {
  const {
    days,
    currentMonth,
    goToPrevMonth,
    goToNextMonth,
    rangeStart,
    rangeEnd,
    hasBlockedInRange,
    hasAvailableInRange,
    handleDayClick,
    blockSelectedRange,
    unblockSelectedRange,
    clearAll,
    resetRange,
    isLoading,
    isSaving,
    errorMessage,
  } = useHostCalendarByToken(listing, token);

  const monthLabel = `${MONTH_NAMES[currentMonth.getMonth()]} ${currentMonth.getFullYear()}`;
  const truncatedTitle = listing.title.length > 50
    ? listing.title.slice(0, 48) + '…'
    : listing.title;

  const blockedCount = listing.blockedDates?.length ?? 0;

  const getDayAriaLabel = (date: string, isReserved: boolean, isBlocked: boolean, isPast: boolean) => {
    const [year, month, day] = date.split('-').map(Number);
    const d = new Date(year, month - 1, day);
    const formatted = d.toLocaleDateString('es-VE', { day: 'numeric', month: 'long', year: 'numeric' });
    if (isPast) return `Fecha pasada (${formatted})`;
    if (isReserved) return `Reservado el ${formatted}`;
    if (isBlocked) return `Bloqueado manualmente el ${formatted}`;
    return `Seleccionar ${formatted}`;
  };

  return (
    <div className="mx-auto max-w-3xl overflow-hidden rounded-3xl bg-white shadow-xl sm:border sm:border-gray-100">
      {/* ── Header ── */}
      <div className="flex shrink-0 items-center gap-4 border-b border-gray-100 px-6 py-5">
        {listing.images?.[0] && (
          <img 
            src={listing.images[0]} 
            alt={listing.title} 
            className="h-16 w-16 shrink-0 rounded-xl object-cover" 
          />
        )}
        <div className="min-w-0">
          <p className="text-[10px] font-black tracking-[0.3em] uppercase text-[#c5a059]">
            Gestión de Disponibilidad
          </p>
          <h2 className="mt-0.5 truncate text-lg font-black tracking-tight text-[#0b1120]">
            {truncatedTitle}
          </h2>
          <p className="text-xs font-medium text-gray-500 mt-0.5">
            {listing.city}
          </p>
        </div>
      </div>

      {/* ── Scrollable body ── */}
      <div className="px-6 py-6">
        {/* Error banner */}
        {errorMessage && (
          <div className="mb-6 flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Month navigator */}
        <div className="mb-6 flex items-center justify-between">
          <button
            onClick={goToPrevMonth}
            aria-label="Mes anterior"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 text-gray-500 transition-colors hover:border-[#c5a059] hover:text-[#c5a059]"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <span className="text-base font-black tracking-wide text-[#0b1120]">
            {monthLabel}
          </span>
          <button
            onClick={goToNextMonth}
            aria-label="Mes siguiente"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 text-gray-500 transition-colors hover:border-[#c5a059] hover:text-[#c5a059]"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* Week day headers */}
        <div className="mb-3 grid grid-cols-7 gap-2">
          {WEEK_DAYS.map((d) => (
            <div
              key={d}
              className="text-center text-[11px] font-black uppercase tracking-widest text-gray-400"
            >
              {d}
            </div>
          ))}
        </div>

        {/* Calendar grid */}
        {isLoading ? (
          <div className="flex h-64 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-[#c5a059]" />
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-2">
            {days.map((day) => {
              const isDisabled = !day.isCurrentMonth || day.isReserved || day.isPast;
              const ariaLabel = day.isCurrentMonth
                ? getDayAriaLabel(day.date, day.isReserved, day.isBlocked, day.isPast)
                : undefined;

              return (
                <button
                  key={day.date}
                  disabled={isDisabled}
                  onClick={() => handleDayClick(day.date)}
                  aria-label={ariaLabel}
                  aria-pressed={day.isSelected}
                  className={cn(
                    'relative flex flex-col items-center justify-center rounded-xl transition-all',
                    'aspect-square text-sm font-bold',
                    // Not current month
                    !day.isCurrentMonth && 'cursor-default opacity-20',
                    // Past date
                    day.isCurrentMonth && day.isPast && [
                      'cursor-not-allowed opacity-30 text-gray-400 bg-gray-50',
                    ],
                    // Reserved (read-only)
                    day.isCurrentMonth && !day.isPast && day.isReserved && [
                      'cursor-not-allowed bg-[#0b1120] text-white',
                    ],
                    // Blocked manually
                    day.isCurrentMonth && !day.isPast && day.isBlocked && !day.isReserved && [
                      'bg-[#c5a059] text-[#0b1120] cursor-pointer hover:bg-[#b58f48]',
                    ],
                    // Selected endpoints
                    day.isCurrentMonth && !day.isPast && day.isSelected && !day.isReserved && [
                      'bg-[#0b1120] text-white ring-2 ring-[#c5a059] ring-offset-1 scale-110 z-10',
                    ],
                    // In range (between start and end)
                    day.isCurrentMonth && !day.isPast && day.isInRange && !day.isSelected && !day.isReserved && !day.isBlocked && [
                      'bg-[#c5a059]/20 text-[#0b1120]',
                    ],
                    // Available
                    day.isCurrentMonth && !day.isPast && !day.isBlocked && !day.isReserved && !day.isSelected && !day.isInRange && [
                      'hover:bg-gray-100 text-gray-700 cursor-pointer',
                    ],
                  )}
                >
                  <span>{day.dayOfMonth}</span>
                  {day.isCurrentMonth && !day.isPast && day.isReserved && (
                    <CheckCircle className="absolute bottom-1 right-1 h-3 w-3" aria-hidden="true" />
                  )}
                  {day.isCurrentMonth && !day.isPast && day.isBlocked && !day.isReserved && (
                    <Lock className="absolute bottom-1 right-1 h-3 w-3" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Selection status */}
        <AnimatePresence>
          {rangeStart && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="mt-6 overflow-hidden rounded-2xl border border-[#c5a059]/30 bg-[#c5a059]/5 px-5 py-4"
            >
              <div className="flex items-center justify-between gap-4 text-sm">
                <div className="space-y-1">
                  <p className="text-[11px] font-black uppercase tracking-widest text-[#c5a059]">
                    Rango seleccionado
                  </p>
                  <p className="font-bold text-[#0b1120]">
                    {rangeStart}
                    {rangeEnd && rangeEnd !== rangeStart ? ` → ${rangeEnd}` : ' → (selecciona fin)'}
                  </p>
                </div>
                <button
                  onClick={resetRange}
                  aria-label="Limpiar selección de rango"
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Legend */}
        <div className="mt-8 flex flex-wrap items-center gap-6 border-t border-gray-100 pt-6">
          <div className="flex items-center gap-2">
            <div className="h-5 w-5 rounded-lg bg-[#c5a059] flex items-center justify-center">
              <Lock className="h-3 w-3 text-[#0b1120]" />
            </div>
            <span className="text-xs font-bold text-gray-500">Bloqueado</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-5 w-5 rounded-lg bg-[#0b1120] flex items-center justify-center">
              <CheckCircle className="h-3 w-3 text-white" />
            </div>
            <span className="text-xs font-bold text-gray-500">Reservado</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-5 w-5 rounded-lg border border-gray-200 bg-white" />
            <span className="text-xs font-bold text-gray-500">Disponible</span>
          </div>
        </div>
      </div>

      {/* ── Footer actions ── */}
      <div className="shrink-0 border-t border-gray-100 bg-gray-50/50 px-6 py-5">
        <div className="flex flex-col sm:flex-row gap-4">
          {/* Clear all */}
          <button
            onClick={clearAll}
            disabled={isSaving || blockedCount === 0}
            aria-label={`Limpiar los ${blockedCount} bloqueos manuales de esta propiedad`}
            className={cn(
              'flex items-center justify-center gap-2 rounded-2xl border px-5 py-4 text-xs font-black tracking-widest uppercase transition-all',
              blockedCount === 0
                ? 'border-gray-100 text-gray-300 cursor-not-allowed bg-white'
                : 'border-red-200 text-red-500 bg-white hover:bg-red-50'
            )}
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CalendarX className="h-4 w-4" />
            )}
            <span>Limpiar todo</span>
            {blockedCount > 0 && (
              <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-black text-red-500">
                {blockedCount}
              </span>
            )}
          </button>

          {/* Range actions */}
          <div className="flex flex-1 flex-col sm:flex-row gap-3">
            {/* Unblock range */}
            <button
              onClick={unblockSelectedRange}
              disabled={isSaving || !rangeStart || !hasBlockedInRange}
              aria-label="Desbloquear el rango de fechas seleccionado"
              className={cn(
                'flex flex-1 items-center justify-center gap-2 rounded-2xl px-5 py-4 text-xs font-black tracking-widest uppercase transition-all shadow-sm border',
                rangeStart && hasBlockedInRange && !isSaving
                  ? 'border-amber-500 bg-amber-50 text-amber-900 hover:bg-amber-100'
                  : 'border-gray-200 bg-gray-50 text-gray-300 cursor-not-allowed'
              )}
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Unlock className="h-4 w-4" />
              )}
              <span>Desbloquear Rango</span>
            </button>

            {/* Block range */}
            <button
              onClick={blockSelectedRange}
              disabled={isSaving || !rangeStart || !hasAvailableInRange}
              aria-label="Bloquear el rango de fechas seleccionado"
              className={cn(
                'flex flex-1 items-center justify-center gap-2 rounded-2xl px-5 py-4 text-xs font-black tracking-widest uppercase transition-all shadow-sm',
                rangeStart && hasAvailableInRange && !isSaving
                  ? 'bg-[#0b1120] text-white hover:bg-[#c5a059] hover:text-[#0b1120]'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
              )}
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CalendarCheck className="h-4 w-4" />
              )}
              <span>Bloquear Rango</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default function HostCalendarPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [listing, setListing] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!id || !token) {
      setError(true);
      setLoading(false);
      return;
    }

    getListingByIdAndToken(id, token)
      .then((data) => {
        if (data) {
          setListing(data);
        } else {
          setError(true);
        }
      })
      .catch((err) => {
        console.error('Error al cargar listing:', err);
        setError(true);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [id, token]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <Loader2 className="h-10 w-10 animate-spin text-[#c5a059]" />
      </div>
    );
  }

  if (error || !listing) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 p-6">
        <div className="w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-xl sm:border sm:border-gray-100">
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-red-50">
            <Lock className="h-10 w-10 text-red-500" />
          </div>
          <h1 className="mb-3 text-2xl font-black tracking-tight text-[#0b1120]">
            Acceso no autorizado
          </h1>
          <p className="mb-8 text-gray-500">
            El enlace que has utilizado no es válido o ha expirado. Por seguridad, no podemos mostrar la información del calendario.
          </p>
          <button
            onClick={() => window.open('https://wa.me/584248231260', '_blank')}
            className="w-full flex items-center justify-center h-14 rounded-2xl bg-[#25D366] text-white hover:bg-[#20bd5a] font-bold text-base transition-colors shadow-sm"
          >
            Contactar Soporte (WhatsApp)
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4 sm:py-12">
      <div className="mx-auto max-w-3xl mb-8 flex justify-center">
        {/* Logo minimalista para contexto */}
        <span className="text-2xl font-black tracking-tight text-[#0b1120]">VeneStay</span>
      </div>
      <HostCalendarCalendar listing={listing} token={token as string} />
    </div>
  );
}
