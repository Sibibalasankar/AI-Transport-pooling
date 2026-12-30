import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import FieldfareButton from '@/src/components/FieldfareButton';
import { FieldfareMark } from '@/src/components/FieldfareBrand';
import { colors } from '@/src/theme';

export default function WelcomeScreen() {
  const logoProgress = useRef(new Animated.Value(0)).current;
  const copyProgress = useRef(new Animated.Value(0)).current;
  const routeProgress = useRef(new Animated.Value(0)).current;
  const buttonProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const reveal = Animated.stagger(150, [
      Animated.spring(logoProgress, {
        toValue: 1,
        useNativeDriver: true,
        speed: 15,
        bounciness: 7,
      }),
      Animated.timing(copyProgress, {
        toValue: 1,
        duration: 520,
        useNativeDriver: true,
      }),
      Animated.timing(routeProgress, {
        toValue: 1,
        duration: 520,
        useNativeDriver: true,
      }),
      Animated.timing(buttonProgress, {
        toValue: 1,
        duration: 480,
        useNativeDriver: true,
      }),
    ]);

    reveal.start();
    return () => reveal.stop();
  }, [buttonProgress, copyProgress, logoProgress, routeProgress]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <LinearGradient
        colors={['#f4faf2', '#e4f1e2', '#cfe5d1']}
        end={{ x: 1, y: 1 }}
        locations={[0, 0.55, 1]}
        start={{ x: 0, y: 0 }}
        style={styles.screen}
      >
        <Animated.View
          style={[
            styles.brand,
            {
              opacity: logoProgress,
              transform: [
                {
                  scale: logoProgress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.72, 1],
                  }),
                },
                {
                  translateY: logoProgress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [12, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <FieldfareMark size={43} />
          <Text style={styles.brandName}>Fieldfare</Text>
        </Animated.View>

        <View style={styles.center}>
          <Animated.View
            style={[
              styles.copy,
              {
                opacity: copyProgress,
                transform: [
                  {
                    translateY: copyProgress.interpolate({
                      inputRange: [0, 1],
                      outputRange: [20, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <Text style={styles.eyebrow}>GOOD JOURNEYS, SHARED</Text>
            <Text style={styles.title}>
              Move your harvest,{' '}
              <Text style={styles.titleAccent}>together.</Text>
            </Text>
            <Text style={styles.description}>
              Share the ride. Bring fresh harvests closer to market.
            </Text>
          </Animated.View>

          <Animated.View
            style={[
              styles.route,
              {
                opacity: routeProgress,
                transform: [
                  {
                    translateY: routeProgress.interpolate({
                      inputRange: [0, 1],
                      outputRange: [14, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <View style={styles.routeStops}>
              <View style={styles.stop}>
                <View style={styles.stopDot} />
                <Text style={styles.stopLabel}>Farm</Text>
              </View>
              <View style={styles.routeLine} />
              <View style={styles.stop}>
                <View style={styles.stopDot} />
                <Text style={styles.stopLabel}>Shared ride</Text>
              </View>
              <View style={styles.routeLine} />
              <View style={styles.stop}>
                <View style={[styles.stopDot, styles.stopDotEnd]} />
                <Text style={styles.stopLabel}>Market</Text>
              </View>
            </View>
          </Animated.View>
        </View>

        <Animated.View
          style={[
            styles.action,
            {
              opacity: buttonProgress,
              transform: [
                {
                  translateY: buttonProgress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [12, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <FieldfareButton
            label="Get started"
            onPress={() => router.replace('/(tabs)/home')}
          />
          <Text style={styles.footnote}>
            Shared transport for every harvest
          </Text>
        </Animated.View>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  screen: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 25,
    paddingTop: 16,
    paddingBottom: 20,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandName: {
    color: colors.ink,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  center: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  copy: {
    alignItems: 'center',
  },
  eyebrow: {
    color: colors.green,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  title: {
    marginTop: 17,
    color: colors.ink,
    fontSize: 40,
    fontWeight: '800',
    letterSpacing: -1.7,
    lineHeight: 47,
    textAlign: 'center',
  },
  titleAccent: {
    color: colors.green,
  },
  description: {
    maxWidth: 300,
    marginTop: 13,
    color: colors.muted,
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
  },
  route: {
    marginTop: 42,
  },
  routeStops: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  stop: {
    width: 72,
    alignItems: 'center',
    gap: 9,
  },
  stopDot: {
    width: 15,
    height: 15,
    backgroundColor: colors.green,
    borderColor: '#cfe2ce',
    borderRadius: 8,
    borderWidth: 3,
  },
  stopDotEnd: {
    backgroundColor: '#d29440',
    borderColor: '#f1dfbf',
  },
  routeLine: {
    height: 2,
    flex: 1,
    marginTop: 6,
    backgroundColor: '#d8e5d7',
  },
  stopLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
  },
  action: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  footnote: {
    marginTop: 13,
    color: colors.muted,
    fontSize: 10,
    textAlign: 'center',
  },
});
