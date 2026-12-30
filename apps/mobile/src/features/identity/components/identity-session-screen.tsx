import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIdentitySession } from '../providers/session-provider';

type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger';

function ActionButton({
  title,
  onPress,
  disabled = false,
  variant = 'primary',
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: ButtonVariant;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        buttonVariantStyles[variant],
        pressed && !disabled ? styles.buttonPressed : null,
        disabled ? styles.buttonDisabled : null,
      ]}
    >
      <Text style={[styles.buttonText, buttonTextVariantStyles[variant]]}>
        {title}
      </Text>
    </Pressable>
  );
}

export function IdentitySessionScreen() {
  const {
    state,
    signIn,
    signOut,
    restore,
    refreshSessions,
    revokeSession,
    revokeAllSessions,
  } = useIdentitySession();
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const busy = state.status === 'loading' || actionBusy;

  async function submit() {
    setPassword('');
    await signIn({ phoneNumber, password });
  }

  async function runAction(action: () => Promise<void>) {
    setActionBusy(true);
    try {
      await action();
    } finally {
      setActionBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.page}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.content}>
            <View style={styles.brandRow}>
              <View style={styles.brandMark} accessibilityElementsHidden>
                <View style={styles.brandLeafOne} />
                <View style={styles.brandLeafTwo} />
              </View>
              <View>
                <Text style={styles.brandName}>Farmer Transport</Text>
                <Text style={styles.brandSubline}>POOLING PLATFORM</Text>
              </View>
              <View style={styles.secureBadge}>
                <View style={styles.secureDot} />
                <Text style={styles.secureText}>SECURE</Text>
              </View>
            </View>

            <View style={styles.intro}>
              <Text style={styles.eyebrow}>A better way to move harvests</Text>
              <Text accessibilityRole="header" style={styles.heroTitle}>
                Your transport account, all together.
              </Text>
              <Text style={styles.heroDescription}>
                Sign in to your farmer, driver, or transport provider account.
              </Text>
            </View>

            <View style={styles.routeCard} accessibilityElementsHidden>
              <View style={styles.routeSun} />
              <View style={styles.routeTrack} />
              <View style={[styles.routeStop, styles.routeStopStart]} />
              <View style={[styles.routeStop, styles.routeStopMiddle]} />
              <View style={[styles.routeStop, styles.routeStopEnd]} />
              <View style={styles.routeCaption}>
                <Text style={styles.routeLabel}>FARM</Text>
                <Text style={styles.routeLabel}>COLLECTION</Text>
                <Text style={styles.routeLabel}>MARKET</Text>
              </View>
            </View>

            <View style={styles.authCard}>
              {state.status === 'loading' ? (
                <View
                  style={styles.loadingState}
                  accessibilityRole="progressbar"
                >
                  <ActivityIndicator color={palette.forest} />
                  <Text style={styles.mutedText}>{state.message}</Text>
                </View>
              ) : state.status === 'error' ? (
                <View style={styles.form}>
                  <Text accessibilityRole="header" style={styles.cardTitle}>
                    Secure sign-in unavailable
                  </Text>
                  <Text accessibilityRole="alert" style={styles.alertText}>
                    {state.message}
                  </Text>
                  <ActionButton
                    title="Try again"
                    onPress={() => void restore()}
                  />
                </View>
              ) : state.status === 'signed-in' ? (
                <View style={styles.form}>
                  <View style={styles.cardHeading}>
                    <View>
                      <Text style={styles.eyebrow}>ACCOUNT</Text>
                      <Text accessibilityRole="header" style={styles.cardTitle}>
                        Welcome back
                      </Text>
                    </View>
                    <View style={styles.roleBadge}>
                      <Text style={styles.roleBadgeText}>
                        {state.profile.role.replaceAll('_', ' ')}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.profileCard}>
                    <View style={styles.profileAvatar}>
                      <Text style={styles.profileInitial}>
                        {state.profile.role === 'transport_provider'
                          ? 'P'
                          : state.profile.role.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.profileDetails}>
                      <Text style={styles.profilePhone}>
                        {state.profile.phoneNumber}
                      </Text>
                      <Text style={styles.mutedText}>
                        Signed in to your account
                      </Text>
                    </View>
                  </View>

                  <ActionButton
                    title="Sign out"
                    onPress={() => void runAction(signOut)}
                    disabled={busy}
                    variant="secondary"
                  />

                  <View style={styles.sectionHeading}>
                    <Text
                      accessibilityRole="header"
                      style={styles.sectionTitle}
                    >
                      Active sessions
                    </Text>
                    <Text style={styles.countBadge}>
                      {state.sessions.length}
                    </Text>
                  </View>

                  {state.sessions.length === 0 ? (
                    <View style={styles.emptyState}>
                      <Text style={styles.emptyStateText}>
                        No active sessions were returned.
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.sessionList}>
                      {state.sessions.map((session) => (
                        <View key={session.id} style={styles.sessionCard}>
                          <View style={styles.sessionTopRow}>
                            <View
                              style={[
                                styles.sessionIndicator,
                                session.isCurrent
                                  ? styles.sessionIndicatorCurrent
                                  : null,
                              ]}
                            />
                            <Text style={styles.sessionName}>
                              {session.isCurrent
                                ? 'This device'
                                : 'Other session'}
                            </Text>
                            {session.isCurrent ? (
                              <Text style={styles.currentLabel}>CURRENT</Text>
                            ) : null}
                          </View>
                          <Text style={styles.sessionMeta}>
                            Signed in{' '}
                            {new Date(session.createdAt).toLocaleString()}
                          </Text>
                          <Text style={styles.sessionMeta}>
                            Expires{' '}
                            {new Date(session.expiresAt).toLocaleString()}
                          </Text>
                          <ActionButton
                            title="Revoke session"
                            onPress={() =>
                              void runAction(() => revokeSession(session.id))
                            }
                            disabled={busy}
                            variant="quiet"
                          />
                        </View>
                      ))}
                    </View>
                  )}

                  {state.sessionsMessage ? (
                    <Text accessibilityRole="alert" style={styles.alertText}>
                      {state.sessionsMessage}
                    </Text>
                  ) : null}

                  <View style={styles.buttonRow}>
                    <View style={styles.buttonCell}>
                      <ActionButton
                        title="Refresh"
                        onPress={() => void runAction(refreshSessions)}
                        disabled={busy}
                        variant="secondary"
                      />
                    </View>
                    <View style={styles.buttonCell}>
                      <ActionButton
                        title="Sign out all"
                        onPress={() => void runAction(revokeAllSessions)}
                        disabled={busy}
                        variant="danger"
                      />
                    </View>
                  </View>
                </View>
              ) : (
                <View style={styles.form}>
                  <View style={styles.cardHeading}>
                    <View>
                      <Text style={styles.eyebrow}>ACCOUNT ACCESS</Text>
                      <Text accessibilityRole="header" style={styles.cardTitle}>
                        Sign in
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.cardDescription}>
                    Use your registered phone number and password.
                  </Text>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Phone number</Text>
                    <TextInput
                      accessibilityLabel="Phone number in international format"
                      autoComplete="tel"
                      autoCapitalize="none"
                      keyboardType="phone-pad"
                      maxLength={16}
                      onChangeText={setPhoneNumber}
                      placeholder="+919876543210"
                      placeholderTextColor={palette.placeholder}
                      returnKeyType="next"
                      style={styles.input}
                      value={phoneNumber}
                      editable={!busy}
                    />
                    <Text style={styles.fieldHint}>
                      Include your country code, e.g. +91.
                    </Text>
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Password</Text>
                    <TextInput
                      accessibilityLabel="Password"
                      autoComplete="current-password"
                      maxLength={128}
                      onChangeText={setPassword}
                      placeholder="Enter your password"
                      placeholderTextColor={palette.placeholder}
                      returnKeyType="done"
                      secureTextEntry
                      style={styles.input}
                      value={password}
                      editable={!busy}
                      onSubmitEditing={() => void submit()}
                    />
                    <Text style={styles.fieldHint}>
                      Use at least 12 characters.
                    </Text>
                  </View>

                  <ActionButton
                    title={busy ? 'Signing in…' : 'Sign in'}
                    onPress={() => void submit()}
                    disabled={
                      busy || phoneNumber.length === 0 || password.length === 0
                    }
                  />
                  {state.message ? (
                    <Text accessibilityRole="alert" style={styles.alertText}>
                      {state.message}
                    </Text>
                  ) : null}
                </View>
              )}
            </View>

            <Text style={styles.footerText}>
              Farmer Transport Pooling · Secure account access
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const palette = {
  ink: '#1d382e',
  forest: '#174b3a',
  forestDeep: '#12392e',
  sage: '#dce8d6',
  paper: '#f5f6ef',
  surface: '#ffffff',
  muted: '#64766d',
  border: '#dbe4dc',
  placeholder: '#9aa79d',
  danger: '#a63c35',
};

