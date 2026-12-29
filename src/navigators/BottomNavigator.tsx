import { useCallback, useMemo } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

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
import Icon from '@react-native-vector-icons/material-design-icons';
import { MaterialDesignIconName } from '@type/icon';
import { BottomTabBar } from '@components';

const Tab = createBottomTabNavigator<BottomNavigatorParamList>();

const icons: Record<string, MaterialDesignIconName> = {
  Library: 'bookmark-box-multiple',
  Updates: 'alert-decagram-outline',
  History: 'history',
  Browse: 'compass-outline',
  More: 'dots-horizontal',
};

const renderIcon = ({
  color,
  route,
}: {
  route: { name: string };
  color: string;
}) => <Icon name={icons[route.name]} color={color} size={24} />;

/** iOS has its own version in `BottomNavigator.ios.tsx`. */
const BottomNavigator = () => {
  const theme = useTheme();

  const {
    showHistoryTab = true,
    showUpdatesTab = true,
    showLabelsInNav = false,
    reduceAppAnimations = false,
  } = useAppSettings();

  const filteredInstalledPlugins = useFilteredInstalledPlugins();
  const pluginsWithUpdate = useMemo(
    () => filteredInstalledPlugins.filter(p => p.hasUpdate).length,
    [filteredInstalledPlugins],
  );

  const renderTabBar = useCallback(
    (props: any) => (
      <BottomTabBar
        {...props}
        theme={theme}
        showLabelsInNav={showLabelsInNav}
        renderIcon={renderIcon}
      />
    ),
    [theme, showLabelsInNav],
  );

  return (
    <Tab.Navigator
      screenOptions={() => ({
        headerShown: false,
        animation: 'fade',
        transitionSpec: reduceAppAnimations
          ? { animation: 'timing', config: { duration: 0 } }
          : undefined,
        lazy: true,
        tabBarBadgeStyle: {
          backgroundColor: theme.error,
          color: theme.onError,
        },
      })}
      tabBar={renderTabBar}
    >
      <Tab.Screen
        name="Library"
        component={Library}
        options={{ title: getString('library') }}
      />
      {showUpdatesTab ? (
        <Tab.Screen
          name="Updates"
          component={Updates}
          options={{ title: getString('updates') }}
        />
      ) : null}
      {showHistoryTab ? (
        <Tab.Screen
          name="History"
          component={History}
          options={{ title: getString('history') }}
        />
      ) : null}
      <Tab.Screen
        name="Browse"
        component={Browse}
        options={{
          title: getString('browse'),
          freezeOnBlur: false,
          tabBarBadge: pluginsWithUpdate
            ? pluginsWithUpdate.toString()
            : undefined,
        }}
      />
      <Tab.Screen
        name="More"
        component={More}
        options={{ title: getString('more') }}
      />
    </Tab.Navigator>
  );
};

export default BottomNavigator;
