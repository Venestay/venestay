import { useEffect } from 'react';
import { logEvent } from 'firebase/analytics';
import { analytics } from '@/lib/firebase';

/**
 * Función helper global fail-safe para registrar eventos personalizados o estándar en Firebase Analytics.
 */
export const trackEvent = (eventName: string, eventParams?: Record<string, unknown>) => {
  try {
    if (analytics) {
      logEvent(analytics, eventName, eventParams);
      if (import.meta.env.DEV) {
        console.log(`[Firebase Analytics] Event recorded: ${eventName}`, eventParams || {});
      }
    } else if (import.meta.env.DEV) {
      console.log(`[DEV Mock Analytics] Event: ${eventName}`, eventParams || {});
    }
  } catch (error) {
    console.warn(`[Firebase Analytics] Failed to log event ${eventName}:`, error);
  }
};

export const useAnalytics = () => {
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const elementWithAnalytics = target.closest('[data-analytics]') as HTMLElement;
      
      if (elementWithAnalytics) {
        const eventName = elementWithAnalytics.getAttribute('data-analytics') || 'unknown_cta';
        const ctaType = eventName === 'footer_whatsapp_support' ? 'support' : 'host_register';
        const location = elementWithAnalytics.closest('.fixed') ? 'info_modal' : 'footer';
        
        trackEvent('whatsapp_cta_click', {
          cta_type: ctaType,
          location,
          raw_event_name: eventName,
        });
      }
    };

    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, []);
};
