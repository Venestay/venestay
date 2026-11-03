import React from 'react';
import { Star, ShieldCheck } from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { motion } from 'motion/react';

import { FieldValue } from 'firebase/firestore';

interface ReviewCardProps {
  guestName: string;
  rating: number;
  comment: string;
  createdAt: { toDate?: () => Date } | string | Date | FieldValue;
  isVerified?: boolean;
}

const ReviewCard: React.FC<ReviewCardProps> = ({ 
  guestName, 
  rating, 
  comment, 
  createdAt,
  isVerified = true 
}) => {
  const date = (() => {
    if (createdAt instanceof Date) return createdAt;
    if (typeof createdAt === 'string') return new Date(createdAt);
    if (createdAt && typeof createdAt === 'object' && 'toDate' in createdAt && typeof createdAt.toDate === 'function') {
      return (createdAt as { toDate: () => Date }).toDate();
    }
    return new Date();
  })();

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="group relative overflow-hidden rounded-[28px] border border-gray-100 bg-white p-6 shadow-md transition-all duration-300 hover:border-[#c5a059]/40 hover:shadow-lg"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0b1120] text-sm font-black text-[#c5a059] shadow-sm">
            {guestName.charAt(0).toUpperCase()}
          </div>
          <div>
            <h4 className="text-base font-black tracking-tight text-[#0b1120]">{guestName}</h4>
            <p className="mt-0.5 text-[10px] font-bold tracking-widest text-gray-400 uppercase">
              {format(date, "d 'de' MMMM, yyyy", { locale: es })}
            </p>
          </div>
        </div>

        {isVerified && (
          <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-[#c5a059]/30 bg-[#0b1120] px-3 py-1.5 shadow-xs">
            <ShieldCheck className="h-3.5 w-3.5 text-[#c5a059]" />
            <span className="text-[9px] font-black tracking-wider text-[#c5a059] uppercase">
              Estancia Verificada
            </span>
          </div>
        )}
      </div>

      <div className="mt-4 flex gap-1">
        {[...Array(5)].map((_, i) => (
          <Star 
            key={i} 
            className={`h-4 w-4 ${i < rating ? 'fill-[#c5a059] text-[#c5a059]' : 'text-gray-200'}`} 
          />
        ))}
      </div>

      <p className="mt-4 text-sm leading-relaxed font-medium text-[#0b1120]/85">
        &ldquo;{comment}&rdquo;
      </p>
    </motion.div>
  );
};

export default ReviewCard;
