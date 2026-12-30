import { router } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import FieldfareBrand from '@/src/components/FieldfareBrand';
import FieldfareButton from '@/src/components/FieldfareButton';
import {
  registerMobileUser,
  requestMobileOtp,
  verifyMobileOtp,
} from '@/src/data/FieldfareDataContext';
import { useMobileLanguage } from '@/src/i18n/LanguageContext';
import { colors } from '@/src/theme';

export default function LoginScreen() {
  const { lang, setLang, t } = useMobileLanguage();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [pendingOtp, setPendingOtp] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);
  const [autoFill, setAutoFill] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [regRole, setRegRole] = useState<'farmer' | 'driver'>('farmer');
  const [regName, setRegName] = useState('');
  const [regRegion, setRegRegion] = useState('');
  const [regFarm, setRegFarm] = useState('');
  const [error, setError] = useState('');

  async function requestOtp() {
    setError('');
    if (mobile.length !== 10) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }

    setIsVerifying(true);
    try {
      const res = await requestMobileOtp(mobile);
      setPendingOtp(res.devOtp ?? '');
      setOtpRequested(true);
      setOtp('');
      setAutoFill(false);
      if (res.devOtp) {
        console.info(`[Fieldfare] OTP for +91 ${mobile}: ${res.devOtp}`);
      }
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Could not send OTP.',
      );
    } finally {
      setIsVerifying(false);
    }
  }

  async function verifyOtp() {
    setError('');
    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit OTP.');
      return;
    }
    setIsVerifying(true);
    try {
      await verifyMobileOtp(mobile, otp);
      router.replace('/(tabs)/home');
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'That code does not match or has expired.',
      );
    } finally {
      setIsVerifying(false);
    }
  }

  async function handleRegister() {
    setError('');
    if (!regName.trim() || !regRegion.trim() || mobile.length !== 10) {
      setError('Fill name, region, and a 10-digit mobile number.');
      return;
    }
    if (regRole === 'farmer' && !regFarm.trim()) {
      setError('Enter your farm name.');
      return;
    }
    setIsVerifying(true);
    try {
      await registerMobileUser({
        name: regName.trim(),
        phone: mobile,
        role: regRole,
        homeRegion: regRegion.trim(),
        ...(regRole === 'farmer' ? { farmName: regFarm.trim() } : {}),
      });
      router.replace('/(tabs)/home');
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Could not create account.',
      );
    } finally {
      setIsVerifying(false);
    }
  }

  function useDifferentNumber() {
    setOtpRequested(false);
    setPendingOtp('');
    setOtp('');
    setAutoFill(false);
    setError('');
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboard}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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
          <View style={styles.intro}>
            <Text style={styles.eyebrow}>{t('login.access')}</Text>
            <Text style={styles.title}>
              {mode === 'register'
                ? 'Create account'
                : otpRequested
                  ? t('login.verifyTitle')
                  : t('login.welcome')}
            </Text>
            <Text style={styles.description}>
              {mode === 'register'
                ? 'Register as a farmer or transport driver.'
                : otpRequested
                  ? t('login.verifyDesc', { phone: mobile })
                  : t('login.welcomeDesc')}
            </Text>
          </View>

          {mode === 'register' ? (
            <View style={styles.form}>
              <View style={styles.langPill}>
                <Pressable
                  onPress={() => setRegRole('farmer')}
                  style={[styles.langBtn, regRole === 'farmer' && styles.langBtnActive, { flex: 1, alignItems: 'center' }]}
                >
                  <Text style={[styles.langText, regRole === 'farmer' && styles.langTextActive]}>
                    {t('login.farmer')}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setRegRole('driver')}
                  style={[styles.langBtn, regRole === 'driver' && styles.langBtnActive, { flex: 1, alignItems: 'center' }]}
                >
                  <Text style={[styles.langText, regRole === 'driver' && styles.langTextActive]}>
                    {t('login.driver')}
                  </Text>
                </Pressable>
              </View>
              <TextInput
                onChangeText={setRegName}
                placeholder="Full name"
                placeholderTextColor={colors.muted}
                style={styles.textField}
                value={regName}
              />
              <View style={styles.phoneInput}>
                <Text style={styles.countryCode}>+91</Text>
                <View style={styles.countryDivider} />
                <TextInput
                  keyboardType="number-pad"
                  maxLength={10}
                  onChangeText={(value) => setMobile(value.replace(/\D/g, ''))}
                  placeholder={t('login.mobilePlaceholder')}
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                  value={mobile}
                />
              </View>
              <TextInput
                onChangeText={setRegRegion}
                placeholder="Home region"
                placeholderTextColor={colors.muted}
                style={styles.textField}
                value={regRegion}
              />
              {regRole === 'farmer' ? (
                <TextInput
                  onChangeText={setRegFarm}
                  placeholder="Farm name"
                  placeholderTextColor={colors.muted}
                  style={styles.textField}
                  value={regFarm}
                />
              ) : null}
              <FieldfareButton
                label={isVerifying ? '…' : 'Create account'}
                onPress={() => void handleRegister()}
              />
              <Pressable
                onPress={() => {
                  setError('');
                  setMode('login');
                }}
                style={styles.changeNumber}
              >
                <Text style={styles.changeNumberText}>Already have an account? Sign in</Text>
              </Pressable>
            </View>
          ) : !otpRequested ? (
            <View style={styles.form}>
              <Text style={styles.label}>{t('login.mobileLabel')}</Text>
              <View style={styles.phoneInput}>
                <Text style={styles.countryCode}>+91</Text>
                <View style={styles.countryDivider} />
                <TextInput
                  accessibilityLabel="10-digit mobile number"
                  autoComplete="tel-national"
                  keyboardType="number-pad"
                  maxLength={10}
                  onChangeText={(value) => setMobile(value.replace(/\D/g, ''))}
                  placeholder={t('login.mobilePlaceholder')}
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                  value={mobile}
                />
              </View>
              <FieldfareButton label={t('login.getOtp')} onPress={requestOtp} />
            </View>
          ) : (
            <View style={styles.form}>
              <Text style={styles.label}>{t('login.otpLabel')}</Text>
              <TextInput
                accessibilityLabel="6-digit one-time password"
                autoComplete="one-time-code"
                keyboardType="number-pad"
                maxLength={6}
                onChangeText={(value) => setOtp(value.replace(/\D/g, ''))}
                placeholder={t('login.otpPlaceholder')}
                placeholderTextColor={colors.muted}
                style={styles.otpInput}
                value={otp}
              />
              <View style={styles.autoFillRow}>
                <Text style={styles.autoFillLabel}>{t('login.autofill')}</Text>
                <Switch
                  accessibilityLabel="Auto-fill generated OTP"
                  onValueChange={(enabled) => {
                    setAutoFill(enabled);
                    setOtp(enabled ? pendingOtp : '');
                  }}
                  thumbColor={autoFill ? colors.white : '#f7f7f1'}
                  trackColor={{ false: '#d9dfd7', true: colors.green }}
                  value={autoFill}
                />
              </View>
              <FieldfareButton
                label={isVerifying ? '…' : t('login.verifyBtn')}
                onPress={() => void verifyOtp()}
              />
              <Pressable onPress={useDifferentNumber} style={styles.changeNumber}>
                <Text style={styles.changeNumberText}>{t('login.differentNum')}</Text>
              </Pressable>
            </View>
          )}

          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          {mode === 'login' && !otpRequested ? (
            <View style={styles.quickRoleRow}>
              <Pressable onPress={() => setMobile('9876543210')}>
                <Text style={styles.quickRoleText}>{t('login.farmer')}</Text>
              </Pressable>
              <Text style={styles.quickRoleDot}>·</Text>
              <Pressable onPress={() => setMobile('9876510384')}>
                <Text style={styles.quickRoleText}>{t('login.driver')}</Text>
              </Pressable>
              <Text style={styles.quickRoleDot}>·</Text>
              <Pressable
                onPress={() => {
                  setError('');
                  setMode('register');
                }}
              >
                <Text style={styles.quickRoleText}>Create account</Text>
              </Pressable>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  keyboard: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    padding: 24,
  },
  intro: {
    marginTop: 52,
    marginBottom: 30,
  },
  eyebrow: {
    color: colors.green,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  title: {
    marginTop: 14,
    color: colors.ink,
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -1.2,
  },
  description: {
    marginTop: 11,
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
  },
  form: {
    gap: 15,
    padding: 22,
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderRadius: 20,
    borderWidth: 1,
    shadowColor: colors.ink,
    shadowOffset: { width: 0, height: 9 },
    shadowOpacity: 0.06,
    shadowRadius: 18,
    elevation: 3,
  },
  label: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  phoneInput: {
    height: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 15,
    backgroundColor: '#fcfcfa',
    borderColor: colors.line,
    borderRadius: 12,
    borderWidth: 1,
  },
  countryCode: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '700',
  },
  countryDivider: {
    width: 1,
    height: 27,
    marginLeft: 13,
    backgroundColor: colors.line,
  },
  input: {
    flex: 1,
    height: '100%',
    paddingHorizontal: 13,
    color: colors.ink,
    fontSize: 16,
  },
  otpInput: {
    height: 60,
    paddingHorizontal: 16,
    color: colors.ink,
    backgroundColor: '#fcfcfa',
    borderColor: colors.line,
    borderRadius: 12,
    borderWidth: 1,
    fontSize: 20,
    letterSpacing: 7,
    textAlign: 'center',
  },
  autoFillRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 13,
    backgroundColor: colors.pale,
    borderRadius: 12,
  },
  autoFillLabel: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '600',
  },
  changeNumber: {
    alignSelf: 'center',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  changeNumberText: {
    color: colors.green,
    fontSize: 14,
    fontWeight: '700',
  },
  error: {
    marginTop: 14,
    padding: 12,
    color: '#ad3a32',
    fontSize: 13,
    backgroundColor: '#fff0ed',
    borderRadius: 10,
  },
  note: {
    marginTop: 20,
    padding: 13,
    color: colors.muted,
    backgroundColor: '#eef2ea',
    borderRadius: 11,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  langPill: {
    flexDirection: 'row',
    padding: 3,
    backgroundColor: colors.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 2,
  },
  langBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
  },
  langBtnActive: {
    backgroundColor: colors.green,
  },
  langText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.muted,
  },
  langTextActive: {
    color: colors.white,
  },
  quickRoleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 22,
  },
  quickRoleText: {
    color: colors.green,
    fontSize: 13,
    fontWeight: '700',
  },
  quickRoleDot: {
    color: colors.muted,
  },
  textField: {
    height: 48,
    paddingHorizontal: 14,
    backgroundColor: '#fcfcfa',
    borderColor: colors.line,
    borderRadius: 12,
    borderWidth: 1,
    color: colors.ink,
    fontSize: 15,
  },
});
