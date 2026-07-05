import { useEffect, useState, useCallback, useRef } from 'react';
import {
  Search, Wifi, Zap, Volume2, VolumeX, Star, Heart,
  MapPin, Coffee, X, Map as MapIcon, List, Navigation
} from 'lucide-react';
import {
  GoogleMap,
  useJsApiLoader,
  Marker
} from '@react-google-maps/api';
import { api, Cafe } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
type Library = "places" | "drawing" | "geometry" | "visualization";
const LIBRARIES: Library[] = ["places"];

const LONDON_COORDS = { lat: 51.5074, lng: -0.1278 };
const PLACES_FIELDS = [
  'id',
  'displayName',
  'formattedAddress',
  'location',
  'photos',
  'rating',
  'types',
  'hasWiFi',
] as const;
const MAX_PLACES_RESULTS = 20;
const CAFE_IMAGE_SIZE = { maxWidth: 960, maxHeight: 540 };

type CafeDetailModalProps = {
  cafe: Cafe;
  isFavorite: boolean;
  onClose: () => void;
  onToggleFavorite: (id: string) => void;
};

function NoiseIcon({ level }: { level: Cafe['noise_level'] }) {
  if (level === 'quiet') return <VolumeX size={13} className="text-green-400" />;
  if (level === 'moderate') return <Volume2 size={13} className="text-amber-400" />;
  return <Volume2 size={13} className="text-red-400" />;
}

const noiseLabelColor: Record<string, string> = {
  quiet: 'text-green-400',
  moderate: 'text-amber-400',
  loud: 'text-red-400',
};

function toRadiusMetres(radius: number, unit: 'km' | 'mi') {
  return Math.round(unit === 'km' ? radius * 1000 : radius * 1609.34);
}

