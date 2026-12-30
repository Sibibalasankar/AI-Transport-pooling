import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import FieldfareBrand from '@/src/components/FieldfareBrand';
import FieldfareButton from '@/src/components/FieldfareButton';
import { useFieldfareData } from '@/src/data/FieldfareDataContext';
import { colors } from '@/src/theme';

export default function ProfileScreen() {
  const { data, updateProfile } = useFieldfareData();
  const farmer = data.currentFarmer;
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [name, setName] = useState(farmer.name);
  const [farmName, setFarmName] = useState(farmer.farmName);
  const [phone, setPhone] = useState(farmer.phone);
  const [homeRegion, setHomeRegion] = useState(farmer.homeRegion);
  const initials = farmer.name
    .split(' ')
    .map((part) => part[0])
    .join('');

  function openEditor() {
    setName(farmer.name);
    setFarmName(farmer.farmName);
    setPhone(farmer.phone);
    setHomeRegion(farmer.homeRegion);
    setError('');
    setIsEditing(true);
  }

  async function saveProfile() {
    if (isSaving) return;
    setIsSaving(true);
    setError('');
    try {
      await updateProfile({
        name: name.trim(),
        farmName: farmName.trim(),
        phone: phone.trim(),
        homeRegion: homeRegion.trim(),
      });
      setIsEditing(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update your profile.');
    } finally {
      setIsSaving(false);
    }
  }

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

        {isEditing ? (
          <View style={styles.editorCard}>
            <Text style={styles.editorTitle}>Edit profile details</Text>
            <ProfileField label="Full name" onChangeText={setName} value={name} />
            <ProfileField label="Farm name" onChangeText={setFarmName} value={farmName} />
            <ProfileField
              label="Home region"
              onChangeText={setHomeRegion}
              value={homeRegion}
            />
            <ProfileField
              keyboardType="phone-pad"
              label="Mobile number"
              onChangeText={setPhone}
              value={phone}
            />
            {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
            <View style={styles.editorActions}>
              <Pressable
                accessibilityRole="button"
                disabled={isSaving}
                onPress={() => setIsEditing(false)}
                style={styles.cancelButton}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={isSaving}
                onPress={() => void saveProfile()}
                style={styles.saveButton}
              >
                <Text style={styles.saveText}>
                  {isSaving ? 'Saving…' : 'Save profile'}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <FieldfareButton
            label="Edit profile"
            onPress={openEditor}
            variant="secondary"
          />
        )}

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

function ProfileField({
  label,
  value,
  onChangeText,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  keyboardType?: 'default' | 'phone-pad';
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        keyboardType={keyboardType ?? 'default'}
        maxLength={100}
        onChangeText={onChangeText}
        style={styles.input}
        value={value}
      />
    </View>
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
  editorCard: {
    gap: 12,
    marginBottom: 18,
    padding: 16,
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderRadius: 16,
    borderWidth: 1,
  },
  editorTitle: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '800',
  },
  field: {
    gap: 6,
  },
  fieldLabel: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: '700',
  },
  input: {
    minHeight: 46,
    paddingHorizontal: 12,
    color: colors.ink,
    backgroundColor: '#fcfcfa',
    borderColor: colors.line,
    borderRadius: 10,
    borderWidth: 1,
    fontSize: 14,
  },
  editorActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  cancelButton: {
    minHeight: 42,
    justifyContent: 'center',
    paddingHorizontal: 14,
    backgroundColor: colors.pale,
    borderRadius: 10,
  },
  cancelText: {
    color: colors.green,
    fontSize: 12,
    fontWeight: '700',
  },
  saveButton: {
    minHeight: 42,
    justifyContent: 'center',
    paddingHorizontal: 16,
    backgroundColor: colors.green,
    borderRadius: 10,
  },
  saveText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  error: {
    color: '#ad3a32',
    fontSize: 12,
    lineHeight: 18,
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
