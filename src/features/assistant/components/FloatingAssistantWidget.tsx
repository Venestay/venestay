import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sparkles,
  X,
  MessageCircle,
  RotateCcw,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { Listing } from '@/features/listings/types';
import { getListingPath } from '@/features/listings/utils/listingSlug';
import { CONTACT_CONFIG } from '@/shared/config/contact';
import { trackEvent } from '@/shared/hooks/useAnalytics';
import { cn } from '@/lib/utils';
import {
  ChatMessage,
  WizardSearchState,
  createWelcomeMessage,
  processAssistantAction,
} from '../services/chatAssistantEngine';
import AuthModal from '@/features/auth/components/AuthModal';
import { InteractiveStepMockup } from './InteractiveStepMockup';

interface FloatingAssistantWidgetProps {
  listings?: Listing[];
}

function createUserMessage(text: string): ChatMessage {
  const now = Date.now();
  return {
    id: `usr_${now}`,
    sender: 'user',
    text,
    timestamp: now,
  };
}

export const FloatingAssistantWidget: React.FC<FloatingAssistantWidgetProps> = ({
  listings = [],
}) => {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [createWelcomeMessage()]);
  const [wizardState, setWizardState] = useState<WizardSearchState>({ step: 'welcome' });
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll al final del contenedor de mensajes
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isTyping, isOpen]);

  const handleOpen = () => {
    setIsOpen(true);
    trackEvent('open_floating_assistant', { source: 'floating_pill' });
  };

  const handleClose = () => {
    setIsOpen(false);
  };

  const handleResetConversation = () => {
    setMessages([createWelcomeMessage()]);
    setWizardState({ step: 'welcome' });
  };

  const handleQuickReplyClick = (replyKey: string, replyLabel: string) => {
    // Interceptor: Navegación directa a Mis Viajes
    if (replyKey === 'action_navigate_trips') {
      trackEvent('click_assistant_navigate_trips', { source: 'floating_assistant_widget' });
      setIsOpen(false);
      navigate('/mis-viajes');
      return;
    }

    // Interceptor: Abrir Modal de Inicio de Sesión / Registro
    if (replyKey === 'action_open_auth') {
      trackEvent('click_assistant_open_auth', { source: 'floating_assistant_widget' });
      setIsAuthModalOpen(true);
      return;
    }

    // 1. Agregar mensaje del usuario
    const userMsg = createUserMessage(replyLabel);
    setMessages((prev) => [...prev, userMsg]);
    setIsTyping(true);

    // 2. Simular respuesta fluida y natural del bot (250ms)
    setTimeout(() => {
      const { messages: botMessages, nextState } = processAssistantAction(
        replyKey,
        wizardState,
        listings
      );

      setMessages((prev) => [...prev, ...botMessages]);
      setWizardState(nextState);
      setIsTyping(false);
    }, 250);
  };

  const handleWhatsAppAdvisorClick = () => {
    trackEvent('click_whatsapp_advisor_from_widget', {
      source: 'floating_assistant_widget',
    });
  };

  return (
    <>
      {/* 1. DISPARADOR FLOTANTE (PILL LAUNCHER) */}
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            type="button"
            onClick={handleOpen}
            aria-label="Abrir Asistente VeneStay"
            initial={{ scale: 0.8, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.8, opacity: 0, y: 20 }}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-6 right-4 sm:bottom-8 sm:right-6 z-50 flex items-center gap-2.5 sm:gap-3 px-4 py-2.5 sm:px-5 sm:py-3 rounded-full bg-[#0f172a] hover:bg-[#1e293b] text-white border border-amber-500/35 shadow-2xl backdrop-blur-md cursor-pointer group transition-all"
          >
            {/* Avatar dorado y pulso en línea */}
            <div className="relative flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 text-[#0f172a] font-black text-sm shrink-0 shadow-md">
              V
              <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-500 border-2 border-[#0f172a]" />
              <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-400 animate-ping opacity-75" />
            </div>

            {/* Texto y badge */}
            <div className="text-left pr-1">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-xs sm:text-sm text-slate-100 tracking-tight leading-tight flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  Asistente VeneStay
                </span>
                <span className="hidden sm:inline-flex items-center px-1.5 py-0.2 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                  En línea
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] text-slate-400 font-medium leading-none mt-0.5">
                Dudas, reservas y WhatsApp
              </p>
            </div>
          </motion.button>
        )}
      </AnimatePresence>

      {/* 2. VENTANA DE CHAT FLOTANTE EXPANDIBLE */}
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 sm:inset-auto sm:bottom-6 sm:right-6 z-50 flex items-end sm:items-center justify-center p-3 sm:p-0 pointer-events-none">
            {/* Backdrop sólo en móviles pequeños */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={handleClose}
              className="fixed inset-0 bg-[#070a12]/60 backdrop-blur-xs sm:hidden pointer-events-auto"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-full sm:w-[410px] h-[85vh] sm:h-[590px] max-h-[640px] rounded-3xl bg-[#0f172a] border border-amber-500/30 text-white shadow-2xl flex flex-col overflow-hidden pointer-events-auto z-10"
            >
              {/* HALO DORADO DECORATIVO */}
              <div className="absolute -top-24 -right-24 h-48 w-48 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />

              {/* CABECERA DEL CHAT */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-[#0f172a]/90 backdrop-blur-md shrink-0 z-10">
                <div className="flex items-center gap-3">
                  <div className="relative flex items-center justify-center w-9 h-9 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-[#0f172a] font-black text-base shadow-md shrink-0">
                    V
                    <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 border-2 border-[#0f172a]" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-black text-white leading-tight">
                        Asistente VeneStay
                      </h3>
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[9px] font-black tracking-wider text-emerald-400 uppercase">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        Lechería
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 font-medium">
                      Concierge de hospitalidad y reservas
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleResetConversation}
                    title="Reiniciar conversación"
                    aria-label="Reiniciar conversación"
                    className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleClose}
                    aria-label="Cerrar Asistente"
                    className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* LISTA DE MENSAJES */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs sm:text-xs">
                {messages.map((msg) => {
                  const isBot = msg.sender === 'bot';

                  return (
                    <div
                      key={msg.id}
                      className={cn(
                        'flex flex-col gap-1',
                        isBot ? 'items-start' : 'items-end'
                      )}
                    >
                      {/* Burbuja del Mensaje */}
                      <div
                        className={cn(
                          'max-w-[88%] rounded-2xl p-3.5 leading-relaxed shadow-xs whitespace-pre-line',
                          isBot
                            ? 'bg-[#1e293b]/90 border border-slate-800 text-slate-200'
                            : 'bg-gradient-to-r from-amber-500 to-amber-600 text-[#0f172a] font-semibold self-end'
                        )}
                      >
                        {msg.text}

                        {/* MICRO-MOCKUP VISUAL INTERACTIVO */}
                        {msg.mockupStep && (
                          <InteractiveStepMockup step={msg.mockupStep} />
                        )}

                        {/* TARJETA DE RECOMENDACIÓN DE PROPIEDAD */}
                        {msg.listingRecommendation && (
                          <div className="mt-3 pt-3 border-t border-slate-700/60 rounded-xl overflow-hidden">
                            <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-slate-700 mb-2.5">
                              <a
                                href={getListingPath(msg.listingRecommendation)}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() =>
                                  trackEvent('click_assistant_recommended_listing', {
                                    listingId: msg.listingRecommendation!.id,
                                  })
                                }
                                className="block w-full h-full cursor-pointer"
                              >
                                <img
                                  src={msg.listingRecommendation.imageUrl}
                                  alt={msg.listingRecommendation.title}
                                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                                />
                              </a>
                              <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#0f172a]/80 backdrop-blur-md border border-amber-500/30 text-[9px] font-black text-amber-400 uppercase tracking-wider flex items-center gap-1 pointer-events-none">
                                <ShieldCheck className="w-3 h-3 text-emerald-400" />
                                Verificado
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <a
                                href={getListingPath(msg.listingRecommendation)}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() =>
                                  trackEvent('click_assistant_recommended_listing', {
                                    listingId: msg.listingRecommendation!.id,
                                  })
                                }
                                className="font-bold text-sm text-white line-clamp-1 hover:text-amber-400 transition-colors block cursor-pointer no-underline"
                              >
                                {msg.listingRecommendation.title}
                              </a>
                              <p className="text-[11px] text-slate-400">
                                {msg.listingRecommendation.location}
                              </p>

                              {/* Badges de Comodidades de Respaldo */}
                              <div className="flex flex-wrap gap-1 py-1">
                                {msg.listingRecommendation.amenitiesHighlights.map((amenity, i) => (
                                  <span
                                    key={i}
                                    className="px-2 py-0.5 rounded-lg bg-slate-800 border border-slate-700 text-[10px] font-medium text-slate-300"
                                  >
                                    {amenity}
                                  </span>
                                ))}
                              </div>

                              {/* Desglose de Precios */}
                              <div className="flex items-center justify-between pt-1 border-t border-slate-800/80">
                                <div>
                                  <span className="text-base font-black text-amber-400">
                                    ${msg.listingRecommendation.pricePerNight}
                                  </span>
                                  <span className="text-[10px] text-slate-400 ml-1">/ noche</span>
                                </div>
                                <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-md">
                                  Anticipo: ${msg.listingRecommendation.depositAmount} (20%)
                                </span>
                              </div>

                              {/* Botón Primario para Ir a la Ficha en Nueva Pestaña */}
                              <a
                                href={getListingPath(msg.listingRecommendation)}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() =>
                                  trackEvent('click_assistant_recommended_listing', {
                                    listingId: msg.listingRecommendation!.id,
                                  })
                                }
                                className="w-full mt-2 py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-[#0f172a] font-black text-xs shadow-md hover:brightness-105 active:scale-98 transition-all flex items-center justify-center gap-1.5 cursor-pointer no-underline"
                              >
                                <span>Ver Alojamiento y Reservar</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          </div>
                        )}

                        {/* TARJETA DE DERIVACIÓN A ASESOR */}
                        {msg.isAdvisorCard && (
                          <div className="mt-3 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
                            <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs">
                              <MessageCircle className="w-4 h-4 shrink-0" />
                              <span>Atención VIP por WhatsApp</span>
                            </div>
                            <p className="text-[11px] text-slate-300 leading-normal font-normal">
                              Haz clic para iniciar chat directo con un asesor oficial de VeneStay en Lechería.
                            </p>
                            <a
                              href={CONTACT_CONFIG.whatsapp.inquiries.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={handleWhatsAppAdvisorClick}
                              className="w-full py-2 px-3 rounded-xl bg-[#00a884] hover:bg-[#008f4c] text-white font-black text-xs flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
                            >
                              <MessageCircle className="w-4 h-4" />
                              <span>Escribir al WhatsApp (+58 424 868 0233)</span>
                            </a>
                          </div>
                        )}
                      </div>

                      {/* QUICK REPLIES TÁCTILES */}
                      {isBot && msg.quickReplies && msg.quickReplies.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-1.5 max-w-[92%]">
                          {msg.quickReplies.map((qr) => (
                            <button
                              key={qr.key}
                              type="button"
                              onClick={() => handleQuickReplyClick(qr.key, qr.label)}
                              className="px-3 py-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 active:scale-96 text-amber-300 hover:text-amber-200 text-[11px] font-bold transition-all cursor-pointer text-left flex items-center gap-1 shadow-xs"
                            >
                              <span>{qr.label}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* INDICADOR DE ESCRITURA */}
                {isTyping && (
                  <div className="flex items-center gap-1.5 p-3 rounded-2xl bg-slate-800/60 border border-slate-700/60 w-fit text-slate-400 text-xs">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-bounce" />
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-bounce"
                      style={{ animationDelay: '150ms' }}
                    />
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-bounce"
                      style={{ animationDelay: '300ms' }}
                    />
                    <span className="text-[10px] ml-1 font-medium">Asistente escribiendo...</span>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* FOOTER FIJO: EMBEBIDO DE ASESOR WHATSAPP */}
              <div className="px-4 py-2 border-t border-slate-800 bg-slate-900/70 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>¿Prefieres atención personalizada?</span>
                </div>
                <a
                  href={CONTACT_CONFIG.whatsapp.inquiries.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleWhatsAppAdvisorClick}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25 text-[10px] font-black transition-colors cursor-pointer shrink-0"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>
              </div>

              {/* FOOTER INFORMATIVO 100% GUIADO POR BOTONES */}
              <div className="px-4 py-3 bg-[#0b1120] border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400 shrink-0">
                <span className="flex items-center gap-1.5 font-medium text-slate-300">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  Navegación guiada por botones
                </span>
                <button
                  type="button"
                  onClick={handleResetConversation}
                  className="text-amber-400 hover:text-amber-300 font-semibold cursor-pointer transition-colors"
                >
                  Menú inicio
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 3. MODAL DE AUTENTICACIÓN / REGISTRO INTEGRADO */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />
    </>
  );
};

export default FloatingAssistantWidget;
