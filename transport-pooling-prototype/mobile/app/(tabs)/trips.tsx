import { router } from 'expo-router';
import { useState } from 'react';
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
import type { Booking, LoadRequest } from '../../../src/models';

export default function TripsScreen() {
  const {
    data,
    activeRole,
    activeDriver,
    createLoad,
    updateLoad,
    updateLoadStatus,
    deleteLoad,
    updateBookingStatus,
    payBooking,
    rateBooking,
    deleteBooking,
    aiSuggestPrice,
    aiPoolingPlan,
    showToast,
  } = useFieldfareData();
  const { t } = useMobileLanguage();
  const [payingBooking, setPayingBooking] = useState<Booking | null>(null);
  const [payMethod, setPayMethod] = useState<'upi' | 'cash'>('upi');
  const [ratingBooking, setRatingBooking] = useState<Booking | null>(null);
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingReview, setRatingReview] = useState('');
  const [poolingPlans, setPoolingPlans] = useState<
    Array<{
      id: string;
      title: string;
      totalWeightKg: number;
      capacityKg: number;
      fillPercent: number;
      estimatedEarnings: number;
      cargoLabels: string[];
    }>
  >([]);
  const [loadingPooling, setLoadingPooling] = useState(false);

  const [showLoadModal, setShowLoadModal] = useState(false);
  const [editingLoad, setEditingLoad] = useState<LoadRequest | null>(null);
  const [cargoLabel, setCargoLabel] = useState('');
  const [pickup, setPickup] = useState('');
  const [dest, setDest] = useState('');
  const [weight, setWeight] = useState('');
  const [budget, setBudget] = useState('');

  function openLoadModal(load?: LoadRequest) {
    setEditingLoad(load ?? null);
    setCargoLabel(load?.cargoLabel ?? '');
    setPickup(load?.pickup ?? '');
    setDest(load?.destination ?? '');
    setWeight(load ? String(load.weightKg) : '');
    setBudget(load ? String(load.budget) : '');
    setShowLoadModal(true);
  }

  async function saveLoad() {
    if (!cargoLabel.trim() || !pickup.trim() || !dest.trim() || !weight.trim()) {
      showToast('Fill all required load fields.', 'error');
      return;
    }
    const d = new Date();
    d.setDate(d.getDate() + 1);
    const payload = {
      cargoLabel: cargoLabel.trim(),
      pickup: pickup.trim(),
      destination: dest.trim(),
      cargoCategory: 'vegetables' as const,
      weightKg: Number(weight),
      budget: Number(budget) || 0,
      requestedDate: editingLoad?.requestedDate ?? d.toISOString(),
    };
    try {
      if (editingLoad) {
        await updateLoad(editingLoad.id, payload);
        showToast('Load updated.', 'success');
      } else {
        await createLoad(payload);
        showToast('Load posted.', 'success');
      }
      setShowLoadModal(false);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not save load.', 'error');
    }
  }

  const visibleBookings =
    activeRole === 'driver' && activeDriver
      ? data.bookings.filter((b) => {
          const j = data.journeys.find((jr) => jr.id === b.journeyId);
          return !j || j.driverId === activeDriver.id;
        })
      : data.bookings;

  const sortedLoads =
    activeRole === 'driver'
      ? [...data.loadRequests].sort((a, b) =>
          a.status === 'open' && b.status !== 'open' ? -1 : 1,
        )
      : data.loadRequests;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>
            {activeRole === 'driver'
              ? t('loads.driverTitle')
              : t('loads.farmerTitle')}
          </Text>
          {activeRole === 'farmer' ? (
            <Pressable
              onPress={() => openLoadModal()}
              style={styles.addBtn}
            >
              <Text style={styles.addBtnText}>+ {t('loads.postLoad')}</Text>
            </Pressable>
          ) : null}
        </View>

        {sortedLoads.map((load) => (
          <View key={load.id} style={styles.card}>
            <View style={styles.cardTop}>
              <Text style={styles.cardTitle}>{load.cargoLabel}</Text>
              <Text style={styles.statusTag}>{t(`status.${load.status}`)}</Text>
            </View>
            <Text style={styles.cardSub}>
              {load.pickup} → {load.destination} · {load.weightKg} kg · ₹{load.budget}
            </Text>
            <View style={styles.actionRow}>
              {activeRole === 'farmer' && load.status === 'open' ? (
                <>
                  <Pressable onPress={() => openLoadModal(load)} style={styles.smallBtn}>
                    <Text style={styles.smallBtnText}>{t('action.edit')}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      void updateLoadStatus(load.id, 'cancelled')
                        .then(() => showToast('Load cancelled.', 'success'))
                        .catch((e) => showToast(e.message, 'error'))
                    }
                    style={styles.smallBtn}
                  >
                    <Text style={styles.smallBtnText}>{t('action.cancel')}</Text>
                  </Pressable>
                </>
              ) : null}
              {activeRole === 'farmer' &&
              (load.status === 'open' || load.status === 'cancelled') ? (
                <Pressable
                  onPress={() =>
                    void deleteLoad(load.id)
                      .then(() => showToast('Load deleted.', 'success'))
                      .catch((e) => showToast(e.message, 'error'))
                  }
                  style={[styles.smallBtn, styles.dangerBtn]}
                >
                  <Text style={styles.dangerText}>{t('action.delete')}</Text>
                </Pressable>
              ) : null}
              {load.status === 'in_transit' ? (
                <Pressable
                  onPress={() => router.push('/(tabs)/tracking')}
                  style={styles.smallBtn}
                >
                  <Text style={styles.smallBtnText}>{t('action.track')}</Text>
                </Pressable>
              ) : null}
              {activeRole === 'driver' && load.status === 'open' ? (
                <Pressable
                  onPress={() =>
                    void updateLoadStatus(load.id, 'matched')
                      .then(() => showToast('Load picked up.', 'success'))
                      .catch((e) => showToast(e.message, 'error'))
                  }
                  style={styles.smallBtn}
                >
                  <Text style={styles.smallBtnText}>{t('loads.pickUp')}</Text>
                </Pressable>
              ) : null}
              {activeRole === 'driver' && load.status === 'matched' ? (
                <Pressable
                  onPress={() =>
                    void updateLoadStatus(load.id, 'in_transit')
                      .then(() => showToast('Load in transit.', 'success'))
                      .catch((e) => showToast(e.message, 'error'))
                  }
                  style={styles.smallBtn}
                >
                  <Text style={styles.smallBtnText}>{t('loads.startTransit')}</Text>
                </Pressable>
              ) : null}
              {activeRole === 'driver' && load.status === 'in_transit' ? (
                <Pressable
                  onPress={() =>
                    void updateLoadStatus(load.id, 'delivered')
                      .then(() => showToast('Load delivered.', 'success'))
                      .catch((e) => showToast(e.message, 'error'))
                  }
                  style={styles.smallBtn}
                >
                  <Text style={styles.smallBtnText}>{t('loads.deliver')}</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        ))}

        {activeRole === 'driver' ? (
          <View style={{ marginTop: 18 }}>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 8,
              }}
            >
              <Text style={styles.title}>✨ AI Multi-Stop Pooling</Text>
              <Pressable
                disabled={loadingPooling}
                onPress={async () => {
                  setLoadingPooling(true);
                  try {
                    const plans = await aiPoolingPlan(activeDriver?.id);
                    setPoolingPlans(plans);
                    if (plans.length === 0) {
                      showToast('No open loads available to pool right now.', 'error');
                    }
                  } catch {
                    showToast('Could not generate pooling plan.', 'error');
                  } finally {
                    setLoadingPooling(false);
                  }
                }}
                style={styles.smallBtn}
              >
                <Text style={styles.smallBtnText}>
                  {loadingPooling ? 'Optimizing…' : 'Optimize'}
                </Text>
              </Pressable>
            </View>
            {poolingPlans.map((plan) => (
              <View key={plan.id} style={styles.card}>
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <Text style={styles.cardTitle}>{plan.title}</Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.greenDark }}>
                    {plan.fillPercent}% fill
                  </Text>
                </View>
                <Text style={{ fontSize: 13, color: colors.muted }}>
                  {plan.totalWeightKg} / {plan.capacityKg} kg · Est. ₹
                  {plan.estimatedEarnings.toLocaleString('en-IN')}
                </Text>
                <Text style={{ fontSize: 13, color: colors.ink }}>
                  {plan.cargoLabels.join(' · ')}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <Text style={[styles.title, { marginTop: 18 }]}>
          {activeRole === 'driver'
            ? t('bookings.driverTitle')
            : t('bookings.farmerTitle')}
        </Text>

        {visibleBookings.map((booking) => {
          const journey = data.journeys.find((j) => j.id === booking.journeyId);
          if (!journey) return null;
          return (
            <View key={booking.id} style={{ gap: 6 }}>
              <JourneyCard
                from={journey.route[0]}
                to={journey.route[journey.route.length - 1]}
                time={new Date(journey.departureAt).toLocaleString('en-IN', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
                capacity={`${booking.weightKg} kg`}
                price={`₹${booking.priceEstimate}`}
                status={t(`status.${booking.status}`)}
                actionLabel={t(`status.${booking.status}`)}
                onAction={() =>
                  booking.status === 'in_transit'
                    ? router.push('/(tabs)/tracking')
                    : undefined
                }
              />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '600',
                    color: booking.paymentStatus === 'paid' ? colors.greenDark : '#9a5b13',
                  }}
                >
                  {booking.paymentStatus === 'paid'
                    ? `Paid (${(booking.paymentMethod ?? 'upi').toUpperCase()}) ✓`
                    : 'Payment pending'}
                </Text>
                {booking.deliveryOtp &&
                (booking.status === 'accepted' || booking.status === 'in_transit') ? (
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.ink }}>
                    PIN: {booking.deliveryOtp}
                  </Text>
                ) : null}
                {booking.rating ? (
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.ink }}>
                    {'★'.repeat(booking.rating)} ({booking.rating}/5)
                  </Text>
                ) : null}
              </View>
              <View style={styles.actionRow}>
                {activeRole === 'farmer' &&
                booking.paymentStatus !== 'paid' &&
                (booking.status === 'accepted' ||
                  booking.status === 'in_transit' ||
                  booking.status === 'completed') ? (
                  <Pressable
                    onPress={() => {
                      setPayMethod('upi');
                      setPayingBooking(booking);
                    }}
                    style={styles.smallBtn}
                  >
                    <Text style={styles.smallBtnText}>Pay ₹{booking.priceEstimate}</Text>
                  </Pressable>
                ) : null}
                {activeRole === 'farmer' &&
                booking.status === 'completed' &&
                !booking.rating ? (
                  <Pressable
                    onPress={() => {
                      setRatingStars(5);
                      setRatingReview('');
                      setRatingBooking(booking);
                    }}
                    style={styles.smallBtn}
                  >
                    <Text style={styles.smallBtnText}>Rate trip ★</Text>
                  </Pressable>
                ) : null}
                {booking.status === 'in_transit' ? (
                  <Pressable
                    onPress={() => router.push('/(tabs)/tracking')}
                    style={styles.smallBtn}
                  >
                    <Text style={styles.smallBtnText}>{t('action.trackTrip')}</Text>
                  </Pressable>
                ) : null}
                {activeRole === 'farmer' && booking.status === 'requested' ? (
                  <Pressable
                    onPress={() =>
                      void updateBookingStatus(booking.id, 'cancelled')
                        .then(() => showToast('Booking cancelled.', 'success'))
                        .catch((e) => showToast(e.message, 'error'))
                    }
                    style={styles.smallBtn}
                  >
                    <Text style={styles.smallBtnText}>{t('bookings.cancelRequest')}</Text>
                  </Pressable>
                ) : null}
                {booking.status === 'cancelled' ? (
                  <Pressable
                    onPress={() =>
                      void deleteBooking(booking.id)
                        .then(() => showToast('Booking deleted.', 'success'))
                        .catch((e) => showToast(e.message, 'error'))
                    }
                    style={[styles.smallBtn, styles.dangerBtn]}
                  >
                    <Text style={styles.dangerText}>{t('action.delete')}</Text>
                  </Pressable>
                ) : null}
                {activeRole === 'driver' && booking.status === 'requested' ? (
                  <>
                    <Pressable
                      onPress={() =>
                        void updateBookingStatus(booking.id, 'accepted')
                          .then(() => showToast('Booking accepted.', 'success'))
                          .catch((e) => showToast(e.message, 'error'))
                      }
                      style={styles.smallBtn}
                    >
                      <Text style={styles.smallBtnText}>{t('bookings.accept')}</Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        void updateBookingStatus(booking.id, 'cancelled')
                          .then(() => showToast('Booking declined.', 'success'))
                          .catch((e) => showToast(e.message, 'error'))
                      }
                      style={styles.smallBtn}
                    >
                      <Text style={styles.smallBtnText}>{t('bookings.decline')}</Text>
                    </Pressable>
                  </>
                ) : null}
                {activeRole === 'driver' && booking.status === 'accepted' ? (
                  <Pressable
                    onPress={() =>
                      void updateBookingStatus(booking.id, 'in_transit')
                        .then(() => showToast('Trip in transit.', 'success'))
                        .catch((e) => showToast(e.message, 'error'))
                    }
                    style={styles.smallBtn}
                  >
                    <Text style={styles.smallBtnText}>{t('journeys.startTransit')}</Text>
                  </Pressable>
                ) : null}
                {activeRole === 'driver' && booking.status === 'in_transit' ? (
                  <Pressable
                    onPress={() =>
                      void updateBookingStatus(booking.id, 'completed')
                        .then(() => showToast('Trip completed.', 'success'))
                        .catch((e) => showToast(e.message, 'error'))
                    }
                    style={styles.smallBtn}
                  >
                    <Text style={styles.smallBtnText}>{t('bookings.markCompleted')}</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          );
        })}
      </ScrollView>

      <Modal visible={Boolean(payingBooking)} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              Pay ₹{payingBooking?.priceEstimate ?? 0}
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable
                onPress={() => setPayMethod('upi')}
                style={[
                  styles.smallBtn,
                  payMethod === 'upi' && { backgroundColor: colors.greenDark },
                ]}
              >
                <Text
                  style={[
                    styles.smallBtnText,
                    payMethod === 'upi' && { color: '#fff' },
                  ]}
                >
                  UPI
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setPayMethod('cash')}
                style={[
                  styles.smallBtn,
                  payMethod === 'cash' && { backgroundColor: colors.greenDark },
                ]}
              >
                <Text
                  style={[
                    styles.smallBtnText,
                    payMethod === 'cash' && { color: '#fff' },
                  ]}
                >
                  Cash
                </Text>
              </Pressable>
            </View>
            {payMethod === 'upi' ? (
              <Text style={{ fontSize: 13, color: colors.muted }}>
                UPI ID: fieldfare-pool@upi
              </Text>
            ) : null}
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setPayingBooking(null)}
                style={styles.cancelBtn}
              >
                <Text>{t('action.cancel')}</Text>
              </Pressable>
              <View style={{ flex: 1 }}>
                <FieldfareButton
                  label="Confirm payment"
                  onPress={() => {
                    if (!payingBooking) return;
                    void payBooking(payingBooking.id, payMethod)
                      .then(() => {
                        showToast('Payment recorded.', 'success');
                        setPayingBooking(null);
                      })
                      .catch((e) => showToast(e.message, 'error'));
                  }}
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={Boolean(ratingBooking)} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Rate completed trip</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Pressable
                  key={star}
                  onPress={() => setRatingStars(star)}
                  style={[
                    styles.smallBtn,
                    ratingStars >= star && { backgroundColor: colors.greenDark },
                  ]}
                >
                  <Text
                    style={[
                      styles.smallBtnText,
                      ratingStars >= star && { color: '#fff' },
                    ]}
                  >
                    {star}★
                  </Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              placeholder="Short review (optional)"
              value={ratingReview}
              onChangeText={setRatingReview}
              style={styles.input}
            />
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setRatingBooking(null)}
                style={styles.cancelBtn}
              >
                <Text>{t('action.cancel')}</Text>
              </Pressable>
              <View style={{ flex: 1 }}>
                <FieldfareButton
                  label="Submit rating"
                  onPress={() => {
                    if (!ratingBooking) return;
                    void rateBooking(ratingBooking.id, ratingStars, ratingReview)
                      .then(() => {
                        showToast('Thank you for rating!', 'success');
                        setRatingBooking(null);
                      })
                      .catch((e) => showToast(e.message, 'error'));
                  }}
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showLoadModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {editingLoad ? t('action.edit') : t('loads.postLoad')}
            </Text>
            <TextInput placeholder="Produce (e.g. Tomatoes)" value={cargoLabel} onChangeText={setCargoLabel} style={styles.input} />
            <TextInput placeholder="Pickup area" value={pickup} onChangeText={setPickup} style={styles.input} />
            <TextInput placeholder="Destination" value={dest} onChangeText={setDest} style={styles.input} />
            <TextInput placeholder="Weight (kg)" keyboardType="number-pad" value={weight} onChangeText={setWeight} style={styles.input} />
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <TextInput placeholder="Budget (₹)" keyboardType="number-pad" value={budget} onChangeText={setBudget} style={[styles.input, { flex: 1 }]} />
              <Pressable
                onPress={() => {
                  if (!pickup.trim() || !dest.trim() || !weight.trim()) {
                    showToast('Enter pickup, destination, and weight first.', 'error');
                    return;
                  }
                  void aiSuggestPrice({
                    pickup: pickup.trim(),
                    destination: dest.trim(),
                    cargoCategory: 'vegetables',
                    weightKg: Number(weight),
                  })
                    .then((res) => {
                      setBudget(String(res.recommendedPrice));
                      showToast(`AI suggested ₹${res.recommendedPrice}`, 'success');
                    })
                    .catch((e) => showToast(e.message, 'error'));
                }}
                style={styles.smallBtn}
              >
                <Text style={styles.smallBtnText}>✨ AI</Text>
              </Pressable>
            </View>
            <View style={styles.modalActions}>
              <Pressable onPress={() => setShowLoadModal(false)} style={styles.cancelBtn}>
                <Text>{t('action.cancel')}</Text>
              </Pressable>
              <View style={{ flex: 1 }}>
                <FieldfareButton label={t('action.save')} onPress={() => void saveLoad()} />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 90, gap: 12 },
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  title: { fontSize: 20, fontWeight: '800', color: colors.ink, flexShrink: 1 },
  addBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.green,
  },
  addBtnText: { color: colors.white, fontWeight: '700', fontSize: 12 },
  card: {
    padding: 14,
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 8,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
  statusTag: { fontSize: 11, fontWeight: '700', color: colors.green },
  cardSub: { fontSize: 12, color: colors.muted },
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
  input: {
    height: 42,
    paddingHorizontal: 12,
    backgroundColor: '#fcfcfa',
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 10,
    color: colors.ink,
  },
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
