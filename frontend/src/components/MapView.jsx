import { useMemo } from 'react'
import L from 'leaflet'
import {
  MapContainer,
  Marker,
  TileLayer,
} from 'react-leaflet'
import MarkerClusterGroup from 'react-leaflet-cluster'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import 'leaflet.markercluster/dist/MarkerCluster.Default.css'

const CENTER = [61.5, 72.0]
const ZOOM = 5

function statusColor(status) {
  if (status === 'Авария') return '#ef4444'
  if (status === 'Плановый ремонт') return '#eab308'
  return '#22c55e'
}

function makeDivIcon(status) {
  const c = statusColor(status)
  return L.divIcon({
    className: 'esp-marker-wrap',
    html: `<div class="esp-marker-pin" style="background:${c}"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  })
}

export default function MapView({ esps, onSelectEsp }) {
  const clusterKey = useMemo(() => esps.map((e) => e.id).join(','), [esps])

  return (
    <MapContainer
      center={CENTER}
      zoom={ZOOM}
      className="h-full w-full"
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MarkerClusterGroup key={clusterKey} chunkedLoading>
        {esps.map((esp) => (
          <Marker
            key={esp.id}
            position={[esp.lat, esp.lon]}
            icon={makeDivIcon(esp.status)}
            eventHandlers={{
              click: () => onSelectEsp?.(esp),
            }}
          />
        ))}
      </MarkerClusterGroup>
    </MapContainer>
  )
}
