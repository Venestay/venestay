import React, { useState, useEffect, useCallback } from 'react';
import { GoogleMap, useLoadScript, Marker, InfoWindow } from '@react-google-maps/api';
import {
  GOOGLE_MAPS_API_KEY,
  MAPS_LIBRARIES,
  DEFAULT_MAP_OPTIONS,
  useMapsAuthCheck,
} from '@/lib/maps';
import { MapPin, Globe, ShieldAlert, ExternalLink } from 'lucide-react';
import * as listingService from '@/services/listing-service';
import { Listing } from '@/types';
import { getListingPath } from '../utils/listingSlug';

interface ListingMapProps {
  latitude?: number;
  longitude?: number;
  locationName: string;
  manualAddress?: string;
  currentListingId?: string;
  currentPrice?: number;
  currentImage?: string;
}

// Generadores de SVGs vectoriales ligeros (0 llamadas a API)
const createPricePillSvg = (price: number, isCurrent: boolean) => {
  const bg = isCurrent ? '#C5A059' : '#0B1120';
  const text = isCurrent ? '#0B1120' : '#FFFFFF';
  const border = isCurrent ? '#0B1120' : '#C5A059';
  const priceText = `$${price}`;
  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="68" height="34" viewBox="0 0 68 34">
      <defs>
        <filter id="shadow-${price}-${isCurrent ? 'curr' : 'other'}" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000000" flood-opacity="0.35"/>
        </filter>
      </defs>
      <rect x="2" y="2" width="64" height="24" rx="12" fill="${bg}" stroke="${border}" stroke-width="2" filter="url(#shadow-${price}-${isCurrent ? 'curr' : 'other'})"/>
      <polygon points="30,26 38,26 34,32" fill="${bg}"/>
      <text x="34" y="18" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="11" font-weight="900" fill="${text}" text-anchor="middle">${priceText}</text>
    </svg>
  `;
};

const createCompactPinSvg = (isCurrent: boolean) => {
  const fill = isCurrent ? '#C5A059' : '#0B1120';
  const stroke = isCurrent ? '#0B1120' : '#C5A059';
  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
      <defs>
        <filter id="dot-shadow-${isCurrent ? 'curr' : 'other'}" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000000" flood-opacity="0.35"/>
        </filter>
      </defs>
      <circle cx="12" cy="12" r="${isCurrent ? 9 : 7}" fill="${fill}" stroke="${stroke}" stroke-width="2.5" filter="url(#dot-shadow-${isCurrent ? 'curr' : 'other'})"/>
      ${isCurrent ? '<circle cx="12" cy="12" r="3" fill="#0B1120"/>' : ''}
    </svg>
  `;
};

