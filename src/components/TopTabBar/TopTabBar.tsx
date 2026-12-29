import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { Route, TabBarProps } from 'react-native-tab-view';
import { useTheme } from '@hooks/persisted';

const TopTabBar = <T extends Route>({
  navigationState,
  jumpTo,
  options,
  style,
  tabStyle,
  activeColor,
  inactiveColor,
  scrollEnabled,
}: TabBarProps<T>) => {
  const theme = useTheme();
  const trackBg = theme.isDark
    ? 'rgba(255, 255, 255, 0.07)'
    : 'rgba(0, 0, 0, 0.05)';
  const trackBorder = theme.isDark
    ? 'rgba(255, 255, 255, 0.12)'
    : 'rgba(0, 0, 0, 0.07)';
  const activePillBg = theme.isDark
    ? 'rgba(255, 255, 255, 0.16)'
    : 'rgba(255, 255, 255, 0.94)';
  const activePillBorder = theme.isDark
    ? 'rgba(255, 255, 255, 0.22)'
    : 'rgba(0, 0, 0, 0.06)';

  const resolvedActiveColor = activeColor ?? theme.onSurface;
  const resolvedInactiveColor = inactiveColor ?? theme.onSurfaceVariant;

  const items = navigationState.routes.map((route, idx) => {
    const focused = navigationState.index === idx;
    const routeOptions = options?.[route.key];
    const color = focused ? resolvedActiveColor : resolvedInactiveColor;
    const labelText =
      routeOptions?.labelText ??
      (typeof route.title === 'string' ? route.title : route.key);

    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={routeOptions?.accessibilityLabel ?? labelText}
        onPress={() => {
          jumpTo(route.key);
        }}
        style={({ pressed }) => [
          scrollEnabled ? styles.scrollableTab : styles.equalTab,
          tabStyle,
          focused
            ? {
                backgroundColor: activePillBg,
                borderColor: activePillBorder,
                borderWidth: StyleSheet.hairlineWidth,
              }
            : null,
          pressed && !focused ? styles.pressed : null,
        ]}
      >
        {routeOptions?.label ? (
          routeOptions.label({
            route,
            labelText,
            focused,
            color,
            allowFontScaling: routeOptions.labelAllowFontScaling,
            style: routeOptions.labelStyle,
          })
        ) : (
          <Text
            numberOfLines={1}
            style={[
              styles.label,
              {
                color,
                fontWeight: focused ? '700' : '500',
              },
              routeOptions?.labelStyle,
            ]}
          >
            {labelText}
          </Text>
        )}
      </Pressable>
    );
  });

  if (scrollEnabled) {
    return (
      <View
        style={[
          styles.track,
          {
            backgroundColor: trackBg,
            borderColor: trackBorder,
          },
          style,
        ]}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {items}
        </ScrollView>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.track,
        styles.row,
        {
          backgroundColor: trackBg,
          borderColor: trackBorder,
        },
        style,
      ]}
    >
      {items}
    </View>
  );
};

const styles = StyleSheet.create({
  equalTab: {
    alignItems: 'center',
    borderRadius: 999,
    flex: 1,
    justifyContent: 'center',
    minHeight: 38,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  label: {
    fontSize: 13.5,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.72,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  scrollContent: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 2,
  },
  scrollableTab: {
    alignItems: 'center',
    borderRadius: 999,
    justifyContent: 'center',
    minHeight: 38,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  track: {
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth * 2,
    marginHorizontal: 16,
    marginVertical: 8,
    overflow: 'hidden',
    padding: 3,
  },
});

export default TopTabBar;
