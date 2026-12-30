import { useEffect } from "react";
import { useState } from "react";
import L, { type LatLngExpression } from "leaflet";
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
} from "react-leaflet";
import { Link, useParams } from "react-router-dom";
import StatusPill from "../components/StatusPill";
import "leaflet/dist/leaflet.css";
import { usePrototypeData } from "../data/PrototypeDataContext";
import type { Coordinate, TrackingUpdate } from "../models";
import { formatDateTime, formatMoney, formatTime } from "../utils/format";

const vehicleIcon = L.divIcon({
  className: "tracking-vehicle-icon",
  html: '<span aria-label="Transport vehicle"><svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M3 6h11v11H3zM14 10h4l3 3v4h-7z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="7.5" cy="18" r="2" fill="currentColor"/><circle cx="17.5" cy="18" r="2" fill="currentColor"/></svg></span>',
  iconSize: [44, 44],
  iconAnchor: [22, 22],
});

function toMapPosition(point: Coordinate): LatLngExpression {
  return [point.latitude, point.longitude];
}

function FitRoute({ update }: { update: TrackingUpdate }) {
  const map = useMap();

  useEffect(() => {
    const positions = update.routeCoordinates.map(
      (point) => [point.latitude, point.longitude] as [number, number],
    );
    map.fitBounds(positions, { padding: [28, 28] });
  }, [map, update]);

  return null;
}

function TrackingMap({ update }: { update: TrackingUpdate }) {
  const [tilesLoading, setTilesLoading] = useState(true);
  const [tileError, setTileError] = useState(false);
  const routePositions = update.routeCoordinates.map(toMapPosition);

  return (
    <div className="tracking-map">
      <MapContainer
        center={toMapPosition(update.currentLocation)}
        zoom={8}
        scrollWheelZoom
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          eventHandlers={{
            load: () => setTilesLoading(false),
            loading: () => {
              setTilesLoading(true);
              setTileError(false);
            },
            tileerror: () => {
              setTilesLoading(false);
              setTileError(true);
            },
          }}
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitRoute update={update} />
        <Polyline
          positions={routePositions}
          pathOptions={{ color: "#fff", weight: 10, opacity: 0.95 }}
        />
        <Polyline
          positions={routePositions}
          pathOptions={{ color: "#2f704b", weight: 5, opacity: 1 }}
        />
        <CircleMarker
          center={routePositions[0]}
          pathOptions={{ color: "#fff", fillColor: "#2f704b", fillOpacity: 1 }}
          radius={8}
        >
          <Tooltip permanent direction="bottom" offset={[0, 8]}>
            Pickup · {update.routeLabels[0]}
          </Tooltip>
          <Popup>{update.routeLabels[0]}</Popup>
        </CircleMarker>
        <CircleMarker
          center={routePositions[routePositions.length - 1]}
          pathOptions={{ color: "#fff", fillColor: "#d28a43", fillOpacity: 1 }}
          radius={8}
        >
          <Tooltip permanent direction="bottom" offset={[0, 8]}>
            Destination ·{" "}
            {update.routeLabels[update.routeLabels.length - 1]}
          </Tooltip>
          <Popup>
            {update.routeLabels[update.routeLabels.length - 1]}
          </Popup>
        </CircleMarker>
        <Marker
          position={toMapPosition(update.currentLocation)}
          icon={vehicleIcon}
        >
          <Tooltip permanent direction="top" offset={[0, -20]}>
            {update.currentArea}
          </Tooltip>
          <Popup>
            Vehicle location · {update.currentArea}
            <br />
            Sample location, not live GPS
          </Popup>
        </Marker>
      </MapContainer>
      {tilesLoading && !tileError && (
        <div className="map-loading" role="status" aria-live="polite">
          <span className="map-loading-spinner" aria-hidden="true" />
          <strong>Loading route map</strong>
          <span>Preparing the road view and trip route</span>
        </div>
      )}
      {tileError && (
        <div className="map-error" role="alert">
          Map tiles could not be loaded. The route details are still available
          below.
        </div>
      )}
      <div className="map-legend" aria-label="Map legend">
        <span>
          <i className="map-legend-dot map-legend-dot--pickup" />
          Pickup
        </span>
        <span>
          <i className="map-legend-dot map-legend-dot--vehicle" />
          Vehicle
        </span>
        <span>
          <i className="map-legend-dot map-legend-dot--dropoff" />
          Destination
        </span>
      </div>
    </div>
  );
}

