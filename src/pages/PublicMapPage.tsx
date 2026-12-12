import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { GoogleMap, useLoadScript, Marker, InfoWindow } from '@react-google-maps/api';
import {
  GOOGLE_MAPS_API_KEY,
  MAPS_LIBRARIES,
  DEFAULT_MAP_OPTIONS,
  useMapsAuthCheck,
} from '@/lib/maps';
import {
  MapPin,
  Share2,
  ArrowLeft,
  ExternalLink,
  Sparkles,
  Building2,
  Globe,
  ShieldAlert,
} from 'lucide-react';
import * as listingService from '@/services/listing-service';
import { Listing } from '@/types';
import { getListingPath } from '@/features/listings/utils/listingSlug';
import { toast } from 'sonner';
import FloatingAssistantWidget from '@/features/assistant/components/FloatingAssistantWidget';

// Coordenadas panorámicas exactas de Lechería para abarcar todo el inventario
const LECHERIA_PANORAMIC_CENTER = {
  lat: 10.2030,
  lng: -64.6880,
};

// Generador de pastilla de precio SVG (Dark Navy con acento Dorado)
const createPricePillSvg = (price: number) => {
  const bg = '#0B1120';
  const text = '#FFFFFF';
  const border = '#C5A059';
  const priceText = `$${price}`;
  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="68" height="34" viewBox="0 0 68 34">
      <defs>
        <filter id="map-pill-shadow-${price}" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000000" flood-opacity="0.38"/>
        </filter>
      </defs>
      <rect x="2" y="2" width="64" height="24" rx="12" fill="${bg}" stroke="${border}" stroke-width="2" filter="url(#map-pill-shadow-${price})"/>
      <polygon points="30,26 38,26 34,32" fill="${bg}"/>
      <text x="34" y="18" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="11" font-weight="900" fill="${text}" text-anchor="middle">${priceText}</text>
    </svg>
  `;
};

// Generador de pin circular compacto para zoom alejado (< 14)
const createCompactPinSvg = () => {
  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
      <defs>
        <filter id="map-dot-shadow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000000" flood-opacity="0.35"/>
        </filter>
      </defs>
      <circle cx="12" cy="12" r="8" fill="#0B1120" stroke="#C5A059" stroke-width="2.5" filter="url(#map-dot-shadow)"/>
      <circle cx="12" cy="12" r="3" fill="#FFFFFF"/>
    </svg>
  `;
};

