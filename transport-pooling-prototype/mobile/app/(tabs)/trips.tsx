import { router } from 'expo-router';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import JourneyCard from '@/src/components/JourneyCard';
import { colors } from '@/src/theme';

export default function TripsScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.eyebrow}>YOUR JOURNEYS</Text>
        <Text style={styles.title}>Trips & bookings</Text>
        <Text style={styles.subtitle}>
          Keep your sample bookings and journey updates together.
        </Text>

        <Text style={styles.sectionTitle}>Upcoming</Text>
        <JourneyCard
          from="Thanjavur"
          to="Chennai"
          time="Tomorrow · 6:30 AM"
          capacity="350 kg · Tomatoes"
          price="₹1,200 estimate"
          status="Accepted"
          actionLabel="Trip details"
          onAction={() =>
            Alert.alert('Sample booking', 'This booking is sample data only.')
          }
        />

        <Text style={styles.sectionTitle}>In transit</Text>
        <JourneyCard
          from="Madurai"
          to="Chennai"
          time="Sample trip · Driver: A. Prakash"
          capacity="250 kg · Bananas"
          price="₹1,450 estimate"
          status="In transit"
          actionLabel="View updates"
          onAction={() => router.push('/(tabs)/tracking')}
        />
        <Text style={styles.disclaimer}>
          No provider is contacted and no live location is available.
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
    marginBottom: 25,
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  sectionTitle: {
    marginTop: 22,
    marginBottom: 12,
    color: colors.ink,
    fontSize: 17,
    fontWeight: '700',
  },
  disclaimer: {
    marginTop: 15,
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
  },
});
