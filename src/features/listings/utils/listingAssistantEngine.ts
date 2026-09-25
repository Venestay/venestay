import { addDays, nextFriday, nextMonday, format } from 'date-fns';
import { es } from 'date-fns/locale';

export type TripReasonKey = 'vacaciones' | 'trabajo' | 'familiar' | 'relax';

export interface TripReasonOption {
  key: TripReasonKey;
  label: string;
  tag: string;
  phrase: string;
}

export interface CompanionTierOption {
  id: string;
  label: string;
  guestsCount: number;
  phrase: string;
}

export type DateSuggestionType = 'weekend' | 'nextweek' | 'nextmonth' | 'custom';

export interface DateSuggestionOption {
  type: DateSuggestionType;
  label: string;
  badge: string;
  startDate: Date | null;
  endDate: Date | null;
  nightsCount: number;
  phrase: string;
}

export const TRIP_REASONS: TripReasonOption[] = [
  {
    key: 'vacaciones',
    label: 'Vacaciones',
    tag: '🏖️ Vacaciones',
    phrase: 'unas vacaciones de descanso',
  },
  {
    key: 'trabajo',
    label: 'Trabajo',
    tag: '💼 Trabajo',
    phrase: 'compromisos profesionales y trabajo',
  },
  {
    key: 'familiar',
    label: 'Familiar',
    tag: '👨‍👩‍👧 Familiar',
    phrase: 'un viaje y visita familiar',
  },
  {
    key: 'relax',
    label: 'Descanso',
    tag: '💆 Relax',
    phrase: 'una escapada tranquila de fin de semana',
  },
];

/**
 * Genera opciones de acompañantes dinámicamente basadas en la capacidad máxima del inmueble.
 */
export function getCompanionOptionsForListing(maxGuests: number = 6): CompanionTierOption[] {
  const safeMax = Math.max(1, maxGuests);
  const options: CompanionTierOption[] = [];

  // Nivel 1: Solo
  options.push({
    id: 'solo',
    label: '👤 1 Viajero (Solo)',
    guestsCount: 1,
    phrase: 'Viajo solo',
  });

  // Nivel 2: Pareja (si capacidad >= 2)
  if (safeMax >= 2) {
    options.push({
      id: 'couple',
      label: '👫 2 Viajeros (En pareja)',
      guestsCount: 2,
      phrase: 'Viajamos en pareja',
    });
  }

  // Nivel 3: Familia / Pequeño grupo (3 o 4)
  if (safeMax >= 3) {
    const count = Math.min(4, safeMax);
    const label = safeMax >= 4 ? '👨‍👩‍👦 3-4 Viajeros (Familia)' : '👨‍👩‍👦 3 Viajeros (Familia)';
    options.push({
      id: 'family',
      label,
      guestsCount: count,
      phrase: `Viajamos en familia (${count} personas)`,
    });
  }

  // Nivel 4: Grupo mayor (5 a maxGuests)
  if (safeMax >= 5) {
    options.push({
      id: 'group',
      label: `👥 5-${safeMax} Viajeros (Grupo)`,
      guestsCount: safeMax,
      phrase: `Viajamos en grupo (${safeMax} personas)`,
    });
  }

  return options;
}

/**
 * Genera sugerencias de fechas automáticas para el Paso 3.
 */
export function getDateSuggestions(referenceDate: Date = new Date()): DateSuggestionOption[] {
  // 1. Este fin de semana (Próximo viernes a domingo - 2 noches)
  const friday = nextFriday(referenceDate);
  const sunday = addDays(friday, 2);

  // 2. Próxima semana (Lunes a viernes de la próxima semana - 4 noches)
  const mondayNext = nextMonday(friday);
  const fridayNext = addDays(mondayNext, 4);

  // 3. Próximo mes (Aproximadamente en 30 días, viernes a domingo)
  const nextMonthBase = addDays(referenceDate, 30);
  const monthFriday = nextFriday(nextMonthBase);
  const monthSunday = addDays(monthFriday, 2);

  return [
    {
      type: 'weekend',
      label: '📅 Este fin de semana',
      badge: '2 noches',
      startDate: friday,
      endDate: sunday,
      nightsCount: 2,
      phrase: 'este fin de semana',
    },
    {
      type: 'nextweek',
      label: '📅 Próxima semana',
      badge: '4 noches',
      startDate: mondayNext,
      endDate: fridayNext,
      nightsCount: 4,
      phrase: 'la próxima semana',
    },
    {
      type: 'nextmonth',
      label: '📅 Próximo mes',
      badge: 'Fin de semana',
      startDate: monthFriday,
      endDate: monthSunday,
      nightsCount: 2,
      phrase: 'el próximo mes',
    },
    {
      type: 'custom',
      label: '🗓️ Elegir en calendario',
      badge: 'Manual',
      startDate: null,
      endDate: null,
      nightsCount: 0,
      phrase: 'las fechas indicadas en la solicitud',
    },
  ];
}

/**
 * Compila el mensaje formal de presentación al anfitrión garantizando >50 caracteres.
 */
export function compilePresentationMessage(params: {
  reasonPhrase: string;
  companionPhrase: string;
  datePhrase: string;
  startDate?: Date | null;
  endDate?: Date | null;
}): string {
  let dateText = params.datePhrase;

  if (params.startDate && params.endDate) {
    const startFmt = format(params.startDate, "d 'de' MMMM", { locale: es });
    const endFmt = format(params.endDate, "d 'de' MMMM", { locale: es });
    dateText = `del ${startFmt} al ${endFmt}`;
  }

  return `¡Hola! ${params.companionPhrase} por motivo de ${params.reasonPhrase} para ${dateText}. Nos encantó su propiedad y sus excelentes comodidades; cuidaremos todo con mucho respeto y cumpliremos las normas de la casa. Esperamos contar con su aprobación. ¡Muchas gracias!`;
}

/**
 * Explicación estructurada del modelo de alquiler y pago 20/80 de VeneStay.
 */
export function getHowToRentInfo(): {
  title: string;
  steps: { stepNumber: number; title: string; description: string }[];
} {
  return {
    title: 'Cómo Alquilar en VeneStay & Modelo de Pago 20/80',
    steps: [
      {
        stepNumber: 1,
        title: 'Solicitas sin cobros previos',
        description:
          'Tu dinero nunca sale de tu bolsillo hoy. El anfitrión tiene hasta 24 horas para aceptar tu solicitud.',
      },
      {
        stepNumber: 2,
        title: 'Anticipo protegido del 20%',
        description:
          'Una vez aprobada tu estadía, abonas únicamente el 20% como anticipo en custodia garantizada de VeneStay.',
      },
      {
        stepNumber: 3,
        title: 'Saldo al llegar (80%)',
        description:
          'El 80% restante no lo pagas hasta el día de tu llegada directamente al anfitrión tras verificar que el inmueble está impecable.',
      },
    ],
  };
}
