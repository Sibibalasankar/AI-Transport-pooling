import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import FieldfareBrand from '@/src/components/FieldfareBrand';
import FieldfareButton from '@/src/components/FieldfareButton';
import JourneyCard from '@/src/components/JourneyCard';
import { useFieldfareData } from '@/src/data/FieldfareDataContext';
import { colors } from '@/src/theme';

export default function HomeScreen() {
  const { data } = useFieldfareData();
  const weeklyLoads = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() + index);
    const dateKey = date.toDateString();
    return {
      day: date.toLocaleDateString('en-IN', { weekday: 'narrow' }),
      kg: data.loadRequests
        .filter((load) => new Date(load.requestedDate).toDateString() === dateKey)
        .reduce((total, load) => total + load.weightKg, 0),
    };
  });
  const maxDailyLoad = Math.max(1, ...weeklyLoads.map((item) => item.kg));
  const highestDailyLoad = Math.max(0, ...weeklyLoads.map((item) => item.kg));
  const availableJourneys = data.journeys.filter(
    (journey) => journey.status === 'open',
  );
  const acceptedBookings = data.bookings.filter(
    (booking) => booking.status === 'accepted',
  ).length;
  const transitBookings = data.bookings.filter(
    (booking) => booking.status === 'in_transit',
  ).length;
  const requestedBookings = data.bookings.filter(
    (booking) => booking.status === 'requested',
  ).length;
  const totalBookings = data.bookings.length;
  const bookingPercent = (count: number) =>
    totalBookings ? `${(count / totalBookings) * 100}%` : '0%';
  const suggestedJourney = availableJourneys[0];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <FieldfareBrand />
          <Pressable
            accessibilityLabel="Open profile"
            accessibilityRole="button"
            onPress={() => router.push('/(tabs)/profile')}
            style={styles.avatar}
          >
            <Text style={styles.avatarText}>HS</Text>
          </Pressable>
        </View>

        <Text style={styles.greeting}>
          Good morning, {data.currentFarmer.name.split(' ')[0]}
        </Text>
        <Text style={styles.subtitle}>Where should your harvest go today?</Text>

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Quick stats</Text>
          <Text style={styles.sampleLabel}>SAVED DATA</Text>
        </View>
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{data.loadRequests.length.toString().padStart(2, '0')}</Text>
            <Text style={styles.statLabel}>Loads</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{data.bookings.length.toString().padStart(2, '0')}</Text>
            <Text style={styles.statLabel}>Bookings</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{availableJourneys.length.toString().padStart(2, '0')}</Text>
            <Text style={styles.statLabel}>Open rides</Text>
          </View>
        </View>

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Upcoming load volume</Text>
          <Text style={styles.sampleLabel}>KG · NEXT 7 DAYS</Text>
        </View>
        <View style={styles.chartCard}>
          <View style={styles.chartMetricRow}>
            <Text style={styles.chartMetric}>{highestDailyLoad} kg</Text>
            <Text style={styles.chartCaption}>Highest day</Text>
          </View>
          <View style={styles.barChart}>
            {weeklyLoads.map((item, index) => (
              <View key={`${item.day}-${index}`} style={styles.barColumn}>
                <Text style={styles.barValue}>{item.kg}</Text>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      { height: `${(item.kg / maxDailyLoad) * 100}%` },
                    ]}
                  />
                </View>
                <Text style={styles.barDay}>{item.day}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Booking status</Text>
          <Text style={styles.sampleLabel}>{totalBookings} TOTAL</Text>
        </View>
        <View style={styles.chartCard}>
          <View style={styles.stackedBar}>
            <View
              style={[
                styles.acceptedSegment,
                { width: bookingPercent(acceptedBookings) },
              ]}
            />
            <View
              style={[
                styles.transitSegment,
                { width: bookingPercent(transitBookings) },
              ]}
            />
            <View
              style={[
                styles.requestedSegment,
                { width: bookingPercent(requestedBookings) },
              ]}
            />
          </View>
          <View style={styles.statusLegend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, styles.acceptedDot]} />
              <Text style={styles.legendText}>Accepted · {acceptedBookings}</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, styles.transitDot]} />
              <Text style={styles.legendText}>In transit · {transitBookings}</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, styles.requestedDot]} />
              <Text style={styles.legendText}>Requested · {requestedBookings}</Text>
            </View>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/(tabs)/find')}
          style={({ pressed }) => [styles.searchCard, pressed && styles.pressed]}
        >
          <LinearGradient
            colors={[colors.greenLight, colors.greenDark]}
            end={{ x: 1, y: 1 }}
            start={{ x: 0, y: 0 }}
            style={styles.searchCardFill}
          >
            <View style={styles.searchIcon}>
              <Text style={styles.searchIconText}>⌕</Text>
            </View>
            <View style={styles.searchText}>
              <Text style={styles.searchTitle}>Find shared transport</Text>
              <Text style={styles.searchSubtitle}>Explore nearby journeys</Text>
            </View>
            <Text style={styles.arrow}>→</Text>
          </LinearGradient>
        </Pressable>

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Suggested journey</Text>
          <FieldfareButton
            label="See all"
            onPress={() => router.push('/(tabs)/find')}
            variant="secondary"
          />
        </View>
        {suggestedJourney ? (
          <JourneyCard
            from={suggestedJourney.route[0]}
            to={suggestedJourney.route[suggestedJourney.route.length - 1]}
            time={new Date(suggestedJourney.departureAt).toLocaleString('en-IN', {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
            capacity={`${suggestedJourney.remainingCapacityKg.toLocaleString('en-IN')} kg available`}
            price={`₹${suggestedJourney.priceEstimate.toLocaleString('en-IN')} estimate`}
            actionLabel="View"
            onAction={() => router.push('/(tabs)/find')}
          />
        ) : (
          <Text style={styles.disclaimer}>No open journeys are currently listed.</Text>
        )}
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
    paddingBottom: 34,
  },
  header: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 25,
  },
  avatar: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.pale,
    borderRadius: 20,
  },
  avatarText: {
    color: colors.green,
    fontSize: 13,
    fontWeight: '800',
  },
  greeting: {
    color: colors.ink,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  subtitle: {
    marginTop: 7,
    marginBottom: 8,
    color: colors.muted,
    fontSize: 14,
  },
  searchCard: {
    minHeight: 78,
    marginTop: 18,
    overflow: 'hidden',
    borderRadius: 16,
  },
  searchCardFill: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
  },
  pressed: {
    opacity: 0.86,
  },
  searchIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 13,
  },
  searchIconText: {
    color: colors.white,
    fontSize: 31,
    lineHeight: 34,
  },
  searchText: {
    flex: 1,
    marginLeft: 12,
  },
  searchTitle: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  searchSubtitle: {
    marginTop: 4,
    color: '#dcebdd',
    fontSize: 12,
  },
  arrow: {
    paddingHorizontal: 5,
    color: colors.white,
    fontSize: 22,
  },
  sectionHeading: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 25,
    marginBottom: 12,
  },
  sectionTitle: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: '700',
  },
  sampleLabel: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 18,
  },
  statCard: {
    flex: 1,
    minHeight: 83,
    justifyContent: 'center',
    paddingHorizontal: 11,
    paddingVertical: 12,
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderRadius: 15,
    borderWidth: 1,
  },
  statValue: {
    color: colors.green,
    fontSize: 23,
    fontWeight: '800',
  },
  statLabel: {
    marginTop: 3,
    color: colors.muted,
    fontSize: 10,
  },
  chartCard: {
    padding: 15,
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderRadius: 15,
    borderWidth: 1,
  },
  chartMetricRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  chartMetric: {
    color: colors.ink,
    fontSize: 19,
    fontWeight: '800',
  },
  chartCaption: {
    color: colors.muted,
    fontSize: 10,
  },
  barChart: {
    height: 118,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 7,
    marginTop: 10,
  },
  barColumn: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 5,
  },
  barValue: {
    color: colors.muted,
    fontSize: 9,
  },
  barTrack: {
    width: '100%',
    height: 78,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    backgroundColor: colors.pale,
    borderRadius: 6,
  },
  barFill: {
    width: '100%',
    backgroundColor: colors.green,
    borderRadius: 6,
  },
  barDay: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
  },
  stackedBar: {
    height: 12,
    flexDirection: 'row',
    overflow: 'hidden',
    backgroundColor: colors.pale,
    borderRadius: 7,
  },
  acceptedSegment: {
    backgroundColor: colors.green,
  },
  transitSegment: {
    backgroundColor: '#d29440',
  },
  requestedSegment: {
    height: '100%',
    backgroundColor: '#c9d2c8',
  },
  statusLegend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 13,
    marginTop: 13,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  acceptedDot: {
    backgroundColor: colors.green,
  },
  transitDot: {
    backgroundColor: '#d29440',
  },
  requestedDot: {
    backgroundColor: '#c9d2c8',
  },
  legendText: {
    color: colors.muted,
    fontSize: 10,
  },
  disclaimer: {
    marginTop: 15,
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
  },
});