function getDistanceMetres(from: google.maps.LatLngLiteral, to: google.maps.LatLngLiteral) {
  const earthRadiusMetres = 6371000;
  const toRadians = (degrees: number) => degrees * Math.PI / 180;
  const fromLat = toRadians(from.lat);
  const toLat = toRadians(to.lat);
  const latDelta = toRadians(to.lat - from.lat);
  const lngDelta = toRadians(to.lng - from.lng);
  const a = Math.sin(latDelta / 2) ** 2
    + Math.cos(fromLat) * Math.cos(toLat) * Math.sin(lngDelta / 2) ** 2;

  return 2 * earthRadiusMetres * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getBoundsFromRadius(center: google.maps.LatLngLiteral, radiusMetres: number) {
  const latDelta = radiusMetres / 111320;
  const lngDelta = radiusMetres / (111320 * Math.cos(center.lat * Math.PI / 180));

  return {
    north: center.lat + latDelta,
    south: center.lat - latDelta,
    east: center.lng + lngDelta,
    west: center.lng - lngDelta,
  };
}

function getPlacePhotoUrl(place: google.maps.places.Place) {
  return place.photos?.[0]?.getURI(CAFE_IMAGE_SIZE) || '';
}

function getDummyCafeImage(label: string) {
  const safeLabel = label.replace(/[<>&"]/g, '').slice(0, 28) || 'Cafe';
  const colors = [
    ['#0f172a', '#1d4ed8'],
    ['#111827', '#7c3aed'],
    ['#0b1220', '#0f766e'],
    ['#1f1300', '#b45309'],
    ['#111827', '#2563eb'],
  ];
  const index = safeLabel.charCodeAt(0) % colors.length;
  const [base, accent] = colors[index];
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540" fill="none">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="960" y2="540" gradientUnits="userSpaceOnUse">
          <stop stop-color="${base}" />
          <stop offset="1" stop-color="${accent}" />
        </linearGradient>
      </defs>
      <rect width="960" height="540" rx="32" fill="url(#bg)" />
      <rect x="72" y="72" width="816" height="396" rx="28" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.12)" />
      <circle cx="184" cy="168" r="48" fill="rgba(255,255,255,0.12)" />
      <path d="M166 164c0-10 8-18 18-18h28c10 0 18 8 18 18v18c0 16-13 29-29 29h-6c-16 0-29-13-29-29v-18Z" fill="rgba(255,255,255,0.88)" />
      <path d="M234 163h16c12 0 22 10 22 22s-10 22-22 22h-16" stroke="rgba(255,255,255,0.88)" stroke-width="10" stroke-linecap="round" />
      <path d="M196 126c-8 8-8 20 0 28" stroke="rgba(255,255,255,0.88)" stroke-width="8" stroke-linecap="round" />
      <path d="M228 120c-8 9-8 22 0 31" stroke="rgba(255,255,255,0.88)" stroke-width="8" stroke-linecap="round" />
      <text x="72" y="372" fill="white" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="58" font-weight="700">${safeLabel}</text>
      <text x="72" y="424" fill="rgba(255,255,255,0.72)" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="24" font-weight="500">Cafe workspace preview</text>
    </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function mapPlaceToCafe(place: google.maps.places.Place): Cafe {
  const title = place.displayName || 'Cafe';
  return {
    id: place.id,
    place_id: place.id,
    name: title || 'Unknown Cafe',
    address: place.formattedAddress || 'No address available',
    rating: place.rating || 0,
    image_url: getPlacePhotoUrl(place) || getDummyCafeImage(title),
    tags: place.types || [],
    lat: place.location?.lat(),
    lng: place.location?.lng(),
    has_wifi: place.hasWiFi ?? undefined,
  };
}

function CafeDetailModal({ cafe, isFavorite, onClose, onToggleFavorite }: CafeDetailModalProps) {
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cafe.name + ' ' + cafe.address)}&query_place_id=${cafe.place_id || ''}`;
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = cafe.image_url && !imageFailed;

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-gray-900 border border-gray-700/70 rounded-t-2xl sm:rounded-2xl w-full sm:max-w-lg shadow-2xl shadow-black/50 overflow-hidden max-h-[90vh] overflow-y-auto">
        {/* Image */}
        <div className="relative h-48 bg-gray-800 overflow-hidden">
          {showImage ? (
            <img
              src={cafe.image_url}
              alt={cafe.name}
              className="w-full h-full object-cover"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gray-800">
              <Coffee size={40} className="text-gray-700" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-gray-900/80 to-transparent" />
          <button
            onClick={onClose}
            className="absolute top-3 right-3 w-8 h-8 bg-black/50 backdrop-blur-sm rounded-full flex items-center justify-center text-white hover:bg-black/70 transition-all"
          >
            <X size={15} />
          </button>
          <button
            onClick={() => onToggleFavorite(cafe.id)}
            className={`absolute top-3 left-3 w-8 h-8 rounded-full flex items-center justify-center transition-all ${
              isFavorite ? 'bg-red-500 text-white' : 'bg-black/50 backdrop-blur-sm text-white hover:bg-black/70'
            }`}
          >
            <Heart size={14} className={isFavorite ? 'fill-current' : ''} />
          </button>
        </div>

        <div className="p-5">
          <div className="flex items-start justify-between mb-1">
            <h3 className="text-white font-bold text-lg leading-tight">{cafe.name}</h3>
            <div className="flex items-center gap-1 text-amber-400 flex-shrink-0 ml-2">
              <Star size={14} className="fill-current" />
              <span className="text-sm font-semibold">{cafe.rating}</span>
            </div>
          </div>
          <p className="text-gray-500 text-sm flex items-center gap-1.5 mb-6">
            <MapPin size={12} />
            {cafe.address}
          </p>

          <div className="grid grid-cols-3 gap-3 mb-6">
            <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-3 text-center">
              <Wifi size={16} className="text-blue-400 mx-auto mb-1" />
              <p className="text-white text-xs font-medium leading-tight">{cafe.wifi_speed || 'N/A'}</p>
              <p className="text-gray-600 text-xs mt-0.5">WiFi</p>
            </div>
            <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-3 text-center">
              {cafe.noise_level ? <NoiseIcon level={cafe.noise_level} /> : <Volume2 size={16} className="text-gray-600 mx-auto mb-1" />}
              <p className={`text-xs font-medium leading-tight mt-1 ${cafe.noise_level ? noiseLabelColor[cafe.noise_level] : 'text-gray-600'}`}>
                {cafe.noise_level ? cafe.noise_level.charAt(0).toUpperCase() + cafe.noise_level.slice(1) : 'N/A'}
              </p>
              <p className="text-gray-600 text-xs mt-0.5">Noise</p>
            </div>
            <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-3 text-center">
              <Zap size={16} className={cafe.has_power_outlets ? 'text-amber-400 mx-auto mb-1' : 'text-gray-600 mx-auto mb-1'} />
              <p className={`text-xs font-medium leading-tight ${cafe.has_power_outlets ? 'text-amber-400' : 'text-gray-600'}`}>
                {cafe.has_power_outlets ? 'Available' : 'N/A'}
              </p>
              <p className="text-gray-600 text-xs mt-0.5">Outlets</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 mb-6">
            {cafe.tags.slice(0, 5).map((tag) => (
              <span key={tag} className="px-2.5 py-1 bg-gray-800 border border-gray-700/50 text-gray-400 text-xs rounded-full">
                {tag}
              </span>
            ))}
          </div>

          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-4 rounded-xl transition-colors shadow-lg shadow-blue-900/20"
          >
            <Navigation size={18} />
            Go to Google Maps
          </a>
        </div>
      </div>
    </div>
  );
}

function CafeCard({ cafe, isFavorite, onToggleFavorite, onClick }: {
  cafe: Cafe;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onClick: () => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = cafe.image_url && !imageFailed;

  return (
    <div
      className="group bg-gray-900 border border-gray-800 hover:border-gray-700 rounded-2xl overflow-hidden cursor-pointer transition-all hover:shadow-lg hover:shadow-black/20 hover:-translate-y-0.5"
      onClick={onClick}
    >
      <div className="relative h-40 bg-gray-800 overflow-hidden">
        {showImage ? (
          <img
            src={cafe.image_url}
            alt={cafe.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gray-800">
            <Coffee size={32} className="text-gray-700" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        <button
          onClick={(e) => { e.stopPropagation(); onToggleFavorite(cafe.id); }}
          className={`absolute top-2.5 right-2.5 w-7 h-7 rounded-full flex items-center justify-center transition-all ${
            isFavorite ? 'bg-red-500 text-white' : 'bg-black/50 backdrop-blur-sm text-white opacity-0 group-hover:opacity-100'
          }`}
        >
          <Heart size={12} className={isFavorite ? 'fill-current' : ''} />
        </button>
        <div className="absolute bottom-2 left-2.5 flex items-center gap-1 bg-black/60 backdrop-blur-sm rounded-full px-2 py-0.5">
          <Star size={11} className="text-amber-400 fill-current" />
          <span className="text-white text-xs font-semibold">{cafe.rating}</span>
        </div>
      </div>

      <div className="p-3.5">
        <h3 className="text-white font-semibold text-sm mb-0.5 truncate">{cafe.name}</h3>
        <p className="text-gray-500 text-xs flex items-center gap-1 mb-3 truncate">
          <MapPin size={10} />
          {cafe.address}
        </p>

        <div className="flex items-center gap-3 text-xs">
          {cafe.wifi_speed && (
            <div className="flex items-center gap-1">
              <Wifi size={11} className="text-blue-400" />
              <span className="text-gray-500 truncate max-w-[80px]">{cafe.wifi_speed.split(' ')[0]}</span>
            </div>
          )}
          {cafe.noise_level && (
            <div className="flex items-center gap-1">
              <NoiseIcon level={cafe.noise_level} />
              <span className={`${noiseLabelColor[cafe.noise_level]} capitalize`}>{cafe.noise_level}</span>
            </div>
          )}
          {cafe.has_power_outlets && (
            <div className="flex items-center gap-1">
              <Zap size={11} className="text-amber-400" />
              <span className="text-gray-500">Outlets</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CafePage() {
  const { isLoaded } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: GOOGLE_MAPS_API_KEY,
    libraries: LIBRARIES,
  });

  const { user } = useAuth();
  const [cafes, setCafes] = useState<Cafe[]>([]);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [userLocation, setUserLocation] = useState<google.maps.LatLngLiteral | null>(null);
  const DEFAULT_RADIUS = 10; // km if unit is km, miles if unit is mi
  const DEFAULT_UNIT: 'km' | 'mi' = 'km';
  const [radius, setRadius] = useState<number>(() => {
    const saved = localStorage.getItem('cafeSearchRadius');
    return saved ? Number(saved) : DEFAULT_RADIUS;
  });
  const [radiusUnit, setRadiusUnit] = useState<'km' | 'mi'>(() => {
    const saved = localStorage.getItem('cafeSearchUnit') as 'km' | 'mi' | null;
    return saved ?? DEFAULT_UNIT;
  });

  // Persist radius/unit
  useEffect(() => {
    localStorage.setItem('cafeSearchRadius', String(radius));
  }, [radius]);
  useEffect(() => {
    localStorage.setItem('cafeSearchUnit', radiusUnit);
  }, [radiusUnit]);

  const [selectedCafe, setSelectedCafe] = useState<Cafe | null>(null);
  const [loading, setLoading] = useState(true);
  
  const mapRef = useRef<google.maps.Map | null>(null);
  const searchRequestId = useRef(0);

  // Initial location request
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude
          });
        },
        () => {
          setUserLocation(LONDON_COORDS);
        }
      );
    } else {
      setUserLocation(LONDON_COORDS);
    }
  }, []);

  // Load favorites
  useEffect(() => {
    const loadFavs = async () => {
      if (user) {
        try {
          const favData = await api.cafes.listFavorites();
          setFavorites(new Set(favData));
        } catch (err) {
          console.error('Error loading favorites:', err);
        }
      }
    };
    loadFavs();
  }, [user]);

  const fetchCafes = useCallback(async (location: google.maps.LatLngLiteral, query: string = '') => {
    if (!isLoaded || !window.google) return;

    const requestId = searchRequestId.current + 1;
    searchRequestId.current = requestId;
    setLoading(true);

    const radiusMetres = toRadiusMetres(radius, radiusUnit);

    try {
      const {
        Place,
        SearchByTextRankPreference,
        SearchNearbyRankPreference,
      } = await google.maps.importLibrary('places') as google.maps.PlacesLibrary;

      const trimmedQuery = query.trim();
      const shouldUseTextSearch = trimmedQuery.length > 0 || radiusMetres > 50000;
      const response = shouldUseTextSearch
        ? await Place.searchByText({
            fields: [...PLACES_FIELDS],
            includedType: 'cafe',
            locationRestriction: getBoundsFromRadius(location, radiusMetres),
            maxResultCount: MAX_PLACES_RESULTS,
            rankPreference: trimmedQuery
              ? SearchByTextRankPreference.RELEVANCE
              : SearchByTextRankPreference.DISTANCE,
            textQuery: trimmedQuery ? `${trimmedQuery} cafe` : 'cafe',
            useStrictTypeFiltering: true,
          })
        : await Place.searchNearby({
            fields: [...PLACES_FIELDS],
            includedPrimaryTypes: ['cafe'],
            locationRestriction: {
              center: location,
              radius: Math.min(radiusMetres, 50000),
            },
            maxResultCount: MAX_PLACES_RESULTS,
            rankPreference: SearchNearbyRankPreference.POPULARITY,
          });

      if (searchRequestId.current !== requestId) return;

      const mappedCafes = response.places
        .map(mapPlaceToCafe)
        .filter((cafe) => (
          cafe.lat !== undefined
          && cafe.lng !== undefined
          && getDistanceMetres(location, { lat: cafe.lat, lng: cafe.lng }) <= radiusMetres
        ));

      setCafes(mappedCafes);
    } catch (err) {
      console.error('Error loading cafes from Places API:', err);
      if (searchRequestId.current === requestId) {
        setCafes([]);
      }
    } finally {
      if (searchRequestId.current === requestId) {
        setLoading(false);
      }
    }
  }, [isLoaded, radius, radiusUnit]);

  useEffect(() => {
    if (isLoaded && userLocation) {
      void fetchCafes(userLocation, search);
    }
  }, [isLoaded, userLocation, search, fetchCafes]);

  const toggleFavorite = async (cafeId: string) => {
    if (!user) return;
    const isFav = favorites.has(cafeId);
    try {
      if (isFav) {
        await api.cafes.removeFavorite(cafeId);
        setFavorites((prev) => { const s = new Set(prev); s.delete(cafeId); return s; });
      } else {
        await api.cafes.addFavorite(cafeId);
        setFavorites((prev) => new Set([...prev, cafeId]));
      }
    } catch (err) {
      console.error('Error toggling favorite:', err);
    }
  };

  const onMapLoad = useCallback((map: google.maps.Map) => {
    mapRef.current = map;
  }, []);

  const mapContainerStyle = {
    width: '100%',
    height: '600px',
    borderRadius: '1rem',
  };

  const mapOptions = {
    disableDefaultUI: false,
    zoomControl: true,
    styles: [
      {
        "elementType": "geometry",
        "stylers": [{ "color": "#212121" }]
      },
      {
        "elementType": "labels.icon",
        "stylers": [{ "visibility": "off" }]
      },
      {
        "elementType": "labels.text.fill",
        "stylers": [{ "color": "#757575" }]
      },
      {
        "elementType": "labels.text.stroke",
        "stylers": [{ "color": "#212121" }]
      },
      {
        "featureType": "administrative",
        "elementType": "geometry",
        "stylers": [{ "color": "#757575" }]
      },
      {
        "featureType": "poi",
        "elementType": "geometry",
        "stylers": [{ "color": "#181818" }]
      },
      {
        "featureType": "poi",
        "elementType": "labels.text.fill",
        "stylers": [{ "color": "#757575" }]
      },
      {
        "featureType": "road",
        "elementType": "geometry.fill",
        "stylers": [{ "color": "#2c2c2c" }]
      },
      {
        "featureType": "water",
        "elementType": "geometry",
        "stylers": [{ "color": "#000000" }]
      }
    ]
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-white">Cafe Finder</h2>
          <p className="text-gray-500 text-sm mt-0.5">Discover workspaces near you with real-time data</p>
        </div>
        <div className="flex bg-gray-900 border border-gray-800 p-1 rounded-xl">
          <button
            onClick={() => setViewMode('list')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              viewMode === 'list' ? 'bg-blue-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'
            }`}
          >
            <List size={16} />
            List
          </button>
          <button
            onClick={() => setViewMode('map')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              viewMode === 'map' ? 'bg-blue-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'
            }`}
          >
            <MapIcon size={16} />
            Map
          </button>
        </div>
      </div>

        {/* Search and Filters */}
        <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="relative flex-1 w-full">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search cafes or locations..."
              className="w-full pl-10 pr-4 py-2.5 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/30 text-sm transition-all"
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              value={radius}
              onChange={(e) => setRadius(Number(e.target.value))}
              className="bg-gray-800 border border-gray-700 text-white rounded-xl py-1.5 px-2 text-sm"
            >
              <option value={1}>1 {radiusUnit}</option>
              <option value={5}>5 {radiusUnit}</option>
              <option value={10}>10 {radiusUnit}</option>
              <option value={20}>20 {radiusUnit}</option>
              <option value={50}>50 {radiusUnit}</option>
            </select>
            <button
              onClick={() => setRadiusUnit(prev => prev === 'km' ? 'mi' : 'km')}
              className="bg-gray-800 border border-gray-700 text-white rounded-xl py-1.5 px-3 text-sm"
            >
              {radiusUnit}
            </button>
          </div>
        </div>

      {!isLoaded ? (
        <div className="py-20 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-4" />
          <p className="text-gray-500">Loading Google Maps...</p>
        </div>
      ) : (
        <>
          {viewMode === 'list' ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 overflow-y-auto max-h-[70vh] pr-2 custom-scrollbar">
                {cafes.map((cafe) => (
                  <CafeCard
                    key={cafe.id}
                    cafe={cafe}
                    isFavorite={favorites.has(cafe.id)}
                    onToggleFavorite={toggleFavorite}
                    onClick={() => setSelectedCafe(cafe)}
                  />
                ))}
                {loading && (
                  Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden h-[240px] animate-pulse" />
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden relative shadow-2xl">
              <GoogleMap
                mapContainerStyle={mapContainerStyle}
                center={userLocation || LONDON_COORDS}
                zoom={14}
                onLoad={onMapLoad}
                options={mapOptions}
              >
                {cafes.map((cafe) => (
                  cafe.lat && cafe.lng && (
                    <Marker
                      key={cafe.id}
                      position={{ lat: cafe.lat, lng: cafe.lng }}
                      onClick={() => setSelectedCafe(cafe)}
                      icon={{
                        url: 'https://maps.google.com/mapfiles/ms/icons/red-dot.png',
                      }}
                    />
                  )
                ))}
              </GoogleMap>
              {loading && (
                <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-black/80 backdrop-blur-md px-4 py-2 rounded-full border border-gray-700 text-white text-xs flex items-center gap-2">
                  <div className="animate-spin h-3 w-3 border-b-2 border-white rounded-full" />
                  Updating results...
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Results count */}
      {!loading && cafes.length > 0 && (
        <p className="text-gray-600 text-xs mt-4">
          Showing {cafes.length} cafes near you
        </p>
      )}

      {/* Detail modal */}
      {selectedCafe && (
        <CafeDetailModal
          cafe={selectedCafe}
          isFavorite={favorites.has(selectedCafe.id)}
          onClose={() => setSelectedCafe(null)}
          onToggleFavorite={(id) => { toggleFavorite(id); }}
        />
      )}

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #374151;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #4b5563;
        }
      `}</style>
    </div>
  );
}