export default function TrackingPage() {
  const { bookingId } = useParams();
  const { bookings, journeys, loadRequests, users, vehicles, trackingUpdates } =
    usePrototypeData();
  const booking = bookingId
    ? bookings.find((item) => item.id === bookingId)
    : bookings.find((item) => item.status === "in_transit");
  const update = trackingUpdates.find(
    (item) => item.bookingId === booking?.id,
  );
  const journey = journeys.find((item) => item.id === booking?.journeyId);
  const load = loadRequests.find(
    (item) => item.id === booking?.loadRequestId,
  );
  const driver = users.find((item) => item.id === journey?.driverId);
  const vehicle = vehicles.find((item) => item.id === journey?.vehicleId);

  if (!booking || !update || !journey) {
    return (
      <div className="page">
        <div className="page-header">
          <div>
            <p className="eyebrow">Trip tracking</p>
            <h1>No trip to track</h1>
            <p className="intro-copy">
              Tracking is available for a booking marked in transit with a
              stored route update.
            </p>
          </div>
        </div>
        <Link className="button button--quiet" to="/bookings">
          Back to bookings
        </Link>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header tracking-page-header">
        <div>
          <p className="eyebrow">Trip tracking</p>
          <h1>Follow your delivery</h1>
          <p className="intro-copy">
            {load?.cargoLabel ?? "Produce"} · {booking.weightKg} kg ·{" "}
            {journey.route[0]} to {journey.route[journey.route.length - 1]}
          </p>
        </div>
        <StatusPill status={booking.status} />
      </div>

      <div className="tracking-layout">
        <section className="tracking-map-panel" aria-label="Trip route map">
          <div className="tracking-map-header">
            <div>
              <span className="map-live-indicator" />
              <strong>Trip route</strong>
            </div>
            <span className="tracking-updated">
              Updated {formatTime(update.lastUpdatedAt)}
            </span>
          </div>
          <TrackingMap update={update} />
          <p className="map-disclaimer">
            Illustrative sample route and vehicle location · Not connected to
            live GPS
          </p>
        </section>

        <aside className="tracking-details">
          <section className="tracking-status-card">
            <p className="eyebrow">Estimated arrival</p>
            <strong className="tracking-eta">{update.eta}</strong>
            <span>
              Current area: <b>{update.currentArea}</b>
            </span>
            <div
              className="tracking-progress"
              role="progressbar"
              aria-label="Approximate trip progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={update.progressPercent}
            >
              <span style={{ width: `${update.progressPercent}%` }} />
            </div>
            <span className="progress-caption">
              Approximately {update.progressPercent}% of route
            </span>
          </section>

          <section className="tracking-info-card">
            <h2>Journey details</h2>
            <div className="tracking-stop-list">
              {update.routeLabels.map((label, index) => (
                <div className="tracking-stop" key={`${label}-${index}`}>
                  <span
                    className={`tracking-stop-dot${index === update.routeLabels.length - 1 ? " tracking-stop-dot--end" : ""}`}
                    aria-hidden="true"
                  />
                  <div>
                    <strong>{label}</strong>
                    {index === 0 && (
                      <span>
                        Departed {formatDateTime(journey.departureAt)}
                      </span>
                    )}
                    {index === update.routeLabels.length - 1 && (
                      <span>
                        Expected {formatDateTime(journey.arrivalAt)}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="tracking-info-card">
            <h2>Transport provider</h2>
            <div className="tracking-driver">
              <span className="avatar" aria-hidden="true">
                {driver?.name
                  ?.split(" ")
                  .map((part) => part[0])
                  .join("") ?? "DR"}
              </span>
              <div>
                <strong>{driver?.name ?? "Provider"}</strong>
                <span>{vehicle?.vehicleType ?? "Vehicle details pending"}</span>
              </div>
            </div>
            <div className="tracking-price">
              <span>Estimated contribution</span>
              <strong>{formatMoney(booking.priceEstimate)}</strong>
            </div>
          </section>
        </aside>
      </div>
      <p className="prototype-note">
        This map uses OpenStreetMap tiles and sample trip coordinates. It does
        not show a real vehicle position or provide live arrival updates.
      </p>
    </div>
  );
}
