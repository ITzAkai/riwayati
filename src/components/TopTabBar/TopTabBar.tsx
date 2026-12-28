import { StyleSheet } from 'react-native';
import { TabBar, type Route, type TabBarProps } from 'react-native-tab-view';
import { useTheme } from '@hooks/persisted';

const TopTabBar = <T extends Route>({
  indicatorStyle,
  style,
  tabStyle,
  ...props
}: TabBarProps<T>) => {
  const theme = useTheme();
  const trackBg = theme.isDark
    ? 'rgba(255, 255, 255, 0.06)'
    : 'rgba(0, 0, 0, 0.05)';
  const trackBorder = theme.isDark
    ? 'rgba(255, 255, 255, 0.10)'
    : 'rgba(0, 0, 0, 0.06)';
  const activePillBg = theme.isDark
    ? 'rgba(255, 255, 255, 0.15)'
    : 'rgba(255, 255, 255, 0.92)';

  return (
    <TabBar
      {...props}
      style={[
        styles.track,
        {
          backgroundColor: trackBg,
          borderColor: trackBorder,
        },
        style,
      ]}
      tabStyle={[styles.tab, tabStyle]}
      indicatorStyle={[
        styles.pillIndicator,
        indicatorStyle,
        { backgroundColor: activePillBg },
      ]}
    />
  );
};

const styles = StyleSheet.create({
  track: {
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth * 2,
    padding: 3,
    elevation: 0,
    shadowOpacity: 0,
    overflow: 'hidden',
  },
  tab: {
    minHeight: 38,
    paddingVertical: 6,
    zIndex: 1,
  },
  pillIndicator: {
    height: '100%',
    borderRadius: 999,
    top: 0,
    zIndex: 0,
  },
});

export default TopTabBar;
