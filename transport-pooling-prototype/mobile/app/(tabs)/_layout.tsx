import { Tabs } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import AssistantWidget from '@/src/components/AssistantWidget';
import { FieldfareDataProvider, useFieldfareData } from '@/src/data/FieldfareDataContext';
import { useMobileLanguage } from '@/src/i18n/LanguageContext';
import { colors } from '@/src/theme';

function RoleTabs() {
  const { activeRole } = useFieldfareData();
  const { lang, t } = useMobileLanguage();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.green,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          height: 66,
          paddingTop: 6,
          paddingBottom: 8,
          paddingHorizontal: 4,
          backgroundColor: colors.white,
          borderTopColor: colors.line,
        },
        tabBarItemStyle: {
          minWidth: 0,
          paddingHorizontal: 2,
        },
        tabBarLabelStyle: {
          fontSize: lang === 'ta' ? 9 : 10,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: lang === 'ta' ? 'முகப்பு' : 'Home',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: 'house.fill', android: 'home', web: 'home' }}
              tintColor={color}
              size={20}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="find"
        options={{
          title:
            activeRole === 'driver'
              ? lang === 'ta'
                ? 'வழி'
                : 'Routes'
              : lang === 'ta'
                ? 'தேடு'
                : 'Find',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
              tintColor={color}
              size={20}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="trips"
        options={{
          title:
            activeRole === 'driver'
              ? lang === 'ta'
                ? 'பொருட்கள்'
                : 'Loads'
              : lang === 'ta'
                ? 'பயணம்'
                : 'Trips',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: 'shippingbox.fill', android: 'inventory_2', web: 'inventory_2' }}
              tintColor={color}
              size={20}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="tracking"
        options={{
          title: lang === 'ta' ? 'கண்காணி' : 'Track',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: 'location.fill', android: 'my_location', web: 'my_location' }}
              tintColor={color}
              size={20}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="contacts"
        options={{
          title: lang === 'ta' ? 'தொடர்பு' : 'Chat',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: 'phone.fill', android: 'call', web: 'call' }}
              tintColor={color}
              size={20}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('nav.profile'),
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: 'person.crop.circle', android: 'person', web: 'person' }}
              tintColor={color}
              size={20}
            />
          ),
        }}
      />
    </Tabs>
  );
}

export default function TabLayout() {
  return (
    <FieldfareDataProvider>
      <View style={styles.container}>
        <RoleTabs />
        <AssistantWidget />
      </View>
    </FieldfareDataProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