export const ListingMap: React.FC<ListingMapProps> = ({
  latitude,
  longitude,
  locationName,
  manualAddress,
  currentListingId,
  currentPrice,
  currentImage,
}) => {
  const { isLoaded, loadError: scriptLoadError } = useLoadScript({
    googleMapsApiKey: GOOGLE_MAPS_API_KEY,
    libraries: MAPS_LIBRARIES,
  });
  const mapsAuthError = useMapsAuthCheck();
  const loadError =
    scriptLoadError ||
    (mapsAuthError ? { message: 'ApiTargetBlockedMapError' } : null);

  const defaultLat = 10.2167;
  const defaultLng = -67.95;
  const mapCenter = {
    lat: latitude || defaultLat,
    lng: longitude || defaultLng,
  };

  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [zoom, setZoom] = useState<number>(15);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [otherListings, setOtherListings] = useState<Listing[]>([]);

  useEffect(() => {
    const unsubscribe = listingService.subscribeToListings((data) => {
      const valid = data.filter(
        (item) =>
          typeof item.latitude === 'number' &&
          typeof item.longitude === 'number' &&
          !isNaN(item.latitude) &&
          !isNaN(item.longitude)
      );
      setOtherListings(valid);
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

  const handleOpenExternalMap = () => {
    const lat = latitude || defaultLat;
    const lng = longitude || defaultLng;
    window.open(`https://www.google.com/maps?q=${lat},${lng}`, '_blank');
  };

  return (
    <div className="group relative h-96 w-full overflow-hidden rounded-[40px] border-8 border-gray-100 bg-gray-50 shadow-2xl">
      {isLoaded && !loadError ? (
        <GoogleMap
          mapContainerStyle={{ width: '100%', height: '100%' }}
          center={mapCenter}
          zoom={15}
          options={DEFAULT_MAP_OPTIONS}
          onLoad={onMapLoad}
          onZoomChanged={onZoomChanged}
        >
          {/* Vecinos / Otras propiedades publicadas */}
          {window.google &&
            otherListings
              .filter((item) => item.id !== currentListingId && item.latitude && item.longitude)
              .map((item) => {
                const isDetailZoom = zoom >= 14;
                const iconSvg = isDetailZoom
                  ? createPricePillSvg(item.pricePerNight, false)
                  : createCompactPinSvg(false);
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

          {/* Propiedad Actual (Destacada en Dorado con zIndex superior) */}
          {latitude && longitude && window.google && (
            <Marker
              position={{ lat: latitude, lng: longitude }}
              icon={{
                url:
                  'data:image/svg+xml;charset=UTF-8,' +
                  encodeURIComponent(
                    zoom >= 14 && typeof currentPrice === 'number'
                      ? createPricePillSvg(currentPrice, true)
                      : createCompactPinSvg(true)
                  ),
                scaledSize:
                  zoom >= 14 && typeof currentPrice === 'number'
                    ? new window.google.maps.Size(68, 34)
                    : new window.google.maps.Size(26, 26),
                anchor:
                  zoom >= 14 && typeof currentPrice === 'number'
                    ? new window.google.maps.Point(34, 34)
                    : new window.google.maps.Point(13, 13),
              }}
              zIndex={9999}
              onClick={() =>
                setSelectedListing({
                  id: currentListingId || 'current',
                  title: locationName,
                  pricePerNight: currentPrice || 0,
                  location: locationName,
                  manualAddress: manualAddress,
                  latitude: latitude,
                  longitude: longitude,
                  images: currentImage ? [currentImage] : [],
                } as Listing)
              }
            />
          )}

          {/* Recuadro emergente InfoWindow anclado al marcador seleccionado */}
          {selectedListing && selectedListing.latitude && selectedListing.longitude && window.google && (
            <InfoWindow
              position={{ lat: selectedListing.latitude, lng: selectedListing.longitude }}
              onCloseClick={() => setSelectedListing(null)}
              options={{
                pixelOffset: new window.google.maps.Size(0, zoom >= 14 ? -36 : -26),
              }}
            >
              <div className="p-1 max-w-[210px] font-sans text-brand-navy">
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
                      {selectedListing.id === currentListingId ? 'Propiedad Actual' : 'Disponible'}
                    </span>
                    <ExternalLink className="h-2.5 w-2.5 text-gray-400 group-hover:text-brand-500 transition-colors" />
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
        <div className="bg-brand-navy group/map-error relative flex h-full w-full flex-col items-center justify-center overflow-hidden p-12 text-center">
          <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/pinstriped-suit.png')] opacity-20 grayscale invert" />
          <div className="from-brand-navy via-brand-navy/95 to-brand-500/10 absolute inset-0 bg-linear-to-br" />

          <div className="relative z-10 flex max-w-md flex-col items-center">
            <div className="bg-brand-500/10 border-brand-500/20 mb-8 flex h-24 w-24 items-center justify-center rounded-[32px] border shadow-2xl backdrop-blur-xl transition-transform duration-700 group-hover/map-error:scale-110">
              <MapPin className="text-brand-500 h-12 w-12 animate-pulse" />
            </div>

            <h4 className="mb-4 text-2xl font-black tracking-tight text-white">
              Mapa Interactivo
            </h4>
            <p className="mb-10 text-sm leading-relaxed font-medium text-white/70">
              {loadError
                ? loadError.message?.includes('ApiTargetBlockedMapError')
                  ? "El mapa requiere que habilites 'Maps JavaScript API' en tu Google Cloud Console. Mientras tanto, puedes usar la vista externa."
                  : 'Configuración de API pendiente. Verifica tus permisos de Maps en Google Cloud.'
                : 'Preparando vista detallada del sector...'}
            </p>

            <div className="flex w-full flex-col gap-5 sm:flex-row">
              <button
                onClick={handleOpenExternalMap}
                className="bg-brand-500 text-brand-navy flex grow items-center justify-center gap-3 rounded-2xl px-8 py-5 text-xs font-black tracking-widest uppercase shadow-2xl transition-all hover:bg-white active:scale-95"
              >
                Abrir en Google Maps
                <Globe className="h-4 w-4" />
              </button>
            </div>

            {loadError && (
              <div className="mt-10 w-full border-t border-white/10 pt-8">
                <button
                  onClick={() =>
                    window.open(
                      'https://console.cloud.google.com/google/maps-apis/api-list',
                      '_blank'
                    )
                  }
                  className="text-brand-500 mx-auto flex items-center justify-center gap-2 text-[10px] font-black tracking-widest uppercase transition-colors hover:text-white"
                >
                  <ShieldAlert className="h-3 w-3" />
                  Configuración Técnica: Maps JavaScript API
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Slide overlay on hover */}
      <div className="absolute right-6 bottom-6 left-6 translate-y-4 rounded-3xl border border-white bg-white/90 p-6 opacity-0 shadow-xl backdrop-blur-md transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100">
          <div className="flex items-center justify-between">
            <div className="mr-4">
              <p className="text-brand-500 mb-1 text-[10px] font-black tracking-widest uppercase">
                Dirección Exacta
              </p>
              <p className="text-brand-navy line-clamp-1 text-sm font-black">
                {manualAddress || locationName}
              </p>
            </div>
            <button
              onClick={handleOpenExternalMap}
              className="bg-brand-navy hover:bg-brand-500 hover:text-brand-navy shrink-0 rounded-xl px-5 py-2.5 text-[10px] font-black tracking-widest text-white uppercase transition-all"
            >
              Ver en Google Maps
            </button>
          </div>
        </div>
    </div>
  );
};

export default ListingMap;

