import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { useToast } from "./ToastContext";
import { usePrototypeData } from "../data/PrototypeDataContext";
import { useLanguage } from "../i18n/LanguageContext";
import SearchableSelect from "./SearchableSelect";
import type {
  FarmerProductMarketPrice,
  MarketPriceHistoryResponse,
  MyProductsMarketPricesResponse,
} from "../models";
import { formatDateTime } from "../utils/format";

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
  const { authToken, logout } = useAuth();
  const { currentFarmer, loadRequests } = usePrototypeData();
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [data, setData] = useState<MyProductsMarketPricesResponse | null>(null);
  const [selectedDistrict, setSelectedDistrict] = useState<string>("");
  const [selectedMarket, setSelectedMarket] = useState<string>("");
  const [hasInitializedDistrict, setHasInitializedDistrict] = useState(false);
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
  const detailDialogRef = useRef<HTMLDialogElement>(null);

  const produceSignature = useMemo(
    () =>
      loadRequests
        .filter(
          (load) =>
            load.farmerId === currentFarmer.id &&
            (load.cargoCategory === "fruit" ||
              load.cargoCategory === "vegetables"),
        )
        .map((load) => `${load.id}:${load.cargoLabel}:${load.cargoCategory}`)
        .join("|"),
    [loadRequests, currentFarmer.id],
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
  }, [fetchMarketPrices, produceSignature]);

  useEffect(() => {
    const dialog = detailDialogRef.current;
    if (!dialog) return;
    if (detailItem && !dialog.open) dialog.showModal();
    if (!detailItem && dialog.open) dialog.close();
  }, [detailItem]);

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
        setHistoryData((await response.json()) as MarketPriceHistoryResponse);
      }
    } finally {
      setHistoryLoading(false);
    }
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
          {data.items.map((item) => (
            <article className="market-card" key={item.productName}>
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
                    <span className="market-price-label">
                      {t("market.modalPriceLabel")}
                    </span>
                    <strong>{formatKgPrice(item.record.modalPricePerKg)}</strong>
                  </div>

                  <div className="market-price-range">
                    <div>
                      <span>{t("market.minPrice")}</span>
                      <strong>{formatKgPrice(item.record.minPricePerKg)}</strong>
                    </div>
                    <div>
                      <span>{t("market.maxPrice")}</span>
                      <strong>{formatKgPrice(item.record.maxPricePerKg)}</strong>
                    </div>
                  </div>

                  <dl className="market-meta">
                    <div>
                      <dt>{t("market.market")}</dt>
                      <dd>{item.record.market}</dd>
                    </div>
                    <div>
                      <dt>{t("market.district")}</dt>
                      <dd>{item.record.district}</dd>
                    </div>
                    <div>
                      <dt>{t("market.reportedDate")}</dt>
                      <dd>{item.record.arrivalDate}</dd>
                    </div>
                    <div>
                      <dt>{t("market.source")}</dt>
                      <dd>{item.record.source}</dd>
                    </div>
                  </dl>

                  <div className="market-card-footer">
                    <button
                      className="button button--quiet"
                      type="button"
                      onClick={() => void openDetails(item)}
                    >
                      {t("market.viewDetails")}
                    </button>
                  </div>
                </>
              ) : (
                <p className="muted-copy market-unavailable">
                  {t("market.unavailable")}
                </p>
              )}
            </article>
          ))}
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
                    {historyData.records.slice(0, 10).map((rec) => (
                      <div className="market-history-row" key={rec.id}>
                        <div>
                          <strong>{rec.arrivalDate}</strong>
                          <span>
                            {rec.market} · {rec.variety}
                          </span>
                        </div>
                        <div className="market-history-price-col">
                          <strong>{formatKgPrice(rec.modalPricePerKg)}</strong>
                          <span>
                            {formatKgPrice(rec.minPricePerKg)} –{" "}
                            {formatKgPrice(rec.maxPricePerKg)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted-copy">{t("market.noHistory")}</p>
                )}
              </div>
            </div>
          </>
        )}
      </dialog>
    </section>
  );
}
