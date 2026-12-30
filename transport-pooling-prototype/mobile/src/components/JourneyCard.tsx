import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/src/theme';

interface JourneyCardProps {
  from: string;
  to: string;
  time: string;
  capacity: string;
  price: string;
  status?: string;
  actionLabel: string;
  onAction: () => void;
}

export default function JourneyCard({
  from,
  to,
  time,
  capacity,
  price,
  status,
  actionLabel,
  onAction,
}: JourneyCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.route}>
        <Text numberOfLines={1} style={styles.city}>{from}</Text>
        <Text style={styles.routeArrow}>→</Text>
        <Text numberOfLines={1} style={styles.city}>{to}</Text>
      </View>
      <Text style={styles.time}>{time}</Text>
      <View style={styles.details}>
        <Text style={styles.detail}>{capacity}</Text>
        <Text style={styles.price}>{price}</Text>
      </View>
      <View style={styles.footer}>
        {status ? <Text style={styles.status}>{status}</Text> : <View />}
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <Text style={styles.actionText}>{actionLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 12,
    padding: 16,
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderRadius: 15,
    borderWidth: 1,
  },
  route: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  city: {
    flexShrink: 1,
    color: colors.ink,
    fontSize: 15,
    fontWeight: '700',
  },
  routeArrow: {
    color: colors.green,
    fontSize: 16,
  },
  time: {
    marginTop: 8,
    color: colors.muted,
    fontSize: 12,
  },
  details: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  detail: {
    color: colors.ink,
    fontSize: 12,
  },
  price: {
    color: colors.green,
    fontSize: 12,
    fontWeight: '700',
  },
  footer: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  status: {
    color: colors.green,
    fontSize: 11,
    fontWeight: '700',
  },
  action: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 12,
    backgroundColor: colors.pale,
    borderRadius: 9,
  },
  pressed: {
    opacity: 0.75,
  },
  actionText: {
    color: colors.green,
    fontSize: 11,
    fontWeight: '700',
  },
});
