import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useToast } from "./ToastContext";
import { usePrototypeData } from "../data/PrototypeDataContext";
import { useLanguage } from "../i18n/LanguageContext";
import SearchableSelect from "./SearchableSelect";
import type {
  FarmerProductMarketPrice,
  Journey,
  MarketPriceHistoryResponse,
  MarketTransportAvailability,
  MyProductsMarketPricesResponse,
} from "../models";
import {
  formatDate,
  formatDateTime,
  formatMoney,
  formatTime,
} from "../utils/format";
import { matchMarketToJourneyDestination } from "../utils/marketDestination";

const FILTER_STORAGE_KEY = "fieldfare_market_filters";

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? "/api").replace(
  /\/$/,
  "",
);

function formatKgPrice(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return `₹${value.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}/kg`;
}

export default function LiveMarketPrices() {
  const navigate = useNavigate();
  const { authToken, logout } = useAuth();
  const {
    currentFarmer,
    loadRequests,
    bookings,
    journeys,
    vehicles,
    users,
    createBooking,
  } = usePrototypeData();
  const { showToast } = useToast();
  const { t } = useLanguage();

  const savedFilters = useMemo(() => {
    try {
      const raw = sessionStorage.getItem(FILTER_STORAGE_KEY);
      if (raw) {
        return JSON.parse(raw) as { district?: string; market?: string };
      }
    } catch {
      // Ignore storage errors
    }
    return null;
  }, []);

  const [data, setData] = useState<MyProductsMarketPricesResponse | null>(null);
  const [selectedDistrict, setSelectedDistrict] = useState<string>(
    savedFilters?.district ?? "",
  );
  const [selectedMarket, setSelectedMarket] = useState<string>(
    savedFilters?.market ?? "",
  );
  const [hasInitializedDistrict, setHasInitializedDistrict] = useState(
    Boolean(savedFilters),
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [marketsLoading, setMarketsLoading] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const [detailItem, setDetailItem] = useState<FarmerProductMarketPrice | null>(
    null,
  );
  const [historyData, setHistoryData] =
    useState<MarketPriceHistoryResponse | null>(null);
  const [historyLoading, setHistoryLoading] = useState<boolean>(false);
  const [historyAvailability, setHistoryAvailability] = useState<
    Record<string, MarketTransportAvailability>
  >({});
  const detailDialogRef = useRef<HTMLDialogElement>(null);

  const [transportModal, setTransportModal] = useState<{
    market: string;
    district: string;
    item: FarmerProductMarketPrice;
  } | null>(null);
  const [selectedJourneyForBook, setSelectedJourneyForBook] =
    useState<Journey | null>(null);
  const [bookingLoadId, setBookingLoadId] = useState<string>("");
  const [bookingWeight, setBookingWeight] = useState<string>("100");
  const [submittingBooking, setSubmittingBooking] = useState<boolean>(false);
  const transportDialogRef = useRef<HTMLDialogElement>(null);

  const produceSignature = useMemo(
    () =>
      loadRequests
        .filter(
          (load) =>
            load.farmerId === currentFarmer.id &&
            (load.cargoCategory === "fruit" ||
              load.cargoCategory === "vegetables"),
        )
        .map(
          (load) =>
            `${load.id}:${load.cargoLabel}:${load.cargoCategory}:${load.weightKg}:${load.status}`,
        )
        .join("|"),
    [loadRequests, currentFarmer.id],
  );

  const bookingsSignature = useMemo(
    () =>
      bookings
        .map((b) => `${b.id}:${b.journeyId}:${b.status}:${b.weightKg}`)
        .join("|"),
    [bookings],
  );

  const fetchMarketPrices = useCallback(
    async (
      districtOverride?: string,
      marketOverride?: string,
      explicitDistrict = hasInitializedDistrict,
    ) => {
      if (!authToken) {
        setLoading(false);
        setError("Sign in again to load your personalized market prices.");
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const reqId = ++requestSeqRef.current;

      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams();
        const dist =
          districtOverride !== undefined ? districtOverride : selectedDistrict;
        const mkt =
          marketOverride !== undefined ? marketOverride : selectedMarket;
        if (explicitDistrict || districtOverride !== undefined) {
          params.set("district", dist);
        }
        if (mkt) params.set("market", mkt);

        const qs = params.toString();
        const response = await fetch(
          `${apiBaseUrl}/market-prices/my-products${qs ? `?${qs}` : ""}`,
          {
            headers: {
              Authorization: `Bearer ${authToken}`,
            },
            signal: controller.signal,
          },
        );
        const body = (await response.json().catch(() => null)) as
          | (MyProductsMarketPricesResponse & { error?: string })
          | null;

        if (reqId !== requestSeqRef.current) return;

        if (!response.ok || !body) {
          throw new Error(
            body?.error ?? "Unable to load live market prices right now.",
          );
        }

        setData(body);
        if (!hasInitializedDistrict) {
          setSelectedDistrict(body.selectedDistrict);
          setSelectedMarket(body.selectedMarket);
          setHasInitializedDistrict(true);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (reqId !== requestSeqRef.current) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load live market prices right now.",
        );
      } finally {
        if (reqId === requestSeqRef.current) {
          setLoading(false);
          setMarketsLoading(false);
        }
      }
    },
    [authToken, selectedDistrict, selectedMarket, hasInitializedDistrict],
  );

  useEffect(() => {
    void fetchMarketPrices();
  }, [fetchMarketPrices, produceSignature, bookingsSignature]);

  useEffect(() => {
    if (!hasInitializedDistrict) return;
    try {
      sessionStorage.setItem(
        FILTER_STORAGE_KEY,
        JSON.stringify({ district: selectedDistrict, market: selectedMarket }),
      );
    } catch {
      // Ignore storage errors
    }
  }, [selectedDistrict, selectedMarket, hasInitializedDistrict]);

  useEffect(() => {
    const dialog = detailDialogRef.current;
    if (!dialog) return;
    if (detailItem && !dialog.open) dialog.showModal();
    if (!detailItem && dialog.open) dialog.close();
  }, [detailItem]);

  useEffect(() => {
    const dialog = transportDialogRef.current;
    if (!dialog) return;
    if (transportModal && !dialog.open) dialog.showModal();
    if (!transportModal && dialog.open) dialog.close();
  }, [transportModal]);

  async function handleDistrictChange(nextDistrict: string) {
    setHasInitializedDistrict(true);
    setSelectedDistrict(nextDistrict);
    setSelectedMarket("");
    setMarketsLoading(Boolean(nextDistrict));
    await fetchMarketPrices(nextDistrict, "", true);
  }

  async function handleMarketChange(nextMarket: string) {
    setSelectedMarket(nextMarket);
    await fetchMarketPrices(selectedDistrict, nextMarket, true);
  }

  async function handleManualRefresh() {
    if (!authToken || refreshing) return;
    setRefreshing(true);
    try {
      const response = await fetch(`${apiBaseUrl}/market-prices/refresh`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          district: selectedDistrict || undefined,
          market: selectedMarket || undefined,
        }),
      });
      const body = (await response.json().catch(() => null)) as {
        error?: string;
        fetchedCount?: number;
      } | null;

      if (!response.ok) {
        throw new Error(body?.error ?? "Could not refresh market prices.");
      }

      if (body?.error) {
        showToast(body.error, "error");
      } else {
        showToast(
          `Synced ${body?.fetchedCount ?? 0} Tamil Nadu market records.`,
          "success",
        );
      }
      await fetchMarketPrices(selectedDistrict, selectedMarket, true);
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : "Could not refresh market prices.",
        "error",
      );
    } finally {
      setRefreshing(false);
    }
  }

  async function openDetails(item: FarmerProductMarketPrice) {
    setDetailItem(item);
    setHistoryData(null);
    setHistoryAvailability({});
    setHistoryLoading(true);
    try {
      const params = new URLSearchParams({
        commodity: item.matchedCommodity ?? item.productName,
      });
      if (selectedDistrict) {
        params.set("district", selectedDistrict);
        if (selectedMarket) {
          params.set("market", selectedMarket);
        }
      } else if (item.record?.district) {
        params.set("district", item.record.district);
      }
      const response = await fetch(
        `${apiBaseUrl}/market-prices/history?${params.toString()}`,
      );
      if (response.ok) {
        const hist = (await response.json()) as MarketPriceHistoryResponse;
        setHistoryData(hist);

        if (authToken && hist.records.length > 0) {
          const uniqueTargets = Array.from(
            new Map(
              hist.records.slice(0, 10).map((rec) => [
                `${rec.district}|${rec.market}`,
                {
                  district: rec.district,
                  market: rec.market,
                  requiredWeightKg: item.productWeightKg,
                },
              ]),
            ).values(),
          );
          const availRes = await fetch(`${apiBaseUrl}/transports/availability/batch`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({ targets: uniqueTargets }),
          });
          if (availRes.ok) {
            const availBody = (await availRes.json()) as {
              results?: Record<string, MarketTransportAvailability>;
            };
            setHistoryAvailability(availBody.results ?? {});
          }
        }
      }
    } finally {
      setHistoryLoading(false);
    }
  }

  const openLoads = useMemo(
    () =>
      loadRequests.filter(
        (load) => load.status === "open" && load.farmerId === currentFarmer.id,
      ),
    [loadRequests, currentFarmer.id],
  );

  const activeBookedJourneyIds = useMemo(
    () =>
      new Set(
        bookings
          .filter(
            (b) =>
              b.farmerId === currentFarmer.id && b.status !== "cancelled",
          )
          .map((b) => b.journeyId),
      ),
    [bookings, currentFarmer.id],
  );

  const matchingModalJourneys = useMemo(() => {
    if (!transportModal) return [];
    const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
    return journeys.filter((journey) => {
      if (journey.status !== "open" && journey.status !== "full") return false;
      const vehicle = vehicleMap.get(journey.vehicleId);
      if (vehicle && vehicle.status !== "active") return false;
      return matchMarketToJourneyDestination(
        transportModal.market,
        transportModal.district,
        journey,
      );
    });
  }, [transportModal, journeys, vehicles]);

  function openTransportPopup(
    marketName: string,
    districtName: string,
    item: FarmerProductMarketPrice,
  ) {
    setSelectedJourneyForBook(null);
    setBookingLoadId(item.loadRequestId ?? "");
    setBookingWeight(String(item.productWeightKg ?? 100));
    setTransportModal({ market: marketName, district: districtName, item });
  }

  async function handleConfirmModalBooking(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedJourneyForBook || submittingBooking) return;
    const weightNum = Number(bookingWeight);
    const chosenLoad = openLoads.find((l) => l.id === bookingLoadId);

    if (!Number.isFinite(weightNum) || weightNum <= 0) {
      showToast("Enter a valid load weight in kg.", "error");
      return;
    }
    if (weightNum > selectedJourneyForBook.remainingCapacityKg) {
      showToast(
        `Requested weight (${weightNum} kg) exceeds remaining capacity (${selectedJourneyForBook.remainingCapacityKg} kg).`,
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
      await createBooking(selectedJourneyForBook, {
        loadRequestId: chosenLoad?.id ?? undefined,
        weightKg: weightNum,
      });
      showToast(
        `Transport booked for ${transportModal?.item.productName ?? "produce"} (${weightNum} kg).`,
        "success",
      );
      setSelectedJourneyForBook(null);
      setTransportModal(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not confirm booking.",
        "error",
      );
    } finally {
      setSubmittingBooking(false);
    }
  }

  function navigateToTransport(
    marketName: string,
    districtName: string,
    item: FarmerProductMarketPrice,
  ) {
    const params = new URLSearchParams();
    params.set("market", marketName);
    params.set("district", districtName);
    params.set("commodity", item.productName);
    if (item.productWeightKg) {
      params.set("weightKg", String(item.productWeightKg));
    }
    if (item.loadRequestId) {
      params.set("loadId", item.loadRequestId);
    }
    navigate(`/find-transport?${params.toString()}`);
  }

  function getTransportButtonState(
    avail: MarketTransportAvailability | null | undefined,
  ): { label: string; disabled: boolean; badgeText: string; badgeTone: string } {
    if (loading) {
      return {
        label: "Checking Availability",
        disabled: true,
        badgeText: "Checking availability…",
        badgeTone: "neutral",
      };
    }
    if (!avail) {
      return {
        label: "Unable to Check Availability",
        disabled: true,
        badgeText: "Unable to check availability",
        badgeTone: "warn",
      };
    }
    if (avail.status === "available") {
      return {
        label: "View & Book Transport",
        disabled: false,
        badgeText: `${avail.availableCount} ${avail.availableCount === 1 ? "transport" : "transports"} available · up to ${avail.maxRemainingCapacityKg.toLocaleString("en-IN")} kg`,
        badgeTone: "available",
      };
    }
    if (avail.status === "fully_booked") {
      return {
        label: "Transport Fully Booked",
        disabled: true,
        badgeText: "All eligible transports fully booked",
        badgeTone: "full",
      };
    }
    if (avail.status === "insufficient_capacity") {
      return {
        label: "Insufficient Load Capacity",
        disabled: true,
        badgeText: `Max available: ${avail.maxRemainingCapacityKg.toLocaleString("en-IN")} kg`,
        badgeTone: "warn",
      };
    }
    return {
      label: "No Transport Available",
      disabled: true,
      badgeText: "No eligible transport to this market",
      badgeTone: "neutral",
    };
  }

  return (
    <section className="panel market-prices-section" aria-labelledby="market-prices-title">
      <div className="panel-heading market-prices-header">
        <div>
          <p className="eyebrow">{t("market.eyebrow")}</p>
          <h2 id="market-prices-title">{t("market.title")}</h2>
          <p className="market-subtitle">{t("market.subtitle")}</p>
        </div>

        <div className="market-controls">
          <SearchableSelect
            allLabel={t("market.allDistricts")}
            ariaLabel={t("market.districtLabel")}
            emptyText="No matching districts"
            options={data?.districts ?? []}
            placeholder={t("market.allDistricts")}
            searchPlaceholder="Search district..."
            value={selectedDistrict}
            onChange={(nextDistrict) => void handleDistrictChange(nextDistrict)}
          />

          <SearchableSelect
            allLabel={t("market.allMarkets")}
            ariaLabel={t("market.marketLabel")}
            disabled={!selectedDistrict || marketsLoading}
            emptyText={
              selectedDistrict
                ? "No markets available for this district"
                : "Select a district first"
            }
            loading={marketsLoading}
            options={data?.markets ?? []}
            placeholder={
              !selectedDistrict
                ? "Select a district first"
                : (data?.markets.length ?? 0) === 0 && !marketsLoading
                  ? "No markets available"
                  : t("market.allMarkets")
            }
            searchPlaceholder="Search market..."
            value={selectedMarket}
            onChange={(nextMarket) => void handleMarketChange(nextMarket)}
          />

          <button
            className="button button--quiet"
            type="button"
            onClick={() => void handleManualRefresh()}
            disabled={refreshing || loading}
          >
            {refreshing ? t("market.refreshing") : t("market.refresh")}
          </button>
        </div>
      </div>

      {data?.lastSyncedAt && (
        <div className="market-sync-bar">
          <span>
            {t("market.lastSync")}: {formatDateTime(data.lastSyncedAt)}
          </span>
          {data.isStale && (
            <span className="market-stale-pill" role="status">
              {t("market.staleData")}
              {data.syncError ? ` · ${data.syncError}` : ""}
            </span>
          )}
        </div>
      )}

      {!data?.lastSyncedAt && data?.syncError && !loading && (
        <div className="market-stale-banner" role="alert">
          {data.syncError}
        </div>
      )}

      {loading ? (
        <div className="market-grid" aria-busy="true" aria-label="Loading market prices">
          {[1, 2, 3].map((idx) => (
            <div className="market-card market-card--skeleton" key={idx}>
              <div className="skeleton-line skeleton-line--title" />
              <div className="skeleton-line skeleton-line--price" />
              <div className="skeleton-line skeleton-line--meta" />
              <div className="skeleton-line skeleton-line--meta" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="market-empty-state" role="alert">
          <p>{error}</p>
          {!authToken ? (
            <button
              className="button"
              type="button"
              onClick={() => logout()}
            >
              Sign in again
            </button>
          ) : (
            <button
              className="button button--quiet"
              type="button"
              onClick={() => void fetchMarketPrices()}
            >
              {t("market.retry")}
            </button>
          )}
        </div>
      ) : !data || !data.hasProducts ? (
        <div className="market-empty-state">
          <p>{t("market.noProducts")}</p>
        </div>
      ) : data.selectedDistrict && !data.districtHasRecords ? (
        <div className="market-empty-state">
          <p>{t("market.noDistrictRecords")}</p>
          <button
            className="button button--quiet"
            type="button"
            onClick={() => void handleDistrictChange("")}
          >
            {t("market.allDistricts")}
          </button>
        </div>
      ) : (
        <div className="market-grid">
          {[...data.items]
            .sort((a, b) => Number(b.available && Boolean(b.record)) - Number(a.available && Boolean(a.record)))
            .map((item) => {
            const isAvailable = Boolean(item.available && item.record);
            return (
              <article
                aria-disabled={!isAvailable}
                className={`market-card${!isAvailable ? " market-card--unavailable" : ""}`}
                key={item.productName}
              >
              <div className="market-card-head">
                <div className="market-product-identity">
                  {item.productImageUrl ? (
                    <img
                      alt={item.productName}
                      className="market-product-thumb"
                      src={item.productImageUrl}
                    />
                  ) : (
                    <span className="market-product-badge" aria-hidden="true">
                      {item.cargoCategory === "fruit" ? "🍌" : "🍅"}
                    </span>
                  )}
                  <div>
                    <h3 className="market-product-title">{item.productName}</h3>
                    {item.matchedCommodity &&
                      item.matchedCommodity.toLowerCase() !==
                        item.productName.toLowerCase() && (
                        <span className="market-matched-tag">
                          AGMARKNET: {item.matchedCommodity}
                        </span>
                      )}
                  </div>
                </div>
                {item.priceChange && (
                  <span
                    className={`market-trend market-trend--${item.priceChange.direction}`}
                    title={`Previous (${item.priceChange.previousDate}): ${formatKgPrice(item.priceChange.previousModalPricePerKg)}`}
                  >
                    {item.priceChange.direction === "up"
                      ? "▲"
                      : item.priceChange.direction === "down"
                        ? "▼"
                        : "—"}{" "}
                    {item.priceChange.direction === "flat"
                      ? "0.0%"
                      : `${Math.abs(item.priceChange.amountPerKg).toFixed(2)}/kg (${item.priceChange.percent > 0 ? "+" : ""}${item.priceChange.percent}%)`}
                  </span>
                )}
              </div>

              {item.available && item.record ? (
                <>
                  <div className="market-price-primary">
                    <div className="market-price-primary-top">
                      <span className="market-price-label">
                        {t("market.modalPriceLabel")}
                      </span>
                      <strong>{formatKgPrice(item.record.modalPricePerKg)}</strong>
                    </div>
                    <div className="market-price-minmax">
                      <span>
                        {t("market.minPrice")}:{" "}
                        <strong>{formatKgPrice(item.record.minPricePerKg)}</strong>
                      </span>
                      <span>
                        {t("market.maxPrice")}:{" "}
                        <strong>{formatKgPrice(item.record.maxPricePerKg)}</strong>
                      </span>
                    </div>
                  </div>

                  <dl className="market-meta">
                    <div>
                      <dt>{t("market.market")}</dt>
                      <dd>{item.record.market}</dd>
                    </div>
                    <div>
                      <dt>{t("market.district")} · {t("market.reportedDate")}</dt>
                      <dd>{item.record.district} · {item.record.arrivalDate}</dd>
                    </div>
                  </dl>

                  <div className="market-transport-row">
                    {(() => {
                      const state = getTransportButtonState(item.transportAvailability);
                      return (
                        <span
                          className={`market-transport-badge market-transport-badge--${state.badgeTone}`}
                        >
                          {state.badgeText}
                        </span>
                      );
                    })()}
                  </div>

                  <div className="market-card-footer">
                    <button
                      className="button button--quiet"
                      type="button"
                      onClick={() => void openDetails(item)}
                    >
                      {t("market.viewDetails")}
                    </button>
                    {(() => {
                      const state = getTransportButtonState(item.transportAvailability);
                      return (
                        <button
                          className="button"
                          disabled={state.disabled}
                          type="button"
                          onClick={() =>
                            openTransportPopup(
                              item.record!.market,
                              selectedDistrict || item.record!.district,
                              item,
                            )
                          }
                        >
                          {state.label}
                        </button>
                      );
                    })()}
                  </div>
                </>
              ) : (
                <p className="muted-copy market-unavailable">
                  {t("market.unavailable")}
                </p>
              )}
            </article>
            );
          })}
        </div>
      )}

      <dialog
        aria-labelledby="market-detail-title"
        className="profile-modal market-detail-modal"
        ref={detailDialogRef}
        onCancel={(event) => {
          event.preventDefault();
          setDetailItem(null);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) setDetailItem(null);
        }}
      >
        {detailItem && (
          <>
            <div className="profile-modal-header">
              <div>
                <p className="eyebrow">AGMARKNET · Tamil Nadu</p>
                <h2 id="market-detail-title" className="market-detail-title">
                  {detailItem.productName}
                  {detailItem.record?.variety
                    ? ` · ${detailItem.record.variety}`
                    : ""}
                </h2>
              </div>
              <button
                aria-label="Close market details"
                className="profile-modal-close"
                type="button"
                onClick={() => setDetailItem(null)}
              >
                ×
              </button>
            </div>

            <div className="market-detail-body">
              {detailItem.record && (
                <div className="market-detail-summary">
                  <div className="market-detail-location">
                    <strong>{detailItem.record.market}</strong>
                    <span className="market-detail-district">
                      {detailItem.record.district}
                    </span>
                  </div>
                  <div className="market-detail-prices">
                    <div>
                      <span>{t("market.modalPriceLabel")}</span>
                      <strong className="market-detail-modal-price">
                        {formatKgPrice(detailItem.record.modalPricePerKg)}
                      </strong>
                    </div>
                    <div>
                      <span>{t("market.minPrice")}</span>
                      <strong>
                        {formatKgPrice(detailItem.record.minPricePerKg)}
                      </strong>
                    </div>
                    <div>
                      <span>{t("market.maxPrice")}</span>
                      <strong>
                        {formatKgPrice(detailItem.record.maxPricePerKg)}
                      </strong>
                    </div>
                  </div>
                  <p className="market-detail-meta">
                    Grade: {detailItem.record.grade} · Reported:{" "}
                    {detailItem.record.arrivalDate} · {detailItem.record.source}
                  </p>
                </div>
              )}

              <div className="market-history-list">
                <h3>{t("market.historyTitle")}</h3>
                {historyLoading ? (
                  <p className="muted-copy">Loading history…</p>
                ) : historyData && historyData.records.length > 0 ? (
                  <div className="market-history-rows">
                    {historyData.records.slice(0, 10).map((rec) => {
                      const recAvail =
                        historyAvailability[`${rec.district}|${rec.market}`];
                      const btnState = getTransportButtonState(recAvail);
                      return (
                        <div className="market-history-row" key={rec.id}>
                          <div>
                            <strong>{rec.arrivalDate}</strong>
                            <span>
                              {rec.market} ({rec.district}) · {rec.variety}
                            </span>
                          </div>
                          <div className="market-history-actions">
                            <div className="market-history-price-col">
                              <strong>{formatKgPrice(rec.modalPricePerKg)}</strong>
                              <span>
                                {formatKgPrice(rec.minPricePerKg)} –{" "}
                                {formatKgPrice(rec.maxPricePerKg)}
                              </span>
                            </div>
                            <button
                              className="button button--quiet market-history-book-btn"
                              disabled={btnState.disabled}
                              type="button"
                              onClick={() => {
                                setDetailItem(null);
                                openTransportPopup(rec.market, rec.district, detailItem);
                              }}
                            >
                              {btnState.label}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="muted-copy">{t("market.noHistory")}</p>
                )}
              </div>
            </div>
          </>
        )}
      </dialog>

      <dialog
        aria-labelledby="transport-popup-title"
        className="profile-modal market-detail-modal"
        ref={transportDialogRef}
        onCancel={(event) => {
          event.preventDefault();
          setTransportModal(null);
          setSelectedJourneyForBook(null);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            setTransportModal(null);
            setSelectedJourneyForBook(null);
          }
        }}
      >
        {transportModal && (
          <>
            <div className="profile-modal-header">
              <div>
                <p className="eyebrow">
                  {transportModal.district} · Transport Pooling
                </p>
                <h2 id="transport-popup-title">
                  Transports to {transportModal.market}
                </h2>
              </div>
              <button
                aria-label="Close transport popup"
                className="profile-modal-close"
                type="button"
                onClick={() => {
                  setTransportModal(null);
                  setSelectedJourneyForBook(null);
                }}
              >
                ×
              </button>
            </div>

            <div className="market-detail-body">
              {selectedJourneyForBook ? (
                <form
                  className="data-form"
                  style={{ padding: 0 }}
                  onSubmit={(e) => void handleConfirmModalBooking(e)}
                >
                  <div className="market-detail-summary form-field-wide">
                    <div className="market-detail-location">
                      <strong>
                        {selectedJourneyForBook.route[0]} →{" "}
                        {
                          selectedJourneyForBook.route[
                            selectedJourneyForBook.route.length - 1
                          ]
                        }
                      </strong>
                      <span className="market-detail-district">
                        Remaining:{" "}
                        {selectedJourneyForBook.remainingCapacityKg.toLocaleString(
                          "en-IN",
                        )}{" "}
                        kg
                      </span>
                    </div>
                    <p className="market-detail-meta">
                      Departure: {formatDate(selectedJourneyForBook.departureAt)} at{" "}
                      {formatTime(selectedJourneyForBook.departureAt)}
                    </p>
                  </div>

                  {openLoads.length > 0 && (
                    <div className="field form-field-wide">
                      <label htmlFor="popup-load-select">
                        Product from My Products
                      </label>
                      <select
                        id="popup-load-select"
                        value={bookingLoadId}
                        onChange={(e) => {
                          const id = e.target.value;
                          setBookingLoadId(id);
                          const chosen = openLoads.find((l) => l.id === id);
                          if (chosen) {
                            setBookingWeight(
                              String(
                                Math.min(
                                  chosen.weightKg,
                                  selectedJourneyForBook.remainingCapacityKg,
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

                  <div className="field form-field-wide">
                    <label htmlFor="popup-weight-input">
                      Load quantity (kg)
                    </label>
                    <input
                      id="popup-weight-input"
                      type="number"
                      min={1}
                      max={selectedJourneyForBook.remainingCapacityKg}
                      value={bookingWeight}
                      onChange={(e) => setBookingWeight(e.target.value)}
                      required
                    />
                  </div>

                  <div className="market-detail-summary form-field-wide">
                    <p className="market-detail-meta">
                      Estimated transport cost:{" "}
                      <strong>
                        {formatMoney(
                          selectedJourneyForBook.capacityKg > 0 &&
                            Number(bookingWeight) > 0
                            ? Math.max(
                                1,
                                Math.round(
                                  (selectedJourneyForBook.priceEstimate *
                                    Number(bookingWeight)) /
                                    selectedJourneyForBook.capacityKg,
                                ),
                              )
                            : selectedJourneyForBook.priceEstimate,
                        )}
                      </strong>
                    </p>
                  </div>

                  <div className="form-actions">
                    <button
                      className="button button--quiet"
                      type="button"
                      onClick={() => setSelectedJourneyForBook(null)}
                    >
                      ← Back to transports
                    </button>
                    <button
                      className="button"
                      type="submit"
                      disabled={submittingBooking}
                    >
                      {submittingBooking ? "Booking…" : "Confirm Booking"}
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="market-history-rows">
                    {matchingModalJourneys.map((journey) => {
                      const driver = users.find(
                        (u) => u.id === journey.driverId,
                      );
                      const vehicle = vehicles.find(
                        (v) => v.id === journey.vehicleId,
                      );
                      const remaining = Math.max(
                        0,
                        Math.min(
                          journey.capacityKg,
                          journey.remainingCapacityKg,
                        ),
                      );
                      const booked = Math.max(
                        0,
                        journey.capacityKg - remaining,
                      );
                      const pct =
                        journey.capacityKg > 0
                          ? Math.min(
                              100,
                              Math.round((booked / journey.capacityKg) * 100),
                            )
                          : 0;
                      const isFull =
                        journey.status !== "open" || remaining <= 0;
                      const alreadyBooked = activeBookedJourneyIds.has(
                        journey.id,
                      );

                      return (
                        <div className="market-transport-popup-card" key={journey.id}>
                          <div className="market-detail-location">
                            <strong>
                              {journey.route[0]} →{" "}
                              {journey.route[journey.route.length - 1]}
                            </strong>
                            <strong>{formatMoney(journey.priceEstimate)}</strong>
                          </div>
                          <p className="market-detail-meta">
                            {formatDate(journey.departureAt)} ·{" "}
                            {formatTime(journey.departureAt)} ·{" "}
                            {vehicle?.vehicleType ?? "Vehicle"} ·{" "}
                            {driver?.name ?? "Driver"}
                          </p>
                          <div className="journey-capacity-block">
                            <div className="journey-capacity-labels">
                              <span>
                                Booked: {booked.toLocaleString("en-IN")} /{" "}
                                {journey.capacityKg.toLocaleString("en-IN")} kg
                              </span>
                              <strong>
                                Remaining: {remaining.toLocaleString("en-IN")} kg
                              </strong>
                            </div>
                            <div className="journey-capacity-track">
                              <span
                                className={`journey-capacity-fill${isFull ? " is-full" : ""}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                          <div className="market-card-footer">
                            <button
                              className="button"
                              disabled={isFull || alreadyBooked}
                              type="button"
                              onClick={() => {
                                setBookingWeight(
                                  String(
                                    Math.max(
                                      1,
                                      Math.min(
                                        transportModal.item.productWeightKg ??
                                          100,
                                        remaining,
                                      ),
                                    ),
                                  ),
                                );
                                setSelectedJourneyForBook(journey);
                              }}
                            >
                              {alreadyBooked
                                ? "Already Requested"
                                : isFull
                                  ? "Fully Booked"
                                  : "Book Now"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    {matchingModalJourneys.length === 0 && (
                      <p className="muted-copy">
                        No eligible transports found for {transportModal.market}.
                      </p>
                    )}
                  </div>
                  <div className="market-card-footer" style={{ marginTop: 14 }}>
                    <button
                      className="button button--quiet"
                      type="button"
                      onClick={() => {
                        const target = transportModal;
                        setTransportModal(null);
                        navigateToTransport(
                          target.market,
                          target.district,
                          target.item,
                        );
                      }}
                    >
                      Open full transport page
                    </button>
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </dialog>
    </section>
  );
}
