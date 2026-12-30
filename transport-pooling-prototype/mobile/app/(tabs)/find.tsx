import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import FieldfareButton from '@/src/components/FieldfareButton';
import JourneyCard from '@/src/components/JourneyCard';
import { colors } from '@/src/theme';

const journeys = [
  {
    from: 'Thanjavur',
    to: 'Chennai',
    time: 'Tomorrow · 6:30 AM',
    capacity: '450 kg available',
    price: '₹1,200 estimate',
  },
  {
    from: 'Kumbakonam',
    to: 'Tiruchirappalli',
    time: 'Tomorrow · 8:00 AM',
    capacity: '700 kg available',
    price: '₹800 estimate',
  },
  {
    from: 'Madurai',
    to: 'Chennai',
    time: 'In 2 days · 5:00 AM',
    capacity: '300 kg available',
    price: '₹1,450 estimate',
  },
];

export default function FindScreen() {
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [hasSearched, setHasSearched] = useState(false);

  const visibleJourneys = journeys.filter((journey) => {
    if (!hasSearched) return true;
    const matchesOrigin =
      !origin.trim() ||
      journey.from.toLowerCase().includes(origin.trim().toLowerCase());
    const matchesDestination =
      !destination.trim() ||
      journey.to.toLowerCase().includes(destination.trim().toLowerCase());
    return matchesOrigin && matchesDestination;
  });

  function requestSpace(route: string) {
    Alert.alert(
      'Sample request',
      `Your request for ${route} is not sent to a provider in this prototype.`,
    );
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
            label="Search sample journeys"
            onPress={() => setHasSearched(true)}
          />
        </View>

        <View style={styles.resultsHeading}>
          <Text style={styles.sectionTitle}>Available journeys</Text>
          <Text style={styles.resultsCount}>
            {visibleJourneys.length} {visibleJourneys.length === 1 ? 'option' : 'options'}
          </Text>
        </View>
        {visibleJourneys.map((journey) => (
          <JourneyCard
            key={`${journey.from}-${journey.to}`}
            {...journey}
            actionLabel="Request space"
            onAction={() => requestSpace(`${journey.from} to ${journey.to}`)}
          />
        ))}
        {visibleJourneys.length === 0 ? (
          <Text style={styles.emptyState}>
            No sample journeys match those locations. Try another route.
          </Text>
        ) : null}
        <Text style={styles.disclaimer}>
          Fares and capacity are illustrative. Requests are not sent or confirmed.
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
  disclaimer: {
    marginTop: 15,
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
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
