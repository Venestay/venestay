export const MIN_REVIEWS_FOR_RATING = 3;

export interface ListingReviewSummary {
  reviewsCount: number;
  rating: number;
  hasReviews: boolean;
  isNew: boolean;
  isRatingVisible: boolean;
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
 * - Minimum 3 reviews (MIN_REVIEWS_FOR_RATING) required to display average rating badges (isRatingVisible = true).
 * - If reviewsCount < MIN_REVIEWS_FOR_RATING: badges and panel ratings remain hidden (empty strings).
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
      isRatingVisible: false,
      formattedRating: '0',
      badgeText: '',
      cardRatingText: '',
      panelRatingText: '',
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
  const isRatingVisible = reviewsCount >= MIN_REVIEWS_FOR_RATING;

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

  if (isRatingVisible) {
    const pluralText = reviewsCount === 1 ? 'reseña' : 'reseñas';
    const pluralCard = reviewsCount === 1 ? 'evaluación' : 'evaluaciones';
    badgeText = `${reviewsCount} ${pluralText}`;
    cardRatingText = `${rating} (${reviewsCount} ${pluralCard})`;
    panelRatingText = `${rating}`;
  }

  return {
    reviewsCount,
    rating,
    hasReviews,
    isNew,
    isRatingVisible,
    formattedRating: isRatingVisible ? rating.toFixed(1) : '0',
    badgeText,
    cardRatingText,
    panelRatingText,
  };
}
