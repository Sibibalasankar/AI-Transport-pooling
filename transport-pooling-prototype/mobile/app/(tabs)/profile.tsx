import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import FieldfareBrand from '@/src/components/FieldfareBrand';
import FieldfareButton from '@/src/components/FieldfareButton';
import { useFieldfareData } from '@/src/data/FieldfareDataContext';
import { useMobileLanguage } from '@/src/i18n/LanguageContext';
import { colors } from '@/src/theme';

export default function ProfileScreen() {
  const {
    data,
    activeRole,
    activeDriver,
    updateProfile,
    updateDriverProfile,
    logout,
    showToast,
  } = useFieldfareData();
  const { lang, setLang, t } = useMobileLanguage();
  const farmer = data.currentFarmer;
  const activeUser = activeRole === 'driver' && activeDriver ? activeDriver : farmer;

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [name, setName] = useState(activeUser.name);
  const [farmName, setFarmName] = useState(farmer.farmName);
  const [phone, setPhone] = useState(activeUser.phone);
  const [homeRegion, setHomeRegion] = useState(activeUser.homeRegion);

  const initials = activeUser.name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  function openEditor() {
    setName(activeUser.name);
    setFarmName(farmer.farmName);
    setPhone(activeUser.phone);
    setHomeRegion(activeUser.homeRegion);
    setIsEditing(true);
  }

  async function saveProfile() {
    if (isSaving) return;
    setIsSaving(true);
    try {
      if (activeRole === 'driver' && activeDriver) {
        await updateDriverProfile(activeDriver.id, {
          name: name.trim(),
          phone: phone.trim(),
          homeRegion: homeRegion.trim(),
        });
      } else {
        await updateProfile({
          name: name.trim(),
          farmName: farmName.trim(),
          phone: phone.trim(),
          homeRegion: homeRegion.trim(),
        });
      }
      setIsEditing(false);
      showToast('Profile updated.', 'success');
    } catch (reason) {
      showToast(
        reason instanceof Error ? reason.message : 'Could not update profile.',
        'error',
      );
    } finally {
      setIsSaving(false);
    }
  }

  const driverVehicles = activeDriver
    ? data.vehicles.filter((v) => v.ownerId === activeDriver.id)
    : [];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topRow}>
          <FieldfareBrand />
          <View style={styles.langPill}>
            <Pressable
              onPress={() => setLang('en')}
              style={[styles.langBtn, lang === 'en' && styles.langBtnActive]}
            >
              <Text style={[styles.langText, lang === 'en' && styles.langTextActive]}>EN</Text>
            </Pressable>
            <Pressable
              onPress={() => setLang('ta')}
              style={[styles.langBtn, lang === 'ta' && styles.langBtnActive]}
            >
              <Text style={[styles.langText, lang === 'ta' && styles.langTextActive]}>தமிழ்</Text>
            </Pressable>
          </View>
        </View>

        <Text style={styles.title}>
          {activeRole === 'driver' ? t('profile.driverTitle') : t('profile.farmerTitle')}
        </Text>

        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <Text style={styles.name}>{activeUser.name}</Text>
          <Text style={styles.farm}>
            {activeRole === 'driver'
              ? `${driverVehicles.length} vehicle(s)`
              : farmer.farmName}
          </Text>
          <Text style={styles.location}>{activeUser.homeRegion}</Text>
        </View>

        <View style={styles.detailsCard}>
          <Detail label={t('login.mobileLabel')} value={activeUser.phone} />
          <Detail label="Role" value={activeRole === 'driver' ? t('login.driver') : t('login.farmer')} />
          <Detail
            label="Verification"
            value={activeUser.verified ? t('status.verified') : t('status.unverified')}
          />
        </View>

        <View style={styles.actionStack}>
          <FieldfareButton label={t('profile.edit')} onPress={openEditor} />
          <Pressable
            onPress={() => {
              logout();
              router.replace('/login');
            }}
            style={styles.signOutBtn}
          >
            <Text style={styles.signOutText}>{t('topbar.signOut')}</Text>
          </Pressable>
        </View>

        <Modal
          animationType="slide"
          transparent
          visible={isEditing}
          onRequestClose={() => setIsEditing(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.editorCard}>
              <Text style={styles.editorTitle}>{t('profile.edit')}</Text>
              <ProfileField label="Full name" onChangeText={setName} value={name} />
              {activeRole === 'farmer' ? (
                <ProfileField label="Farm name" onChangeText={setFarmName} value={farmName} />
              ) : null}
              <ProfileField
                label="Home region"
                onChangeText={setHomeRegion}
                value={homeRegion}
              />
              <ProfileField
                keyboardType="phone-pad"
                label={t('login.mobileLabel')}
                onChangeText={setPhone}
                value={phone}
              />
              <View style={styles.editorActions}>
                <Pressable
                  onPress={() => setIsEditing(false)}
                  style={styles.cancelBtn}
                >
                  <Text style={styles.cancelText}>{t('action.cancel')}</Text>
                </Pressable>
                <View style={styles.saveWrap}>
                  <FieldfareButton
                    label={isSaving ? '…' : t('action.save')}
                    onPress={() => void saveProfile()}
                  />
                </View>
              </View>
            </View>
          </View>
        </Modal>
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
        keyboardType={keyboardType}
        onChangeText={onChangeText}
        style={styles.fieldInput}
        value={value}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 90, gap: 14 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  langPill: {
    flexDirection: 'row',
    padding: 3,
    backgroundColor: colors.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 2,
  },
  langBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 7 },
  langBtnActive: { backgroundColor: colors.green },
  langText: { fontSize: 12, fontWeight: '700', color: colors.muted },
  langTextActive: { color: colors.white },
  title: { fontSize: 26, fontWeight: '800', color: colors.ink },
  profileCard: {
    alignItems: 'center',
    padding: 22,
    backgroundColor: colors.pale,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#d9e5d5',
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  avatarText: { color: colors.white, fontSize: 22, fontWeight: '800' },
  name: { fontSize: 20, fontWeight: '800', color: colors.ink },
  farm: { marginTop: 4, fontSize: 13, color: colors.muted, fontWeight: '600' },
  location: { marginTop: 2, fontSize: 12, color: colors.muted },
  detailsCard: {
    padding: 16,
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 12,
  },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between' },
  detailLabel: { fontSize: 13, color: colors.muted },
  detailValue: { fontSize: 13, fontWeight: '700', color: colors.ink },
  actionStack: { gap: 10 },
  signOutBtn: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#ead3cd',
    backgroundColor: '#fdf1ee',
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutText: { color: '#a94e3b', fontWeight: '700', fontSize: 14 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    padding: 20,
  },
  editorCard: {
    padding: 18,
    backgroundColor: colors.white,
    borderRadius: 18,
    gap: 12,
  },
  editorTitle: { fontSize: 18, fontWeight: '800', color: colors.ink },
  field: { gap: 4 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: colors.muted },
  fieldInput: {
    height: 42,
    paddingHorizontal: 12,
    backgroundColor: '#fcfcfa',
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 10,
    color: colors.ink,
  },
  editorActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { fontWeight: '700', color: colors.muted },
  saveWrap: { flex: 1 },
});
