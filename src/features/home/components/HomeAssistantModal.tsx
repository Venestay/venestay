import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Sparkles,
  ChevronDown,
  ShieldCheck,
  CreditCard,
  Zap,
  Clock,
  Key,
  MessageCircle,
} from 'lucide-react';
import { CONTACT_CONFIG } from '@/shared/config/contact';
import { trackEvent } from '@/shared/hooks/useAnalytics';
import { cn } from '@/lib/utils';

interface HomeAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface FAQItem {
  id: string;
  category: string;
  icon: React.ElementType;
  question: string;
  answer: string;
  badge?: string;
  hasWhatsAppCta?: boolean;
}

const FAQS: FAQItem[] = [
  {
    id: 'guarantee',
    category: 'Respaldo',
    icon: ShieldCheck,
    badge: 'Seguridad',
    question: '¿Qué respaldo tengo al reservar con VeneStay?',
    answer:
      'En VeneStay te acompañamos en cada paso: cuidamos que la información del alojamiento sea clara y transparente, tu anticipo del 20% queda protegido en custodia sin entregarse al anfitrión hasta que aprueba tu estadía, y el 80% lo pagas solo al llegar y recibir tus llaves. Si deseas una consulta personalizada o tienes una duda puntual antes de reservar, puedes escribirnos directamente por WhatsApp.',
    hasWhatsAppCta: true,
  },
  {
    id: 'how-to-pay-2080',
    category: 'Modelo 20/80',
    icon: CreditCard,
    badge: 'Sin cobros previos',
    question: '¿Tengo que pagar para enviar una solicitud de reserva?',
    answer:
      'No. Enviar tu solicitud de fechas y presentarte con el anfitrión es 100% gratuito. Tu dinero no sale de tu bolsillo hoy. El anfitrión tiene hasta 24 horas para aceptar tu estadía. Solo cuando aprueba, realizas el abono del 20% como anticipo en custodia garantizada de VeneStay, y el 80% restante lo cancelas directamente el día de tu llegada al verificar el inmueble.',
  },
  {
    id: 'payment-methods',
    category: 'Métodos de Pago',
    icon: CreditCard,
    badge: 'Opciones flexibles',
    question: '¿Qué opciones de pago tengo para mi reserva?',
    answer:
      'Para tu comodidad, aceptamos:\n• Binance (USDT)\n• Pago Móvil y transferencias bancarias en moneda nacional\n• Zelle o Efectivo en divisas, según el alojamiento seleccionado.\n\nEl anticipo del 20% asegura tus fechas en el calendario, y el 80% restante lo pagas el día del check-in al recibir las llaves.',
  },
  {
    id: 'services',
    category: 'Servicios',
    icon: Zap,
    badge: 'Confort garantizado',
    question: '¿Los alojamientos cuentan con planta eléctrica y tanque de agua?',
    answer:
      'Sí. Seleccionamos y destacamos en cada ficha las comodidades de respaldo del inmueble: planta eléctrica (total o para áreas comunes), tanques de agua continuos o pozos residenciales, y conexión a internet por fibra óptica de alta velocidad para que disfrutes de tu estadía sin preocupaciones.',
  },
  {
    id: 'response-time',
    category: 'Tiempos',
    icon: Clock,
    badge: '< 24 horas',
    question: '¿Cuánto tarda el anfitrión en responder mi solicitud?',
    answer:
      'El anfitrión recibe una notificación inmediata al crearse tu solicitud y cuenta con un plazo máximo de 24 horas para responder. La gran mayoría de los anfitriones responde en pocas horas. Si el anfitrión no responde a tiempo, la solicitud expira automáticamente sin ningún cobro ni compromiso para ti.',
  },
  {
    id: 'checkin-rules',
    category: 'Llegada y Normas',
    icon: Key,
    badge: 'Check-in coordinado',
    question: '¿Cómo es la entrega de llaves y normas de la casa?',
    answer:
      'La entrega de llaves se coordina directamente con el anfitrión o co-anfitrión a la hora acordada, o mediante cerradura digital en residencias con vigilancia privada. En la ficha de cada propiedad puedes consultar las normas de convivencia (política de mascotas, visitas y horario de descanso).',
  },
];

