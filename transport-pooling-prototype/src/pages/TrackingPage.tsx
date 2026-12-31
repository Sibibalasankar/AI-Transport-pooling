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
import { Link, useNavigate, useParams } from "react-router-dom";
import { MessageIcon, PhoneIcon } from "../components/ActionIcons";
import StatusPill from "../components/StatusPill";
import { useToast } from "../components/ToastContext";
import { useLanguage } from "../i18n/LanguageContext";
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

function fallbackCoordinate(label: string, index: number): Coordinate {
  const normalized = label.trim().toLowerCase();
  const known: Record<string, Coordinate> = {
    thanjavur: { latitude: 10.787, longitude: 79.1378 },
    kumbakonam: { latitude: 10.9617, longitude: 79.3881 },
    viluppuram: { latitude: 11.9401, longitude: 79.4861 },
    chennai: { latitude: 13.0827, longitude: 80.2707 },
    madurai: { latitude: 9.9252, longitude: 78.1198 },
    trichy: { latitude: 10.7905, longitude: 78.7047 },
    tiruchirappalli: { latitude: 10.7905, longitude: 78.7047 },
    coimbatore: { latitude: 11.0168, longitude: 76.9558 },
    thudiyalur: { latitude: 11.0802, longitude: 76.9415 },
    salem: { latitude: 11.6643, longitude: 78.146 },
  };
  for (const [key, coords] of Object.entries(known)) {
    if (normalized.includes(key)) return coords;
  }
  return {
    latitude: 10.8 + index * 0.45,
    longitude: 78.8 + index * 0.35,
  };
}

