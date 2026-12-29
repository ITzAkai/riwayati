import React from 'react';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { Badge, Text } from 'react-native-paper';
import { ThemeColors } from '@theme/types';

interface CustomBottomTabBarProps extends BottomTabBarProps {
  theme: ThemeColors;
  showLabelsInNav: boolean;
  renderIcon: ({
    color,
    route,
  }: {
    route: { name: string };
    color: string;
  }) => React.ReactNode;
}

/** Tab bar for platforms without the native one; iOS uses Apple's. */
function CustomBottomTabBar({
  navigation,
  state,
  descriptors,
  insets,
  theme,
  showLabelsInNav,
  renderIcon,
}: CustomBottomTabBarProps) {
  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: theme.surface2 || theme.surface,
          paddingBottom: Math.max(insets?.bottom || 0, 10),
        },
      ]}
    >
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const label =
          typeof options.tabBarLabel === 'string'
            ? options.tabBarLabel
            : (options.title ?? route.name);
        const isFocused = state.index === index;
        const color = isFocused ? theme.primary : theme.onSurfaceVariant;

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name, route.params);
          }
        };

        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: isFocused }}
            accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
            testID={options.tabBarButtonTestID}
            onPress={onPress}
            onLongPress={() =>
              navigation.emit({ type: 'tabLongPress', target: route.key })
            }
            style={styles.pressable}
          >
            <View style={styles.iconContainer}>
              {renderIcon({ color, route })}
              {options.tabBarBadge != null ? (
                <Badge
                  size={18}
                  style={[
                    styles.badge,
                    { backgroundColor: theme.error, color: theme.onError },
                    options.tabBarBadgeStyle,
                  ]}
                >
                  {options.tabBarBadge}
                </Badge>
              ) : null}
            </View>
            {showLabelsInNav && label ? (
              <Text style={[styles.label, { color }]} numberOfLines={1}>
                {label}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export default CustomBottomTabBar;
export type { CustomBottomTabBarProps };

const styles = StyleSheet.create({
  badge: {
    end: -4,
    fontSize: 10,
    fontWeight: '700',
    position: 'absolute',
    top: -5,
  },
  bar: {
    flexDirection: 'row',
    paddingHorizontal: 6,
    paddingTop: 6,
  },
  iconContainer: {
    alignItems: 'center',
    height: 30,
    justifyContent: 'center',
    width: 44,
  },
  label: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 1,
    textAlign: 'center',
  },
  pressable: {
    alignItems: 'center',
    flex: 1,
    height: 60,
    justifyContent: 'center',
  },
});