export const PublicMapPage: React.FC = () => {
  const { isLoaded, loadError: scriptLoadError } = useLoadScript({
    googleMapsApiKey: GOOGLE_MAPS_API_KEY,
    libraries: MAPS_LIBRARIES,
  });
  const mapsAuthError = useMapsAuthCheck();
  const loadError =
    scriptLoadError ||
    (mapsAuthError ? { message: 'ApiTargetBlockedMapError' } : null);

  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [zoom, setZoom] = useState<number>(14);
  const [listings, setListings] = useState<Listing[]>([]);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);

  useEffect(() => {
    document.title = 'Mapa Interactivo de Alojamientos en Lechería | VeneStay';
  }, []);

  useEffect(() => {
    const unsubscribe = listingService.subscribeToListings((data) => {
      const valid = data.filter(
        (item) =>
          typeof item.latitude === 'number' &&
          typeof item.longitude === 'number' &&
          !isNaN(item.latitude) &&
          !isNaN(item.longitude)
      );
      setListings(valid);
    });
    return () => unsubscribe();
  }, []);

  const onMapLoad = useCallback((mapInstance: google.maps.Map) => {
    setMap(mapInstance);
    const initialZoom = mapInstance.getZoom();
    if (typeof initialZoom === 'number') {
      setZoom(initialZoom);
    }
  }, []);

  const onZoomChanged = useCallback(() => {
    if (map) {
      const currentZoom = map.getZoom();
      if (typeof currentZoom === 'number') {
        setZoom(currentZoom);
      }
    }
  }, [map]);

  const handleShare = async () => {
    const shareData = {
      title: 'VeneStay | Mapa Interactivo de Alojamientos en Lechería',
      text: `Descubre ${listings.length || 'todas las'} propiedades exclusivas disponibles en Lechería con precios en tiempo real:`,
      url: window.location.href,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch {
        // Ignorar si el usuario cancela la hoja de compartir
      }
    } else {
      try {
        await navigator.clipboard.writeText(window.location.href);
        toast.success('¡Enlace del mapa copiado al portapapeles!');
      } catch {
        toast.info(window.location.href);
      }
    }
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-900 font-sans">
      {/* Barra superior flotante de navegación y difusión */}
      <header className="pointer-events-none absolute top-4 right-4 left-4 z-30 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Marca VeneStay y botón volver */}
        <div className="pointer-events-auto flex items-center gap-3">
          <Link
            to="/"
            className="group bg-brand-navy/90 hover:bg-brand-navy flex items-center gap-2.5 rounded-2xl border border-white/10 px-4 py-2.5 shadow-2xl backdrop-blur-md transition-all active:scale-95"
            title="Volver a la página principal"
          >
            <ArrowLeft className="h-4 w-4 text-brand-500 transition-transform group-hover:-translate-x-0.5" />
            <span className="text-sm font-black tracking-tight text-white">
              Vene<span className="text-brand-500">Stay</span>
            </span>
          </Link>

          {/* Contador de inventario en vivo */}
          <div className="bg-brand-navy/90 border-brand-500/20 flex items-center gap-2 rounded-2xl border px-4 py-2.5 shadow-2xl backdrop-blur-md">
            <Building2 className="h-4 w-4 text-brand-500" />
            <span className="text-xs font-black tracking-wide text-white">
              {listings.length}{' '}
              <span className="text-white/70 font-semibold">
                {listings.length === 1 ? 'Alojamiento' : 'Alojamientos'} en Lechería
              </span>
            </span>
          </div>
        </div>

        {/* Acciones principales: Compartir y Ver Catálogo */}
        <div className="pointer-events-auto flex items-center gap-2.5 self-end sm:self-auto">
          <button
            onClick={handleShare}
            className="bg-brand-500 text-brand-navy hover:bg-white flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-black tracking-wider uppercase shadow-2xl transition-all active:scale-95"
          >
            <Share2 className="h-4 w-4" />
            <span>Compartir Mapa</span>
          </button>

          <Link
            to="/"
            className="bg-brand-navy/90 hover:bg-brand-navy flex items-center gap-2 rounded-2xl border border-white/10 px-4 py-2.5 text-xs font-black tracking-wider text-white uppercase shadow-2xl backdrop-blur-md transition-all active:scale-95"
          >
            <Sparkles className="h-4 w-4 text-brand-500" />
            <span className="hidden md:inline">Ver Catálogo Completo</span>
            <span className="inline md:hidden">Catálogo</span>
          </Link>
        </div>
      </header>

      {/* Contenedor del Mapa de Google Maps */}
      {isLoaded && !loadError ? (
        <GoogleMap
          mapContainerStyle={{ width: '100%', height: '100%' }}
          center={LECHERIA_PANORAMIC_CENTER}
          zoom={14}
          options={DEFAULT_MAP_OPTIONS}
          onLoad={onMapLoad}
          onZoomChanged={onZoomChanged}
        >
          {/* Marcadores de propiedades publicadas */}
          {window.google &&
            listings.map((item) => {
              const isDetailZoom = zoom >= 14;
              const iconSvg = isDetailZoom
                ? createPricePillSvg(item.pricePerNight)
                : createCompactPinSvg();
              const size = isDetailZoom
                ? new window.google.maps.Size(68, 34)
                : new window.google.maps.Size(24, 24);
              const anchor = isDetailZoom
                ? new window.google.maps.Point(34, 34)
                : new window.google.maps.Point(12, 12);

              return (
                <Marker
                  key={item.id}
                  position={{ lat: item.latitude!, lng: item.longitude! }}
                  icon={{
                    url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(iconSvg),
                    scaledSize: size,
                    anchor: anchor,
                  }}
                  zIndex={100}
                  onClick={() => setSelectedListing(item)}
                />
              );
            })}

          {/* Recuadro emergente InfoWindow anclado a la propiedad seleccionada */}
          {selectedListing && selectedListing.latitude && selectedListing.longitude && window.google && (
            <InfoWindow
              position={{ lat: selectedListing.latitude, lng: selectedListing.longitude }}
              onCloseClick={() => setSelectedListing(null)}
              options={{
                pixelOffset: new window.google.maps.Size(0, zoom >= 14 ? -36 : -26),
              }}
            >
              <div className="p-1 max-w-[220px] font-sans text-brand-navy">
                <a
                  href={getListingPath(selectedListing)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block focus:outline-none"
                >
                  {selectedListing.images?.[0] ? (
                    <img
                      src={selectedListing.images[0]}
                      alt={selectedListing.title}
                      className="w-full h-24 object-cover rounded-xl mb-2 shadow-xs transition-opacity group-hover:opacity-90"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src =
                          'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=400&q=80';
                      }}
                    />
                  ) : (
                    <div className="w-full h-24 bg-gray-100 rounded-xl mb-2 flex items-center justify-center text-gray-400">
                      <MapPin className="h-6 w-6" />
                    </div>
                  )}

                  <div className="mb-1 flex items-center justify-between gap-1">
                    <span className="text-[9px] font-black uppercase tracking-wider text-brand-500">
                      Disponible
                    </span>
                    <ExternalLink className="h-3 w-3 text-gray-400 group-hover:text-brand-500 transition-colors" />
                  </div>

                  <h5 className="text-xs font-black leading-tight line-clamp-2 text-slate-800 group-hover:text-brand-500 transition-colors">
                    {selectedListing.title}
                  </h5>

                  <p className="mt-1.5 text-xs font-black text-brand-navy">
                    ${selectedListing.pricePerNight}{' '}
                    <span className="text-[10px] font-semibold text-slate-500">/ noche</span>
                  </p>
                </a>
              </div>
            </InfoWindow>
          )}
        </GoogleMap>
      ) : (
        <div className="bg-brand-navy relative flex h-full w-full flex-col items-center justify-center p-8 text-center">
          <div className="bg-brand-500/10 border-brand-500/20 mb-6 flex h-20 w-20 items-center justify-center rounded-3xl border shadow-2xl backdrop-blur-xl">
            <MapPin className="text-brand-500 h-10 w-10 animate-pulse" />
          </div>

          <h3 className="mb-2 text-2xl font-black text-white">
            Mapa Interactivo de Alojamientos
          </h3>
          <p className="mb-8 max-w-md text-sm text-white/70">
            {loadError
              ? 'Configuración de Maps pendiente en Google Cloud.'
              : 'Cargando propiedades en Lechería...'}
          </p>

          <Link
            to="/"
            className="bg-brand-500 text-brand-navy flex items-center gap-2 rounded-2xl px-6 py-3 text-xs font-black tracking-widest uppercase shadow-2xl hover:bg-white transition-all"
          >
            <Globe className="h-4 w-4" />
            <span>Ver Catálogo en Lista</span>
          </Link>

          {loadError && (
            <div className="mt-8">
              <button
                onClick={() =>
                  window.open(
                    'https://console.cloud.google.com/google/maps-apis/api-list',
                    '_blank'
                  )
                }
                className="text-brand-500 flex items-center gap-2 text-[10px] font-black tracking-widest uppercase transition-colors hover:text-white"
              >
                <ShieldAlert className="h-3 w-3" />
                Configuración Técnica: Maps JavaScript API
              </button>
            </div>
          )}
        </div>
      )}

      {/* Asistente Inteligente y Concierge Flotante */}
      <FloatingAssistantWidget listings={listings} />
    </div>
  );
};

export default PublicMapPage;