const viewStyles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: palette.paper,
  },
  flex: {
    flex: 1,
  },
  page: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 28,
  },
  content: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    gap: 22,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  brandMark: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#c8d8c6',
    backgroundColor: '#e5eddc',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  brandLeafOne: {
    position: 'absolute',
    width: 11,
    height: 18,
    borderWidth: 2,
    borderColor: palette.forest,
    borderTopLeftRadius: 10,
    borderBottomRightRadius: 10,
    transform: [{ rotate: '-25deg' }, { translateX: -3 }],
  },
  brandLeafTwo: {
    position: 'absolute',
    width: 10,
    height: 16,
    borderWidth: 2,
    borderColor: palette.forest,
    borderTopLeftRadius: 10,
    borderBottomRightRadius: 10,
    transform: [{ rotate: '35deg' }, { translateX: 4 }, { translateY: -2 }],
  },
  secureBadge: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#e8efe2',
  },
  secureDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#6f956c',
  },
  intro: {
    gap: 9,
    paddingTop: 9,
  },
  routeCard: {
    height: 140,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#d5e0d1',
    backgroundColor: '#e8eee1',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  routeSun: {
    position: 'absolute',
    top: -25,
    right: 22,
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: '#d6e4c4',
    opacity: 0.8,
  },
  routeTrack: {
    position: 'absolute',
    top: 34,
    left: '12%',
    width: '76%',
    height: 62,
    borderTopWidth: 2,
    borderBottomWidth: 1,
    borderColor: '#7d9d80',
    borderStyle: 'dashed',
    borderRadius: 100,
    transform: [{ rotate: '-8deg' }],
  },
  routeStop: {
    position: 'absolute',
    top: 62,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 3,
    borderColor: palette.paper,
    backgroundColor: palette.forest,
  },
  routeStopStart: {
    left: '12%',
  },
  routeStopMiddle: {
    top: 45,
    left: '49%',
    backgroundColor: '#c7814b',
  },
  routeStopEnd: {
    right: '12%',
    top: 73,
  },
  routeCaption: {
    position: 'absolute',
    right: 16,
    bottom: 13,
    left: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  authCard: {
    padding: 21,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e0e7e0',
    backgroundColor: palette.surface,
    shadowColor: '#1d382e',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 22,
    elevation: 3,
  },
  form: {
    gap: 16,
  },
  cardHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  fieldGroup: {
    gap: 7,
  },
  button: {
    minHeight: 47,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 11,
  },
  button_primary: {
    marginTop: 3,
    borderColor: palette.forest,
    backgroundColor: palette.forest,
  },
  button_secondary: {
    borderColor: '#d6e4d7',
    backgroundColor: '#edf3e9',
  },
  button_quiet: {
    marginTop: 10,
    minHeight: 39,
    borderColor: palette.border,
    backgroundColor: '#fff',
  },
  button_danger: {
    borderColor: '#f0d7d2',
    backgroundColor: '#fff6f4',
  },
  buttonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
  buttonDisabled: {
    opacity: 0.58,
  },
  loadingState: {
    minHeight: 132,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  roleBadge: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#d3e2d3',
    backgroundColor: '#edf4e9',
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 12,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 13,
    backgroundColor: '#f8faf6',
  },
  profileAvatar: {
    width: 39,
    height: 39,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: palette.sage,
  },
  profileDetails: {
    flex: 1,
    gap: 3,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 3,
  },
  sessionList: {
    gap: 9,
  },
  sessionCard: {
    padding: 12,
    borderWidth: 1,
    borderColor: '#e1e8e1',
    borderRadius: 13,
    backgroundColor: '#fff',
  },
  sessionTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  sessionIndicator: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#aab6ab',
  },
  sessionIndicatorCurrent: {
    backgroundColor: '#6b946d',
  },
  emptyState: {
    padding: 14,
    borderWidth: 1,
    borderColor: '#d4dfd5',
    borderStyle: 'dashed',
    borderRadius: 12,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 9,
  },
  buttonCell: {
    flex: 1,
  },
});

