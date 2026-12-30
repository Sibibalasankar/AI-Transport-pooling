import { useEffect, useRef } from 'react';
import {
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors } from '@/src/theme';

const stops = [
  { place: 'Madurai', note: 'Pickup complete', state: 'complete' },
  { place: 'Dindigul', note: 'Passed', state: 'complete' },
  { place: 'Tiruchirappalli', note: 'Passed', state: 'complete' },
  { place: 'Near Villupuram', note: 'Current sample location', state: 'current' },
  { place: 'Chennai', note: 'Estimated arrival · 1 hr 45 min', state: 'upcoming' },
] as const;

export default function TrackingScreen() {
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

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.eyebrow}>TRIP UPDATES</Text>
        <Text style={styles.title}>Live tracking</Text>
        <Text style={styles.subtitle}>
          Follow the sample journey from Madurai to Chennai.
        </Text>

        <View
          accessibilityLabel="Schematic route from Madurai to Chennai, currently near Villupuram"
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
            <Text style={styles.mapStopText}>Madurai</Text>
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
            <Text style={styles.currentLabel}>Near Villupuram</Text>
          </View>
          <View style={[styles.mapStop, styles.destinationStop]}>
            <View style={[styles.mapStopDot, styles.destinationDot]} />
            <Text style={styles.mapStopText}>Chennai</Text>
          </View>
          <Text style={styles.mapCaption}>Illustrative route · not to scale</Text>
        </View>

        <View style={styles.statusCard}>
          <View style={styles.statusHeader}>
            <View style={styles.transitPill}>
              <View style={styles.transitDot} />
              <Text style={styles.transitText}>IN TRANSIT</Text>
            </View>
            <Text style={styles.progressLabel}>76% complete</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={styles.progressFill} />
          </View>
          <View style={styles.etaRow}>
            <View>
              <Text style={styles.detailLabel}>CURRENT AREA</Text>
              <Text style={styles.detailValue}>Near Villupuram</Text>
            </View>
            <View style={styles.etaBlock}>
              <Text style={styles.detailLabel}>ESTIMATED ARRIVAL</Text>
              <Text style={styles.etaValue}>About 1 hr 45 min</Text>
            </View>
          </View>
        </View>

        <View style={styles.tripCard}>
          <View style={styles.tripHeading}>
            <View>
              <Text style={styles.tripEyebrow}>YOUR CARGO</Text>
              <Text style={styles.tripTitle}>Bananas · 250 kg</Text>
            </View>
            <Text style={styles.tripPrice}>₹1,450</Text>
          </View>
          <View style={styles.tripDivider} />
          <Text style={styles.driverLabel}>PROVIDER</Text>
          <Text style={styles.driverValue}>A. Prakash · Refrigerated van</Text>
        </View>

        <Text style={styles.timelineTitle}>Journey stops</Text>
        <View style={styles.timeline}>
          {stops.map((stop, index) => {
            const isCurrent = stop.state === 'current';
            const isComplete = stop.state === 'complete';
            return (
              <View key={stop.place} style={styles.timelineRow}>
                <View style={styles.timelineRail}>
                  <View
                    style={[
                      styles.timelineDot,
                      isComplete && styles.timelineDotComplete,
                      isCurrent && styles.timelineDotCurrent,
                    ]}
                  />
                  {index < stops.length - 1 ? (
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
                    {stop.place}
                  </Text>
                  <Text style={styles.stopNote}>{stop.note}</Text>
                </View>
              </View>
            );
          })}
        </View>
        <Text style={styles.disclaimer}>
          Tracking is illustrative sample data, not live GPS. No provider is
          contacted by this prototype.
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
