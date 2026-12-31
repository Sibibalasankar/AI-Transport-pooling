import { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import FieldfareButton from '@/src/components/FieldfareButton';
import JourneyCard from '@/src/components/JourneyCard';
import { useFieldfareData } from '@/src/data/FieldfareDataContext';
import { useMobileLanguage } from '@/src/i18n/LanguageContext';
import { colors } from '@/src/theme';
import type { CargoCategory, Journey } from '../../../src/models';
import { matchMarketToJourneyDestination } from '../../../src/utils/marketDestination';

export default function FindScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    market?: string;
    district?: string;
    commodity?: string;
    weightKg?: string;
    loadId?: string;
  }>();
  const {
    data,
    activeRole,
    activeDriver,
    apiBaseUrl,
    createBooking,
    publishJourney,
    updateJourneyStatus,
    deleteJourney,
    addVehicle,
    deleteVehicle,
    aiMatch,
    showToast,
  } = useFieldfareData();
  const { t } = useMobileLanguage();

  const [targetMarket, setTargetMarket] = useState(params.market ?? '');
  const [targetDistrict, setTargetDistrict] = useState(params.district ?? '');

  // Farmer search state
  const [pickup, setPickup] = useState('');
  const [destination, setDestination] = useState(params.market ?? '');
  const [minWeight, setMinWeight] = useState(params.weightKg ?? '');
  const [aiScores, setAiScores] = useState<Record<string, number>>({});

  const [confirmJourney, setConfirmJourney] = useState<Journey | null>(null);
  const [confirmWeight, setConfirmWeight] = useState(params.weightKg ?? '100');
  const [submittingBooking, setSubmittingBooking] = useState(false);

  useEffect(() => {
    if (params.market) {
      setTargetMarket(params.market);
      setDestination(params.market);
    }
    if (params.district) {
      setTargetDistrict(params.district);
    }
    if (params.weightKg) {
      setMinWeight(params.weightKg);
      setConfirmWeight(params.weightKg);
    }
  }, [params.market, params.district, params.weightKg]);

  useEffect(() => {
    if (activeRole !== 'farmer' || (!pickup && !destination && !minWeight)) {
      setAiScores({});
      return;
    }
    void aiMatch({
      pickup,
      destination,
      cargoCategory: 'vegetables',
      weightKg: Number(minWeight) || 100,
    })
      .then((matches) => {
        const next: Record<string, number> = {};
        for (const m of matches) next[m.journeyId] = m.score;
        setAiScores(next);
      })
      .catch(() => undefined);
  }, [activeRole, aiMatch, destination, minWeight, pickup]);

  // Driver modals
  const [showRouteModal, setShowRouteModal] = useState(false);
  const [origin, setOrigin] = useState('');
  const [routeDest, setRouteDest] = useState('');
  const [driverDistricts, setDriverDistricts] = useState<string[]>([]);
  const [driverMarkets, setDriverMarkets] = useState<string[]>([]);
  const [driverDestDistrict, setDriverDestDistrict] = useState('');
  const [driverDestMarket, setDriverDestMarket] = useState('');
  const [driverMarketsLoading, setDriverMarketsLoading] = useState(false);
  const [driverPickerType, setDriverPickerType] = useState<'district' | 'market' | null>(null);
  const [driverPickerSearch, setDriverPickerSearch] = useState('');
  const [capacity, setCapacity] = useState('');
  const [price, setPrice] = useState('');

  useEffect(() => {
    if (!showRouteModal || driverDistricts.length > 0) return;
    void fetch(`${apiBaseUrl}/market-prices/districts`)
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { districts?: string[] } | null) => {
        if (Array.isArray(body?.districts)) {
          setDriverDistricts(body.districts);
        }
      })
      .catch(() => undefined);
  }, [showRouteModal, driverDistricts.length, apiBaseUrl]);

  async function handleDriverDistrictSelect(nextDistrict: string) {
    setDriverDestDistrict(nextDistrict);
    setDriverDestMarket('');
    setDriverMarkets([]);
    if (!nextDistrict) return;
    setDriverMarketsLoading(true);
    try {
      const res = await fetch(
        `${apiBaseUrl}/market-prices/markets?district=${encodeURIComponent(nextDistrict)}`,
      );
      if (res.ok) {
        const body = (await res.json()) as { markets?: string[] };
        setDriverMarkets(Array.isArray(body.markets) ? body.markets : []);
      }
    } catch {
      setDriverMarkets([]);
    } finally {
      setDriverMarketsLoading(false);
    }
  }

  const [showVehicleModal, setShowVehicleModal] = useState(false);
  const [reg, setReg] = useState('');
  const [vType, setVType] = useState('Covered mini truck');
  const [payload, setPayload] = useState('');
  const [rcNumber, setRcNumber] = useState('');

  if (activeRole === 'driver' && activeDriver) {
    const driverJourneys = data.journeys.filter(
      (j) => j.driverId === activeDriver.id,
    );
    const driverVehicles = data.vehicles.filter(
      (v) => v.ownerId === activeDriver.id,
    );
    const activeVehicles = driverVehicles.filter((v) => v.status === 'active');

    async function handlePublishRoute() {
      if (!origin.trim() || !routeDest.trim() || !activeVehicles[0]) {
        showToast('Enter route stops and ensure you have an active vehicle.', 'error');
        return;
      }
      const dep = new Date();
      dep.setDate(dep.getDate() + 1);
      dep.setHours(6, 30, 0, 0);
      const arr = new Date(dep.getTime() + 4 * 60 * 60 * 1000);
      try {
        await publishJourney({
          vehicleId: activeVehicles[0].id,
          route: [origin.trim(), routeDest.trim()],
          departureAt: dep.toISOString(),
          arrivalAt: arr.toISOString(),
          capacityKg: Number(capacity) || activeVehicles[0].payloadKg,
          cargoCategories: ['vegetables' as CargoCategory],
          priceEstimate: Number(price) || 1200,
        });
        setShowRouteModal(false);
        setOrigin('');
        setRouteDest('');
        setCapacity('');
        setPrice('');
        showToast('Route published.', 'success');
      } catch (e) {
        showToast(e instanceof Error ? e.message : 'Could not publish route.', 'error');
      }
    }

    async function handleAddVehicle() {
      if (!reg.trim() || !payload.trim()) {
        showToast('Enter registration and payload.', 'error');
        return;
      }
      try {
        await addVehicle({
          registration: reg.trim(),
          vehicleType: vType,
          payloadKg: Number(payload),
          cargoCategories: ['vegetables'],
          features: ['Covered cargo'],
          status: 'active',
          ...(rcNumber.trim() ? { rcNumber: rcNumber.trim().toUpperCase() } : {}),
        });
        setShowVehicleModal(false);
        setReg('');
        setPayload('');
        setRcNumber('');
        showToast('Vehicle added.', 'success');
      } catch (e) {
        showToast(e instanceof Error ? e.message : 'Could not add vehicle.', 'error');
      }
    }

    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.headerRow}>
            <Text style={styles.title}>{t('journeys.title')}</Text>
            <Pressable
              onPress={() => setShowRouteModal(true)}
              style={styles.addBtn}
            >
              <Text style={styles.addBtnText}>+ {t('journeys.publish')}</Text>
            </Pressable>
          </View>

          {driverJourneys.map((journey) => (
            <View key={journey.id} style={styles.driverCard}>
              <JourneyCard
                from={journey.route[0]}
                to={journey.route[journey.route.length - 1]}
                time={new Date(journey.departureAt).toLocaleString('en-IN', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
                capacity={`${journey.remainingCapacityKg} / ${journey.capacityKg} kg`}
                price={`₹${journey.priceEstimate}`}
                status={t(`status.${journey.status}`)}
                actionLabel={t(`status.${journey.status}`)}
                onAction={() => {}}
              />
              <View style={styles.actionRow}>
                {(journey.status === 'open' || journey.status === 'full') ? (
                  <>
                    <Pressable
                      onPress={() =>
                        void updateJourneyStatus(journey.id, 'in_transit')
                          .then(() => showToast('Journey in transit.', 'success'))
                          .catch((e) => showToast(e.message, 'error'))
                      }
                      style={styles.smallBtn}
                    >
                      <Text style={styles.smallBtnText}>{t('journeys.startTransit')}</Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        void updateJourneyStatus(journey.id, 'cancelled')
                          .then(() => showToast('Journey cancelled.', 'success'))
                          .catch((e) => showToast(e.message, 'error'))
                      }
                      style={styles.smallBtn}
                    >
                      <Text style={styles.smallBtnText}>{t('journeys.cancelRoute')}</Text>
                    </Pressable>
                  </>
                ) : null}
                {journey.status === 'in_transit' ? (
                  <Pressable
                    onPress={() =>
                      void updateJourneyStatus(journey.id, 'completed')
                        .then(() => showToast('Journey completed.', 'success'))
                        .catch((e) => showToast(e.message, 'error'))
                    }
                    style={styles.smallBtn}
                  >
                    <Text style={styles.smallBtnText}>{t('journeys.markCompleted')}</Text>
                  </Pressable>
                ) : null}
                {journey.status !== 'in_transit' && journey.status !== 'completed' ? (
                  <Pressable
                    onPress={() =>
                      void deleteJourney(journey.id)
                        .then(() => showToast('Journey deleted.', 'success'))
                        .catch((e) => showToast(e.message, 'error'))
                    }
                    style={[styles.smallBtn, styles.dangerBtn]}
                  >
                    <Text style={styles.dangerText}>{t('action.delete')}</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ))}

          <View style={[styles.headerRow, { marginTop: 18 }]}>
            <Text style={styles.title}>{t('vehicles.driverTitle')}</Text>
            <Pressable
              onPress={() => setShowVehicleModal(true)}
              style={styles.addBtn}
            >
              <Text style={styles.addBtnText}>+ {t('vehicles.add')}</Text>
            </Pressable>
          </View>

          {driverVehicles.map((v) => {
            const isInTransit = data.journeys.some(
              (j) => j.vehicleId === v.id && j.status === 'in_transit',
            );
            return (
              <View key={v.id} style={styles.vehicleCard}>
                <View style={styles.vehicleInfo}>
                  <Text style={styles.vehicleTitle}>
                    {v.vehicleType} {v.verified ? '✓' : ''}
                  </Text>
                  <Text style={styles.vehicleSub}>
                    {v.registration} · {v.payloadKg} kg · {t(`status.${v.status}`)}
                    {v.rcNumber ? ` · RC ${v.rcNumber}` : ''}
                  </Text>
                </View>
                {isInTransit ? (
                  <Text style={{ fontSize: 12, color: colors.muted, fontWeight: '600' }}>
                    In transit · locked
                  </Text>
                ) : (
                  <Pressable
                    onPress={() =>
                      void deleteVehicle(v.id)
                        .then(() => showToast('Vehicle deleted.', 'success'))
                        .catch((e) => showToast(e.message, 'error'))
                    }
                    style={[styles.smallBtn, styles.dangerBtn]}
                  >
                    <Text style={styles.dangerText}>{t('action.delete')}</Text>
                  </Pressable>
                )}
              </View>
            );
          })}
        </ScrollView>

        <Modal visible={showRouteModal} transparent animationType="slide">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>{t('journeys.publish')}</Text>
              <TextInput placeholder="Origin" value={origin} onChangeText={setOrigin} style={styles.input} />
              <View style={styles.driverFilterRow}>
                <Pressable
                  onPress={() => {
                    setDriverPickerSearch('');
                    setDriverPickerType('district');
                  }}
                  style={styles.driverPickerChip}
                >
                  <Text numberOfLines={1} style={styles.driverPickerText}>
                    {driverDestDistrict || 'Select District'} ▾
                  </Text>
                </Pressable>
                <Pressable
                  disabled={!driverDestDistrict || driverMarketsLoading}
                  onPress={() => {
                    setDriverPickerSearch('');
                    setDriverPickerType('market');
                  }}
                  style={[
                    styles.driverPickerChip,
                    (!driverDestDistrict || driverMarketsLoading) && { opacity: 0.5 },
                  ]}
                >
                  <Text numberOfLines={1} style={styles.driverPickerText}>
                    {driverMarketsLoading
                      ? 'Loading…'
                      : driverDestMarket ||
                        (driverDestDistrict ? 'Select Market' : 'District first')}{' '}
                    ▾
                  </Text>
                </Pressable>
              </View>
              <TextInput placeholder="Destination (auto-filled from market)" value={routeDest} onChangeText={setRouteDest} style={styles.input} />
              <TextInput placeholder="Capacity (kg)" keyboardType="number-pad" value={capacity} onChangeText={setCapacity} style={styles.input} />
              <TextInput placeholder="Price (₹)" keyboardType="number-pad" value={price} onChangeText={setPrice} style={styles.input} />
              <View style={styles.modalActions}>
                <Pressable onPress={() => setShowRouteModal(false)} style={styles.cancelBtn}>
                  <Text>{t('action.cancel')}</Text>
                </Pressable>
                <View style={{ flex: 1 }}>
                  <FieldfareButton label={t('journeys.publish')} onPress={() => void handlePublishRoute()} />
                </View>
              </View>
            </View>
          </View>
        </Modal>

        <Modal visible={Boolean(driverPickerType)} transparent animationType="slide">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <View style={styles.headerRow}>
                <Text style={styles.modalTitle}>
                  {driverPickerType === 'district' ? 'Select Destination District' : 'Select Destination Market'}
                </Text>
                <Pressable onPress={() => setDriverPickerType(null)}>
                  <Text style={{ fontSize: 22, color: colors.muted }}>×</Text>
                </Pressable>
              </View>
              <TextInput
                placeholder={driverPickerType === 'district' ? 'Search district…' : 'Search market…'}
                value={driverPickerSearch}
                onChangeText={setDriverPickerSearch}
                style={styles.input}
              />
              <ScrollView style={{ maxHeight: 280 }}>
                {(driverPickerType === 'district' ? driverDistricts : driverMarkets)
                  .filter((opt) =>
                    opt.toLowerCase().includes(driverPickerSearch.trim().toLowerCase()),
                  )
                  .map((opt) => (
                    <Pressable
                      key={opt}
                      onPress={() => {
                        if (driverPickerType === 'district') {
                          void handleDriverDistrictSelect(opt);
                        } else {
                          setDriverDestMarket(opt);
                          setRouteDest(opt);
                        }
                        setDriverPickerType(null);
                      }}
                      style={{
                        paddingVertical: 11,
                        borderBottomWidth: 1,
                        borderBottomColor: colors.line,
                      }}
                    >
                      <Text style={{ color: colors.ink, fontSize: 14 }}>{opt}</Text>
                    </Pressable>
                  ))}
              </ScrollView>
            </View>
          </View>
        </Modal>

        <Modal visible={showVehicleModal} transparent animationType="slide">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>{t('vehicles.add')}</Text>
              <TextInput placeholder="Registration (e.g. TN 49 AB 1234)" value={reg} onChangeText={setReg} style={styles.input} />
              <TextInput placeholder="Vehicle type" value={vType} onChangeText={setVType} style={styles.input} />
              <TextInput placeholder="Payload (kg)" keyboardType="number-pad" value={payload} onChangeText={setPayload} style={styles.input} />
              <TextInput placeholder="RC / Permit Number (optional)" value={rcNumber} onChangeText={setRcNumber} style={styles.input} />
              <View style={styles.modalActions}>
                <Pressable onPress={() => setShowVehicleModal(false)} style={styles.cancelBtn}>
                  <Text>{t('action.cancel')}</Text>
                </Pressable>
                <View style={{ flex: 1 }}>
                  <FieldfareButton label={t('vehicles.add')} onPress={() => void handleAddVehicle()} />
                </View>
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    );
  }

  // Farmer view: Find Transport
  const vehicleMap = new Map(data.vehicles.map((v) => [v.id, v]));
  const openJourneys = data.journeys.filter((journey) => {
    if (journey.status !== 'open' && journey.status !== 'full') return false;
    const vehicle = vehicleMap.get(journey.vehicleId);
    if (vehicle && vehicle.status !== 'active') return false;

    if (targetMarket && targetDistrict) {
      if (
        !matchMarketToJourneyDestination(
          targetMarket,
          targetDistrict,
          journey,
          pickup || undefined,
        )
      ) {
        return false;
      }
    } else {
      const from = pickup.trim().toLowerCase();
      const to = destination.trim().toLowerCase();
      const fromIdx = from ? journey.route.findIndex((p) => p.toLowerCase().includes(from)) : -1;
      const toIdx = to
        ? journey.route.findIndex((p, i) => i > fromIdx && p.toLowerCase().includes(to))
        : -1;
      if (!((!from || fromIdx >= 0) && (!to || toIdx >= 0))) return false;
    }

    const minW = Number(minWeight);
    const capOk =
      !minWeight ||
      !Number.isFinite(minW) ||
      journey.remainingCapacityKg >= minW ||
      (Boolean(targetMarket) && journey.status === 'full');
    return capOk;
  });

  async function handleConfirmMobileBooking() {
    if (!confirmJourney || submittingBooking) return;
    const weightNum = Number(confirmWeight);
    if (!Number.isFinite(weightNum) || weightNum <= 0) {
      showToast('Enter a valid load weight in kg.', 'error');
      return;
    }
    if (weightNum > confirmJourney.remainingCapacityKg) {
      showToast(
        `Exceeds remaining capacity (${confirmJourney.remainingCapacityKg} kg).`,
        'error',
      );
      return;
    }
    setSubmittingBooking(true);
    try {
      await createBooking(confirmJourney.id, {
        loadRequestId: params.loadId || undefined,
        weightKg: weightNum,
      });
      setConfirmJourney(null);
      showToast(`Booking confirmed for ${weightNum} kg.`, 'success');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not confirm booking.', 'error');
    } finally {
      setSubmittingBooking(false);
    }
  }

  const activeBookedIds = new Set(
    data.bookings
      .filter((b) => b.farmerId === data.currentFarmer.id && b.status !== 'cancelled')
      .map((b) => b.journeyId),
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{t('find.title')}</Text>
        <Text style={styles.subtitle}>{t('find.intro')}</Text>

        {targetMarket ? (
          <View style={styles.marketBanner}>
            <Text style={styles.marketBannerText}>
              To {targetMarket}
              {targetDistrict ? `, ${targetDistrict}` : ''}
              {params.commodity ? ` · ${params.commodity}` : ''}
            </Text>
            <View style={styles.marketBannerActions}>
              <Pressable onPress={() => router.push('/(tabs)/home')}>
                <Text style={styles.marketBannerLink}>← Prices</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setTargetMarket('');
                  setTargetDistrict('');
                  setDestination('');
                }}
              >
                <Text style={styles.marketBannerLink}>Clear</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <View style={styles.searchCard}>
          <TextInput
            placeholder={t('find.pickup')}
            value={pickup}
            onChangeText={setPickup}
            style={styles.input}
          />
          <TextInput
            placeholder={t('find.destination')}
            value={destination}
            onChangeText={setDestination}
            style={styles.input}
          />
          <TextInput
            placeholder={t('find.minCapacity')}
            keyboardType="number-pad"
            value={minWeight}
            onChangeText={setMinWeight}
            style={styles.input}
          />
        </View>

        {openJourneys.map((journey) => {
          const alreadyBooked = activeBookedIds.has(journey.id);
          const remaining = Math.max(0, Math.min(journey.capacityKg, journey.remainingCapacityKg));
          const booked = Math.max(0, journey.capacityKg - remaining);
          const isFull = journey.status !== 'open' || remaining <= 0;
          const minW = Number(minWeight);
          const exceeds = Number.isFinite(minW) && minW > 0 && minW > remaining;
          return (
            <JourneyCard
              key={journey.id}
              from={journey.route[0]}
              to={journey.route[journey.route.length - 1]}
              time={new Date(journey.departureAt).toLocaleString('en-IN', {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
              capacity={`Booked: ${booked}/${journey.capacityKg} kg · Left: ${remaining} kg`}
              price={`₹${journey.priceEstimate}`}
              status={
                alreadyBooked
                  ? t('status.requested')
                  : aiScores[journey.id]
                    ? `✨ ${aiScores[journey.id]}%`
                    : t(`status.${journey.status}`)
              }
              actionLabel={
                alreadyBooked
                  ? t('status.requested')
                  : isFull
                    ? 'Transport Fully Booked'
                    : exceeds
                      ? 'Insufficient Capacity'
                      : 'Book Now'
              }
              onAction={() => {
                if (alreadyBooked || isFull || exceeds) return;
                setConfirmWeight(
                  String(
                    Math.max(
                      1,
                      minW > 0 ? Math.min(minW, remaining) : Math.min(100, remaining),
                    ),
                  ),
                );
                setConfirmJourney(journey);
              }}
            />
          );
        })}

        {openJourneys.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>{t('find.none')}</Text>
            <Pressable
              onPress={() => {
                setPickup('');
                setDestination('');
                setMinWeight('');
              }}
              style={styles.smallBtn}
            >
              <Text style={styles.smallBtnText}>{t('action.clearFilters')}</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

      <Modal visible={Boolean(confirmJourney)} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Confirm Transport Booking</Text>
            {confirmJourney ? (
              <>
                <Text style={styles.subtitle}>
                  {confirmJourney.route[0]} →{' '}
                  {confirmJourney.route[confirmJourney.route.length - 1]} · Remaining:{' '}
                  {confirmJourney.remainingCapacityKg} kg
                </Text>
                <TextInput
                  placeholder="Load quantity (kg)"
                  keyboardType="number-pad"
                  value={confirmWeight}
                  onChangeText={setConfirmWeight}
                  style={styles.input}
                />
                <View style={styles.modalActions}>
                  <Pressable
                    onPress={() => setConfirmJourney(null)}
                    style={styles.cancelBtn}
                  >
                    <Text>{t('action.cancel')}</Text>
                  </Pressable>
                  <View style={{ flex: 1 }}>
                    <FieldfareButton
                      label={submittingBooking ? 'Confirming…' : 'Confirm Booking'}
                      onPress={() => void handleConfirmMobileBooking()}
                    />
                  </View>
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 90, gap: 12 },
  marketBanner: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#f4f8f3',
    borderWidth: 1,
    borderColor: '#dce6da',
    gap: 6,
  },
  marketBannerText: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  marketBannerActions: { flexDirection: 'row', gap: 14 },
  marketBannerLink: { color: colors.green, fontSize: 12, fontWeight: '700' },
  driverFilterRow: { flexDirection: 'row', gap: 8 },
  driverPickerChip: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    backgroundColor: '#fafbf9',
  },
  driverPickerText: { color: colors.ink, fontSize: 13, fontWeight: '600' },
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  title: { fontSize: 20, fontWeight: '800', color: colors.ink, flexShrink: 1 },
  subtitle: { fontSize: 13, color: colors.muted },
  addBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.green,
  },
  addBtnText: { color: colors.white, fontWeight: '700', fontSize: 12 },
  searchCard: {
    padding: 14,
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 10,
  },
  input: {
    height: 42,
    paddingHorizontal: 12,
    backgroundColor: '#fcfcfa',
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 10,
    color: colors.ink,
  },
  driverCard: { gap: 6 },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  smallBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  smallBtnText: { fontSize: 12, fontWeight: '700', color: colors.green },
  dangerBtn: { borderColor: '#ead3cd', backgroundColor: '#fdf1ee' },
  dangerText: { fontSize: 12, fontWeight: '700', color: '#a94e3b' },
  vehicleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
  },
  vehicleInfo: { flex: 1, gap: 3 },
  vehicleTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
  vehicleSub: { fontSize: 12, color: colors.muted },
  emptyBox: { alignItems: 'center', paddingVertical: 24, gap: 10 },
  emptyText: { color: colors.muted, fontSize: 14 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    padding: 18,
    backgroundColor: colors.white,
    borderRadius: 18,
    gap: 10,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: colors.ink },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
