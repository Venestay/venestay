import React, { useState, useEffect, useCallback } from 'react';
import {
  Star,
  MessageSquarePlus,
  Trash2,
  ShieldCheck,
  Loader2,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Calendar,
  User,
  Building2,
  Link2,
  Copy,
  Check,
} from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { toast } from 'sonner';
import { Listing } from '@/features/listings/types';
import { getListingPath } from '@/features/listings/utils/listingSlug';
import {
  Review,
  getListingReviews,
  createConciergeReview,
  deleteConciergeReview,
  createMagicLinkReviewSession,
} from '@/services/review-service';
import { MIN_REVIEWS_FOR_RATING } from '@/features/listings/utils/reviews';

interface ConciergeReviewsPanelProps {
  listings: Listing[];
  adminUid: string;
  initialListingId?: string | null;
}

const formatReviewDate = (createdAt: Review['createdAt'], stayDate?: string): string => {
  if (stayDate) {
    const parsed = new Date(`${stayDate}T12:00:00`);
    if (!isNaN(parsed.getTime())) {
      return format(parsed, "d 'de' MMMM, yyyy", { locale: es });
    }
  }
  if (createdAt instanceof Date) {
    return format(createdAt, "d 'de' MMMM, yyyy", { locale: es });
  }
  if (typeof createdAt === 'string') {
    const d = new Date(createdAt);
    if (!isNaN(d.getTime())) return format(d, "d 'de' MMMM, yyyy", { locale: es });
  }
  if (
    createdAt &&
    typeof createdAt === 'object' &&
    'toDate' in createdAt &&
    typeof (createdAt as { toDate?: () => Date }).toDate === 'function'
  ) {
    return format((createdAt as { toDate: () => Date }).toDate(), "d 'de' MMMM, yyyy", {
      locale: es,
    });
  }
  return format(new Date(), "d 'de' MMMM, yyyy", { locale: es });
};

