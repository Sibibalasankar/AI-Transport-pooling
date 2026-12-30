import { Tabs } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import AssistantWidget from '@/src/components/AssistantWidget';
import { colors } from '@/src/theme';

export default function TabLayout() {
  return (
    <View style={styles.container}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.green,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: {
            height: 68,
            paddingTop: 7,
            paddingBottom: 8,
            backgroundColor: colors.white,
            borderTopColor: colors.line,
          },
          tabBarLabelStyle: {
            fontSize: 10,
            fontWeight: '600',
          },
        }}
      >
        <Tabs.Screen
          name="home"
          options={{
            title: 'Home',
            tabBarIcon: ({ color }) => (
              <SymbolView
                name={{
                  ios: 'house.fill',
                  android: 'home',
                  web: 'home',
                }}
                tintColor={color}
                size={22}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="find"
          options={{
            title: 'Find',
            tabBarIcon: ({ color }) => (
              <SymbolView
                name={{
                  ios: 'magnifyingglass',
                  android: 'search',
                  web: 'search',
                }}
                tintColor={color}
                size={22}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="trips"
          options={{
            title: 'Trips',
            tabBarIcon: ({ color }) => (
              <SymbolView
                name={{
                  ios: 'shippingbox.fill',
                  android: 'inventory_2',
                  web: 'inventory_2',
                }}
                tintColor={color}
                size={22}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="tracking"
          options={{
            title: 'Track',
            tabBarIcon: ({ color }) => (
              <SymbolView
                name={{
                  ios: 'location.fill',
                  android: 'my_location',
                  web: 'my_location',
                }}
                tintColor={color}
                size={22}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            tabBarIcon: ({ color }) => (
              <SymbolView
                name={{
                  ios: 'person.crop.circle',
                  android: 'person',
                  web: 'person',
                }}
                tintColor={color}
                size={22}
              />
            ),
          }}
        />
      </Tabs>
      <AssistantWidget />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
