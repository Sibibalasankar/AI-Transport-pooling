import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text } from 'react-native';

import { colors } from '@/src/theme';

interface FieldfareButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
}

export default function FieldfareButton({
  label,
  onPress,
  variant = 'primary',
}: FieldfareButtonProps) {
  const secondary = variant === 'secondary';

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondaryButton,
        pressed && styles.pressed,
      ]}
    >
      <LinearGradient
        colors={
          secondary
            ? ['#edf7ec', '#d2e8d1']
            : [colors.greenLight, colors.greenDark]
        }
        end={{ x: 1, y: 1 }}
        start={{ x: 0, y: 0 }}
        style={[styles.fill, secondary && styles.secondaryFill]}
      >
        <Text style={[styles.label, secondary && styles.secondaryLabel]}>{label}</Text>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 56,
    borderRadius: 11,
    overflow: 'hidden',
  },
  secondaryButton: {
    minHeight: 42,
  },
  fill: {
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryFill: {
    minHeight: 42,
    paddingHorizontal: 12,
  },
  pressed: {
    opacity: 0.82,
  },
  label: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryLabel: {
    color: colors.green,
    fontSize: 12,
  },
});