export const HomeAssistantModal: React.FC<HomeAssistantModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [openFaqId, setOpenFaqId] = useState<string>('guarantee');

  if (!isOpen) return null;

  const toggleFaq = (id: string) => {
    setOpenFaqId((prev) => (prev === id ? '' : id));
  };

  const handleWhatsAppClick = () => {
    trackEvent('click_whatsapp_assistant_modal', {
      source: 'home_assistant_modal',
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
    >
      {/* BACKDROP BLUR OSCURO */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-[#070a12]/80 backdrop-blur-md"
      />

      {/* CONTENIDO DEL MODAL */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 16 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-2xl rounded-3xl border border-amber-500/25 bg-[#0f172a] p-6 sm:p-8 text-white shadow-2xl overflow-hidden z-10"
      >
        {/* HALO DECORATIVO DORADO DE FONDO */}
        <div className="absolute -top-24 -right-24 h-48 w-48 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />

        {/* CABECERA */}
        <div className="flex items-start justify-between border-b border-slate-800 pb-5 mb-5">
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-[#0f172a] font-black text-lg shadow-md shrink-0">
              V
              <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-500 border-2 border-[#0f172a]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-black tracking-tight text-white">
                  Asistente VeneStay
                </h3>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[9px] font-black tracking-wider text-emerald-400 uppercase">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  En línea
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium">
                Resolvemos tus dudas sobre cómo reservar, pagos y estadías
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
            aria-label="Cerrar Asistente"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* LISTADO DE PREGUNTAS EN ACORDEÓN */}
        <div className="space-y-2.5 max-h-[58vh] overflow-y-auto pr-1">
          {FAQS.map((faq) => {
            const Icon = faq.icon;
            const isOpen = openFaqId === faq.id;

            return (
              <div
                key={faq.id}
                className={cn(
                  'rounded-2xl border transition-all duration-200 overflow-hidden',
                  isOpen
                    ? 'border-amber-500/40 bg-slate-900/90 shadow-md'
                    : 'border-slate-800/80 bg-slate-900/40 hover:border-slate-700'
                )}
              >
                <button
                  type="button"
                  onClick={() => toggleFaq(faq.id)}
                  className="flex w-full items-center justify-between p-4 text-left cursor-pointer gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={cn(
                        'flex h-8 w-8 items-center justify-center rounded-xl shrink-0 transition-colors',
                        isOpen
                          ? 'bg-amber-500/15 text-amber-400'
                          : 'bg-slate-800 text-slate-400'
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      {faq.badge && (
                        <span className="text-[9px] font-black tracking-wider uppercase text-amber-500/90 block mb-0.5">
                          {faq.badge}
                        </span>
                      )}
                      <h4 className="text-xs sm:text-sm font-bold text-slate-100 leading-snug">
                        {faq.question}
                      </h4>
                    </div>
                  </div>

                  <ChevronDown
                    className={cn(
                      'h-4 w-4 text-slate-400 shrink-0 transition-transform duration-200',
                      isOpen && 'rotate-180 text-amber-400'
                    )}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="overflow-hidden"
                    >
                      <div className="border-t border-slate-800/60 p-4 pt-3 text-xs sm:text-xs text-slate-300 leading-relaxed space-y-3 whitespace-pre-line">
                        <p>{faq.answer}</p>

                        {faq.hasWhatsAppCta && (
                          <div className="pt-2">
                            <a
                              href={CONTACT_CONFIG.whatsapp.inquiries.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={handleWhatsAppClick}
                              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 px-3 py-2 text-xs font-bold text-emerald-400 hover:bg-emerald-500/25 transition-colors cursor-pointer"
                            >
                              <MessageCircle className="h-4 w-4" />
                              <span>Escribir al WhatsApp oficial para atención personalizada</span>
                            </a>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        {/* PIE DEL MODAL CON BOTÓN DE SOPORTE DIRECTO */}
        <div className="mt-5 pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <Sparkles className="h-4 w-4 text-amber-400 shrink-0" />
            <span>¿Tienes una consulta específica o buscas fecha especial?</span>
          </div>

          <a
            href={CONTACT_CONFIG.whatsapp.inquiries.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleWhatsAppClick}
            className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-4 py-2.5 text-xs font-black text-[#0f172a] shadow-md hover:brightness-105 active:scale-98 transition-all cursor-pointer whitespace-nowrap"
          >
            <span>💬 Hablar con un Asesor</span>
          </a>
        </div>
      </motion.div>
    </div>
  );
};

export default HomeAssistantModal;