const textStyles = StyleSheet.create({
  brandName: {
    color: palette.ink,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  brandSubline: {
    marginTop: 3,
    color: palette.muted,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  secureText: {
    color: '#49644e',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  eyebrow: {
    color: '#527362',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.35,
    textTransform: 'uppercase',
  },
  heroTitle: {
    maxWidth: 420,
    color: palette.forestDeep,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 38,
    fontWeight: '500',
    letterSpacing: -1.5,
    lineHeight: 43,
  },
  heroDescription: {
    maxWidth: 390,
    color: palette.muted,
    fontSize: 14,
    lineHeight: 21,
  },
  routeLabel: {
    color: '#536b5c',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  cardTitle: {
    marginTop: 4,
    color: palette.forestDeep,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 27,
    fontWeight: '500',
    letterSpacing: -0.8,
  },
  cardDescription: {
    marginTop: -7,
    color: palette.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  fieldLabel: {
    color: '#344c40',
    fontSize: 12,
    fontWeight: '700',
  },
  input: {
    minHeight: 49,
    paddingHorizontal: 13,
    borderWidth: 1,
    borderColor: '#d5e0d8',
    borderRadius: 11,
    backgroundColor: '#fbfcfa',
    color: palette.ink,
    fontSize: 15,
  },
  fieldHint: {
    color: '#7b8b81',
    fontSize: 11,
  },
  buttonText: {
    fontSize: 13,
    fontWeight: '700',
  },
  buttonText_primary: {
    color: '#fff',
  },
  buttonText_secondary: {
    color: palette.forest,
  },
  buttonText_quiet: {
    color: '#4b6255',
    fontSize: 12,
  },
  buttonText_danger: {
    color: palette.danger,
    fontSize: 12,
  },
  alertText: {
    padding: 11,
    borderWidth: 1,
    borderColor: '#f0d4cf',
    borderRadius: 10,
    backgroundColor: '#fff7f5',
    color: palette.danger,
    fontSize: 12,
    lineHeight: 18,
  },
  mutedText: {
    color: palette.muted,
    fontSize: 12,
  },
  roleBadgeText: {
    color: '#41654d',
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  profileInitial: {
    color: palette.forest,
    fontSize: 16,
    fontWeight: '800',
  },
  profilePhone: {
    color: palette.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  sectionTitle: {
    color: '#344c40',
    fontSize: 14,
    fontWeight: '700',
  },
  countBadge: {
    minWidth: 22,
    paddingHorizontal: 6,
    paddingVertical: 3,
    overflow: 'hidden',
    borderRadius: 12,
    backgroundColor: '#edf3e9',
    color: '#4d6c53',
    fontSize: 10,
    fontWeight: '800',
    textAlign: 'center',
  },
  sessionName: {
    flex: 1,
    color: '#314b3d',
    fontSize: 12,
    fontWeight: '700',
  },
  currentLabel: {
    color: '#5d8062',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  sessionMeta: {
    marginTop: 3,
    color: '#79887e',
    fontSize: 10,
  },
  emptyStateText: {
    color: palette.muted,
    fontSize: 12,
    textAlign: 'center',
  },
  footerText: {
    paddingTop: 4,
    color: '#829087',
    fontSize: 10,
    textAlign: 'center',
  },
});

const styles = { ...viewStyles, ...textStyles };

const buttonVariantStyles: Record<ButtonVariant, ViewStyle> = {
  primary: styles.button_primary,
  secondary: styles.button_secondary,
  quiet: styles.button_quiet,
  danger: styles.button_danger,
};

const buttonTextVariantStyles: Record<ButtonVariant, TextStyle> = {
  primary: styles.buttonText_primary,
  secondary: styles.buttonText_secondary,
  quiet: styles.buttonText_quiet,
  danger: styles.buttonText_danger,
};
