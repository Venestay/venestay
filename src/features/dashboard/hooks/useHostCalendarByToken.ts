import { useState, useEffect, useCallback, useMemo } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/lib/firebase';
import { Listing } from '@/features/listings/types';
import { UpdateCalendarByTokenPayload } from '@/types';
import { z } from 'zod';
import { toast } from 'sonner';

// ─── Zod Schema ───────────────────────────────────────────────────────────────

const DateStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha inválido');

const BlockRangeSchema = z.object({
  startDate: DateStringSchema,
  endDate: DateStringSchema,
}).refine(
  ({ startDate, endDate }) => startDate <= endDate,
  { message: 'La fecha de inicio no puede ser posterior a la fecha de fin' }
);

// ─── Types ───────────────────────────────────────────────────────────────────

export interface CalendarDayState {
  date: string;         // 'YYYY-MM-DD'
  isBlocked: boolean;   // en blockedDates del listing (bloqueo manual)
  isReserved: boolean;  // tiene booking activo (solo lectura)
  isSelected: boolean;  // parte del rango en curso de selección
  isInRange: boolean;   // entre rangeStart y rangeEnd (highlight visual)
  isCurrentMonth: boolean;
  dayOfMonth: number;
  isPast: boolean;      // true si la fecha es anterior a hoy en Caracas (America/Caracas)
}

