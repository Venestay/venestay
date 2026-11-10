import React, { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Loader2, Star } from 'lucide-react';
import { toast } from 'sonner';
import { getPendingReviewSessionByToken } from '@/services/review-service';

const ReviewShortLinkRedirect: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();

  useEffect(() => {
    let isMounted = true;

    async function resolveShortLink() {
      if (!token) {
        navigate('/', { replace: true });
        return;
      }

      const session = await getPendingReviewSessionByToken(token);
      if (!isMounted) return;

      if (session && session.propertyId) {
        navigate(`/listing/${session.propertyId}?review=${token}`, { replace: true });
      } else {
        toast.error('Este enlace de reseña ya fue utilizado o ha expirado.');
        navigate('/', { replace: true });
      }
    }

    resolveShortLink();
    return () => {
      isMounted = false;
    };
  }, [token, navigate]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0b1120] p-6 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl border border-[#c5a059]/30 bg-[#c5a059]/10 text-[#c5a059]">
        <Star className="h-8 w-8 fill-[#c5a059]" />
      </div>
      <Loader2 className="mb-3 h-7 w-7 animate-spin text-[#c5a059]" />
      <p className="text-xs font-black tracking-[0.2em] text-white uppercase">
        Abriendo evaluación de tu estadía...
      </p>
    </div>
  );
};

export default ReviewShortLinkRedirect;