const ConciergeReviewsPanel: React.FC<ConciergeReviewsPanelProps> = ({
  listings,
  adminUid,
  initialListingId,
}) => {
  const [selectedListingId, setSelectedListingId] = useState<string>(
    initialListingId || listings[0]?.id || ''
  );
  const [guestName, setGuestName] = useState('');
  const [stayDate, setStayDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [reviews, setReviews] = useState<(Review & { id: string })[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isGeneratingLink, setIsGeneratingLink] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [lastGeneratedUrl, setLastGeneratedUrl] = useState<string | null>(null);

  useEffect(() => {
    if (initialListingId) {
      setSelectedListingId(initialListingId);
    } else if (!selectedListingId && listings.length > 0) {
      setSelectedListingId(listings[0].id);
    }
  }, [initialListingId, listings, selectedListingId]);

  const selectedListing = listings.find((l) => l.id === selectedListingId) || null;

  const fetchReviews = useCallback(async (listingId: string) => {
    if (!listingId) return;
    setLoadingReviews(true);
    try {
      const data = await getListingReviews(listingId);
      setReviews(data);
    } catch (error) {
      console.error('Error cargando reseñas de la propiedad:', error);
      toast.error('No se pudieron cargar las reseñas de esta propiedad');
    } finally {
      setLoadingReviews(false);
    }
  }, []);

  useEffect(() => {
    if (selectedListingId) {
      fetchReviews(selectedListingId);
      setLastGeneratedUrl(null);
      setCopiedLink(false);
    }
  }, [selectedListingId, fetchReviews]);

  const handleCopyMagicLink = async () => {
    if (!selectedListingId) {
      toast.error('Selecciona primero una propiedad de la lista');
      return;
    }
    setIsGeneratingLink(true);
    try {
      const { url } = await createMagicLinkReviewSession({
        propertyId: selectedListingId,
        guestName: guestName.trim() || undefined,
        adminUid,
      });
      await navigator.clipboard.writeText(url);
      setLastGeneratedUrl(url);
      setCopiedLink(true);
      toast.success('¡Link de reseña copiado! Pégalo en el WhatsApp del huésped.');
      setTimeout(() => setCopiedLink(false), 4000);
    } catch (error) {
      console.error('Error al generar link mágico de reseña:', error);
      toast.error('No se pudo generar el link de reseña. Verifica tus permisos de administrador.');
    } finally {
      setIsGeneratingLink(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedListingId) {
      toast.error('Selecciona una propiedad');
      return;
    }
    if (guestName.trim().length < 2) {
      toast.error('Ingresa el nombre del huésped (mínimo 2 caracteres)');
      return;
    }
    if (comment.trim().length < 5) {
      toast.error('Pega el comentario de WhatsApp (mínimo 5 caracteres)');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await createConciergeReview({
        listingId: selectedListingId,
        guestName,
        rating,
        comment,
        stayDate,
        adminUid,
      });

      toast.success(
        `Reseña publicada (${result.reviewsCount} total · ${result.rating.toFixed(1)}★)`
      );
      setGuestName('');
      setComment('');
      setRating(5);
      await fetchReviews(selectedListingId);
    } catch (error) {
      console.error('Error al guardar reseña concierge:', error);
      toast.error('Error al publicar la reseña. Verifica tus permisos de administrador.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (reviewId: string) => {
    if (!selectedListingId) return;
    setDeletingId(reviewId);
    try {
      const stats = await deleteConciergeReview(reviewId, selectedListingId);
      toast.success(
        `Reseña eliminada (${stats.reviewsCount} restantes · ${stats.rating.toFixed(1)}★)`
      );
      await fetchReviews(selectedListingId);
    } catch (error) {
      console.error('Error al eliminar reseña:', error);
      toast.error('No se pudo eliminar la reseña');
    } finally {
      setDeletingId(null);
    }
  };

  const currentCount = reviews.length;
  const isThresholdMet = currentCount >= MIN_REVIEWS_FOR_RATING;
  const remainingForBadge = Math.max(0, MIN_REVIEWS_FOR_RATING - currentCount);
  const currentAvg =
    currentCount > 0
      ? (reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0) / currentCount).toFixed(1)
      : '0.0';

  return (
    <div className="space-y-8">
      {/* Banner superior informativo */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-[#0b1120] p-6 text-white shadow-xl md:flex-row md:items-center md:p-8">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#c5a059]/30 bg-[#c5a059]/10 px-3 py-1">
            <ShieldCheck className="h-4 w-4 text-[#c5a059]" />
            <span className="text-[10px] font-black tracking-widest text-[#c5a059] uppercase">
              Modo Concierge WhatsApp · Opción C (Fase 1 Activa)
            </span>
          </div>
          <h3 className="text-2xl font-black tracking-tight text-white">
            Transcripción Rápida de Reseñas de Huéspedes
          </h3>
          <p className="max-w-2xl text-xs leading-relaxed text-gray-300">
            Vuelca las reseñas reales que los huéspedes envían por WhatsApp con sus propias
            palabras, sin necesidad de crearles correo ni contraseña. Al llegar a{' '}
            <strong className="text-[#c5a059]">{MIN_REVIEWS_FOR_RATING} reseñas</strong>, las
            estrellas y el promedio se activan automáticamente en las tarjetas del Home y en el
            detalle de la propiedad.
          </p>
        </div>

        {selectedListing && (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleCopyMagicLink}
              disabled={isGeneratingLink}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#c5a059] px-5 py-3 text-xs font-black tracking-widest text-[#0b1120] uppercase shadow-lg transition-all hover:bg-[#d4b06a] active:scale-[0.98] disabled:opacity-50"
            >
              {isGeneratingLink ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generando Link...
                </>
              ) : copiedLink ? (
                <>
                  <Check className="h-4 w-4" />
                  ¡Link Copiado!
                </>
              ) : (
                <>
                  <Link2 className="h-4 w-4" />
                  Copiar Link para Huésped
                </>
              )}
            </button>

            <a
              href={getListingPath(selectedListing)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3 text-xs font-black tracking-widest text-white uppercase transition-all hover:border-[#c5a059] hover:bg-[#c5a059] hover:text-[#0b1120]"
            >
              Ver Propiedad Pública
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        )}
      </div>

      {/* Selector horizontal rápido de las 18 propiedades */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label
            htmlFor="concierge-listing-select"
            className="flex items-center gap-2 text-xs font-black tracking-widest text-[#0b1120] uppercase"
          >
            <Building2 className="h-4 w-4 text-[#c5a059]" />
            1. Selecciona la Propiedad ({listings.length} activas)
          </label>
          <span className="text-[11px] font-bold text-gray-500">
            Umbral de visibilidad pública: {MIN_REVIEWS_FOR_RATING} reseñas mínimas
          </span>
        </div>

        <select
          id="concierge-listing-select"
          value={selectedListingId}
          onChange={(e) => setSelectedListingId(e.target.value)}
          className="min-h-[48px] w-full rounded-2xl border-2 border-gray-200 bg-white px-4 py-3 text-sm font-black text-[#0b1120] shadow-sm transition-all focus:border-[#c5a059] focus:outline-none"
        >
          {listings.map((item) => {
            const count = item.reviewsCount ?? 0;
            const statusText =
              count >= MIN_REVIEWS_FOR_RATING
                ? `✅ ${count} reseñas (${Number(item.rating || 0).toFixed(1)}★ visible)`
                : `⏳ ${count}/${MIN_REVIEWS_FOR_RATING} reseñas (faltan ${MIN_REVIEWS_FOR_RATING - count} para mostrar ★)`;
            return (
              <option key={item.id} value={item.id}>
                {item.title} — {item.city} | {statusText}
              </option>
            );
          })}
        </select>

        {lastGeneratedUrl && (
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#c5a059]/40 bg-[#c5a059]/10 px-4 py-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-black tracking-widest text-[#0b1120] uppercase">
                Link Mágico de Reseña sin Login (listo para pegar en WhatsApp):
              </p>
              <p className="truncate font-mono text-xs font-bold text-[#0b1120]/80">
                {lastGeneratedUrl}
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(lastGeneratedUrl);
                setCopiedLink(true);
                toast.success('Link copiado nuevamente al portapapeles');
                setTimeout(() => setCopiedLink(false), 3000);
              }}
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0b1120] px-4 py-2 text-[11px] font-black tracking-wider text-[#c5a059] uppercase transition-colors hover:bg-[#162038]"
            >
              <Copy className="h-3.5 w-3.5" />
              Copiar de nuevo
            </button>
          </div>
        )}
      </div>

      {/* Grid Principal: Izquierda Formulario Concierge / Derecha Estado + Reseñas Publicadas */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Columna Izquierda: Formulario de Carga en 15 segundos */}
        <div className="lg:col-span-5">
          <form
            onSubmit={handleSubmit}
            className="space-y-6 rounded-3xl border border-gray-200 bg-white p-6 shadow-sm md:p-8"
          >
            <div className="flex items-center gap-3 border-b border-gray-100 pb-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0b1120] text-[#c5a059]">
                <MessageSquarePlus className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-base font-black text-[#0b1120]">
                  Cargar Reseña de WhatsApp
                </h4>
                <p className="text-[11px] font-bold text-gray-400">
                  Se publicará con el sello «Estancia Verificada»
                </p>
              </div>
            </div>

            {/* Nombre del huésped */}
            <div>
              <label
                htmlFor="concierge-guest-name"
                className="mb-2 flex items-center gap-1.5 text-[11px] font-black tracking-wider text-[#0b1120] uppercase"
              >
                <User className="h-3.5 w-3.5 text-[#c5a059]" />
                Nombre del Huésped
              </label>
              <input
                id="concierge-guest-name"
                type="text"
                required
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="Ej. María Gabriela R. o Familia Mendoza"
                className="min-h-[44px] w-full rounded-2xl border border-gray-200 bg-gray-50/60 px-4 py-3 text-sm font-bold text-[#0b1120] placeholder:text-gray-400 focus:border-[#c5a059] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Fecha de la estadía y Calificación */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="concierge-stay-date"
                  className="mb-2 flex items-center gap-1.5 text-[11px] font-black tracking-wider text-[#0b1120] uppercase"
                >
                  <Calendar className="h-3.5 w-3.5 text-[#c5a059]" />
                  Fecha de la Estadía
                </label>
                <input
                  id="concierge-stay-date"
                  type="date"
                  value={stayDate}
                  max={new Date().toISOString().split('T')[0]}
                  onChange={(e) => setStayDate(e.target.value)}
                  className="min-h-[44px] w-full rounded-2xl border border-gray-200 bg-gray-50/60 px-4 py-2.5 text-sm font-bold text-[#0b1120] focus:border-[#c5a059] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <span className="mb-2 block text-[11px] font-black tracking-wider text-[#0b1120] uppercase">
                  Calificación ({rating} de 5)
                </span>
                <div className="flex items-center gap-1 pt-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      aria-label={`Calificar con ${star} ${star === 1 ? 'estrella' : 'estrellas'}`}
                      className="flex h-11 w-11 items-center justify-center rounded-xl transition-transform hover:scale-105 active:scale-95 focus-visible:ring-2 focus-visible:ring-[#c5a059]"
                    >
                      <Star
                        className={`h-6 w-6 transition-colors ${
                          star <= (hoverRating || rating)
                            ? 'fill-[#c5a059] text-[#c5a059]'
                            : 'text-gray-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Comentario literal de WhatsApp */}
            <div>
              <label
                htmlFor="concierge-comment"
                className="mb-2 block text-[11px] font-black tracking-wider text-[#0b1120] uppercase"
              >
                Mensaje del Huésped (Tal como lo envió por WhatsApp)
              </label>
              <textarea
                id="concierge-comment"
                required
                rows={4}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Pega aquí las palabras exactas del huésped en WhatsApp..."
                className="w-full resize-none rounded-2xl border border-gray-200 bg-gray-50/60 p-4 text-sm font-medium text-[#0b1120] placeholder:text-gray-400 focus:border-[#c5a059] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !selectedListingId}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0b1120] px-6 py-4 text-xs font-black tracking-widest text-[#c5a059] uppercase shadow-lg transition-all hover:bg-[#c5a059] hover:text-[#0b1120] disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Publicando y Sincronizando...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Publicar Reseña Verificada
                </>
              )}
            </button>
          </form>
        </div>

        {/* Columna Derecha: Semáforo de la propiedad + Reseñas cargadas */}
        <div className="space-y-6 lg:col-span-7">
          {/* Tarjeta de estado de visibilidad de estrellas */}
          <div
            className={`flex flex-col justify-between gap-4 rounded-3xl border p-6 sm:flex-row sm:items-center ${
              isThresholdMet
                ? 'border-emerald-200 bg-emerald-50/60'
                : 'border-amber-200 bg-amber-50/60'
            }`}
          >
            <div className="flex items-start gap-3.5">
              {isThresholdMet ? (
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" />
              )}
              <div>
                <h5 className="text-sm font-black text-[#0b1120]">
                  {isThresholdMet
                    ? '¡Estrellas y Promedio Visibles en la Web!'
                    : `Faltan ${remainingForBadge} ${remainingForBadge === 1 ? 'reseña' : 'reseñas'} para activar el badge de estrellas`}
                </h5>
                <p className="mt-0.5 text-xs text-gray-600">
                  {isThresholdMet
                    ? `Esta propiedad ya supera el mínimo de ${MIN_REVIEWS_FOR_RATING} evaluaciones y muestra ${currentAvg}★ en Home y Detalle.`
                    : `Las reseñas individuales ya se leen abajo en la página de la propiedad, y al llegar a ${MIN_REVIEWS_FOR_RATING} se encenderá el promedio ★ en las tarjetas.`}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-3 self-end sm:self-center">
              <div className="rounded-2xl bg-white px-4 py-2.5 text-center shadow-sm">
                <span className="block text-lg font-black text-[#0b1120]">{currentCount}</span>
                <span className="text-[9px] font-black tracking-widest text-gray-400 uppercase">
                  Reseñas
                </span>
              </div>
              <div className="rounded-2xl bg-[#0b1120] px-4 py-2.5 text-center text-white shadow-sm">
                <span className="flex items-center justify-center gap-1 text-lg font-black text-[#c5a059]">
                  <Star className="h-4 w-4 fill-[#c5a059] text-[#c5a059]" />
                  {currentAvg}
                </span>
                <span className="text-[9px] font-black tracking-widest text-gray-300 uppercase">
                  Promedio
                </span>
              </div>
            </div>
          </div>

          {/* Lista de reseñas de la propiedad seleccionada */}
          <div className="space-y-4">
            <h4 className="text-xs font-black tracking-widest text-gray-400 uppercase">
              Reseñas Publicadas en {selectedListing?.title || 'esta propiedad'} ({reviews.length})
            </h4>

            {loadingReviews ? (
              <div className="flex items-center justify-center rounded-3xl border border-gray-100 bg-white py-16">
                <Loader2 className="h-7 w-7 animate-spin text-[#c5a059]" />
              </div>
            ) : reviews.length === 0 ? (
              <div className="rounded-3xl border-2 border-dashed border-gray-200 bg-white p-12 text-center">
                <Star className="mx-auto mb-3 h-10 w-10 text-gray-300" />
                <p className="text-sm font-black text-[#0b1120]">
                  Esta propiedad aún no tiene reseñas cargadas
                </p>
                <p className="mt-1 text-xs text-gray-400">
                  Usa el formulario de la izquierda para transcribir la primera reseña desde
                  WhatsApp.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="flex flex-col justify-between gap-4 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm transition-all hover:border-[#c5a059]/40 sm:flex-row sm:items-start"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0b1120] text-xs font-black text-[#c5a059]">
                          {rev.guestName.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-black text-[#0b1120]">
                              {rev.guestName}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#c5a059]/15 px-2.5 py-0.5 text-[9px] font-black text-[#0b1120] uppercase">
                              <ShieldCheck className="h-3 w-3 text-[#c5a059]" />
                              {rev.source === 'whatsapp_concierge'
                                ? 'WhatsApp Concierge'
                                : rev.source === 'magic_link'
                                  ? 'Link Huésped'
                                  : 'Verificada'}
                            </span>
                          </div>
                          <p className="text-[10px] font-bold tracking-wider text-gray-400 uppercase">
                            {formatReviewDate(rev.createdAt, rev.stayDate)}
                          </p>
                        </div>
                      </div>

                      <div className="flex gap-0.5 pt-1">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`h-3.5 w-3.5 ${
                              s <= rev.rating
                                ? 'fill-[#c5a059] text-[#c5a059]'
                                : 'text-gray-200'
                            }`}
                          />
                        ))}
                      </div>

                      <p className="text-sm leading-relaxed text-gray-600">
                        &ldquo;{rev.comment}&rdquo;
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDelete(rev.id)}
                      disabled={deletingId === rev.id}
                      aria-label={`Eliminar reseña de ${rev.guestName}`}
                      title="Eliminar reseña y recalcular promedio"
                      className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center self-end rounded-2xl bg-red-50 p-2.5 text-red-600 transition-colors hover:bg-red-100 disabled:opacity-50 sm:self-start"
                    >
                      {deletingId === rev.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ConciergeReviewsPanel;

