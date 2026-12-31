import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  MarketPriceHistoryResponse,
  MyProductsMarketPricesResponse,
} from '../../../src/models';

function formatKgPrice(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return `₹${value.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}/kg`;
}

export default function LiveMarketPricesSection() {
  const { data: appData, activeUserId, authToken, apiBaseUrl, showToast } =
    useFieldfareData();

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

  useEffect(() => {
    void fetchPrices();
  }, [fetchPrices, produceSignature]);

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
        setHistoryData((await res.json()) as MarketPriceHistoryResponse);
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
        marketData.items.map((item) => (
          <View key={item.productName} style={styles.card}>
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

                <Pressable
                  onPress={() => void openDetails(item)}
                  style={styles.detailBtn}
                >
                  <Text style={styles.detailBtnText}>View market details</Text>
                </Pressable>
              </>
            ) : (
              <Text style={styles.mutedText}>
                Market price currently unavailable.
              </Text>
            )}
          </View>
        ))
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
              ) : historyData && historyData.records.length > 0 ? (
                historyData.records.slice(0, 10).map((rec) => (
                  <View key={rec.id} style={styles.historyRow}>
                    <View>
                      <Text style={styles.historyDate}>{rec.arrivalDate}</Text>
                      <Text style={styles.historyMarket}>
                        {rec.market} · {rec.variety}
                      </Text>
                    </View>
                    <Text style={styles.historyPrice}>
                      {formatKgPrice(rec.modalPricePerKg)}
                    </Text>
                  </View>
                ))
              ) : (
                <Text style={styles.mutedText}>
                  No historical records stored for this market yet.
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
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    marginBottom: 10,
    gap: 10,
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
  detailBtn: { alignSelf: 'flex-end', paddingVertical: 4 },
  detailBtnText: { color: colors.green, fontSize: 12, fontWeight: '700' },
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
  historyPrice: { color: colors.green, fontSize: 14, fontWeight: '800' },
});
