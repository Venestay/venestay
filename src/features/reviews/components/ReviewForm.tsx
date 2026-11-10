import React, { useState } from 'react';
import { Star, Send, Loader2, MessageSquareText, User } from 'lucide-react';
import { motion } from 'framer-motion';
import { submitVerifiedReview, ReviewSource } from '@/services/review-service';
import { toast } from 'sonner';

interface ReviewFormProps {
  listingId: string;
  guestId: string;
  guestName: string;
  reviewSessionId: string;
  source?: ReviewSource;
  onSuccess?: () => void;
}

const ReviewForm: React.FC<ReviewFormProps> = ({
  listingId,
  guestId,
  guestName,
  reviewSessionId,
  source = 'magic_link',
  onSuccess,
}) => {
  const initialName = guestName && guestName !== 'Huésped' ? guestName : '';
  const [nameInput, setNameInput] = useState(initialName);
  const [rating, setRating] = useState(5);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    const cleanComment = comment.trim();

    if (cleanName.length < 2) {
      toast.error('Por favor, ingresa tu nombre (mínimo 2 caracteres)');
      return;
    }
    if (rating === 0) {
      toast.error('Por favor, selecciona una calificación');
      return;
    }
    if (cleanComment.length < 5) {
      toast.error('Tu comentario debe tener al menos 5 caracteres');
      return;
    }

    setIsSubmitting(true);
    try {
      await submitVerifiedReview(
        {
          listingId,
          guestId: guestId || `magic_link_${Date.now()}`,
          guestName: cleanName,
          rating,
          comment: cleanComment,
          reviewSessionId,
          source,
        },
        reviewSessionId
      );

      setSubmitted(true);
      toast.success('¡Reseña publicada con éxito!');
      if (onSuccess) onSuccess();
    } catch (error) {
      console.error('Error submitting review:', error);
      toast.error('No se pudo publicar la reseña. Inténtalo de nuevo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-8 text-center shadow-md"
      >
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <MessageSquareText className="h-6 w-6" />
        </div>
        <h3 className="text-lg font-black text-[#0b1120]">¡Gracias por tu reseña!</h3>
        <p className="mt-2 text-sm text-gray-600">
          Tu experiencia ayuda a otros viajeros a elegir con confianza.
        </p>
      </motion.div>
    );
  }

  return (
    <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-xl md:p-8">
      <div className="mb-6 flex items-center gap-4 border-b border-gray-100 pb-5">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0b1120] text-[#c5a059] shadow-sm">
          <Star className="h-6 w-6 fill-current" />
        </div>
        <div>
          <h3 className="text-xl font-black tracking-tight text-[#0b1120]">
            Comparte tu Experiencia
          </h3>
          <p className="text-xs font-bold tracking-widest text-[#c5a059] uppercase">
            Evaluación de Estadía Verificada
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label
            htmlFor="review-guest-name"
            className="mb-2 flex items-center gap-1.5 text-[11px] font-black tracking-wider text-[#0b1120] uppercase"
          >
            <User className="h-3.5 w-3.5 text-[#c5a059]" />
            Tu Nombre
          </label>
          <input
            id="review-guest-name"
            type="text"
            required
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="Ej. María Gabriela R. o Familia Mendoza"
            className="min-h-[48px] w-full rounded-2xl border border-gray-200 bg-gray-50/70 px-4 py-3 text-sm font-bold text-[#0b1120] placeholder:text-gray-400 focus:border-[#c5a059] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <span className="mb-3 block text-[11px] font-black tracking-wider text-[#0b1120] uppercase">
            Calificación ({rating} de 5)
          </span>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                aria-label={`Calificar con ${star} ${star === 1 ? 'estrella' : 'estrellas'}`}
                onClick={() => setRating(star)}
                onMouseEnter={() => setHover(star)}
                onMouseLeave={() => setHover(0)}
                className="group relative flex h-11 w-11 items-center justify-center rounded-xl transition-transform hover:scale-105 active:scale-90 focus-visible:ring-2 focus-visible:ring-[#c5a059]"
              >
                <Star
                  className={`h-8 w-8 transition-all duration-300 ${
                    star <= (hover || rating)
                      ? 'fill-[#c5a059] text-[#c5a059]'
                      : 'text-gray-200'
                  }`}
                />
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="review-guest-comment"
            className="mb-3 block text-[11px] font-black tracking-wider text-[#0b1120] uppercase"
          >
            Tu Comentario
          </label>
          <textarea
            id="review-guest-comment"
            required
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="¿Qué tal estuvo tu estadía? Cuéntanos lo que más te gustó..."
            className="h-32 w-full resize-none rounded-2xl border border-gray-200 bg-gray-50/70 p-4 text-sm font-medium text-[#0b1120] placeholder:text-gray-400 focus:border-[#c5a059] focus:bg-white focus:outline-none"
          />
        </div>

        <button
          disabled={isSubmitting}
          type="submit"
          className="group relative flex min-h-[48px] w-full items-center justify-center gap-3 overflow-hidden rounded-2xl bg-[#0b1120] py-4 text-xs font-black tracking-widest text-[#c5a059] uppercase shadow-lg transition-all hover:bg-[#c5a059] hover:text-[#0b1120] active:scale-[0.98] disabled:opacity-50"
        >
          {isSubmitting ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <>
              Publicar mi Reseña
              <Send className="h-4 w-4 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
            </>
          )}
        </button>
      </form>
    </div>
  );
};

export default ReviewForm;
