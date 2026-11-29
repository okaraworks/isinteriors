export type LatLng = { lat: number; lng: number } | null

/** Link that opens a point in OpenStreetMap (no map tiles are loaded on our site). */
export const osmLinkFor = (loc: LatLng) => (loc ? `https://www.openstreetmap.org/?mlat=${loc.lat}&mlon=${loc.lng}#map=17/${loc.lat}/${loc.lng}` : null)
export const osmDirectionsFor = (loc: LatLng) => (loc ? `https://www.openstreetmap.org/directions?to=${loc.lat}%2C${loc.lng}` : null)
