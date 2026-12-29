import { type ReactElement, useMemo } from 'react';
import {
  createNativeBottomTabNavigator,
  type NativeBottomTabIcon,
} from '@react-navigation/bottom-tabs/unstable';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import Library from '../screens/library/LibraryScreen';
import Updates from '../screens/updates/UpdatesScreen';
import History from '../screens/history/HistoryScreen';
import Browse from '../screens/browse/BrowseScreen';
import More from '../screens/more/MoreScreen';

import { getString } from '@i18n/translations';
import {
  useAppSettings,
  useFilteredInstalledPlugins,
  useTheme,
} from '@hooks/persisted';
import { BottomNavigatorParamList } from './types';

const Tab = createNativeBottomTabNavigator<BottomNavigatorParamList>();

type SymbolName = Extract<NativeBottomTabIcon, { type: 'sfSymbol' }>['name'];

const symbol =
  (name: SymbolName, selectedName: SymbolName = name) =>
  ({ focused }: { focused: boolean }): NativeBottomTabIcon => ({
    type: 'sfSymbol',
    name: focused ? selectedName : name,
  });

const icons = {
  library: symbol('books.vertical', 'books.vertical.fill'),
  updates: symbol('bell', 'bell.fill'),
  history: symbol('clock', 'clock.fill'),
  browse: symbol('safari', 'safari.fill'),
  more: symbol('ellipsis'),
};

/**
 * Measures the insets inside the tab, where UIKit counts the tab bar into the
 * bottom one. Screens pad their lists with it, since the bar floats over them.
 */
const withTabInsets = ({ children }: { children: ReactElement }) => (
  <SafeAreaProvider>{children}</SafeAreaProvider>
);

/** Apple's own tab bar, which is Liquid Glass from iOS 26 on. */
const BottomNavigator = () => {
  const theme = useTheme();
  const { showHistoryTab = true, showUpdatesTab = true } = useAppSettings();

  const filteredInstalledPlugins = useFilteredInstalledPlugins();
  const pluginsWithUpdate = useMemo(
    () => filteredInstalledPlugins.filter(p => p.hasUpdate).length,
    [filteredInstalledPlugins],
  );

  return (
    <Tab.Navigator
      screenLayout={withTabInsets}
      screenOptions={{
        lazy: true,
        // The screens pad themselves; UIKit adding the bar too would double it.
        overrideScrollViewContentInsetAdjustmentBehavior: false,
        tabBarActiveTintColor: theme.primary,
        tabBarBadgeStyle: {
          backgroundColor: theme.error,
          color: theme.onError,
        },
      }}
    >
      <Tab.Screen
        name="Library"
        component={Library}
        options={{ title: getString('library'), tabBarIcon: icons.library }}
      />
      {showUpdatesTab ? (
        <Tab.Screen
          name="Updates"
          component={Updates}
          options={{ title: getString('updates'), tabBarIcon: icons.updates }}
        />
      ) : null}
      {showHistoryTab ? (
        <Tab.Screen
          name="History"
          component={History}
          options={{ title: getString('history'), tabBarIcon: icons.history }}
        />
      ) : null}
      <Tab.Screen
        name="Browse"
        component={Browse}
        options={{
          title: getString('browse'),
          tabBarIcon: icons.browse,
          tabBarBadge: pluginsWithUpdate || undefined,
        }}
      />
      <Tab.Screen
        name="More"
        component={More}
        options={{ title: getString('more'), tabBarIcon: icons.more }}
      />
    </Tab.Navigator>
  );
};

export default BottomNavigator;
