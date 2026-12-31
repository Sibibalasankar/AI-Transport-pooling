import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import JourneyCard from "../components/JourneyCard";
import { EditIcon, TrashIcon } from "../components/ActionIcons";
import SearchableSelect from "../components/SearchableSelect";
import { useToast } from "../components/ToastContext";
import { usePrototypeData } from "../data/PrototypeDataContext";
import { useLanguage } from "../i18n/LanguageContext";
import type { CargoCategory, Journey } from "../models";
import { getFutureDateInputValue } from "../utils/format";

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? "/api").replace(
  /\/$/,
  "",
);

export default function ProviderJourneysPage() {
  const {
    activeRole,
    activeDriver,
    journeys,
    vehicles,
    publishJourney,
    updateJourney,
    updateJourneyStatus,
    deleteJourney,
  } = usePrototypeData();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const [showForm, setShowForm] = useState(false);
  const [editingJourney, setEditingJourney] = useState<Journey | null>(null);
  const [poolingPlans, setPoolingPlans] = useState<
    Array<{
      id: string;
      title: string;
      route: string[];
      totalWeightKg: number;
      capacityKg: number;
      fillPercent: number;
      estimatedEarnings: number;
      cargoLabels: string[];
    }>
  >([]);
  const [loadingPooling, setLoadingPooling] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [districts, setDistricts] = useState<string[]>([]);
  const [destDistrict, setDestDistrict] = useState("");
  const [markets, setMarkets] = useState<string[]>([]);
  const [marketsLoading, setMarketsLoading] = useState(false);
  const [destMarket, setDestMarket] = useState("");
  const [customDest, setCustomDest] = useState("");

  const isModalOpen = showForm || Boolean(editingJourney);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isModalOpen && !dialog.open) dialog.showModal();
    if (!isModalOpen && dialog.open) dialog.close();
  }, [isModalOpen]);

  useEffect(() => {
    if (!isModalOpen || districts.length > 0) return;
    void fetch(`${apiBaseUrl}/market-prices/districts`)
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { districts?: string[] } | null) => {
        if (Array.isArray(body?.districts)) {
          setDistricts(body.districts);
        }
      })
      .catch(() => undefined);
  }, [isModalOpen, districts.length]);

  useEffect(() => {
    if (editingJourney) {
      const existingDest =
        editingJourney.route[editingJourney.route.length - 1] ?? "";
      setDestDistrict("");
      setDestMarket("");
      setMarkets([]);
      setCustomDest(existingDest);
    } else if (showForm) {
      setDestDistrict("");
      setDestMarket("");
      setMarkets([]);
      setCustomDest("");
    }
  }, [editingJourney, showForm]);

  async function handleDistrictSelect(nextDistrict: string) {
    setDestDistrict(nextDistrict);
    setDestMarket("");
    setMarkets([]);
    if (!nextDistrict) return;
    setMarketsLoading(true);
    try {
      const res = await fetch(
        `${apiBaseUrl}/market-prices/markets?district=${encodeURIComponent(nextDistrict)}`,
      );
      if (res.ok) {
        const body = (await res.json()) as { markets?: string[] };
        setMarkets(Array.isArray(body.markets) ? body.markets : []);
      }
    } catch {
      setMarkets([]);
    } finally {
      setMarketsLoading(false);
    }
  }

  function handleMarketSelect(nextMarket: string) {
    setDestMarket(nextMarket);
    if (nextMarket) {
      setCustomDest(nextMarket);
    }
  }

  function closeModal() {
    setShowForm(false);
    setEditingJourney(null);
  }
  const visibleJourneys =
    activeRole === "driver" && activeDriver
      ? journeys.filter((journey) => journey.driverId === activeDriver.id)
      : journeys;
  const selectableVehicles = (
    activeRole === "driver" && activeDriver
      ? vehicles.filter((vehicle) => vehicle.ownerId === activeDriver.id)
      : vehicles
  ).filter((vehicle) => vehicle.status === "active");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const capacityKg = Number(data.get("capacityKg"));
    const cargoCategory = data.get("cargoCategory") as CargoCategory;
    const departureAt = new Date(
      `${data.get("departureDate")}T${data.get("departureTime")}`,
    );
    const arrivalAt = new Date(departureAt.getTime() + 4 * 60 * 60 * 1000);

    const origin = String(data.get("origin")).trim();
    const destination = (destMarket || customDest || String(data.get("destination") ?? "")).trim();
    if (!destination) {
      showToast("Select a destination market or enter a destination.", "error");
      return;
    }
    const stops = String(data.get("intermediateStops") ?? "")
      .split(",")
      .map((stop) => stop.trim())
      .filter(Boolean);
    if (origin.toLowerCase() === destination.toLowerCase()) {
      showToast("Starting point and destination must be different.", "error");
      return;
    }

    const recurringDays = String(data.get("recurringDays") ?? "")
      .split(",")
      .map((d) => d.trim())
      .filter(Boolean);

    const payload = {
      vehicleId: String(data.get("vehicleId")),
      route: [origin, ...stops, destination],
      departureAt: departureAt.toISOString(),
      arrivalAt: arrivalAt.toISOString(),
      capacityKg,
      cargoCategories: [cargoCategory],
      priceEstimate: Number(data.get("priceEstimate")),
      ...(recurringDays.length > 0 ? { recurringDays } : {}),
    };

    try {
      if (editingJourney) {
        await updateJourney(editingJourney.id, payload);
        showToast("Journey updated.", "success");
      } else {
        await publishJourney(payload);
        showToast("Journey saved and shared with Fieldfare users.", "success");
      }
      form.reset();
      closeModal();
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Could not save this journey.",
        "error",
      );
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Transport provider workspace</p>
          <h1>{t("journeys.title")}</h1>
          <p className="intro-copy">
            Publish planned routes and show the spare capacity available for
            pooling.
          </p>
        </div>
        <button
          className="button"
          type="button"
          onClick={() => setShowForm((value) => !value)}
        >
          {showForm ? t("action.closeForm") : t("journeys.publish")}
        </button>
      </div>

      {isModalOpen && (
        <dialog
          aria-labelledby="journey-form-title"
          className="profile-modal"
          onCancel={(event) => {
            event.preventDefault();
            closeModal();
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
          ref={dialogRef}
        >
          <div className="profile-modal-header">
            <div>
              <p className="eyebrow">
                {editingJourney ? "Edit route" : "New route"}
              </p>
              <h2 id="journey-form-title">
                {editingJourney
                  ? "Update planned route"
                  : "Share planned vehicle capacity"}
              </h2>
            </div>
            <button
              aria-label="Close journey form"
              className="profile-modal-close"
              onClick={closeModal}
              type="button"
            >
              ×
            </button>
          </div>
          {selectableVehicles.length === 0 ? (
            <div className="empty-state">
              <strong>No vehicles registered</strong>
              Add a vehicle in <Link to="/vehicles">My vehicles</Link> before
              publishing a route.
            </div>
          ) : (
            <form
              className="data-form"
              key={editingJourney?.id ?? "new-journey"}
              onSubmit={handleSubmit}
            >
            <div className="field form-field-wide">
              <label htmlFor="journey-origin">Starting point</label>
              <input
                defaultValue={editingJourney?.route[0] ?? ""}
                id="journey-origin"
                name="origin"
                placeholder="e.g. Thanjavur"
                required
              />
            </div>
            <div className="field">
              <label>Destination district</label>
              <SearchableSelect
                allLabel="Select district..."
                ariaLabel="Destination district"
                emptyText="No matching districts"
                options={districts}
                placeholder="Select district..."
                searchPlaceholder="Search district..."
                value={destDistrict}
                onChange={(val) => void handleDistrictSelect(val)}
              />
            </div>
            <div className="field">
              <label>Destination market</label>
              <SearchableSelect
                allLabel="Select market..."
                ariaLabel="Destination market"
                disabled={!destDistrict || marketsLoading}
                emptyText={
                  destDistrict
                    ? "No markets available for this district"
                    : "Select a district first"
                }
                loading={marketsLoading}
                options={markets}
                placeholder={
                  !destDistrict
                    ? "Select a district first"
                    : markets.length === 0 && !marketsLoading
                      ? "No markets available"
                      : "Select market..."
                }
                searchPlaceholder="Search market..."
                value={destMarket}
                onChange={handleMarketSelect}
              />
            </div>
            <div className="field form-field-wide">
              <label htmlFor="journey-destination">
                Destination market / stop
              </label>
              <input
                id="journey-destination"
                name="destination"
                placeholder="Auto-filled from market above, or enter custom stop"
                required
                value={customDest}
                onChange={(event) => {
                  setCustomDest(event.target.value);
                  if (destMarket && event.target.value !== destMarket) {
                    setDestMarket("");
                  }
                }}
              />
            </div>
            <div className="field form-field-wide">
              <label htmlFor="journey-stops">
                Intermediate stops (optional, comma-separated)
              </label>
              <input
                defaultValue={
                  editingJourney && editingJourney.route.length > 2
                    ? editingJourney.route.slice(1, -1).join(", ")
                    : ""
                }
                id="journey-stops"
                name="intermediateStops"
                placeholder="e.g. Kumbakonam, Viluppuram"
              />
            </div>
            <div className="field">
              <label htmlFor="journey-vehicle">Vehicle</label>
              <select
                defaultValue={editingJourney?.vehicleId ?? selectableVehicles[0]?.id}
                id="journey-vehicle"
                name="vehicleId"
                required
              >
                {selectableVehicles.map((vehicle) => (
                  <option key={vehicle.id} value={vehicle.id}>
                    {vehicle.registration} · {vehicle.vehicleType}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="journey-cargo">Suitable cargo</label>
              <select
                defaultValue={editingJourney?.cargoCategories[0] ?? "vegetables"}
                id="journey-cargo"
                name="cargoCategory"
                required
              >
                <option value="vegetables">Vegetables</option>
                <option value="grains">Grains</option>
                <option value="fruit">Fruit</option>
                <option value="mixed">Mixed produce</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="journey-capacity">Available capacity (kg)</label>
              <input
                defaultValue={editingJourney?.capacityKg ?? ""}
                id="journey-capacity"
                name="capacityKg"
                type="number"
                min="1"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="journey-price">Estimated contribution (₹)</label>
              <input
                defaultValue={editingJourney?.priceEstimate ?? ""}
                id="journey-price"
                name="priceEstimate"
                type="number"
                min="0"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="journey-date">Departure date</label>
              <input
                defaultValue={
                  editingJourney
                    ? editingJourney.departureAt.slice(0, 10)
                    : getFutureDateInputValue(1)
                }
                id="journey-date"
                name="departureDate"
                type="date"
                min={editingJourney ? undefined : getFutureDateInputValue(0)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="journey-time">Departure time</label>
              <input
                defaultValue={
                  editingJourney
                    ? editingJourney.departureAt.slice(11, 16)
                    : "06:30"
                }
                id="journey-time"
                name="departureTime"
                type="time"
                required
              />
            </div>
            <div className="field form-field-wide">
              <label htmlFor="journey-recurring">
                Recurring days (optional, comma-separated)
              </label>
              <input
                defaultValue={editingJourney?.recurringDays?.join(", ") ?? ""}
                id="journey-recurring"
                name="recurringDays"
                placeholder="e.g. Mon, Thu"
              />
            </div>
            <p className="form-owner">
              Arrival time is estimated as four hours after departure.
            </p>
            <div className="form-actions">
              <button
                className="button button--quiet"
                type="button"
                onClick={closeModal}
              >
                Cancel
              </button>
              <button className="button" type="submit">
                {editingJourney ? "Save changes" : "Publish journey"}
              </button>
            </div>
          </form>
          )}
        </dialog>
      )}

      <div className="section-title-row">
        <h2>✨ AI Multi-Stop Pooling Suggestions</h2>
        <button
          className="button button--quiet"
          disabled={loadingPooling}
          type="button"
          onClick={async () => {
            setLoadingPooling(true);
            try {
              const baseUrl = import.meta.env.VITE_API_BASE_URL ?? "";
              const res = await fetch(`${baseUrl}/api/ai/pooling-plan`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ driverId: activeDriver?.id }),
              });
              if (!res.ok) throw new Error("Could not generate pooling plan.");
              const data = (await res.json()) as {
                plans?: typeof poolingPlans;
              };
              setPoolingPlans(data.plans ?? []);
              if ((data.plans ?? []).length === 0) {
                showToast("No open loads available to pool right now.");
              }
            } catch (err) {
              showToast(
                err instanceof Error ? err.message : "Could not load pooling suggestions.",
                "error",
              );
            } finally {
              setLoadingPooling(false);
            }
          }}
        >
          {loadingPooling ? "Optimizing…" : "Optimize routes"}
        </button>
      </div>
      {poolingPlans.length > 0 && (
        <div className="ai-pooling-grid" style={{ marginBottom: 20 }}>
          {poolingPlans.map((plan) => (
            <article className="panel" key={plan.id} style={{ padding: 16 }}>
              <div className="panel-heading" style={{ marginBottom: 8 }}>
                <strong>{plan.title}</strong>
                <span className="ai-match-badge">{plan.fillPercent}% fill</span>
              </div>
              <p className="muted-copy" style={{ margin: "0 0 8px", fontSize: 13 }}>
                {plan.totalWeightKg} / {plan.capacityKg} kg · Est. ₹
                {plan.estimatedEarnings.toLocaleString("en-IN")}
              </p>
              <p style={{ margin: 0, fontSize: 13 }}>
                {plan.cargoLabels.join(" · ")}
              </p>
            </article>
          ))}
        </div>
      )}

      <div className="section-title-row">
        <h2>My vehicle routes &amp; space</h2>
        <span className="results-count">{visibleJourneys.length} total</span>
      </div>
      <div className="journey-list">
        {visibleJourneys.map((journey) => (
          <div key={journey.id}>
            <JourneyCard journey={journey} />
            {activeRole === "driver" && (
              <div className="role-action-row">
                {(journey.status === "open" || journey.status === "full") && (
                  <>
                    <button
                      aria-label="Edit journey"
                      className="icon-button"
                      title="Edit"
                      type="button"
                      onClick={() => setEditingJourney(journey)}
                    >
                      <EditIcon />
                    </button>
                    <button
                      className="button button--quiet"
                      type="button"
                      onClick={() =>
                        void updateJourneyStatus(journey.id, "in_transit")
                          .then(() =>
                            showToast("Journey marked in transit.", "success"),
                          )
                          .catch((error) =>
                            showToast(
                              error instanceof Error
                                ? error.message
                                : "Could not update journey.",
                              "error",
                            ),
                          )
                      }
                    >
                      {t("journeys.startTransit")}
                    </button>
                    <button
                      className="button button--quiet"
                      type="button"
                      onClick={() =>
                        void updateJourneyStatus(journey.id, "cancelled")
                          .then(() => showToast("Journey cancelled.", "success"))
                          .catch((error) =>
                            showToast(
                              error instanceof Error
                                ? error.message
                                : "Could not cancel journey.",
                              "error",
                            ),
                          )
                      }
                    >
                      {t("journeys.cancelRoute")}
                    </button>
                  </>
                )}
                {journey.status === "in_transit" && (
                  <button
                    className="button button--quiet"
                    type="button"
                    onClick={() =>
                      void updateJourneyStatus(journey.id, "completed")
                        .then(() =>
                          showToast("Journey marked completed.", "success"),
                        )
                        .catch((error) =>
                          showToast(
                            error instanceof Error
                              ? error.message
                              : "Could not complete journey.",
                            "error",
                          ),
                        )
                    }
                  >
                    {t("journeys.markCompleted")}
                  </button>
                )}
                {journey.status !== "in_transit" &&
                  journey.status !== "completed" && (
                  <button
                    aria-label="Delete journey"
                    className="icon-button icon-button--danger"
                    title="Delete"
                    type="button"
                    onClick={() =>
                      void deleteJourney(journey.id)
                        .then(() => showToast("Journey deleted.", "success"))
                        .catch((error) =>
                          showToast(
                            error instanceof Error
                              ? error.message
                              : "Could not delete journey.",
                            "error",
                          ),
                        )
                    }
                  >
                    <TrashIcon />
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="provider-note">
        <strong>Capacity is a planning estimate</strong>
        <span>
          Review every pickup request and confirm route feasibility before
          accepting a booking.
        </span>
      </div>
    </div>
  );
}
