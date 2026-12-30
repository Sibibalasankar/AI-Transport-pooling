import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useFieldfareData } from '@/src/data/FieldfareDataContext';
import { useMobileLanguage } from '@/src/i18n/LanguageContext';
import { colors } from '@/src/theme';

export default function TrackingScreen() {
  const {
    data,
    activeRole,
    updateTracking,
    updateBookingStatus,
    updateLoadStatus,
    aiDelayAlerts,
    showToast,
  } = useFieldfareData();
  const { t } = useMobileLanguage();
  const [delayRisk, setDelayRisk] = useState<{
    riskLevel: 'low' | 'medium' | 'high';
    reason: string;
  } | null>(null);

  const inTransitBookings = data.bookings.filter((item) => item.status === 'in_transit');
  const linkedLoadIds = new Set(
    inTransitBookings.map((b) => b.loadRequestId).filter((id): id is string => Boolean(id)),
  );
  const inTransitLoads = data.loadRequests.filter(
    (l) => l.status === 'in_transit' && !linkedLoadIds.has(l.id),
  );

  const booking = inTransitBookings[0];
  const load = booking
    ? data.loadRequests.find((item) => item.id === booking.loadRequestId)
    : inTransitLoads[0];
  const journey = booking
    ? data.journeys.find((item) => item.id === booking.journeyId)
    : undefined;
  const targetId = booking?.id ?? load?.id;

  useEffect(() => {
    if (!targetId) return;
    let active = true;
    void aiDelayAlerts()
      .then((alerts) => {
        if (!active) return;
        const found = alerts.find((a) => a.bookingId === targetId);
        if (found) setDelayRisk({ riskLevel: found.riskLevel, reason: found.reason });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [targetId]);
  const storedUpdate = data.trackingUpdates.find(
    (item) => item.bookingId === targetId,
  );
  const fallbackLabels = journey?.route ?? (load ? [load.pickup, load.destination] : []);
  const update =
    storedUpdate ??
    (fallbackLabels.length >= 2 && targetId
      ? {
          bookingId: targetId,
          routeLabels: fallbackLabels,
          routeCoordinates: [],
          currentLocation: { latitude: 11.0, longitude: 78.8 },
          currentArea: `Near ${fallbackLabels[0]}`,
          eta: 'In transit',
          progressPercent: 25,
          lastUpdatedAt: new Date().toISOString(),
        }
      : undefined);
  const driver = data.users.find((item) => item.id === journey?.driverId);
  const vehicle = data.vehicles.find((item) => item.id === journey?.vehicleId);
  const currentStopIndex = update
    ? Math.min(
        update.routeLabels.length - 1,
        Math.floor((update.progressPercent / 100) * update.routeLabels.length),
      )
    : -1;
  const firstWave = useRef(new Animated.Value(0)).current;
  const secondWave = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const firstAnimation = Animated.loop(
      Animated.timing(firstWave, {
        toValue: 1,
        duration: 1700,
        useNativeDriver: true,
      }),
    );
    const secondAnimation = Animated.loop(
      Animated.sequence([
        Animated.delay(850),
        Animated.timing(secondWave, {
          toValue: 1,
          duration: 1700,
          useNativeDriver: true,
        }),
      ]),
    );

    firstAnimation.start();
    secondAnimation.start();
    return () => {
      firstAnimation.stop();
      secondAnimation.stop();
    };
  }, [firstWave, secondWave]);

  const firstWaveStyle = {
    opacity: firstWave.interpolate({
      inputRange: [0, 1],
      outputRange: [0.55, 0],
    }),
    transform: [
      {
        scale: firstWave.interpolate({
          inputRange: [0, 1],
          outputRange: [0.8, 2.5],
        }),
      },
    ],
  };
  const secondWaveStyle = {
    opacity: secondWave.interpolate({
      inputRange: [0, 1],
      outputRange: [0.5, 0],
    }),
    transform: [
      {
        scale: secondWave.interpolate({
          inputRange: [0, 1],
          outputRange: [0.8, 2.5],
        }),
      },
    ],
  };
  const vehiclePulseStyle = {
    opacity: firstWave.interpolate({
      inputRange: [0, 0.5, 1],
      outputRange: [1, 0.78, 1],
    }),
    transform: [
      {
        scale: firstWave.interpolate({
          inputRange: [0, 0.5, 1],
          outputRange: [1, 1.08, 1],
        }),
      },
    ],
  };

  if (!update || (!booking && !load)) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.eyebrow}>{t('nav.tracking')}</Text>
          <Text style={styles.title}>{t('tracking.noneTitle')}</Text>
          <Text style={styles.subtitle}>
            {t('tracking.noneCopy')}
          </Text>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const routeStart = update.routeLabels[0] ?? '';
  const routeEnd = update.routeLabels[update.routeLabels.length - 1] ?? '';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.eyebrow}>{t('nav.tracking')}</Text>
        <Text style={styles.title}>{t('tracking.title')}</Text>
        <Text style={styles.subtitle}>
          {routeStart} → {routeEnd}
        </Text>
        {delayRisk ? (
          <View
            style={{
              alignSelf: 'flex-start',
              marginTop: 6,
              marginBottom: 8,
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 999,
              backgroundColor:
                delayRisk.riskLevel === 'high'
                  ? '#fde8e4'
                  : delayRisk.riskLevel === 'medium'
                    ? '#fef3c7'
                    : '#e7f2e6',
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: '700',
                color:
                  delayRisk.riskLevel === 'high'
                    ? '#9e2f1b'
                    : delayRisk.riskLevel === 'medium'
                      ? '#92400e'
                      : colors.greenDark,
              }}
            >
              ✨ ETA Risk: {delayRisk.riskLevel} · {delayRisk.reason}
            </Text>
          </View>
        ) : null}

        <View
          accessibilityLabel={`Schematic route from ${routeStart} to ${routeEnd}, currently ${update.currentArea}`}
          style={styles.map}
        >
          <View style={[styles.fieldPatch, styles.fieldPatchOne]} />
          <View style={[styles.fieldPatch, styles.fieldPatchTwo]} />
          <View style={[styles.fieldPatch, styles.fieldPatchThree]} />
          <View style={styles.localRoadOne} />
          <View style={styles.localRoadTwo} />
          <View style={styles.routeLine} />
          <View style={styles.mapBadge}>
            <View style={styles.badgeDot} />
            <Text style={styles.mapBadgeText}>SAMPLE ROUTE</Text>
          </View>

          <View style={[styles.mapStop, styles.pickupStop]}>
            <View style={styles.mapStopDot} />
            <Text style={styles.mapStopText}>{routeStart}</Text>
          </View>
          <View style={[styles.mapStop, styles.currentStop]}>
            <View style={styles.currentMarkerWrap}>
              <Animated.View
                pointerEvents="none"
                style={[styles.locationWave, firstWaveStyle]}
              />
              <Animated.View
                pointerEvents="none"
                style={[styles.locationWave, secondWaveStyle]}
              />
              <Animated.View style={[styles.vehicleMarker, vehiclePulseStyle]}>
                <Text style={styles.vehicleMarkerText}>▰</Text>
              </Animated.View>
            </View>
            <Text style={styles.currentLabel}>{update.currentArea}</Text>
          </View>
          <View style={[styles.mapStop, styles.destinationStop]}>
            <View style={[styles.mapStopDot, styles.destinationDot]} />
            <Text style={styles.mapStopText}>{routeEnd}</Text>
          </View>
          <Text style={styles.mapCaption}>Illustrative route · not to scale</Text>
        </View>

        <View style={styles.statusCard}>
          <View style={styles.statusHeader}>
            <View style={styles.transitPill}>
              <View style={styles.transitDot} />
              <Text style={styles.transitText}>IN TRANSIT</Text>
            </View>
            <Text style={styles.progressLabel}>{update.progressPercent}% complete</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${update.progressPercent}%` }]} />
          </View>
          <View style={styles.etaRow}>
            <View>
              <Text style={styles.detailLabel}>CURRENT AREA</Text>
              <Text style={styles.detailValue}>{update.currentArea}</Text>
            </View>
            <View style={styles.etaBlock}>
              <Text style={styles.detailLabel}>ESTIMATED ARRIVAL</Text>
              <Text style={styles.etaValue}>{update.eta}</Text>
            </View>
          </View>
        </View>

        <View style={styles.tripCard}>
          <View style={styles.tripHeading}>
            <View>
              <Text style={styles.tripEyebrow}>YOUR CARGO</Text>
              <Text style={styles.tripTitle}>
                {load?.cargoLabel ?? 'Produce'} · {(booking?.weightKg ?? load?.weightKg ?? 0).toLocaleString('en-IN')} kg
              </Text>
            </View>
            <Text style={styles.tripPrice}>
              ₹{(booking?.priceEstimate ?? load?.budget ?? 0).toLocaleString('en-IN')}
            </Text>
          </View>
          <View style={styles.tripDivider} />
          <Text style={styles.driverLabel}>PROVIDER</Text>
          <Text style={styles.driverValue}>
            {driver?.name ?? 'Provider'} · {vehicle?.vehicleType ?? 'Vehicle details pending'}
          </Text>
          {activeRole === 'driver' && storedUpdate && update.progressPercent < 100 ? (
            <Pressable
              onPress={() =>
                void updateTracking(update.bookingId, {
                  progressPercent: Math.min(100, update.progressPercent + 25),
                })
                  .then(() => showToast('Tracking progress updated.', 'success'))
                  .catch((e) =>
                    showToast(
                      e instanceof Error ? e.message : 'Update failed.',
                      'error',
                    ),
                  )
              }
              style={{ marginTop: 10, padding: 10, borderRadius: 10, backgroundColor: colors.pale, alignItems: 'center' }}
            >
              <Text style={{ color: colors.green, fontWeight: '700' }}>
                {t('tracking.advance')}
              </Text>
            </Pressable>
          ) : null}
          {activeRole === 'driver' && update.progressPercent >= 100 ? (
            <Pressable
              onPress={() => {
                const promise = booking
                  ? updateBookingStatus(booking.id, 'completed')
                  : load
                    ? updateLoadStatus(load.id, 'delivered')
                    : Promise.resolve();
                void promise
                  .then(() => showToast('Delivery completed.', 'success'))
                  .catch((e) =>
                    showToast(
                      e instanceof Error ? e.message : 'Update failed.',
                      'error',
                    ),
                  );
              }}
              style={{ marginTop: 10, padding: 10, borderRadius: 10, backgroundColor: colors.green, alignItems: 'center' }}
            >
              <Text style={{ color: colors.white, fontWeight: '700' }}>
                {t('bookings.markCompleted')}
              </Text>
            </Pressable>
          ) : null}
        </View>

        <Text style={styles.timelineTitle}>Journey stops</Text>
        <View style={styles.timeline}>
          {update.routeLabels.map((place, index) => {
            const isCurrent = index === currentStopIndex;
            const isComplete = index < currentStopIndex;
            return (
              <View key={`${place}-${index}`} style={styles.timelineRow}>
                <View style={styles.timelineRail}>
                  <View
                    style={[
                      styles.timelineDot,
                      isComplete && styles.timelineDotComplete,
                      isCurrent && styles.timelineDotCurrent,
                    ]}
                  />
                  {index < update.routeLabels.length - 1 ? (
                    <View
                      style={[
                        styles.timelineLine,
                        isComplete && styles.timelineLineComplete,
                      ]}
                    />
                  ) : null}
                </View>
                <View style={styles.timelineCopy}>
                  <Text style={[styles.stopName, isCurrent && styles.currentStopName]}>
                    {isCurrent ? update.currentArea : place}
                  </Text>
                  <Text style={styles.stopNote}>
                    {isCurrent
                      ? 'Current reported location'
                      : isComplete
                        ? 'Passed'
                        : index === update.routeLabels.length - 1
                          ? `Estimated arrival · ${update.eta}`
                          : 'Upcoming stop'}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
        <Text style={styles.disclaimer}>
          Saved tracking details are illustrative only; they are not updated by live GPS.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 32,
  },
  eyebrow: {
    color: colors.green,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  title: {
    marginTop: 7,
    color: colors.ink,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  subtitle: {
    marginTop: 7,
    marginBottom: 18,
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  map: {
    height: 265,
    overflow: 'hidden',
    backgroundColor: '#eaf0e4',
    borderColor: '#dce6d8',
    borderRadius: 19,
    borderWidth: 1,
  },
  fieldPatch: {
    position: 'absolute',
    backgroundColor: '#dce9d5',
    borderRadius: 30,
    opacity: 0.72,
  },
  fieldPatchOne: {
    top: 38,
    left: -20,
    width: 138,
    height: 70,
    transform: [{ rotate: '-22deg' }],
  },
  fieldPatchTwo: {
    right: -24,
    bottom: 34,
    width: 158,
    height: 86,
    transform: [{ rotate: '18deg' }],
  },
  fieldPatchThree: {
    top: 98,
    left: '42%',
    width: 100,
    height: 50,
    transform: [{ rotate: '26deg' }],
  },
  localRoadOne: {
    position: 'absolute',
    top: 138,
    left: -22,
    width: '115%',
    height: 17,
    backgroundColor: '#f8f8f1',
    borderColor: '#d7dfd1',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    transform: [{ rotate: '-23deg' }],
  },
  localRoadTwo: {
    position: 'absolute',
    top: 97,
    left: '28%',
    width: '87%',
    height: 13,
    backgroundColor: '#f8f8f1',
    borderColor: '#d7dfd1',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    transform: [{ rotate: '34deg' }],
  },
  routeLine: {
    position: 'absolute',
    top: 134,
    left: '15%',
    width: '70%',
    height: 4,
    backgroundColor: colors.green,
    borderRadius: 3,
    transform: [{ rotate: '-24deg' }],
  },
  mapBadge: {
    position: 'absolute',
    top: 13,
    right: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: colors.white,
    borderRadius: 20,
  },
  badgeDot: {
    width: 7,
    height: 7,
    backgroundColor: '#d29440',
    borderRadius: 4,
  },
  mapBadgeText: {
    color: colors.ink,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  mapStop: {
    position: 'absolute',
    alignItems: 'center',
    gap: 5,
  },
  pickupStop: {
    left: '9%',
    bottom: 37,
  },
  currentStop: {
    top: 82,
    left: '54%',
  },
  currentMarkerWrap: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  destinationStop: {
    top: 47,
    right: '8%',
  },
  mapStopDot: {
    width: 16,
    height: 16,
    backgroundColor: colors.green,
    borderColor: colors.white,
    borderRadius: 9,
    borderWidth: 3,
  },
  destinationDot: {
    backgroundColor: '#d29440',
  },
  mapStopText: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    color: colors.ink,
    backgroundColor: colors.white,
    borderRadius: 8,
    fontSize: 10,
    fontWeight: '700',
  },
  vehicleMarker: {
    zIndex: 1,
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.green,
    borderColor: colors.white,
    borderRadius: 17,
    borderWidth: 3,
    elevation: 3,
  },
  locationWave: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 34,
    height: 34,
    backgroundColor: 'rgba(47, 112, 75, 0.18)',
    borderColor: colors.greenLight,
    borderRadius: 17,
    borderWidth: 1,
  },
  vehicleMarkerText: {
    color: colors.white,
    fontSize: 13,
  },
  currentLabel: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    color: colors.greenDark,
    backgroundColor: colors.white,
    borderRadius: 8,
    fontSize: 10,
    fontWeight: '800',
  },
  mapCaption: {
    position: 'absolute',
    bottom: 10,
    right: 12,
    color: '#728075',
    fontSize: 9,
  },
  statusCard: {
    marginTop: 14,
    padding: 17,
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderRadius: 16,
    borderWidth: 1,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  transitPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 6,
    backgroundColor: colors.pale,
    borderRadius: 20,
  },
  transitDot: {
    width: 7,
    height: 7,
    backgroundColor: colors.green,
    borderRadius: 4,
  },
  transitText: {
    color: colors.green,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  progressLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
  },
  progressTrack: {
    height: 7,
    marginTop: 14,
    overflow: 'hidden',
    backgroundColor: '#edf0ea',
    borderRadius: 5,
  },
  progressFill: {
    width: '76%',
    height: '100%',
    backgroundColor: colors.green,
    borderRadius: 5,
  },
  etaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 16,
  },
  etaBlock: {
    alignItems: 'flex-end',
  },
  detailLabel: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  detailValue: {
    marginTop: 5,
    color: colors.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  etaValue: {
    marginTop: 5,
    color: colors.green,
    fontSize: 13,
    fontWeight: '800',
  },
  tripCard: {
    marginTop: 12,
    padding: 16,
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderRadius: 16,
    borderWidth: 1,
  },
  tripHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tripEyebrow: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  tripTitle: {
    marginTop: 5,
    color: colors.ink,
    fontSize: 15,
    fontWeight: '700',
  },
  tripPrice: {
    color: colors.green,
    fontSize: 14,
    fontWeight: '800',
  },
  tripDivider: {
    height: 1,
    marginVertical: 13,
    backgroundColor: colors.line,
  },
  driverLabel: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  driverValue: {
    marginTop: 5,
    color: colors.ink,
    fontSize: 13,
    fontWeight: '600',
  },
  timelineTitle: {
    marginTop: 24,
    marginBottom: 15,
    color: colors.ink,
    fontSize: 17,
    fontWeight: '800',
  },
  timeline: {
    padding: 16,
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderRadius: 16,
    borderWidth: 1,
  },
  timelineRow: {
    minHeight: 55,
    flexDirection: 'row',
    gap: 13,
  },
  timelineRail: {
    width: 16,
    alignItems: 'center',
  },
  timelineDot: {
    zIndex: 1,
    width: 13,
    height: 13,
    marginTop: 2,
    backgroundColor: colors.white,
    borderColor: '#cdd5cc',
    borderRadius: 7,
    borderWidth: 2,
  },
  timelineDotComplete: {
    backgroundColor: colors.green,
    borderColor: colors.green,
  },
  timelineDotCurrent: {
    backgroundColor: colors.white,
    borderColor: colors.green,
    borderWidth: 4,
  },
  timelineLine: {
    position: 'absolute',
    top: 14,
    bottom: -1,
    width: 2,
    backgroundColor: '#dfe5dc',
  },
  timelineLineComplete: {
    backgroundColor: colors.green,
  },
  timelineCopy: {
    flex: 1,
    paddingBottom: 11,
  },
  stopName: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  currentStopName: {
    color: colors.green,
  },
  stopNote: {
    marginTop: 3,
    color: colors.muted,
    fontSize: 11,
  },
  disclaimer: {
    marginTop: 16,
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
  },
});