export interface UseHostCalendarByTokenReturn {
  days: CalendarDayState[];
  currentMonth: Date;
  goToPrevMonth: () => void;
  goToNextMonth: () => void;
  rangeStart: string | null;
  rangeEnd: string | null;
  hasBlockedInRange: boolean;
  hasAvailableInRange: boolean;
  handleDayClick: (dateStr: string) => void;
  blockSelectedRange: () => Promise<void>;
  unblockSelectedRange: () => Promise<void>;
  clearAll: () => Promise<void>;
  resetRange: () => void;
  isLoading: boolean;
  isSaving: boolean;
  errorMessage: string | null;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export const getTodayCaracasStr = (): string => {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Caracas',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date()); // 'YYYY-MM-DD'
};

const toDateStr = (d: Date): string => d.toISOString().split('T')[0];

const getDaysInRange = (start: string, end: string): string[] => {
  const result: string[] = [];
  const current = new Date(start + 'T12:00:00');
  const last = new Date(end + 'T12:00:00');
  while (current <= last) {
    result.push(toDateStr(current));
    current.setDate(current.getDate() + 1);
  }
  return result;
};

const buildMonthDays = (
  month: Date,
  blockedDates: Set<string>,
  reservedDates: Set<string>,
  rangeStart: string | null,
  rangeEnd: string | null
): CalendarDayState[] => {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const todayCaracas = getTodayCaracasStr();

  const firstDay = new Date(year, monthIndex, 1);
  const startPad = (firstDay.getDay() + 6) % 7;

  const lastDay = new Date(year, monthIndex + 1, 0);
  const endPad = (7 - (lastDay.getDay() + 6) % 7 - 1) % 7;

  const days: CalendarDayState[] = [];

  for (let i = startPad - 1; i >= 0; i--) {
    const d = new Date(year, monthIndex, -i);
    const dateStr = toDateStr(d);
    days.push({
      date: dateStr,
      isBlocked: false,
      isReserved: false,
      isSelected: false,
      isInRange: false,
      isCurrentMonth: false,
      dayOfMonth: d.getDate(),
      isPast: dateStr < todayCaracas,
    });
  }

  for (let day = 1; day <= lastDay.getDate(); day++) {
    const d = new Date(year, monthIndex, day);
    const dateStr = toDateStr(d);

    const inRange =
      rangeStart !== null && rangeEnd !== null
        ? dateStr >= rangeStart && dateStr <= rangeEnd
        : rangeStart !== null
          ? dateStr === rangeStart
          : false;

    days.push({
      date: dateStr,
      isBlocked: blockedDates.has(dateStr),
      isReserved: reservedDates.has(dateStr),
      isSelected: dateStr === rangeStart || dateStr === rangeEnd,
      isInRange: inRange,
      isCurrentMonth: true,
      dayOfMonth: day,
      isPast: dateStr < todayCaracas,
    });
  }

  for (let i = 1; i <= endPad; i++) {
    const d = new Date(year, monthIndex + 1, i);
    const dateStr = toDateStr(d);
    days.push({
      date: dateStr,
      isBlocked: false,
      isReserved: false,
      isSelected: false,
      isInRange: false,
      isCurrentMonth: false,
      dayOfMonth: d.getDate(),
      isPast: dateStr < todayCaracas,
    });
  }

  return days;
};

// ─── Hook ─────────────────────────────────────────────────────────────────────

export const useHostCalendarByToken = (listing: Listing, token: string): UseHostCalendarByTokenReturn => {
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [reservedDates, setReservedDates] = useState<Set<string>>(new Set());
  const [blockedDates, setBlockedDates] = useState<Set<string>>(
    new Set(listing.blockedDates ?? [])
  );
  const [rangeStart, setRangeStart] = useState<string | null>(null);
  const [rangeEnd, setRangeEnd] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setBlockedDates(new Set(listing.blockedDates ?? []));
  }, [listing.blockedDates]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);

    const getReservedDatesByToken = httpsCallable<{ listingId: string; token: string }, { reservedDates: { start: string; end: string; type: string }[] }>(functions, 'getReservedDatesByToken');
    
    getReservedDatesByToken({ listingId: listing.id, token })
      .then((result) => {
        if (cancelled) return;
        const set = new Set<string>();
        result.data.reservedDates.forEach(({ start, end }) => {
          const startStr = start.split('T')[0];
          const endStr = end.split('T')[0];
          getDaysInRange(startStr, endStr).forEach((d) => set.add(d));
        });
        setReservedDates(set);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('useHostCalendarByToken: Error cargando reservas', err);
        setErrorMessage('No se pudieron cargar las reservas activas.');
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => { cancelled = true; };
  }, [listing.id, token]);

  const days = useMemo(
    () => buildMonthDays(currentMonth, blockedDates, reservedDates, rangeStart, rangeEnd),
    [currentMonth, blockedDates, reservedDates, rangeStart, rangeEnd]
  );

  const selectedRangeDays = useMemo(() => {
    if (!rangeStart) return [];
    const end = rangeEnd ?? rangeStart;
    return getDaysInRange(rangeStart, end);
  }, [rangeStart, rangeEnd]);

  const hasBlockedInRange = useMemo(() => {
    if (selectedRangeDays.length === 0) return false;
    return selectedRangeDays.some((d) => blockedDates.has(d));
  }, [selectedRangeDays, blockedDates]);

  const hasAvailableInRange = useMemo(() => {
    if (selectedRangeDays.length === 0) return false;
    return selectedRangeDays.some((d) => !blockedDates.has(d) && !reservedDates.has(d));
  }, [selectedRangeDays, blockedDates, reservedDates]);

  const goToPrevMonth = useCallback(() => {
    setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  }, []);

  const goToNextMonth = useCallback(() => {
    setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  }, []);

  const handleDayClick = useCallback((dateStr: string) => {
    const todayCaracas = getTodayCaracasStr();
    if (dateStr < todayCaracas || reservedDates.has(dateStr)) return;

    setRangeStart((prevStart) => {
      if (prevStart === null) {
        setRangeEnd(null);
        return dateStr;
      }
      if (rangeEnd !== null) {
        setRangeEnd(null);
        return dateStr;
      }
      if (dateStr >= prevStart) {
        setRangeEnd(dateStr);
        return prevStart;
      } else {
        setRangeEnd(null);
        return dateStr;
      }
    });
  }, [reservedDates, rangeEnd]);

  const resetRange = useCallback(() => {
    setRangeStart(null);
    setRangeEnd(null);
  }, []);

  const callUpdateCalendar = useCallback(async (newBlockedDates: string[]) => {
    const updateFn = httpsCallable<UpdateCalendarByTokenPayload, unknown>(functions, 'updateCalendarByToken');
    await updateFn({
      listingId: listing.id,
      token: token,
      blockedDates: newBlockedDates,
    });
  }, [listing.id, token]);

  const blockSelectedRange = useCallback(async () => {
    const startDate = rangeStart;
    const endDate = rangeEnd ?? rangeStart;

    if (!startDate) return;

    const validation = BlockRangeSchema.safeParse({ startDate, endDate });

    if (!validation.success) {
      toast.error(validation.error.issues[0].message);
      return;
    }

    const newDays = getDaysInRange(startDate, endDate);
    const merged = new Set([...blockedDates, ...newDays]);

    setIsSaving(true);
    try {
      await callUpdateCalendar([...merged]);
      setBlockedDates(merged);
      setRangeStart(null);
      setRangeEnd(null);
      toast.success(`${newDays.length} día${newDays.length !== 1 ? 's' : ''} bloqueado${newDays.length !== 1 ? 's' : ''} correctamente`, {
        description: `Del ${startDate} al ${endDate}`,
        style: { background: '#0b1120', color: '#c5a059', border: '1px solid #c5a059' },
      });
    } catch (err: unknown) {
      console.error('useHostCalendarByToken: Error guardando bloqueo', err);
      toast.error((err as Error)?.message || 'Error al guardar el bloqueo. Inténtalo de nuevo.');
    } finally {
      setIsSaving(false);
    }
  }, [rangeStart, rangeEnd, blockedDates, callUpdateCalendar]);

  const unblockSelectedRange = useCallback(async () => {
    const startDate = rangeStart;
    const endDate = rangeEnd ?? rangeStart;

    if (!startDate) return;

    const validation = BlockRangeSchema.safeParse({ startDate, endDate });

    if (!validation.success) {
      toast.error(validation.error.issues[0].message);
      return;
    }

    const daysToUnblock = getDaysInRange(startDate, endDate);
    const updatedSet = new Set(blockedDates);
    daysToUnblock.forEach((d) => updatedSet.delete(d));

    setIsSaving(true);
    try {
      await callUpdateCalendar([...updatedSet]);
      setBlockedDates(updatedSet);
      setRangeStart(null);
      setRangeEnd(null);
      toast.success(
        `${daysToUnblock.length} día${daysToUnblock.length !== 1 ? 's' : ''} desbloqueado${daysToUnblock.length !== 1 ? 's' : ''} correctamente`,
        {
          description: `Del ${startDate} al ${endDate}`,
          style: { background: '#0b1120', color: '#c5a059', border: '1px solid #c5a059' },
        }
      );
    } catch (err: unknown) {
      console.error('useHostCalendarByToken: Error guardando desbloqueo', err);
      toast.error((err as Error)?.message || 'Error al desbloquear el rango. Inténtalo de nuevo.');
    } finally {
      setIsSaving(false);
    }
  }, [rangeStart, rangeEnd, blockedDates, callUpdateCalendar]);

  const clearAll = useCallback(async () => {
    setIsSaving(true);
    try {
      await callUpdateCalendar([]);
      setBlockedDates(new Set());
      setRangeStart(null);
      setRangeEnd(null);
      toast.success('Todos los bloqueos manuales eliminados', {
        style: { background: '#0b1120', color: '#c5a059', border: '1px solid #c5a059' },
      });
    } catch (err: unknown) {
      console.error('useHostCalendarByToken: Error limpiando calendario', err);
      toast.error((err as Error)?.message || 'Error al limpiar el calendario.');
    } finally {
      setIsSaving(false);
    }
  }, [callUpdateCalendar]);

  return {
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
  };
};
