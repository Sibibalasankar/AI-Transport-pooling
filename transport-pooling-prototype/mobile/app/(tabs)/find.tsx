import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import FieldfareButton from '@/src/components/FieldfareButton';
import JourneyCard from '@/src/components/JourneyCard';
import { useFieldfareData } from '@/src/data/FieldfareDataContext';
import { colors } from '@/src/theme';

export default function FindScreen() {
  const { data, createBooking } = useFieldfareData();
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const [requestingId, setRequestingId] = useState('');

  const visibleJourneys = data.journeys.filter((journey) => {
    if (journey.status !== 'open') return false;
    const pickup = origin.trim().toLowerCase();
    const dropoff = destination.trim().toLowerCase();
    const pickupIndex = pickup
      ? journey.route.findIndex((stop) => stop.toLowerCase().includes(pickup))
      : -1;
    const dropoffIndex = dropoff
      ? journey.route.findIndex(
          (stop, index) =>
            index > pickupIndex && stop.toLowerCase().includes(dropoff),
        )
      : -1;
    return (
      (!pickup || pickupIndex >= 0) &&
      (!dropoff || dropoffIndex >= 0)
    );
  });

  async function requestSpace(journeyId: string) {
    setRequestingId(journeyId);
    try {
      await createBooking(journeyId);
      Alert.alert('Request sent', 'Your booking request is saved and awaiting provider acceptance.');
    } catch (error) {
      Alert.alert(
        'Could not request space',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      setRequestingId('');
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.eyebrow}>SHARE A RIDE</Text>
        <Text style={styles.title}>Find transport</Text>
        <Text style={styles.subtitle}>
          Look for space on a journey heading your way.
        </Text>

        <View style={styles.searchPanel}>
          <Text style={styles.label}>Pickup</Text>
          <TextInput
            accessibilityLabel="Pickup location"
            onChangeText={setOrigin}
            placeholder="Any pickup"
            placeholderTextColor={colors.muted}
            style={styles.input}
            value={origin}
          />
          <Text style={styles.label}>Destination</Text>
          <TextInput
            accessibilityLabel="Destination"
            onChangeText={setDestination}
            placeholder="Any destination"
            placeholderTextColor={colors.muted}
            style={styles.input}
            value={destination}
          />
          <FieldfareButton
            label="Search journeys"
            onPress={() => setHasSearched(true)}
          />
        </View>

        <View style={styles.resultsHeading}>
          <Text style={styles.sectionTitle}>Available journeys</Text>
          <Text style={styles.resultsCount}>
            {visibleJourneys.length} {visibleJourneys.length === 1 ? 'option' : 'options'}
          </Text>
        </View>
        {visibleJourneys.map((journey) => {
          const vehicle = data.vehicles.find((item) => item.id === journey.vehicleId);
          return (
            <JourneyCard
              key={journey.id}
              from={journey.route[0]}
              to={journey.route[journey.route.length - 1]}
              time={new Date(journey.departureAt).toLocaleString('en-IN', {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
              capacity={`${journey.remainingCapacityKg.toLocaleString('en-IN')} kg available${vehicle ? ` · ${vehicle.vehicleType}` : ''}`}
              price={`₹${journey.priceEstimate.toLocaleString('en-IN')} estimate`}
              actionLabel={requestingId === journey.id ? 'Saving…' : 'Request space'}
              onAction={() => void requestSpace(journey.id)}
            />
          );
        })}
        {visibleJourneys.length === 0 ? (
          <Text style={styles.emptyState}>
            {hasSearched
              ? 'No journeys match those locations. Try another route.'
              : 'No open journeys are currently listed.'}
          </Text>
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
    marginBottom: 20,
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  searchPanel: {
    gap: 9,
    padding: 16,
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderRadius: 16,
    borderWidth: 1,
  },
  label: {
    marginTop: 3,
    color: colors.ink,
    fontSize: 12,
    fontWeight: '700',
  },
  input: {
    height: 44,
    paddingHorizontal: 12,
    color: colors.ink,
    backgroundColor: '#fcfcfa',
    borderColor: colors.line,
    borderRadius: 9,
    borderWidth: 1,
    fontSize: 14,
  },
  resultsHeading: {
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
  resultsCount: {
    color: colors.muted,
    fontSize: 12,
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
