import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import FieldfareBrand from '@/src/components/FieldfareBrand';
import FieldfareButton from '@/src/components/FieldfareButton';
import JourneyCard from '@/src/components/JourneyCard';
import LiveMarketPricesSection from '@/src/components/LiveMarketPricesSection';
import { useFieldfareData } from '@/src/data/FieldfareDataContext';
import { useMobileLanguage } from '@/src/i18n/LanguageContext';
import { colors } from '@/src/theme';

export default function HomeScreen() {
  const {
    data,
    activeRole,
    activeDriver,
    notifications,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
    aiInsights,
    aiDelayAlerts,
  } = useFieldfareData();
  const { t, lang } = useMobileLanguage();
  const [showNotifications, setShowNotifications] = useState(false);
  const [insight, setInsight] = useState<{
    headline: string;
    bullets: string[];
  } | null>(null);
  const [riskyCount, setRiskyCount] = useState(0);

  useEffect(() => {
    let active = true;
    void aiInsights(activeRole, lang)
      .then((res) => {
        if (active) setInsight(res);
      })
      .catch(() => {});
    void aiDelayAlerts()
      .then((alerts) => {
        if (active) {
          setRiskyCount(alerts.filter((a) => a.riskLevel !== 'low').length);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeRole, lang]);

  const activeUser = activeRole === 'driver' && activeDriver ? activeDriver : data.currentFarmer;
  const initials = activeUser.name
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const weeklyLoads = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() + index);
    const dateKey = date.toDateString();
    return {
      day: date.toLocaleDateString('en-IN', { weekday: 'narrow' }),
      kg: data.loadRequests
        .filter((load) => new Date(load.requestedDate).toDateString() === dateKey)
        .reduce((total, load) => total + load.weightKg, 0),
    };
  });
  const maxDailyLoad = Math.max(1, ...weeklyLoads.map((item) => item.kg));
  const highestDailyLoad = Math.max(0, ...weeklyLoads.map((item) => item.kg));
  const availableJourneys = data.journeys.filter(
    (journey) => journey.status === 'open',
  );
  const acceptedBookings = data.bookings.filter(
    (booking) => booking.status === 'accepted',
  ).length;
  const transitBookings = data.bookings.filter(
    (booking) => booking.status === 'in_transit',
  ).length;
  const requestedBookings = data.bookings.filter(
    (booking) => booking.status === 'requested',
  ).length;
  const totalBookings = data.bookings.length;
  const bookingPercent = (count: number) =>
    totalBookings ? `${(count / totalBookings) * 100}%` : '0%';
  const suggestedJourney = availableJourneys[0];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <FieldfareBrand />
          <View style={styles.headerRight}>
            <Pressable
              accessibilityLabel="Notifications"
              onPress={() => setShowNotifications(true)}
              style={styles.bellBtn}
            >
              <Text style={styles.bellText}>🔔</Text>
              {unreadNotificationsCount > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{unreadNotificationsCount}</Text>
                </View>
              ) : null}
            </Pressable>
            <Pressable
              accessibilityLabel="Open profile"
              accessibilityRole="button"
              onPress={() => router.push('/(tabs)/profile')}
              style={styles.avatar}
            >
              <Text style={styles.avatarText}>{initials}</Text>
            </Pressable>
          </View>
        </View>

        <Modal
          animationType="slide"
          transparent
          visible={showNotifications}
          onRequestClose={() => setShowNotifications(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  {t('notifications.title')} ({unreadNotificationsCount})
                </Text>
                <View style={styles.modalHeaderActions}>
                  {unreadNotificationsCount > 0 ? (
                    <Pressable onPress={() => void markAllNotificationsRead()}>
                      <Text style={styles.markAllText}>{t('notifications.markAll')}</Text>
                    </Pressable>
                  ) : null}
                  <Pressable onPress={() => setShowNotifications(false)}>
                    <Text style={styles.closeModalText}>×</Text>
                  </Pressable>
                </View>
              </View>
              <ScrollView style={styles.modalList}>
                {notifications.length === 0 ? (
                  <Text style={styles.emptyNotif}>{t('notifications.empty')}</Text>
                ) : (
                  notifications.map((n) => (
                    <Pressable
                      key={n.id}
                      onPress={() => {
                        if (!n.read) void markNotificationRead(n.id);
                        setShowNotifications(false);
                      }}
                      style={[styles.notifItem, !n.read && styles.notifItemUnread]}
                    >
                      <Text style={styles.notifTitle}>{n.title}</Text>
                      <Text style={styles.notifMsg}>{n.message}</Text>
                    </Pressable>
                  ))
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>

        <Text style={styles.greeting}>
          {t('dash.goodMorning', { name: activeUser.name.split(' ')[0] })}
        </Text>
        <Text style={styles.subtitle}>
          {activeRole === 'driver'
            ? t('dash.driverIntro', { region: activeUser.homeRegion })
            : t('dash.farmerIntro', { region: activeUser.homeRegion })}
        </Text>

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Quick stats</Text>
          <Text style={styles.sampleLabel}>SAVED DATA</Text>
        </View>
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{data.loadRequests.length.toString().padStart(2, '0')}</Text>
            <Text style={styles.statLabel}>Loads</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{data.bookings.length.toString().padStart(2, '0')}</Text>
            <Text style={styles.statLabel}>Bookings</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{availableJourneys.length.toString().padStart(2, '0')}</Text>
            <Text style={styles.statLabel}>Open rides</Text>
          </View>
        </View>

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Upcoming load volume</Text>
          <Text style={styles.sampleLabel}>KG · NEXT 7 DAYS</Text>
        </View>
        <View style={styles.chartCard}>
          <View style={styles.chartMetricRow}>
            <Text style={styles.chartMetric}>{highestDailyLoad} kg</Text>
            <Text style={styles.chartCaption}>Highest day</Text>
          </View>
          <View style={styles.barChart}>
            {weeklyLoads.map((item, index) => (
              <View key={`${item.day}-${index}`} style={styles.barColumn}>
                <Text style={styles.barValue}>{item.kg}</Text>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      { height: `${(item.kg / maxDailyLoad) * 100}%` },
                    ]}
                  />
                </View>
                <Text style={styles.barDay}>{item.day}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Booking status</Text>
          <Text style={styles.sampleLabel}>{totalBookings} TOTAL</Text>
        </View>
        <View style={styles.chartCard}>
          <View style={styles.stackedBar}>
            <View
              style={[
                styles.acceptedSegment,
                { width: bookingPercent(acceptedBookings) },
              ]}
            />
            <View
              style={[
                styles.transitSegment,
                { width: bookingPercent(transitBookings) },
              ]}
            />
            <View
              style={[
                styles.requestedSegment,
                { width: bookingPercent(requestedBookings) },
              ]}
            />
          </View>
          <View style={styles.statusLegend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, styles.acceptedDot]} />
              <Text style={styles.legendText}>Accepted · {acceptedBookings}</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, styles.transitDot]} />
              <Text style={styles.legendText}>In transit · {transitBookings}</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, styles.requestedDot]} />
              <Text style={styles.legendText}>Requested · {requestedBookings}</Text>
            </View>
          </View>
        </View>

        {insight ? (
          <View
            style={[
              styles.chartCard,
              { marginTop: 14, borderColor: '#cde0cb', backgroundColor: '#f6faf5' },
            ]}
          >
            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.greenDark }}>
              ✨ AI INSIGHTS
            </Text>
            <Text
              style={{
                fontSize: 16,
                fontWeight: '700',
                color: colors.ink,
                marginTop: 2,
                marginBottom: 8,
              }}
            >
              {insight.headline}
            </Text>
            {insight.bullets.map((b, i) => (
              <Text
                key={i}
                style={{ fontSize: 13, color: colors.ink, lineHeight: 19, marginBottom: 4 }}
              >
                • {b}
              </Text>
            ))}
            {riskyCount > 0 ? (
              <Text style={{ fontSize: 12, color: '#9a5b13', marginTop: 6, fontWeight: '600' }}>
                ⚠ {riskyCount} active trip(s) flagged for delay risk — check Track.
              </Text>
            ) : null}
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/(tabs)/find')}
          style={({ pressed }) => [styles.searchCard, pressed && styles.pressed]}
        >
          <LinearGradient
            colors={[colors.greenLight, colors.greenDark]}
            end={{ x: 1, y: 1 }}
            start={{ x: 0, y: 0 }}
            style={styles.searchCardFill}
          >
            <View style={styles.searchIcon}>
              <Text style={styles.searchIconText}>⌕</Text>
            </View>
            <View style={styles.searchText}>
              <Text style={styles.searchTitle}>Find shared transport</Text>
              <Text style={styles.searchSubtitle}>Explore nearby journeys</Text>
            </View>
            <Text style={styles.arrow}>→</Text>
          </LinearGradient>
        </Pressable>

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Suggested journey</Text>
          <FieldfareButton
            label="See all"
            onPress={() => router.push('/(tabs)/find')}
            variant="secondary"
          />
        </View>
        {suggestedJourney ? (
          <JourneyCard
            from={suggestedJourney.route[0]}
            to={suggestedJourney.route[suggestedJourney.route.length - 1]}
            time={new Date(suggestedJourney.departureAt).toLocaleString('en-IN', {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
            capacity={`${suggestedJourney.remainingCapacityKg.toLocaleString('en-IN')} kg available`}
            price={`₹${suggestedJourney.priceEstimate.toLocaleString('en-IN')} estimate`}
            actionLabel="View"
            onAction={() => router.push('/(tabs)/find')}
          />
        ) : (
          <Text style={styles.disclaimer}>No open journeys are currently listed.</Text>
        )}

        {activeRole === 'farmer' ? <LiveMarketPricesSection /> : null}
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
    paddingBottom: 34,
  },
  header: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 25,
  },
  avatar: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.pale,
    borderRadius: 20,
  },
  avatarText: {
    color: colors.green,
    fontSize: 13,
    fontWeight: '800',
  },
  greeting: {
    color: colors.ink,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  subtitle: {
    marginTop: 7,
    marginBottom: 8,
    color: colors.muted,
    fontSize: 14,
  },
  searchCard: {
    minHeight: 78,
    marginTop: 18,
    overflow: 'hidden',
    borderRadius: 16,
  },
  searchCardFill: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
  },
  pressed: {
    opacity: 0.86,
  },
  searchIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 13,
  },
  searchIconText: {
    color: colors.white,
    fontSize: 31,
    lineHeight: 34,
  },
  searchText: {
    flex: 1,
    marginLeft: 12,
  },
  searchTitle: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  searchSubtitle: {
    marginTop: 4,
    color: '#dcebdd',
    fontSize: 12,
  },
  arrow: {
    paddingHorizontal: 5,
    color: colors.white,
    fontSize: 22,
  },
  sectionHeading: {
    minHeight: 38,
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
  sampleLabel: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 18,
  },
  statCard: {
    flex: 1,
    minHeight: 83,
    justifyContent: 'center',
    paddingHorizontal: 11,
    paddingVertical: 12,
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderRadius: 15,
    borderWidth: 1,
  },
  statValue: {
    color: colors.green,
    fontSize: 23,
    fontWeight: '800',
  },
  statLabel: {
    marginTop: 3,
    color: colors.muted,
    fontSize: 10,
  },
  chartCard: {
    padding: 15,
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderRadius: 15,
    borderWidth: 1,
  },
  chartMetricRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  chartMetric: {
    color: colors.ink,
    fontSize: 19,
    fontWeight: '800',
  },
  chartCaption: {
    color: colors.muted,
    fontSize: 10,
  },
  barChart: {
    height: 118,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 7,
    marginTop: 10,
  },
  barColumn: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 5,
  },
  barValue: {
    color: colors.muted,
    fontSize: 9,
  },
  barTrack: {
    width: '100%',
    height: 78,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    backgroundColor: colors.pale,
    borderRadius: 6,
  },
  barFill: {
    width: '100%',
    backgroundColor: colors.green,
    borderRadius: 6,
  },
  barDay: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
  },
  stackedBar: {
    height: 12,
    flexDirection: 'row',
    overflow: 'hidden',
    backgroundColor: colors.pale,
    borderRadius: 7,
  },
  acceptedSegment: {
    backgroundColor: colors.green,
  },
  transitSegment: {
    backgroundColor: '#d29440',
  },
  requestedSegment: {
    height: '100%',
    backgroundColor: '#c9d2c8',
  },
  statusLegend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 13,
    marginTop: 13,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  acceptedDot: {
    backgroundColor: colors.green,
  },
  transitDot: {
    backgroundColor: '#d29440',
  },
  requestedDot: {
    backgroundColor: '#c9d2c8',
  },
  legendText: {
    color: colors.muted,
    fontSize: 10,
  },
  disclaimer: {
    marginTop: 15,
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bellBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellText: { fontSize: 17 },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#ba6c5a',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: { color: colors.white, fontSize: 10, fontWeight: '800' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    maxHeight: '70%',
    backgroundColor: colors.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: colors.ink },
  markAllText: { color: colors.green, fontSize: 12, fontWeight: '700' },
  closeModalText: { fontSize: 24, color: colors.muted, lineHeight: 24 },
  modalList: { gap: 8 },
  emptyNotif: { paddingVertical: 24, textAlign: 'center', color: colors.muted },
  notifItem: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    marginBottom: 8,
  },
  notifItemUnread: { backgroundColor: colors.pale, borderColor: '#b7ccb9' },
  notifTitle: { fontSize: 13, fontWeight: '700', color: colors.ink },
  notifMsg: { marginTop: 2, fontSize: 12, color: colors.muted },
});
