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
import { colors } from '@/src/theme';

export default function LoginScreen() {
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [pendingOtp, setPendingOtp] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);
  const [autoFill, setAutoFill] = useState(false);
  const [error, setError] = useState('');

  function requestOtp() {
    setError('');
    if (mobile.length !== 10) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }

    const code = String(Math.floor(100_000 + Math.random() * 900_000));
    setPendingOtp(code);
    setOtpRequested(true);
    setOtp('');
    setAutoFill(false);
    console.info(`[Fieldfare] OTP for +91 ${mobile}: ${code}`);
  }

  function verifyOtp() {
    setError('');
    if (otp !== pendingOtp) {
      setError('That code does not match. Check the console and try again.');
      return;
    }
    router.replace('/(tabs)/home');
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
          <FieldfareBrand />
          <View style={styles.intro}>
            <Text style={styles.eyebrow}>FARMER & PROVIDER ACCESS</Text>
            <Text style={styles.title}>
              {otpRequested ? 'Verify your number' : 'Welcome to Fieldfare'}
            </Text>
            <Text style={styles.description}>
              {otpRequested
                ? `Enter the 6-digit code generated for +91 ${mobile}.`
                : 'Sign in with your mobile number to manage loads and journeys.'}
            </Text>
          </View>

          {!otpRequested ? (
            <View style={styles.form}>
              <Text style={styles.label}>Mobile number</Text>
              <View style={styles.phoneInput}>
                <Text style={styles.countryCode}>+91</Text>
                <View style={styles.countryDivider} />
                <TextInput
                  accessibilityLabel="10-digit mobile number"
                  autoComplete="tel-national"
                  keyboardType="number-pad"
                  maxLength={10}
                  onChangeText={(value) => setMobile(value.replace(/\D/g, ''))}
                  placeholder="10-digit mobile number"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                  value={mobile}
                />
              </View>
              <FieldfareButton label="Get OTP" onPress={requestOtp} />
            </View>
          ) : (
            <View style={styles.form}>
              <Text style={styles.label}>One-time password</Text>
              <TextInput
                accessibilityLabel="6-digit one-time password"
                autoComplete="one-time-code"
                keyboardType="number-pad"
                maxLength={6}
                onChangeText={(value) => setOtp(value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit OTP"
                placeholderTextColor={colors.muted}
                style={styles.otpInput}
                value={otp}
              />
              <View style={styles.autoFillRow}>
                <Text style={styles.autoFillLabel}>Auto-fill generated OTP</Text>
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
              <FieldfareButton label="Verify & continue" onPress={verifyOtp} />
              <Pressable onPress={useDifferentNumber} style={styles.changeNumber}>
                <Text style={styles.changeNumberText}>Use a different number</Text>
              </Pressable>
            </View>
          )}

          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          <Text style={styles.note}>
            Prototype sign-in only. No SMS is sent. The OTP is printed in the
            development console.
          </Text>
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
});
