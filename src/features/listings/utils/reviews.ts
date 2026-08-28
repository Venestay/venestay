export interface ListingReviewSummary {
  reviewsCount: number;
  rating: number;
  hasReviews: boolean;
  isNew: boolean;
  formattedRating: string;
  badgeText: string;
  cardRatingText: string;
  panelRatingText: string;
}

interface ListingRatingSource {
  rating?: number;
  reviewsCount?: number;
  createdAt?: string | Date;
}

interface ReviewItem {
  rating: number;
}

/**
 * Calculates and formats realistic review statistics for a listing.
 * 
 * Rules:
 * - If loaded reviews array is present and non-empty, calculates the exact average rating.
 * - If reviewsCount > 0: displays actual rating (e.g. 4.9) and pluralized review count.
 * - If reviewsCount === 0 and listing is new (<= 30 days): displays "Nuevo" / "Nueva propiedad".
 * - If reviewsCount === 0 and listing is not new (> 30 days or legacy): displays "0 reseñas" / "0 evaluaciones" without fake star numbers.
 */
export function getListingReviewSummary(
  listing?: ListingRatingSource | null,
  reviews?: ReviewItem[] | null
): ListingReviewSummary {
  if (!listing) {
    return {
      reviewsCount: 0,
      rating: 0,
      hasReviews: false,
      isNew: false,
      formattedRating: '0',
      badgeText: '0 reseñas',
      cardRatingText: '0 evaluaciones',
      panelRatingText: '0 reseñas',
    };
  }

  const reviewsList = reviews || [];
  const hasLoadedReviews = reviewsList.length > 0;

  const reviewsCount = hasLoadedReviews
    ? reviewsList.length
    : (listing.reviewsCount ?? 0);

  const rawRating = hasLoadedReviews
    ? reviewsList.reduce((acc, r) => acc + (Number(r.rating) || 0), 0) / reviewsList.length
    : (reviewsCount > 0 ? Number(listing.rating || 0) : 0);

  const rating = Number(rawRating.toFixed(1));
  const hasReviews = reviewsCount > 0;

  let isNew = false;
  if (listing.createdAt) {
    const createdTime = new Date(listing.createdAt).getTime();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    if (!isNaN(createdTime) && (Date.now() - createdTime <= thirtyDaysMs)) {
      isNew = true;
    }
  }

  let badgeText = '';
  let cardRatingText = '';
  let panelRatingText = '';

  if (hasReviews) {
    const pluralText = reviewsCount === 1 ? 'reseña' : 'reseñas';
    const pluralCard = reviewsCount === 1 ? 'evaluación' : 'evaluaciones';
    badgeText = `${reviewsCount} ${pluralText}`;
    cardRatingText = `${rating} (${reviewsCount} ${pluralCard})`;
    panelRatingText = `${rating}`;
  } else if (isNew) {
    badgeText = 'Nueva propiedad';
    cardRatingText = 'Nuevo';
    panelRatingText = 'Nuevo';
  } else {
    badgeText = '0 reseñas';
    cardRatingText = '0 evaluaciones';
    panelRatingText = '0 reseñas';
  }

  return {
    reviewsCount,
    rating,
    hasReviews,
    isNew,
    formattedRating: hasReviews ? rating.toFixed(1) : '0',
    badgeText,
    cardRatingText,
    panelRatingText,
  };
}
