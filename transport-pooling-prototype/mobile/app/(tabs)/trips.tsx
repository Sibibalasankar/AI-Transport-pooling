import { router } from 'expo-router';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import JourneyCard from '@/src/components/JourneyCard';
import { useFieldfareData } from '@/src/data/FieldfareDataContext';
import { colors } from '@/src/theme';

function titleCase(value: string): string {
  return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function TripsScreen() {
  const { data } = useFieldfareData();
  const records = data.bookings.flatMap((booking) => {
    const journey = data.journeys.find((item) => item.id === booking.journeyId);
    if (!journey) return [];
    const load = data.loadRequests.find((item) => item.id === booking.loadRequestId);
    return [{ booking, journey, load }];
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.eyebrow}>YOUR JOURNEYS</Text>
        <Text style={styles.title}>Trips & bookings</Text>
        <Text style={styles.subtitle}>
          Your saved booking requests and journey updates.
        </Text>

        {records.map(({ booking, journey, load }) => (
          <JourneyCard
            key={booking.id}
            from={journey.route[0]}
            to={journey.route[journey.route.length - 1]}
            time={new Date(journey.departureAt).toLocaleString('en-IN', {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
            capacity={`${booking.weightKg.toLocaleString('en-IN')} kg${load ? ` · ${load.cargoLabel}` : ''}`}
            price={`₹${booking.priceEstimate.toLocaleString('en-IN')} estimate`}
            status={titleCase(booking.status)}
            actionLabel={booking.status === 'in_transit' ? 'View updates' : 'Trip details'}
            onAction={() =>
              booking.status === 'in_transit'
                ? router.push('/(tabs)/tracking')
                : Alert.alert(
                    `Booking ${titleCase(booking.status)}`,
                    'This booking request is saved in Fieldfare.',
                  )
            }
          />
        ))}
        {records.length === 0 ? (
          <Text style={styles.emptyState}>You don’t have any booking requests yet.</Text>
        ) : null}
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
    marginBottom: 25,
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  emptyState: {
    padding: 18,
    color: colors.muted,
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderRadius: 13,
    borderWidth: 1,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
});
