import { PaymentMethod } from '@/types';

export type City =
  | 'Caracas'
  | 'Margarita'
  | 'Falcon'
  | 'Lechería'
  | 'Maracaibo'
  | 'All'
  | 'Petfriendly'
  | 'Puerto La Cruz';


export type CancellationPolicyType = 'flexible' | 'moderate' | 'strict' | 'non_refundable_reschedulable';

export interface Listing {
  id: string;
  slug?: string;
  title: string;
  description: string;
  city: City;
  location: string;
  pricePerNight: number;
  rating: number;
  reviewsCount: number;
  images: string[];
  amenities: string[];
  maxGuests: number;
  bedrooms: number;
  beds: number;
  baths: number;
  hostName: string;
  hostAvatar: string;
  hostId: string;
  isVerified: boolean;
  isPetFriendly: boolean;
  calendarAccessToken?: string;
  blockedDates?: string[];
  paymentInstructions?: string;
  createdAt?: string | Date;
  updatedAt?: string | Date;
  minNights?: number;
  maxNights?: number;
  propertyType?: string;
  accommodationType?: string;
  buildingFloors?: number;
  propertyFloor?: number;
  constructionYear?: number;
  latitude?: number;
  longitude?: number;
  nearbyActivities?: string;
  manualAddress?: string;
  environmentPhotos?: Record<string, string>;
  paymentMethods?: PaymentMethod[];
  isPublishedFromDashboard?: boolean;
  cancellationPolicy?: CancellationPolicyType;
  cleaningFee?: number;
  bankDetails?: {
    bankName: string;
    accountHolder: string;
    accountNumber: string;
    idNumber: string;
    phoneNumber?: string; // Pago Móvil
  };
  bookingMode?: 'instant' | 'request';
  allowSmoking?: boolean;
  allowEvents?: boolean;
  checkInTime?: string;
  checkOutTime?: string;
  additionalRules?: string[];
}




