import { useEffect, useMemo, useState } from "react";
import JourneyCard from "../components/JourneyCard";
import { useToast } from "../components/ToastContext";
import { usePrototypeData } from "../data/PrototypeDataContext";
import { useLanguage } from "../i18n/LanguageContext";
import type { CargoCategory, Journey } from "../models";

export default function FindTransportPage() {
  const { t } = useLanguage();
  const {
    journeys,
    bookings,
    loadRequests,
    currentFarmer,
    createBooking,
  } = usePrototypeData();
  const { showToast } = useToast();
  const [pickup, setPickup] = useState("");
  const [destination, setDestination] = useState("");
  const [cargo, setCargo] = useState<CargoCategory | "">("");
  const [minWeight, setMinWeight] = useState("");
  const [selectedLoadId, setSelectedLoadId] = useState("");
  const [aiMatches, setAiMatches] = useState<
    Record<string, { score: number; reasons: string[]; proportionalPrice: number }>
  >({});

  const openLoads = useMemo(
    () => loadRequests.filter((load) => load.status === "open"),
    [loadRequests],
  );
  const selectedLoad = openLoads.find((load) => load.id === selectedLoadId);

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

  const filteredJourneys = useMemo(
    () =>
      journeys.filter((journey) => {
        if (journey.status !== "open") return false;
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
        const routeMatches =
          (!from || fromIndex >= 0) && (!to || toIndex >= 0);
        const cargoMatches =
          !cargo || journey.cargoCategories.includes(cargo);
        const minWeightNum = Number(minWeight);
        const capacityMatches =
          !minWeight ||
          !Number.isFinite(minWeightNum) ||
          journey.remainingCapacityKg >= minWeightNum;

        return routeMatches && cargoMatches && capacityMatches;
      }),
    [cargo, destination, journeys, minWeight, pickup],
  );

  async function handleRequest(journey: Journey) {
    try {
      await createBooking(
        journey,
        selectedLoad
          ? { loadRequestId: selectedLoad.id, weightKg: selectedLoad.weightKg }
          : undefined,
      );
      showToast(
        selectedLoad
          ? `Booking request saved for ${selectedLoad.cargoLabel} (${selectedLoad.weightKg} kg).`
          : "Booking request saved. It is pending driver acceptance.",
        "success",
      );
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Could not request this journey.",
        "error",
      );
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
      </div>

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
                onRequest={handleRequest}
                requested={activeBookedJourneyIds.has(journey.id)}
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
    </div>
  );
}
