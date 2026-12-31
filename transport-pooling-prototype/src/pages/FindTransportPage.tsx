import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import JourneyCard from "../components/JourneyCard";
import { useToast } from "../components/ToastContext";
import { usePrototypeData } from "../data/PrototypeDataContext";
import { useLanguage } from "../i18n/LanguageContext";
import type { CargoCategory, Journey } from "../models";
import { formatDate, formatMoney, formatTime } from "../utils/format";
import { matchMarketToJourneyDestination } from "../utils/marketDestination";

export default function FindTransportPage() {
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    journeys,
    bookings,
    vehicles,
    loadRequests,
    currentFarmer,
    createBooking,
  } = usePrototypeData();
  const { showToast } = useToast();

  const targetMarket = searchParams.get("market")?.trim() ?? "";
  const targetDistrict = searchParams.get("district")?.trim() ?? "";
  const targetCommodity = searchParams.get("commodity")?.trim() ?? "";
  const initialWeight = searchParams.get("weightKg")?.trim() ?? "";
  const initialLoadId = searchParams.get("loadId")?.trim() ?? "";

  const [pickup, setPickup] = useState("");
  const [destination, setDestination] = useState(targetMarket);
  const [cargo, setCargo] = useState<CargoCategory | "">("");
  const [minWeight, setMinWeight] = useState(initialWeight);
  const [selectedLoadId, setSelectedLoadId] = useState(initialLoadId);
  const [aiMatches, setAiMatches] = useState<
    Record<string, { score: number; reasons: string[]; proportionalPrice: number }>
  >({});

  const [confirmJourney, setConfirmJourney] = useState<Journey | null>(null);
  const [confirmLoadId, setConfirmLoadId] = useState<string>(initialLoadId);
  const [confirmWeight, setConfirmWeight] = useState<string>(initialWeight || "100");
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const confirmDialogRef = useRef<HTMLDialogElement>(null);

  const openLoads = useMemo(
    () =>
      loadRequests.filter(
        (load) => load.status === "open" && load.farmerId === currentFarmer.id,
      ),
    [loadRequests, currentFarmer.id],
  );
  const selectedLoad = openLoads.find((load) => load.id === selectedLoadId);

  useEffect(() => {
    if (targetMarket) {
      setDestination(targetMarket);
    }
    if (initialWeight) {
      setMinWeight(initialWeight);
    }
    if (initialLoadId) {
      setSelectedLoadId(initialLoadId);
    } else if (targetCommodity && openLoads.length > 0) {
      const matchedLoad = openLoads.find((l) =>
        l.cargoLabel.toLowerCase().includes(targetCommodity.toLowerCase()),
      );
      if (matchedLoad) {
        setSelectedLoadId(matchedLoad.id);
        if (!initialWeight) setMinWeight(String(matchedLoad.weightKg));
      }
    }
  }, [targetMarket, targetCommodity, initialWeight, initialLoadId, openLoads]);

  useEffect(() => {
    const dialog = confirmDialogRef.current;
    if (!dialog) return;
    if (confirmJourney && !dialog.open) dialog.showModal();
    if (!confirmJourney && dialog.open) dialog.close();
  }, [confirmJourney]);

  useEffect(() => {
    const queryPickup = selectedLoad?.pickup ?? pickup;
    const queryDest = selectedLoad?.destination ?? destination;
    const queryCargo = selectedLoad?.cargoCategory ?? (cargo || "vegetables");
    const queryWeight = selectedLoad?.weightKg ?? (Number(minWeight) || 100);

    if (!queryPickup && !queryDest && !selectedLoad) {
      setAiMatches({});
      return;
    }

    const apiBase = (import.meta.env.VITE_API_BASE_URL ?? "/api").replace(/\/$/, "");
    void fetch(`${apiBase}/ai/match`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pickup: queryPickup,
        destination: queryDest,
        cargoCategory: queryCargo,
        weightKg: queryWeight,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { matches?: Array<{ journeyId: string; score: number; reasons: string[]; proportionalPrice: number }> } | null) => {
        if (!body?.matches) return;
        const map: Record<string, { score: number; reasons: string[]; proportionalPrice: number }> = {};
        for (const m of body.matches) {
          map[m.journeyId] = {
            score: m.score,
            reasons: m.reasons,
            proportionalPrice: m.proportionalPrice,
          };
        }
        setAiMatches(map);
      })
      .catch(() => undefined);
  }, [cargo, destination, minWeight, pickup, selectedLoad]);

  const activeBookedJourneyIds = useMemo(
    () =>
      new Set(
        bookings
          .filter(
            (booking) =>
              booking.farmerId === currentFarmer.id &&
              booking.status !== "cancelled",
          )
          .map((booking) => booking.journeyId),
      ),
    [bookings, currentFarmer.id],
  );

  const filteredJourneys = useMemo(() => {
    const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
    return journeys.filter((journey) => {
      if (journey.status !== "open" && journey.status !== "full") return false;
      const vehicle = vehicleMap.get(journey.vehicleId);
      if (vehicle && vehicle.status !== "active") return false;

      if (targetMarket && targetDistrict) {
        const marketMatches = matchMarketToJourneyDestination(
          targetMarket,
          targetDistrict,
          journey,
          pickup || undefined,
        );
        if (!marketMatches) return false;
      } else {
        const from = pickup.trim().toLowerCase();
        const to = destination.trim().toLowerCase();
        const fromIndex = from
          ? journey.route.findIndex((place) =>
              place.toLowerCase().includes(from),
            )
          : -1;
        const toIndex = to
          ? journey.route.findIndex(
              (place, index) =>
                index > fromIndex && place.toLowerCase().includes(to),
            )
          : -1;
        if (!((!from || fromIndex >= 0) && (!to || toIndex >= 0))) {
          return false;
        }
      }

      const cargoMatches =
        !cargo || journey.cargoCategories.includes(cargo);
      const minWeightNum = Number(minWeight);
      const capacityMatches =
        !minWeight ||
        !Number.isFinite(minWeightNum) ||
        journey.remainingCapacityKg >= minWeightNum ||
        (targetMarket && journey.status === "full");

      return cargoMatches && capacityMatches;
    });
  }, [cargo, destination, journeys, minWeight, pickup, targetDistrict, targetMarket, vehicles]);

  function openBookingConfirm(journey: Journey) {
    const defaultLoad =
      openLoads.find((l) => l.id === selectedLoadId) ??
      (targetCommodity
        ? openLoads.find((l) =>
            l.cargoLabel.toLowerCase().includes(targetCommodity.toLowerCase()),
          )
        : undefined);
    setConfirmLoadId(defaultLoad?.id ?? "");
    const initialKg =
      defaultLoad?.weightKg ??
      (Number(minWeight) > 0
        ? Math.min(Number(minWeight), journey.remainingCapacityKg)
        : Math.min(100, journey.remainingCapacityKg));
    setConfirmWeight(String(Math.max(1, initialKg)));
    setConfirmJourney(journey);
  }

  async function handleConfirmBooking(event: React.FormEvent) {
    event.preventDefault();
    if (!confirmJourney || submittingBooking) return;

    const weightNum = Number(confirmWeight);
    const chosenLoad = openLoads.find((l) => l.id === confirmLoadId);

    if (!Number.isFinite(weightNum) || weightNum <= 0) {
      showToast("Enter a valid load weight in kg.", "error");
      return;
    }
    if (weightNum > confirmJourney.remainingCapacityKg) {
      showToast(
        `Requested weight (${weightNum} kg) exceeds remaining vehicle capacity (${confirmJourney.remainingCapacityKg} kg).`,
        "error",
      );
      return;
    }
    if (chosenLoad && weightNum > chosenLoad.weightKg) {
      showToast(
        `Requested weight (${weightNum} kg) exceeds your product listing (${chosenLoad.weightKg} kg).`,
        "error",
      );
      return;
    }

    setSubmittingBooking(true);
    try {
      await createBooking(confirmJourney, {
        loadRequestId: chosenLoad?.id ?? undefined,
        weightKg: weightNum,
      });
      showToast(
        chosenLoad
          ? `Booking confirmed for ${chosenLoad.cargoLabel} (${weightNum} kg).`
          : `Booking confirmed for ${weightNum} kg.`,
        "success",
      );
      setConfirmJourney(null);
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Could not confirm booking.",
        "error",
      );
    } finally {
      setSubmittingBooking(false);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">{t("find.eyebrow")}</p>
          <h1>{t("find.title")}</h1>
          <p className="intro-copy">
            {t("find.intro")}
          </p>
        </div>
        {targetMarket && (
          <Link className="button button--quiet" to="/market-prices">
            ← Back to Live Market Prices
          </Link>
        )}
      </div>

      {targetMarket && (
        <div className="market-filter-banner" role="status">
          <div>
            <strong>
              Showing transports to {targetMarket}
              {targetDistrict ? `, ${targetDistrict}` : ""}
            </strong>
            {targetCommodity && (
              <span> · Commodity: {targetCommodity}</span>
            )}
          </div>
          <button
            className="button button--quiet"
            type="button"
            onClick={() => {
              setSearchParams({});
              setDestination("");
            }}
          >
            Clear market filter
          </button>
        </div>
      )}

      <form className="search-panel" onSubmit={(event) => event.preventDefault()}>
        <div className="field">
          <label htmlFor="find-pickup">{t("find.pickup")}</label>
          <input
            id="find-pickup"
            value={pickup}
            onChange={(event) => setPickup(event.target.value)}
            placeholder="e.g. Thanjavur"
          />
        </div>
        <div className="field">
          <label htmlFor="find-destination">{t("find.destination")}</label>
          <input
            id="find-destination"
            value={destination}
            onChange={(event) => setDestination(event.target.value)}
            placeholder="e.g. Chennai"
          />
        </div>
        <div className="field">
          <label htmlFor="find-cargo">{t("find.cargoType")}</label>
          <select
            id="find-cargo"
            value={cargo}
            onChange={(event) =>
              setCargo(event.target.value as CargoCategory | "")
            }
          >
            <option value="">{t("find.anyProduce")}</option>
            <option value="vegetables">{t("cargo.vegetables")}</option>
            <option value="grains">{t("cargo.grains")}</option>
            <option value="fruit">{t("cargo.fruit")}</option>
            <option value="mixed">{t("cargo.mixed")}</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="find-min-weight">{t("find.minCapacity")}</label>
          <input
            id="find-min-weight"
            type="number"
            min="0"
            value={minWeight}
            onChange={(event) => setMinWeight(event.target.value)}
            placeholder="e.g. 200"
          />
        </div>
        {openLoads.length > 0 && (
          <div className="field">
            <label htmlFor="find-load">{t("find.linkLoad")}</label>
            <select
              id="find-load"
              value={selectedLoadId}
              onChange={(event) => setSelectedLoadId(event.target.value)}
            >
              <option value="">{t("find.standardSpace")}</option>
              {openLoads.map((load) => (
                <option key={load.id} value={load.id}>
                  {load.cargoLabel} ({load.weightKg} kg)
                </option>
              ))}
            </select>
          </div>
        )}
        <button className="button search-button" type="submit">
          {t("find.searchRoutes")}
        </button>
      </form>

      <div className="section-title-row">
        <h2>{t("find.availableJourneys")}</h2>
        <span className="results-count">
          {filteredJourneys.length} {t("find.matching")}
        </span>
      </div>
      <div className="journey-list">
        {filteredJourneys.map((journey) => {
          const match = aiMatches[journey.id];
          return (
            <div key={journey.id}>
              {match && match.reasons.length > 0 && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 8,
                    marginBottom: 6,
                    fontSize: 12,
                  }}
                >
                  <span className="apk-badge">
                    ✨ {match.score}% AI match
                  </span>
                  <span style={{ color: "#536158" }}>
                    {match.reasons.join(" · ")}
                  </span>
                </div>
              )}
              <JourneyCard
                journey={journey}
                onRequest={openBookingConfirm}
                requested={activeBookedJourneyIds.has(journey.id)}
                requestedWeightKg={
                  Number(minWeight) > 0 ? Number(minWeight) : undefined
                }
              />
            </div>
          );
        })}
        {filteredJourneys.length === 0 && (
          <div className="empty-state">
            <strong>No matching journeys</strong>
            Try a nearby town or another cargo type. You can also post a load
            for providers to review.
            {(pickup || destination || cargo || minWeight) && (
              <div className="role-action-row">
                <button
                  className="button button--quiet"
                  type="button"
                  onClick={() => {
                    setPickup("");
                    setDestination("");
                    setCargo("");
                    setMinWeight("");
                  }}
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      <p className="prototype-note">
        Routes and booking requests are shared through the Fieldfare database.
      </p>

      <dialog
        aria-labelledby="confirm-booking-title"
        className="profile-modal market-detail-modal"
        ref={confirmDialogRef}
        onCancel={(event) => {
          event.preventDefault();
          setConfirmJourney(null);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) setConfirmJourney(null);
        }}
      >
        {confirmJourney && (
          <>
            <div className="profile-modal-header">
              <div>
                <p className="eyebrow">Confirm Transport Booking</p>
                <h2 id="confirm-booking-title">
                  {confirmJourney.route[0]} →{" "}
                  {confirmJourney.route[confirmJourney.route.length - 1]}
                </h2>
              </div>
              <button
                aria-label="Close booking dialog"
                className="profile-modal-close"
                type="button"
                onClick={() => setConfirmJourney(null)}
              >
                ×
              </button>
            </div>

            <form className="data-form" onSubmit={(e) => void handleConfirmBooking(e)}>
              <div className="market-detail-summary">
                <p className="market-detail-meta">
                  Departure: {formatDate(confirmJourney.departureAt)} at{" "}
                  {formatTime(confirmJourney.departureAt)} · Remaining capacity:{" "}
                  <strong>
                    {confirmJourney.remainingCapacityKg.toLocaleString("en-IN")} kg
                  </strong>
                </p>
                {targetMarket && (
                  <p className="market-detail-meta">
                    Destination market: <strong>{targetMarket}</strong>
                    {targetDistrict ? ` (${targetDistrict})` : ""}
                  </p>
                )}
              </div>

              {openLoads.length > 0 && (
                <div className="field">
                  <label htmlFor="confirm-load-select">Product from My Products</label>
                  <select
                    id="confirm-load-select"
                    value={confirmLoadId}
                    onChange={(event) => {
                      const id = event.target.value;
                      setConfirmLoadId(id);
                      const chosen = openLoads.find((l) => l.id === id);
                      if (chosen) {
                        setConfirmWeight(
                          String(
                            Math.min(
                              chosen.weightKg,
                              confirmJourney.remainingCapacityKg,
                            ),
                          ),
                        );
                      }
                    }}
                  >
                    <option value="">Custom load quantity</option>
                    {openLoads.map((load) => (
                      <option key={load.id} value={load.id}>
                        {load.cargoLabel} ({load.weightKg} kg)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="field">
                <label htmlFor="confirm-weight-input">Load quantity (kg)</label>
                <input
                  id="confirm-weight-input"
                  type="number"
                  min={1}
                  max={confirmJourney.remainingCapacityKg}
                  value={confirmWeight}
                  onChange={(event) => setConfirmWeight(event.target.value)}
                  required
                />
              </div>

              <div className="market-detail-summary">
                <p className="market-detail-meta">
                  Estimated transport cost:{" "}
                  <strong>
                    {formatMoney(
                      confirmJourney.capacityKg > 0 && Number(confirmWeight) > 0
                        ? Math.max(
                            1,
                            Math.round(
                              (confirmJourney.priceEstimate *
                                Number(confirmWeight)) /
                                confirmJourney.capacityKg,
                            ),
                          )
                        : confirmJourney.priceEstimate,
                    )}
                  </strong>
                </p>
              </div>

              <div className="role-action-row">
                <button
                  className="button button--quiet"
                  type="button"
                  onClick={() => setConfirmJourney(null)}
                >
                  Cancel
                </button>
                <button
                  className="button"
                  type="submit"
                  disabled={submittingBooking}
                >
                  {submittingBooking ? "Confirming…" : "Confirm Booking"}
                </button>
              </div>
            </form>
          </>
        )}
      </dialog>
    </div>
  );
}
