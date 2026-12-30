import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import FieldfareBrand from '@/src/components/FieldfareBrand';
import FieldfareButton from '@/src/components/FieldfareButton';
import { useFieldfareData } from '@/src/data/FieldfareDataContext';
import { colors } from '@/src/theme';

export default function ProfileScreen() {
  const { data } = useFieldfareData();
  const farmer = data.currentFarmer;
  const initials = farmer.name
    .split(' ')
    .map((part) => part[0])
    .join('');

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <FieldfareBrand />
        <Text style={styles.title}>Your profile</Text>
        <Text style={styles.subtitle}>Farmer account</Text>

        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <Text style={styles.name}>{farmer.name}</Text>
          <Text style={styles.farm}>{farmer.farmName}</Text>
          <Text style={styles.location}>{farmer.homeRegion}, Tamil Nadu</Text>
        </View>

        <View style={styles.detailsCard}>
          <Detail label="Mobile number" value={farmer.phone} />
          <Detail label="Account type" value={farmer.role} />
          <Detail label="Verification" value={farmer.verified ? 'Verified' : 'Not verified'} />
        </View>

        <FieldfareButton
          label="Sign out"
          onPress={() => router.replace('/')}
          variant="secondary"
        />
        <Text style={styles.note}>
          Profile information is loaded from the shared Fieldfare database.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 32,
  },
  title: {
    marginTop: 28,
    color: colors.ink,
    fontSize: 29,
    fontWeight: '800',
  },
  subtitle: {
    marginTop: 6,
    color: colors.muted,
    fontSize: 13,
  },
  profileCard: {
    alignItems: 'center',
    marginTop: 24,
    padding: 24,
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderRadius: 18,
    borderWidth: 1,
  },
  avatar: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.pale,
    borderRadius: 36,
  },
  avatarText: {
    color: colors.green,
    fontSize: 20,
    fontWeight: '800',
  },
  name: {
    marginTop: 14,
    color: colors.ink,
    fontSize: 20,
    fontWeight: '800',
  },
  farm: {
    marginTop: 5,
    color: colors.green,
    fontSize: 14,
    fontWeight: '700',
  },
  location: {
    marginTop: 5,
    color: colors.muted,
    fontSize: 13,
  },
  detailsCard: {
    marginTop: 16,
    marginBottom: 18,
    paddingHorizontal: 16,
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderRadius: 16,
    borderWidth: 1,
  },
  detailRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderBottomColor: colors.line,
    borderBottomWidth: 1,
  },
  detailLabel: {
    color: colors.muted,
    fontSize: 12,
  },
  detailValue: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: '700',
  },
  note: {
    marginTop: 15,
    color: colors.muted,
    fontSize: 11,
    textAlign: 'center',
  },
});
