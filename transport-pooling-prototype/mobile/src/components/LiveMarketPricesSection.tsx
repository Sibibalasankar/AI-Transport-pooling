import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useFieldfareData } from '@/src/data/FieldfareDataContext';
import { colors } from '@/src/theme';
import type {
  FarmerProductMarketPrice,
  Journey,
  MarketPriceHistoryResponse,
  MarketTransportAvailability,
  MyProductsMarketPricesResponse,
} from '../../../src/models';
import { matchMarketToJourneyDestination } from '../../../src/utils/marketDestination';

function formatKgPrice(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return `₹${value.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}/kg`;
}

export default function LiveMarketPricesSection() {
  const router = useRouter();
  const {
    data: appData,
    activeUserId,
    authToken,
    apiBaseUrl,
    createBooking,
    showToast,
  } = useFieldfareData();

  const [marketData, setMarketData] =
    useState<MyProductsMarketPricesResponse | null>(null);
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [selectedMarket, setSelectedMarket] = useState('');
  const [initialized, setInitialized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [pickerType, setPickerType] = useState<'district' | 'market' | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [detailItem, setDetailItem] = useState<FarmerProductMarketPrice | null>(
    null,
  );
  const [historyData, setHistoryData] =
    useState<MarketPriceHistoryResponse | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyAvailability, setHistoryAvailability] = useState<
    Record<string, MarketTransportAvailability>
  >({});

  const [transportModal, setTransportModal] = useState<{
    market: string;
    district: string;
    item: FarmerProductMarketPrice;
  } | null>(null);
  const [selectedJourney, setSelectedJourney] = useState<Journey | null>(null);
  const [bookingWeight, setBookingWeight] = useState('100');
  const [submittingBooking, setSubmittingBooking] = useState(false);

  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const produceSignature = useMemo(
    () =>
      appData.loadRequests
        .filter(
          (l) =>
            l.farmerId === activeUserId &&
            (l.cargoCategory === 'fruit' || l.cargoCategory === 'vegetables'),
        )
        .map((l) => `${l.id}:${l.cargoLabel}:${l.cargoCategory}`)
        .join('|'),
    [appData.loadRequests, activeUserId],
  );

  const fetchPrices = useCallback(
    async (
      distOverride?: string,
      mktOverride?: string,
      explicitDistrict = initialized,
    ) => {
      if (!authToken) {
        setLoading(false);
        setError('Sign in to view your personalized market prices.');
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const reqId = ++requestSeqRef.current;

      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams();
        const dist = distOverride !== undefined ? distOverride : selectedDistrict;
        const mkt = mktOverride !== undefined ? mktOverride : selectedMarket;
        if (explicitDistrict || distOverride !== undefined) {
          params.set('district', dist);
        }
        if (mkt) params.set('market', mkt);
        const qs = params.toString();

        const res = await fetch(
          `${apiBaseUrl}/market-prices/my-products${qs ? `?${qs}` : ''}`,
          {
            headers: { Authorization: `Bearer ${authToken}` },
            signal: controller.signal,
          },
        );
        const body = (await res.json().catch(() => null)) as
          | (MyProductsMarketPricesResponse & { error?: string })
          | null;

        if (reqId !== requestSeqRef.current) return;

        if (!res.ok || !body) {
          throw new Error(body?.error ?? 'Could not load market prices.');
        }

        setMarketData(body);
        if (!initialized) {
          setSelectedDistrict(body.selectedDistrict);
          setSelectedMarket(body.selectedMarket);
          setInitialized(true);
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
        if (reqId !== requestSeqRef.current) return;
        setError(
          err instanceof Error ? err.message : 'Could not load market prices.',
        );
      } finally {
        if (reqId === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [authToken, apiBaseUrl, selectedDistrict, selectedMarket, initialized],
  );

  const bookingsSignature = useMemo(
    () =>
      appData.bookings
        .map((b) => `${b.id}:${b.journeyId}:${b.status}:${b.weightKg}`)
        .join('|'),
    [appData.bookings],
  );

  useEffect(() => {
    void fetchPrices();
  }, [fetchPrices, produceSignature, bookingsSignature]);

  function getTransportButtonState(
    avail: MarketTransportAvailability | null | undefined,
  ): { label: string; disabled: boolean; badgeText: string } {
    if (loading) {
      return {
        label: 'Checking Availability',
        disabled: true,
        badgeText: 'Checking availability…',
      };
    }
    if (!avail) {
      return {
        label: 'Unable to Check Availability',
        disabled: true,
        badgeText: 'Unable to check availability',
      };
    }
    if (avail.status === 'available') {
      return {
        label: 'View & Book Transport',
        disabled: false,
        badgeText: `${avail.availableCount} ${avail.availableCount === 1 ? 'transport' : 'transports'} available · up to ${avail.maxRemainingCapacityKg} kg`,
      };
    }
    if (avail.status === 'fully_booked') {
      return {
        label: 'Transport Fully Booked',
        disabled: true,
        badgeText: 'All eligible transports fully booked',
      };
    }
    if (avail.status === 'insufficient_capacity') {
      return {
        label: 'Insufficient Load Capacity',
        disabled: true,
        badgeText: `Max available: ${avail.maxRemainingCapacityKg} kg`,
      };
    }
    return {
      label: 'No Transport Available',
      disabled: true,
      badgeText: 'No eligible transport to this market',
    };
  }

  const activeBookedJourneyIds = useMemo(
    () =>
      new Set(
        appData.bookings
          .filter((b) => b.farmerId === activeUserId && b.status !== 'cancelled')
          .map((b) => b.journeyId),
      ),
    [appData.bookings, activeUserId],
  );

  const matchingModalJourneys = useMemo(() => {
    if (!transportModal) return [];
    const vehicleMap = new Map(appData.vehicles.map((v) => [v.id, v]));
    return appData.journeys.filter((journey) => {
      if (journey.status !== 'open' && journey.status !== 'full') return false;
      const vehicle = vehicleMap.get(journey.vehicleId);
      if (vehicle && vehicle.status !== 'active') return false;
      return matchMarketToJourneyDestination(
        transportModal.market,
        transportModal.district,
        journey,
      );
    });
  }, [transportModal, appData.journeys, appData.vehicles]);

  function openTransportPopup(
    marketName: string,
    districtName: string,
    item: FarmerProductMarketPrice,
  ) {
    setSelectedJourney(null);
    setBookingWeight(String(item.productWeightKg ?? 100));
    setTransportModal({ market: marketName, district: districtName, item });
  }

  async function handleConfirmMobilePopupBooking() {
    if (!selectedJourney || submittingBooking) return;
    const weightNum = Number(bookingWeight);
    if (!Number.isFinite(weightNum) || weightNum <= 0) {
      showToast('Enter a valid load weight in kg.', 'error');
      return;
    }
    if (weightNum > selectedJourney.remainingCapacityKg) {
      showToast(
        `Exceeds remaining capacity (${selectedJourney.remainingCapacityKg} kg).`,
        'error',
      );
      return;
    }
    setSubmittingBooking(true);
    try {
      await createBooking(selectedJourney.id, {
        loadRequestId: transportModal?.item.loadRequestId || undefined,
        weightKg: weightNum,
      });
      setSelectedJourney(null);
      setTransportModal(null);
      showToast(`Transport booked for ${weightNum} kg.`, 'success');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Booking failed.', 'error');
    } finally {
      setSubmittingBooking(false);
    }
  }

  function navigateToTransport(
    marketName: string,
    districtName: string,
    item: FarmerProductMarketPrice,
  ) {
    router.push({
      pathname: '/(tabs)/find',
      params: {
        market: marketName,
        district: districtName,
        commodity: item.productName,
        weightKg: item.productWeightKg ? String(item.productWeightKg) : '',
        loadId: item.loadRequestId ?? '',
      },
    });
  }

  async function handleRefresh() {
    if (!authToken || refreshing) return;
    setRefreshing(true);
    try {
      const res = await fetch(`${apiBaseUrl}/market-prices/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          district: selectedDistrict || undefined,
          market: selectedMarket || undefined,
        }),
      });
      const body = (await res.json().catch(() => null)) as {
        error?: string;
        fetchedCount?: number;
      } | null;
      if (!res.ok) {
        throw new Error(body?.error ?? 'Refresh failed.');
      }
      if (body?.error) {
        showToast(body.error, 'error');
      } else {
        showToast(`Synced ${body?.fetchedCount ?? 0} market records.`, 'success');
      }
      await fetchPrices(selectedDistrict, selectedMarket, true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Refresh failed.', 'error');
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
        params.set('district', selectedDistrict);
        if (selectedMarket) {
          params.set('market', selectedMarket);
        }
      } else if (item.record?.district) {
        params.set('district', item.record.district);
      }
      const res = await fetch(
        `${apiBaseUrl}/market-prices/history?${params.toString()}`,
      );
      if (res.ok) {
        const hist = (await res.json()) as MarketPriceHistoryResponse;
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
          const availRes = await fetch(
            `${apiBaseUrl}/transports/availability/batch`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${authToken}`,
              },
              body: JSON.stringify({ targets: uniqueTargets }),
            },
          );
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

  const rawPickerOptions =
    pickerType === 'district'
      ? (marketData?.districts ?? [])
      : (marketData?.markets ?? []);
  const cleanSearch = pickerSearch.trim().toLowerCase();
  const filteredPickerOptions = cleanSearch
    ? rawPickerOptions.filter((opt) => opt.toLowerCase().includes(cleanSearch))
    : rawPickerOptions;
  const pickerOptions = cleanSearch ? filteredPickerOptions : ['', ...filteredPickerOptions];

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <View style={styles.headerTitleBlock}>
          <Text style={styles.eyebrow}>AGMARKNET · TAMIL NADU</Text>
          <Text style={styles.title}>Live Market Prices</Text>
          <Text style={styles.subtitle}>Based on My Products</Text>
        </View>
        <Pressable
          disabled={refreshing || loading}
          onPress={() => void handleRefresh()}
          style={[styles.refreshBtn, (refreshing || loading) && styles.disabled]}
        >
          <Text style={styles.refreshText}>
            {refreshing ? 'Syncing…' : 'Refresh'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.filterRow}>
        <Pressable
          onPress={() => {
            setPickerSearch('');
            setPickerType('district');
          }}
          style={styles.filterChip}
        >
          <Text numberOfLines={1} style={styles.filterChipText}>
            {selectedDistrict || 'All Tamil Nadu districts'} ▾
          </Text>
        </Pressable>
        <Pressable
          disabled={!selectedDistrict || loading}
          onPress={() => {
            setPickerSearch('');
            setPickerType('market');
          }}
          style={[
            styles.filterChip,
            (!selectedDistrict || loading) && styles.disabled,
          ]}
        >
          <Text numberOfLines={1} style={styles.filterChipText}>
            {!selectedDistrict
              ? 'Select a district first'
              : loading
                ? 'Loading markets…'
                : selectedMarket ||
                  ((marketData?.markets.length ?? 0) === 0
                    ? 'No markets available'
                    : 'All markets')}{' '}
            ▾
          </Text>
        </Pressable>
      </View>

      {marketData?.lastSyncedAt ? (
        <View style={styles.syncRow}>
          <Text style={styles.syncText}>
            Synced:{' '}
            {new Date(marketData.lastSyncedAt).toLocaleString('en-IN', {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
          </Text>
          {marketData.isStale ? (
            <View style={styles.staleBadge}>
              <Text style={styles.staleBadgeText}>Stale data</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {loading ? (
        <View style={styles.skeletonGroup}>
          {[1, 2].map((idx) => (
            <View key={idx} style={styles.skeletonCard}>
              <ActivityIndicator color={colors.green} />
              <Text style={styles.mutedText}>Loading Tamil Nadu market prices…</Text>
            </View>
          ))}
        </View>
      ) : error ? (
        <View style={styles.emptyCard}>
          <Text style={styles.mutedText}>{error}</Text>
          <Pressable onPress={() => void fetchPrices()} style={styles.retryBtn}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : !marketData || !marketData.hasProducts ? (
        <View style={styles.emptyCard}>
          <Text style={styles.mutedText}>
            Add products to My Products to view their latest market prices.
          </Text>
        </View>
      ) : marketData.selectedDistrict && !marketData.districtHasRecords ? (
        <View style={styles.emptyCard}>
          <Text style={styles.mutedText}>
            Market prices are currently unavailable for the selected district.
          </Text>
          <Pressable
            onPress={() => {
              setSelectedDistrict('');
              setSelectedMarket('');
              void fetchPrices('', '', true);
            }}
            style={styles.retryBtn}
          >
            <Text style={styles.retryText}>All Tamil Nadu districts</Text>
          </Pressable>
        </View>
      ) : (
        [...marketData.items]
          .sort((a, b) => Number(b.available && Boolean(b.record)) - Number(a.available && Boolean(a.record)))
          .map((item) => {
          const isAvailable = Boolean(item.available && item.record);
          return (
          <View
            key={item.productName}
            pointerEvents={isAvailable ? 'auto' : 'none'}
            style={[styles.card, !isAvailable && styles.cardDisabled]}
          >
            <View style={styles.cardTop}>
              <View style={styles.productRow}>
                {item.productImageUrl ? (
                  <Image
                    source={{ uri: item.productImageUrl }}
                    style={styles.thumb}
                  />
                ) : (
                  <View style={styles.badge}>
                    <Text style={styles.badgeIcon}>
                      {item.cargoCategory === 'fruit' ? '🍌' : '🍅'}
                    </Text>
                  </View>
                )}
                <View>
                  <Text style={styles.productName}>{item.productName}</Text>
                  {item.matchedCommodity &&
                  item.matchedCommodity.toLowerCase() !==
                    item.productName.toLowerCase() ? (
                    <Text style={styles.matchedTag}>
                      AGMARKNET: {item.matchedCommodity}
                    </Text>
                  ) : null}
                </View>
              </View>

              {item.priceChange ? (
                <View
                  style={[
                    styles.trendPill,
                    item.priceChange.direction === 'up'
                      ? styles.trendUp
                      : item.priceChange.direction === 'down'
                        ? styles.trendDown
                        : styles.trendFlat,
                  ]}
                >
                  <Text
                    style={[
                      styles.trendText,
                      item.priceChange.direction === 'up'
                        ? styles.trendUpText
                        : item.priceChange.direction === 'down'
                          ? styles.trendDownText
                          : styles.trendFlatText,
                    ]}
                  >
                    {item.priceChange.direction === 'up'
                      ? `▲ ₹${Math.abs(item.priceChange.amountPerKg).toFixed(2)} (${item.priceChange.percent > 0 ? '+' : ''}${item.priceChange.percent}%)`
                      : item.priceChange.direction === 'down'
                        ? `▼ ₹${Math.abs(item.priceChange.amountPerKg).toFixed(2)} (${item.priceChange.percent}%)`
                        : '— 0.0%'}
                  </Text>
                </View>
              ) : null}
            </View>

            {item.available && item.record ? (
              <>
                <View style={styles.priceBox}>
                  <Text style={styles.priceCaption}>
                    Govt. modal wholesale price
                  </Text>
                  <Text style={styles.modalPrice}>
                    {formatKgPrice(item.record.modalPricePerKg)}
                  </Text>
                  <Text style={styles.rangeText}>
                    Min {formatKgPrice(item.record.minPricePerKg)} · Max{' '}
                    {formatKgPrice(item.record.maxPricePerKg)}
                  </Text>
                </View>

                <View style={styles.metaRow}>
                  <Text style={styles.metaText}>
                    {item.record.market}, {item.record.district}
                  </Text>
                  <Text style={styles.metaText}>{item.record.arrivalDate}</Text>
                </View>
                <Text style={styles.sourceText}>
                  Source: {item.record.source}
                </Text>

                {(() => {
                  const btnState = getTransportButtonState(
                    item.transportAvailability,
                  );
                  return (
                    <View style={styles.transportActions}>
                      <Text style={styles.transportBadgeText}>
                        {btnState.badgeText}
                      </Text>
                      <View style={styles.cardFooterRow}>
                        <Pressable
                          onPress={() => void openDetails(item)}
                          style={styles.detailBtn}
                        >
                          <Text style={styles.detailBtnText}>
                            View market details
                          </Text>
                        </Pressable>
                        <Pressable
                          disabled={btnState.disabled}
                          onPress={() =>
                            openTransportPopup(
                              item.record!.market,
                              selectedDistrict || item.record!.district,
                              item,
                            )
                          }
                          style={[
                            styles.bookTransportBtn,
                            btnState.disabled && styles.disabled,
                          ]}
                        >
                          <Text style={styles.bookTransportBtnText}>
                            {btnState.label}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })()}
              </>
            ) : (
              <Text style={styles.mutedText}>
                Market price currently unavailable.
              </Text>
            )}
          </View>
          );
        })
      )}

      <Modal
        animationType="slide"
        transparent
        visible={Boolean(pickerType)}
        onRequestClose={() => setPickerType(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {pickerType === 'district' ? 'Select District' : 'Select Market'}
              </Text>
              <Pressable onPress={() => setPickerType(null)}>
                <Text style={styles.closeText}>×</Text>
              </Pressable>
            </View>
            <TextInput
              placeholder={
                pickerType === 'district' ? 'Search district…' : 'Search market…'
              }
              placeholderTextColor={colors.muted}
              style={styles.searchInput}
              value={pickerSearch}
              onChangeText={setPickerSearch}
            />
            <ScrollView style={styles.modalList}>
              {pickerOptions.length > 0 ? (
                pickerOptions.map((opt) => (
                  <Pressable
                    key={opt || 'all'}
                    onPress={() => {
                      if (pickerType === 'district') {
                        setInitialized(true);
                        setSelectedDistrict(opt);
                        setSelectedMarket('');
                        void fetchPrices(opt, '', true);
                      } else {
                        setSelectedMarket(opt);
                        void fetchPrices(selectedDistrict, opt, true);
                      }
                      setPickerType(null);
                    }}
                    style={styles.optionItem}
                  >
                    <Text style={styles.optionText}>
                      {opt ||
                        (pickerType === 'district'
                          ? 'All Tamil Nadu districts'
                          : 'All markets')}
                    </Text>
                  </Pressable>
                ))
              ) : (
                <Text style={[styles.mutedText, { paddingVertical: 16 }]}>
                  {pickerType === 'district'
                    ? 'No matching districts.'
                    : 'No markets available for this district.'}
                </Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="slide"
        transparent
        visible={Boolean(detailItem)}
        onRequestClose={() => setDetailItem(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {detailItem?.productName} History
              </Text>
              <Pressable onPress={() => setDetailItem(null)}>
                <Text style={styles.closeText}>×</Text>
              </Pressable>
            </View>
            <ScrollView style={styles.modalList}>
              {historyLoading ? (
                <ActivityIndicator color={colors.green} />
              ) : historyData && historyData.records.length > 0 && detailItem ? (
                historyData.records.slice(0, 10).map((rec) => {
                  const recAvail =
                    historyAvailability[`${rec.district}|${rec.market}`];
                  const btnState = getTransportButtonState(recAvail);
                  return (
                    <View key={rec.id} style={styles.historyRow}>
                      <View style={{ flex: 1, marginRight: 8 }}>
                        <Text style={styles.historyDate}>{rec.arrivalDate}</Text>
                        <Text style={styles.historyMarket}>
                          {rec.market} ({rec.district}) · {rec.variety}
                        </Text>
                        <Text style={styles.historyRange}>
                          Min {formatKgPrice(rec.minPricePerKg)} · Max{' '}
                          {formatKgPrice(rec.maxPricePerKg)}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end', gap: 6 }}>
                        <Text style={styles.historyPrice}>
                          {formatKgPrice(rec.modalPricePerKg)}
                        </Text>
                        <Pressable
                          disabled={btnState.disabled}
                          onPress={() => {
                            setDetailItem(null);
                            openTransportPopup(
                              rec.market,
                              rec.district,
                              detailItem,
                            );
                          }}
                          style={[
                            styles.historyBookBtn,
                            btnState.disabled && styles.disabled,
                          ]}
                        >
                          <Text style={styles.historyBookBtnText}>
                            {btnState.label}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })
              ) : (
                <Text style={styles.mutedText}>
                  No historical records stored for this market yet.
                </Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="slide"
        transparent
        visible={Boolean(transportModal)}
        onRequestClose={() => {
          setTransportModal(null);
          setSelectedJourney(null);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Transports to {transportModal?.market}
              </Text>
              <Pressable
                onPress={() => {
                  setTransportModal(null);
                  setSelectedJourney(null);
                }}
              >
                <Text style={styles.closeText}>×</Text>
              </Pressable>
            </View>
            <ScrollView style={styles.modalList}>
              {selectedJourney ? (
                <View style={{ gap: 10 }}>
                  <Text style={styles.productName}>
                    {selectedJourney.route[0]} →{' '}
                    {selectedJourney.route[selectedJourney.route.length - 1]}
                  </Text>
                  <Text style={styles.metaText}>
                    Remaining capacity: {selectedJourney.remainingCapacityKg} kg
                  </Text>
                  <TextInput
                    placeholder="Load quantity (kg)"
                    keyboardType="number-pad"
                    value={bookingWeight}
                    onChangeText={setBookingWeight}
                    style={styles.searchInput}
                  />
                  <View style={styles.cardFooterRow}>
                    <Pressable
                      onPress={() => setSelectedJourney(null)}
                      style={styles.retryBtn}
                    >
                      <Text style={styles.retryText}>← Back</Text>
                    </Pressable>
                    <Pressable
                      disabled={submittingBooking}
                      onPress={() => void handleConfirmMobilePopupBooking()}
                      style={styles.bookTransportBtn}
                    >
                      <Text style={styles.bookTransportBtnText}>
                        {submittingBooking ? 'Booking…' : 'Confirm Booking'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : matchingModalJourneys.length > 0 ? (
                matchingModalJourneys.map((journey) => {
                  const remaining = Math.max(
                    0,
                    Math.min(journey.capacityKg, journey.remainingCapacityKg),
                  );
                  const booked = Math.max(0, journey.capacityKg - remaining);
                  const isFull = journey.status !== 'open' || remaining <= 0;
                  const alreadyBooked = activeBookedJourneyIds.has(journey.id);
                  return (
                    <View key={journey.id} style={styles.popupTransportCard}>
                      <View style={styles.metaRow}>
                        <Text style={styles.productName}>
                          {journey.route[0]} →{' '}
                          {journey.route[journey.route.length - 1]}
                        </Text>
                        <Text style={styles.historyPrice}>
                          ₹{journey.priceEstimate}
                        </Text>
                      </View>
                      <Text style={styles.metaText}>
                        Booked: {booked}/{journey.capacityKg} kg · Left:{' '}
                        {remaining} kg
                      </Text>
                      <View style={styles.cardFooterRow}>
                        <Pressable
                          onPress={() => {
                            if (transportModal) {
                              setTransportModal(null);
                              navigateToTransport(
                                transportModal.market,
                                transportModal.district,
                                transportModal.item,
                              );
                            }
                          }}
                        >
                          <Text style={styles.detailBtnText}>
                            Open full page
                          </Text>
                        </Pressable>
                        <Pressable
                          disabled={isFull || alreadyBooked}
                          onPress={() => {
                            setBookingWeight(
                              String(
                                Math.max(
                                  1,
                                  Math.min(
                                    transportModal?.item.productWeightKg ?? 100,
                                    remaining,
                                  ),
                                ),
                              ),
                            );
                            setSelectedJourney(journey);
                          }}
                          style={[
                            styles.bookTransportBtn,
                            (isFull || alreadyBooked) && styles.disabled,
                          ]}
                        >
                          <Text style={styles.bookTransportBtnText}>
                            {alreadyBooked
                              ? 'Requested'
                              : isFull
                                ? 'Fully Booked'
                                : 'Book Now'}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })
              ) : (
                <Text style={styles.mutedText}>
                  No eligible transports found for {transportModal?.market}.
                </Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 24 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  headerTitleBlock: { flex: 1, marginRight: 8 },
  eyebrow: {
    color: colors.green,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  title: { color: colors.ink, fontSize: 17, fontWeight: '700', marginTop: 2 },
  subtitle: { color: colors.muted, fontSize: 12, marginTop: 2 },
  skeletonGroup: { gap: 10 },
  refreshBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: colors.pale,
  },
  refreshText: { color: colors.green, fontSize: 12, fontWeight: '700' },
  disabled: { opacity: 0.5 },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  filterChip: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  filterChipText: { color: colors.ink, fontSize: 12, fontWeight: '600' },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  syncText: { color: colors.muted, fontSize: 11 },
  staleBadge: {
    backgroundColor: '#fdf3df',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  staleBadgeText: { color: '#8b5c08', fontSize: 10, fontWeight: '700' },
  skeletonCard: {
    padding: 20,
    borderRadius: 14,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    gap: 8,
  },
  emptyCard: {
    padding: 18,
    borderRadius: 14,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    gap: 10,
  },
  mutedText: { color: colors.muted, fontSize: 13, textAlign: 'center' },
  retryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: colors.pale,
  },
  retryText: { color: colors.green, fontWeight: '700', fontSize: 12 },
  card: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    marginBottom: 8,
    gap: 7,
  },
  cardDisabled: {
    opacity: 0.6,
    backgroundColor: '#f6f8f5',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  productRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  thumb: { width: 34, height: 34, borderRadius: 8 },
  badge: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: colors.pale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeIcon: { fontSize: 16 },
  productName: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  matchedTag: { color: colors.muted, fontSize: 11 },
  trendPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  trendUp: { backgroundColor: '#e6f4ea' },
  trendDown: { backgroundColor: '#fbeae7' },
  trendFlat: { backgroundColor: '#eef1ee' },
  trendText: { fontSize: 11, fontWeight: '700' },
  trendUpText: { color: '#1f6b3a' },
  trendDownText: { color: '#a63d2d' },
  trendFlatText: { color: '#546158' },
  sourceText: { color: colors.muted, fontSize: 11 },
  priceBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#f4f8f3',
    gap: 2,
  },
  priceCaption: { color: colors.muted, fontSize: 11, fontWeight: '600' },
  modalPrice: { color: colors.green, fontSize: 20, fontWeight: '800' },
  rangeText: { color: colors.ink, fontSize: 12 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  metaText: { color: colors.muted, fontSize: 12 },
  detailBtn: { alignSelf: 'center', paddingVertical: 4 },
  detailBtnText: { color: colors.green, fontSize: 12, fontWeight: '700' },
  transportActions: { gap: 8, marginTop: 4 },
  transportBadgeText: { color: colors.ink, fontSize: 12, fontWeight: '600' },
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  bookTransportBtn: {
    backgroundColor: colors.green,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  bookTransportBtnText: { color: colors.white, fontSize: 12, fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 18,
    maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  closeText: { color: colors.muted, fontSize: 24, fontWeight: '700' },
  searchInput: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 10,
    fontSize: 14,
    color: colors.ink,
    backgroundColor: '#fafbf9',
  },
  modalList: { maxHeight: 340 },
  optionItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  optionText: { color: colors.ink, fontSize: 14 },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  historyDate: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  historyMarket: { color: colors.muted, fontSize: 12 },
  historyRange: { color: colors.muted, fontSize: 11, marginTop: 2 },
  historyPrice: { color: colors.green, fontSize: 14, fontWeight: '800' },
  historyBookBtn: {
    backgroundColor: colors.pale,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  historyBookBtnText: { color: colors.green, fontSize: 11, fontWeight: '700' },
  popupTransportCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#f9faf8',
    marginBottom: 10,
    gap: 8,
  },
});
