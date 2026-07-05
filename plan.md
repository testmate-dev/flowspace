# Café Finder Evolution Plan

This plan outlines the steps to integrate real-time café data from Google Maps, implement geolocation, and add a map view to the Café Finder.

## 1. Research & Setup ✅
- [x] Research Google Places API and Google Maps JavaScript API.
- [x] Identify necessary dependencies (`@react-google-maps/api`).
- [x] Check `.env` for Google Maps API Key or instructions to add one. (Restricted demo key restored for development testing)

## 2. Backend Integration (Google Places Proxy) ✅
- [x] (Optional) Decide between Backend Proxy and Frontend SDK. (Chose Frontend SDK for better performance and integration with React components).
- [x] Map Google Places data to the internal `Cafe` type in `api.ts`.

## 3. Frontend Geolocation & State ✅
- [x] Implement browser geolocation prompt in `CafePage.tsx`.
- [x] Default to London coordinates if location is denied.
- [x] Add state for map/list view toggle and current location.

## 4. List View Enhancements ✅
- [x] Update `CafeCard` and `CafePage` to handle real data (handle missing wifi/noise info).
- [x] Implement scrolling pagination (up to 60-100 results based on API limits).
- [x] Add "Next" button for more results.

## 5. Map View Implementation ✅
- [x] Integrate `@react-google-maps/api`.
- [x] Render map with pins for cafés in the current view.
- [x] Implement pin selection to open the café detail modal.

## 6. UI/UX Refinement ✅
- [x] Update `CafeDetailModal` to include a "Go" button (opens Google Maps externally).
- [x] Ensure all new components follow the existing dark theme and color scheme.
- [x] Add loading states and error handling for API calls.

## 7. Validation & Testing ✅
- [x] Verify geolocation fallback.
- [x] Test pagination in list view.
- [x] Verify external "Go" button functionality.
- [x] Check responsive design for map and list views.