export default function TrackingPage() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const {
    activeRole,
    bookings,
    journeys,
    loadRequests,
    users,
    vehicles,
    trackingUpdates,
    updateTracking,
    updateBookingStatus,
    updateLoadStatus,
  } = usePrototypeData();
  const { showToast } = useToast();
  const { t, lang } = useLanguage();

  const inTransitBookings = bookings.filter(
    (item) => item.status === "in_transit",
  );
  const linkedBookingLoadIds = new Set(
    inTransitBookings
      .map((item) => item.loadRequestId)
      .filter((id): id is string => Boolean(id)),
  );
  const inTransitLoads = loadRequests.filter(
    (load) =>
      load.status === "in_transit" && !linkedBookingLoadIds.has(load.id),
  );

  const trackableItems = [
    ...inTransitBookings.map((item) => {
      const j = journeys.find((jr) => jr.id === item.journeyId);
      const l = loadRequests.find((ld) => ld.id === item.loadRequestId);
      return {
        id: item.id,
        kind: "booking" as const,
        label: `${l?.cargoLabel ?? "Produce"} · ${j ? `${j.route[0]} → ${j.route[j.route.length - 1]}` : item.id}`,
      };
    }),
    ...inTransitLoads.map((load) => ({
      id: load.id,
      kind: "load" as const,
      label: `${load.cargoLabel} · ${load.pickup} → ${load.destination}`,
    })),
  ];

  const selectedId = bookingId ?? trackableItems[0]?.id;
  const booking = bookings.find((item) => item.id === selectedId);
  const load = booking
    ? loadRequests.find((item) => item.id === booking.loadRequestId)
    : loadRequests.find((item) => item.id === selectedId);
  const journey = booking
    ? journeys.find((item) => item.id === booking.journeyId)
    : undefined;
  const storedUpdate = trackingUpdates.find(
    (item) => item.bookingId === selectedId,
  );
  const fallbackLabels = journey?.route ?? (load ? [load.pickup, load.destination] : []);
  const fallbackCoords = fallbackLabels.map(fallbackCoordinate);
  const update: TrackingUpdate | undefined =
    storedUpdate ??
    (fallbackLabels.length >= 2 && (booking || load)
      ? {
          bookingId: selectedId!,
          routeLabels: fallbackLabels,
          routeCoordinates: fallbackCoords,
          currentLocation: fallbackCoords[0],
          currentArea: `Near ${fallbackLabels[0]}`,
          eta: "In transit",
          progressPercent: 25,
          lastUpdatedAt: new Date().toISOString(),
        }
      : undefined);

  const driver = users.find((item) => item.id === journey?.driverId);
  const vehicle = vehicles.find((item) => item.id === journey?.vehicleId);
  const activeStatus = booking?.status ?? load?.status;
  const [delayAlert, setDelayAlert] = useState<{
    riskLevel: "low" | "medium" | "high";
    reason: string;
  } | null>(null);
  const [gpsWatchId, setGpsWatchId] = useState<number | null>(null);

  useEffect(() => {
    return () => {
      if (gpsWatchId !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchId);
      }
    };
  }, [gpsWatchId]);

  useEffect(() => {
    if (!update?.bookingId) return;
    let active = true;
    const baseUrl = import.meta.env.VITE_API_BASE_URL ?? "";
    void fetch(`${baseUrl}/api/ai/delay-alerts?lang=${lang}`)
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            alerts?: Array<{
              bookingId: string;
              riskLevel: "low" | "medium" | "high";
              reason: string;
            }>;
          } | null,
        ) => {
          if (!active || !data?.alerts) return;
          const match = data.alerts.find((a) => a.bookingId === update.bookingId);
          if (match) setDelayAlert({ riskLevel: match.riskLevel, reason: match.reason });
        },
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [update?.bookingId, lang]);

  if (!update || (!booking && !load)) {
    return (
      <div className="page">
        <div className="page-header">
          <div>
            <p className="eyebrow">Trip tracking</p>
            <h1>{t("tracking.noneTitle")}</h1>
            <p className="intro-copy">
              {t("tracking.noneCopy")}
            </p>
          </div>
        </div>
        <Link className="button button--quiet" to="/bookings">
          {t("tracking.back")}
        </Link>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header tracking-page-header">
        <div>
          <p className="eyebrow">{t("nav.tracking")}</p>
          <h1>{t("tracking.title")}</h1>
          <p className="intro-copy">
            {load?.cargoLabel ?? "Produce"} ·{" "}
            {booking?.weightKg ?? load?.weightKg ?? 0} kg ·{" "}
            {update.routeLabels[0]} to{" "}
            {update.routeLabels[update.routeLabels.length - 1]}
          </p>
        </div>
        <div className="role-action-row">
          {trackableItems.length > 1 && (
            <select
              aria-label="Select in-transit trip"
              value={update.bookingId}
              onChange={(event) => navigate(`/tracking/${event.target.value}`)}
            >
              {trackableItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          )}
          <StatusPill status={activeStatus ?? "in_transit"} />
          {delayAlert && (
            <span
              className="ai-match-badge"
              style={
                delayAlert.riskLevel === "high"
                  ? { background: "#fde8e4", color: "#9e2f1b" }
                  : delayAlert.riskLevel === "medium"
                    ? { background: "#fef3c7", color: "#92400e" }
                    : undefined
              }
              title={delayAlert.reason}
            >
              {t("tracking.etaRisk")}: {delayAlert.riskLevel}
            </span>
          )}
        </div>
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
            <p className="eyebrow">{t("tracking.eta")}</p>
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
            {activeRole === "driver" && update.progressPercent < 100 && storedUpdate && (
              <div className="role-action-row">
                <button
                  className="button button--quiet"
                  type="button"
                  onClick={() =>
                    void updateTracking(update.bookingId, {
                      progressPercent: Math.min(100, update.progressPercent + 25),
                    })
                      .then(() =>
                        showToast("Tracking progress updated.", "success"),
                      )
                      .catch((error) =>
                        showToast(
                          error instanceof Error
                            ? error.message
                            : "Could not update tracking.",
                          "error",
                        ),
                      )
                  }
                >
                  {t("tracking.advance")}
                </button>
                <button
                  className="button button--quiet"
                  type="button"
                  onClick={() => {
                    if (gpsWatchId !== null) {
                      navigator.geolocation?.clearWatch(gpsWatchId);
                      setGpsWatchId(null);
                      showToast("Live GPS stream stopped.", "success");
                      return;
                    }
                    if (!navigator.geolocation) {
                      showToast("Geolocation is not supported in this browser.", "error");
                      return;
                    }
                    const id = navigator.geolocation.watchPosition(
                      (pos) => {
                        void updateTracking(update.bookingId, {
                          progressPercent: Math.min(95, Math.max(update.progressPercent, 30)),
                          currentArea: `GPS (${pos.coords.latitude.toFixed(3)}, ${pos.coords.longitude.toFixed(3)})`,
                        }).catch(() => {});
                      },
                      () => {
                        showToast("Could not read GPS location.", "error");
                        setGpsWatchId(null);
                      },
                      { enableHighAccuracy: true, maximumAge: 10000 },
                    );
                    setGpsWatchId(id);
                    showToast("Live GPS stream active.", "success");
                  }}
                >
                  {gpsWatchId !== null ? t("tracking.stopGps") : t("tracking.streamGps")}
                </button>
              </div>
            )}
            {activeRole === "driver" &&
              update.progressPercent >= 100 &&
              activeStatus === "in_transit" && (
                <div className="role-action-row">
                  <button
                    className="button"
                    type="button"
                    onClick={() => {
                      const promise = booking
                        ? updateBookingStatus(booking.id, "completed")
                        : load
                          ? updateLoadStatus(load.id, "delivered")
                          : Promise.resolve();
                      void promise
                        .then(() =>
                          showToast("Delivery marked completed.", "success"),
                        )
                        .catch((error) =>
                          showToast(
                            error instanceof Error
                              ? error.message
                              : "Could not complete delivery.",
                            "error",
                          ),
                        );
                    }}
                  >
                    {t("bookings.markCompleted")}
                  </button>
                </div>
              )}
          </section>

          <section className="tracking-info-card">
            <h2>{t("tracking.journeyDetails")}</h2>
            <div className="tracking-stop-list">
              {update.routeLabels.map((label, index) => (
                <div className="tracking-stop" key={`${label}-${index}`}>
                  <span
                    className={`tracking-stop-dot${index === update.routeLabels.length - 1 ? " tracking-stop-dot--end" : ""}`}
                    aria-hidden="true"
                  />
                  <div>
                    <strong>{label}</strong>
                    {index === 0 && journey && (
                      <span>
                        Departed {formatDateTime(journey.departureAt)}
                      </span>
                    )}
                    {index === update.routeLabels.length - 1 && journey && (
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
            <h2>{t("tracking.provider")}</h2>
            {vehicle?.photoUrl && (
              <img
                className="vehicle-photo"
                src={vehicle.photoUrl}
                alt={vehicle.vehicleType}
              />
            )}
            <div className="tracking-driver">
              <span className="avatar" aria-hidden="true">
                {driver?.photoUrl ? (
                  <img
                    className="avatar-img"
                    src={driver.photoUrl}
                    alt={driver.name}
                  />
                ) : (
                  driver?.name
                    ?.split(" ")
                    .map((part) => part[0])
                    .join("") ?? "DR"
                )}
              </span>
              <div>
                <strong>{driver?.name ?? "Provider"}</strong>
                <span>{vehicle?.vehicleType ?? "Vehicle details pending"}</span>
                {driver?.phone && (
                  <div className="role-action-row" style={{ marginTop: 6 }}>
                    <a
                      aria-label={`${t("action.call")} ${driver.name}`}
                      className="icon-button"
                      href={`tel:${driver.phone.replace(/[^\d+]/g, "")}`}
                      title={`${t("action.call")} ${driver.phone}`}
                    >
                      <PhoneIcon />
                    </a>
                    <Link
                      aria-label={`${t("action.message")} ${driver.name}`}
                      className="icon-button"
                      title={t("action.message")}
                      to={`/contacts?user=${encodeURIComponent(driver.id)}`}
                    >
                      <MessageIcon />
                    </Link>
                  </div>
                )}
              </div>
            </div>
            <div className="tracking-price">
              <span>{booking ? "Estimated contribution" : "Load budget"}</span>
              <strong>
                {formatMoney(booking?.priceEstimate ?? load?.budget ?? 0)}
              </strong>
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
