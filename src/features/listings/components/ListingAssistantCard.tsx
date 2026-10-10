import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sparkles,
  HelpCircle,
  X,
  ChevronLeft,
  CheckCircle2,
  Users as UsersIcon,
  ShieldCheck,
} from 'lucide-react';
import { Listing } from '@/types';
import { cn } from '@/lib/utils';
import {
  TRIP_REASONS,
  TripReasonOption,
  getCompanionOptionsForListing,
  CompanionTierOption,
  getDateSuggestions,
  DateSuggestionOption,
  compilePresentationMessage,
  getHowToRentInfo,
} from '../utils/listingAssistantEngine';

interface ListingAssistantCardProps {
  listing: Listing;
  guestMessage: string;
  onMessageChange: (message: string) => void;
  onSyncGuests?: (guestsCount: number) => void;
  onSyncDates?: (startDate: Date, endDate: Date) => void;
  currentStartDate?: Date | null;
  currentEndDate?: Date | null;
}

export const ListingAssistantCard: React.FC<ListingAssistantCardProps> = ({
  listing,
  guestMessage,
  onMessageChange,
  onSyncGuests,
  onSyncDates,
  currentStartDate,
  currentEndDate,
}) => {
  // Estado del Wizard (Desplegado por defecto para guiar al usuario desde el inicio)
  const [isWizardOpen, setIsWizardOpen] = useState(!guestMessage || guestMessage.trim().length === 0);
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);
  const [selectedReason, setSelectedReason] = useState<TripReasonOption | null>(null);
  const [selectedCompanion, setSelectedCompanion] = useState<CompanionTierOption | null>(null);

  // Estado del panel de ayuda 20/80
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  // Opciones calculadas
  const companionOptions = getCompanionOptionsForListing(listing.maxGuests || 6);
  const dateSuggestions = getDateSuggestions();
  const howToRent = getHowToRentInfo();

  // Validación de longitud
  const messageLength = guestMessage.trim().length;
  const isMessageValid = messageLength >= 20;

  // Paso 1: Selección de Motivo
  const handleSelectReason = (reason: TripReasonOption) => {
    setSelectedReason(reason);
    setCurrentStep(2);
  };

  // Paso 2: Selección de Acompañantes y auto-sincronización
  const handleSelectCompanion = (companion: CompanionTierOption) => {
    setSelectedCompanion(companion);
    if (onSyncGuests) {
      onSyncGuests(companion.guestsCount);
    }
    setCurrentStep(3);
  };

  // Paso 3: Selección de Fechas y compilación final
  const handleSelectDate = (dateOption: DateSuggestionOption) => {
    let chosenStart = currentStartDate;
    let chosenEnd = currentEndDate;

    if (dateOption.startDate && dateOption.endDate) {
      chosenStart = dateOption.startDate;
      chosenEnd = dateOption.endDate;
      if (onSyncDates) {
        onSyncDates(dateOption.startDate, dateOption.endDate);
      }
    }

    // Compilar el mensaje de presentación con los 3 datos
    const compiled = compilePresentationMessage({
      reasonPhrase: selectedReason?.phrase || 'unas vacaciones de descanso',
      companionPhrase: selectedCompanion?.phrase || 'Viajamos en pareja',
      datePhrase: dateOption.phrase,
      startDate: chosenStart,
      endDate: chosenEnd,
    });

    onMessageChange(compiled);
    setIsWizardOpen(false);
    setCurrentStep(1);
  };

  const handleStartWizard = () => {
    setIsHelpOpen(false);
    setIsWizardOpen((prev) => !prev);
    setCurrentStep(1);
  };

  const handleToggleHelp = () => {
    setIsWizardOpen(false);
    setIsHelpOpen((prev) => !prev);
  };

  const handleClear = () => {
    onMessageChange('');
    setSelectedReason(null);
    setSelectedCompanion(null);
  };

  return (
    <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-b from-[#fffef9] to-[#fffcf2] p-4 shadow-sm space-y-3 relative">
      {/* CABECERA DEL ASISTENTE */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="relative flex h-7 w-7 items-center justify-center rounded-full bg-brand-navy border border-brand-gold text-brand-gold text-xs font-black shadow-xs">
            V
            <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-500 border border-white" />
          </div>
          <div>
            <div className="text-xs font-black text-brand-navy tracking-tight leading-tight">
              Asistente VeneStay
            </div>
            <div className="text-[9.5px] font-semibold text-amber-800/80">
              Te ayudo a preparar tu solicitud
            </div>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[8.5px] font-black uppercase tracking-wider text-emerald-700">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
          En línea
        </span>
      </div>

      {/* ACCIONES PRINCIPALES (2 BOTONES ENFOCADOS) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleStartWizard}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-black transition-all duration-150 cursor-pointer shadow-xs select-none",
            isWizardOpen
              ? "bg-brand-navy text-white border border-brand-navy"
              : "bg-gradient-to-r from-amber-100 to-amber-200/90 text-amber-950 border border-brand-gold/60 hover:brightness-105 active:scale-98"
          )}
        >
          <Sparkles className="h-3.5 w-3.5 text-amber-600 shrink-0" />
          <span>{isWizardOpen ? 'Cerrar Asistente' : '✍️ Preparar mi mensaje (Paso a paso)'}</span>
        </button>

        <button
          type="button"
          onClick={handleToggleHelp}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all duration-150 cursor-pointer select-none",
            isHelpOpen
              ? "bg-slate-800 text-white border border-slate-800"
              : "bg-white text-slate-700 border border-slate-200 hover:border-brand-gold/50 hover:bg-amber-50/50"
          )}
        >
          <HelpCircle className="h-3.5 w-3.5 text-brand-gold shrink-0" />
          <span>🔑 ¿Cómo alquilar & 20%?</span>
        </button>
      </div>

      {/* PANEL DE AYUDA: CÓMO ALQUILAR & MODELO 20/80 */}
      <AnimatePresence>
        {isHelpOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="rounded-xl border border-brand-gold/40 bg-white p-3.5 shadow-sm text-xs text-slate-700 space-y-2.5"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-[9px] font-black uppercase tracking-wider text-amber-800 flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                Garantía y Pasos de Alquiler
              </span>
              <button
                type="button"
                onClick={() => setIsHelpOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-0.5 rounded-md"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-2">
              {howToRent.steps.map((st) => (
                <div key={st.stepNumber} className="flex items-start gap-2">
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-900 text-[9px] font-black">
                    {st.stepNumber}
                  </span>
                  <div>
                    <strong className="text-[11px] text-brand-navy block font-bold">
                      {st.title}
                    </strong>
                    <span className="text-[10px] text-slate-500 leading-relaxed block">
                      {st.description}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* WIZARD CONVERSACIONAL POR FASES (ESTILO WHATSAPP BOT) */}
      <AnimatePresence>
        {isWizardOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="rounded-xl border border-brand-gold bg-white p-3.5 shadow-sm space-y-2.5 overflow-hidden"
          >
            {/* PASO 1: MOTIVO */}
            {currentStep === 1 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[8.5px] font-black uppercase text-amber-900">
                    Paso 1 de 3
                  </span>
                  <span className="text-[10px] font-bold text-amber-800">
                    Motivo del Viaje
                  </span>
                </div>
                <p className="text-xs font-black text-brand-navy">
                  ¿Cuál es el motivo principal de tu estadía?
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {TRIP_REASONS.map((r) => (
                    <button
                      key={r.key}
                      type="button"
                      onClick={() => handleSelectReason(r)}
                      className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2 text-left text-[11px] font-bold text-slate-700 hover:border-brand-gold hover:bg-amber-50/50 active:scale-98 transition-all cursor-pointer"
                    >
                      <span>{r.tag}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* PASO 2: ACOMPAÑANTES Y CAPACIDAD */}
            {currentStep === 2 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[8.5px] font-black uppercase text-amber-900">
                    Paso 2 de 3
                  </span>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(1)}
                    className="flex items-center gap-0.5 text-[10px] font-bold text-slate-500 hover:text-slate-800"
                  >
                    <ChevronLeft className="h-3 w-3" />
                    Volver
                  </button>
                </div>
                <p className="text-xs font-black text-brand-navy">
                  ¿Quiénes te acompañan? (Capacidad: hasta {listing.maxGuests} personas)
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {companionOptions.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSelectCompanion(c)}
                      className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2 text-left text-[11px] font-bold text-slate-700 hover:border-brand-gold hover:bg-amber-50/50 active:scale-98 transition-all cursor-pointer"
                    >
                      <UsersIcon className="h-3 w-3 text-slate-400 shrink-0" />
                      <span>{c.label}</span>
                    </button>
                  ))}
                </div>
                <span className="text-[9.5px] font-medium text-slate-400 block">
                  💡 Se sincronizará automáticamente el número de huéspedes arriba.
                </span>
              </div>
            )}

            {/* PASO 3: FECHAS */}
            {currentStep === 3 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[8.5px] font-black uppercase text-amber-900">
                    Paso 3 de 3
                  </span>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(2)}
                    className="flex items-center gap-0.5 text-[10px] font-bold text-slate-500 hover:text-slate-800"
                  >
                    <ChevronLeft className="h-3 w-3" />
                    Volver
                  </button>
                </div>
                <p className="text-xs font-black text-brand-navy">
                  ¿Para qué fechas estás planificando tu llegada?
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {dateSuggestions.map((d) => (
                    <button
                      key={d.type}
                      type="button"
                      onClick={() => handleSelectDate(d)}
                      className="flex flex-col rounded-lg border border-slate-200 bg-slate-50 p-2 text-left hover:border-brand-gold hover:bg-amber-50/50 active:scale-98 transition-all cursor-pointer"
                    >
                      <span className="text-[11px] font-bold text-slate-800">
                        {d.label}
                      </span>
                      <span className="text-[9px] text-slate-400 font-medium">
                        {d.badge}
                      </span>
                    </button>
                  ))}
                </div>
                <span className="text-[9.5px] font-medium text-slate-400 block">
                  💡 Las fechas sugeridas se autoseleccionan arriba (también puedes ajustarlas en el calendario).
                </span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* CAMPO DE MENSAJE ASISTIDO Y EDITABLE */}
      <div className="space-y-1.5">
        <div className="flex justify-between items-baseline">
          <label className="text-[8.5px] font-black tracking-[0.12em] uppercase text-slate-400">
            Mensaje al Anfitrión (Mín. 20 caracteres)
          </label>
          <span
            className={cn(
              "text-[9px] font-bold select-none",
              isMessageValid ? "text-emerald-600" : "text-amber-600"
            )}
          >
            {messageLength} / 500 {isMessageValid && '(Válido ✅)'}
          </span>
        </div>

        <textarea
          required
          rows={3}
          value={guestMessage}
          onChange={(e) => onMessageChange(e.target.value.slice(0, 500))}
          placeholder="Preséntate con el anfitrión o pulsa 'Preparar mi mensaje' para completarlo con el asistente guiado..."
          className={cn(
            "w-full rounded-xl border p-3 text-xs font-medium text-slate-800 placeholder-slate-400 transition-all outline-none resize-none",
            isMessageValid
              ? "border-emerald-300 bg-emerald-50/20 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
              : "border-slate-200 bg-white focus:border-[#b08f23] focus:ring-1 focus:ring-[#b08f23]"
          )}
        />

        <div className="flex justify-between items-center text-[9.5px]">
          {messageLength > 0 && !isMessageValid ? (
            <span className="font-bold text-red-500 uppercase select-none">
              Faltan {20 - messageLength} caracteres más.
            </span>
          ) : messageLength >= 20 ? (
            <span className="font-bold text-emerald-600 flex items-center gap-1 select-none">
              <CheckCircle2 className="h-3 w-3" />
              Presentación completa y formal
            </span>
          ) : (
            <span className="text-slate-400 font-medium">
              Puedes editar este texto libremente
            </span>
          )}

          {messageLength > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="text-slate-400 hover:text-slate-600 underline font-bold cursor-pointer"
            >
              Limpiar mensaje
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
