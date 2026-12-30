import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors } from '@/src/theme';

interface FieldfareMarkProps {
  size?: number;
}

export function FieldfareMark({ size = 35 }: FieldfareMarkProps) {
  return (
    <View
      style={[
        styles.mark,
        {
          width: size,
          height: size,
          borderRadius: size * (11 / 35),
        },
      ]}
    >
      <Svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24" fill="none">
        <Path
          d="M19.5 4.5c-7.7.2-12.4 2.8-12.4 8.1a4.9 4.9 0 0 0 4.8 4.8c5.4 0 7.4-5.3 7.6-12.9Z"
          stroke={colors.white}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.8"
        />
        <Path
          d="M4.5 20c2.4-4.9 5.5-7.9 10.1-10.5"
          stroke={colors.white}
          strokeLinecap="round"
          strokeWidth="1.8"
        />
      </Svg>
    </View>
  );
}

export default function FieldfareBrand() {
  return (
    <View style={styles.container}>
      <FieldfareMark />
      <Text style={styles.name}>Fieldfare</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  mark: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.green,
  },
  name: {
    color: colors.ink,
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
});
