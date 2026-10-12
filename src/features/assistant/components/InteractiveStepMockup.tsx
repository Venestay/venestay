import React from 'react';
import {
  Calendar,
  CheckCircle2,
  ShieldCheck,
  KeyRound,
  Zap,
  Droplets,
  Wind,
  FileText,
  UserCheck,
  Building2,
  Sparkles,
  Lock,
} from 'lucide-react';

interface InteractiveStepMockupProps {
  step: 1 | 2 | 3 | 4 | 'auth_help';
}

export const InteractiveStepMockup: React.FC<InteractiveStepMockupProps> = ({ step }) => {
  // 1. MOCKUP: INICIO DE SESIÓN / CREACIÓN DE CUENTA EN 1 CLIC (AUTH HELP)
  if (step === 'auth_help') {
    return (
      <div className="mt-2.5 rounded-2xl bg-[#080d1a] border border-amber-500/30 p-3 shadow-lg text-slate-200">
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
          <div className="flex items-center gap-1.5">
            <span className="p-1 rounded-lg bg-amber-500/10 text-amber-400">
              <Lock className="w-3.5 h-3.5" />
            </span>
            <span className="text-[11px] font-extrabold text-white">Acceso en 1 Solo Clic</span>
          </div>
          <span className="text-[9px] font-mono font-bold uppercase text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-1.5 py-0.5 rounded">
            Sin Clave Compleja
          </span>
        </div>

        {/* Botón Simulado Google */}
        <div className="bg-[#0f172a] rounded-xl p-2 border border-slate-700/80 mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded-full bg-white flex items-center justify-center font-bold text-[10px] text-slate-800 shadow-xs">
              G
            </div>
            <div className="text-left">
              <div className="text-[10px] font-extrabold text-white">Continuar con Google</div>
              <div className="text-[8px] text-slate-400">Entrada inmediata sin contraseña</div>
            </div>
          </div>
          <span className="text-[9px] font-bold text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/25">
            1 Toque
          </span>
        </div>

        {/* Checklist de Tranquilidad */}
        <div className="grid grid-cols-2 gap-1.5 text-[9px] text-slate-300 bg-[#04060c] p-2 rounded-xl border border-slate-800">
          <div className="flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
            <span>Cero tarjetas bancarias</span>
          </div>
          <div className="flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
            <span>Cero cobros para entrar</span>
          </div>
        </div>
      </div>
    );
  }

  // 2. MOCKUP PASO 1: CALENDARIO & SOLICITUD 100% GRATIS ($0)
  if (step === 1) {
    return (
      <div className="mt-2.5 rounded-2xl bg-[#080d1a] border border-amber-500/30 p-3 shadow-lg text-slate-200">
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
          <div className="flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-[11px] font-bold text-white truncate max-w-[160px]">
              Residencia Playa Mansa
            </span>
          </div>
          <span className="text-[9px] font-mono font-black text-emerald-400 bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-500/30">
            $0 HOY
          </span>
        </div>

        {/* Mini Grilla Calendario */}
        <div className="bg-[#04060c] p-2 rounded-xl border border-slate-800 mb-2">
          <div className="flex justify-between items-center mb-1 text-[9px] font-bold text-slate-400">
            <span className="flex items-center gap-1">
              <Calendar className="w-2.5 h-2.5 text-amber-400" /> OCTUBRE
            </span>
            <span className="text-amber-400 font-extrabold">2 noches elegidas</span>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[9px]">
            <span className="text-slate-500">L</span>
            <span className="text-slate-500">M</span>
            <span className="text-slate-500">M</span>
            <span className="text-slate-500">J</span>
            <span className="text-slate-500">V</span>
            <span className="text-slate-500">S</span>
            <span className="text-slate-500">D</span>
            <span className="text-slate-600">10</span>
            <span className="text-slate-600">11</span>
            <span className="bg-gradient-to-r from-amber-500 to-amber-600 text-[#0f172a] font-black rounded-l">12</span>
            <span className="bg-amber-500 text-[#0f172a] font-black">13</span>
            <span className="bg-gradient-to-r from-amber-500 to-amber-600 text-[#0f172a] font-black rounded-r">14</span>
            <span className="text-slate-400">15</span>
            <span className="text-slate-400">16</span>
          </div>
        </div>

        {/* Botón Simulado */}
        <div className="bg-[#0f172a] p-2 rounded-xl border border-amber-500/25 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span className="text-[10px] font-extrabold text-white">Solicitud 100% Gratuita</span>
          </div>
          <span className="text-[9px] font-black text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/30">
            $0 USD
          </span>
        </div>
      </div>
    );
  }

  // 3. MOCKUP PASO 2: PERFIL SEGURO EN 1 CLIC (PASAPORTE / SIN TARJETAS)
  if (step === 2) {
    return (
      <div className="mt-2.5 rounded-2xl bg-[#080d1a] border border-amber-500/30 p-3 shadow-lg text-slate-200">
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
          <div className="flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-[11px] font-extrabold text-white">Tu Perfil en Mi Pasaporte</span>
          </div>
          <span className="text-[9px] font-bold text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/30">
            100% Gratis
          </span>
        </div>

        {/* Tarjeta de Huésped Seguro */}
        <div className="bg-[#04060c] p-2.5 rounded-xl border border-slate-800 mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center font-bold text-xs text-[#0f172a] shadow-xs">
              H
            </div>
            <div>
              <div className="text-[10px] font-extrabold text-white flex items-center gap-1">
                Huésped Verificado
                <ShieldCheck className="w-3 h-3 text-emerald-400" />
              </div>
              <div className="text-[8px] text-slate-400">Entrada con Google · Sin tarjeta</div>
            </div>
          </div>
          <span className="text-[8px] font-mono text-emerald-400 font-bold bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-500/30">
            Listo
          </span>
        </div>

        {/* Aviso de Confianza */}
        <div className="p-1.5 bg-[#0f172a] rounded-lg border border-slate-800 text-[9px] text-slate-300 text-center">
          El anfitrión recibe tu nombre y fecha para confirmar disponibilidad.
        </div>
      </div>
    );
  }

  // 4. MOCKUP PASO 3: ANTICIPO 20% EN CUSTODIA (PAGO MÓVIL / BINANCE)
  if (step === 3) {
    return (
      <div className="mt-2.5 rounded-2xl bg-[#080d1a] border border-amber-500/30 p-3 shadow-lg text-slate-200">
        <div className="flex items-center justify-between bg-emerald-950/40 border border-emerald-500/30 p-1.5 rounded-xl mb-2">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-[10px] font-black text-emerald-300">¡Solicitud Aprobada!</span>
          </div>
          <span className="text-[8px] font-mono text-slate-400">Anfitrión aceptó</span>
        </div>

        {/* Desglose 20% */}
        <div className="bg-[#04060c] p-2 rounded-xl border border-slate-800 mb-2">
          <div className="flex justify-between items-center text-[10px] bg-amber-500/10 p-1.5 rounded-lg border border-amber-500/25">
            <span className="text-amber-300 font-extrabold flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-amber-400" /> Anticipo 20% (Custodia):
            </span>
            <span className="text-amber-400 font-black text-xs">$30 USD</span>
          </div>
          <div className="mt-1 text-[8px] text-slate-400 text-center">
            Abonas por Pago Móvil, Binance USDT o Transferencia
          </div>
        </div>

        {/* Emisión REF */}
        <div className="bg-[#0f172a] p-1.5 rounded-xl border border-slate-700/80 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <FileText className="w-3 h-3 text-amber-400" />
            <span className="text-[9px] font-mono font-bold text-white">REF: u7MlNGik</span>
          </div>
          <span className="text-[8px] font-bold text-emerald-400 bg-emerald-900/40 border border-emerald-500/30 px-1 py-0.2 rounded">
            PDF Oficial
          </span>
        </div>
      </div>
    );
  }

  // 5. MOCKUP PASO 4: SALDO 80% AL LLEGAR Y LLAVES
  return (
    <div className="mt-2.5 rounded-2xl bg-[#080d1a] border border-amber-500/30 p-3 shadow-lg text-slate-200">
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
        <div className="flex items-center gap-1.5">
          <KeyRound className="w-3.5 h-3.5 text-amber-400 animate-bounce" />
          <span className="text-[11px] font-extrabold text-white">Entrega de Llaves</span>
        </div>
        <span className="text-[9px] font-black text-amber-400 bg-amber-950/60 px-2 py-0.5 rounded-full border border-amber-500/30">
          En Destino
        </span>
      </div>

      {/* Inspección de Servicios */}
      <div className="bg-[#04060c] p-2 rounded-xl border border-slate-800 mb-2 space-y-1">
        <div className="text-[8px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">
          Verificación presencial:
        </div>
        <div className="flex items-center justify-between text-[9px] text-slate-300">
          <span className="flex items-center gap-1">
            <Zap className="w-2.5 h-2.5 text-amber-400" /> Planta eléctrica / Luz
          </span>
          <span className="text-emerald-400 font-bold">✓ Activa</span>
        </div>
        <div className="flex items-center justify-between text-[9px] text-slate-300">
          <span className="flex items-center gap-1">
            <Droplets className="w-2.5 h-2.5 text-sky-400" /> Tanque de agua presurizado
          </span>
          <span className="text-emerald-400 font-bold">✓ Comprobado</span>
        </div>
        <div className="flex items-center justify-between text-[9px] text-slate-300">
          <span className="flex items-center gap-1">
            <Wind className="w-2.5 h-2.5 text-blue-300" /> Aires acondicionados fríos
          </span>
          <span className="text-emerald-400 font-bold">✓ Al 100%</span>
        </div>
      </div>

      {/* Saldo 80% */}
      <div className="bg-gradient-to-r from-amber-500/10 to-amber-600/10 p-1.5 rounded-xl border border-amber-500/30 flex items-center justify-between">
        <div className="flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-amber-400" />
          <span className="text-[9px] font-extrabold text-amber-300">Saldo 80% al anfitrión:</span>
        </div>
        <span className="text-[9px] font-mono font-black text-white bg-slate-900 px-1.5 py-0.5 rounded border border-amber-500/30">
          $120 USD
        </span>
      </div>
    </div>
  );
};
