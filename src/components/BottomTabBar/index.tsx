import React from 'react';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Pressable, View, StyleSheet } from 'react-native';
import { Badge, Text } from 'react-native-paper';
import { ThemeColors } from '@theme/types';
import Animated from 'react-native-reanimated';
import { useAppSettings } from '@hooks/persisted/useSettings';
import { LiquidGlassBackground } from '../../../modules/native-glass';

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

function CustomBottomTabBar({
  navigation,
  state,
  descriptors,
  insets,
  theme,
  showLabelsInNav,
  renderIcon,
}: CustomBottomTabBarProps) {
  const { reduceAppAnimations = false, liquidGlass = true } =
    useAppSettings();
  const glassBg = theme.isDark
    ? 'rgba(26, 26, 30, 0.72)'
    : 'rgba(248, 248, 252, 0.80)';
  const glassBorder = theme.isDark
    ? 'rgba(255, 255, 255, 0.18)'
    : 'rgba(0, 0, 0, 0.10)';
  const activePillBg = theme.isDark
    ? 'rgba(255, 255, 255, 0.14)'
    : 'rgba(0, 0, 0, 0.08)';
  const inactiveIconColor = theme.isDark
    ? 'rgba(255, 255, 255, 0.78)'
    : 'rgba(18, 18, 22, 0.62)';

  return (
    <View
      pointerEvents="box-none"
      style={[
        liquidGlass ? styles.floatingOuter : styles.classicWrapper,
        {
          backgroundColor: liquidGlass
            ? 'transparent'
            : theme.surface2 || theme.surface,
          paddingBottom: Math.max(insets?.bottom || 0, 10),
        },
      ]}
    >
      <View
        style={[
          liquidGlass ? styles.capsule : styles.classicBar,
          showLabelsInNav ? styles.capsuleWithLabels : null,
          {
            backgroundColor: 'transparent',
            borderColor: liquidGlass ? glassBorder : 'transparent',
          },
        ]}
      >
        {liquidGlass ? (
          <LiquidGlassBackground
            cornerRadius={34}
            isDark={theme.isDark}
            interactive={true}
          />
        ) : null}
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const label =
            typeof options.tabBarLabel === 'string'
              ? options.tabBarLabel
              : (options.title ?? route.name);
          const isFocused = state.index === index;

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

          const onLongPress = () => {
            navigation.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          const iconColor = isFocused ? theme.primary : inactiveIconColor;

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
              testID={options.tabBarButtonTestID}
              onPress={onPress}
              onLongPress={onLongPress}
              style={styles.pressable}
            >
              <Animated.View
                style={[
                  styles.activePill,
                  {
                    transitionProperty: ['opacity', 'backgroundColor'],
                    transitionDuration: reduceAppAnimations ? 0 : 200,
                    transitionTimingFunction: 'ease-out',
                    backgroundColor: isFocused ? activePillBg : 'transparent',
                    opacity: isFocused ? 1 : 0,
                  },
                ]}
              />
              <View style={styles.iconContainer}>
                {renderIcon({ color: iconColor, route })}
                {options.tabBarBadge != null ? (
                  <Badge
                    size={18}
                    style={[
                      styles.badge,
                      {
                        backgroundColor: theme.error,
                        color: theme.onError,
                      },
                      options.tabBarBadgeStyle,
                    ]}
                  >
                    {options.tabBarBadge}
                  </Badge>
                ) : null}
              </View>
              {showLabelsInNav && label ? (
                <Text
                  style={[
                    styles.label,
                    {
                      color: isFocused ? theme.primary : inactiveIconColor,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {label}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default CustomBottomTabBar;
export type { CustomBottomTabBarProps };

const styles = StyleSheet.create({
  classicBar: {
    alignItems: 'center',
    flexDirection: 'row',
    height: 60,
    paddingHorizontal: 6,
  },
  classicWrapper: {
    paddingTop: 6,
  },
  floatingOuter: {
    bottom: 0,
    left: 0,
    paddingHorizontal: 14,
    paddingTop: 6,
    position: 'absolute',
    right: 0,
  },
  outerWrapper: {
    paddingHorizontal: 14,
    paddingTop: 6,
  },
  capsule: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 34,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    paddingHorizontal: 6,
    paddingVertical: 5,
    height: 60,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 10,
  },
  capsuleWithLabels: {
    height: 68,
  },
  pressable: {
    flex: 1,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  activePill: {
    position: 'absolute',
    top: 0,
    left: 2,
    right: 2,
    bottom: 0,
    borderRadius: 28,
  },
  iconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    width: 44,
    height: 30,
  },
  badge: {
    position: 'absolute',
    top: -5,
    end: -4,
    fontSize: 10,
    fontWeight: '700',
  },
  label: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 1,
    textAlign: 'center',
  },
});
