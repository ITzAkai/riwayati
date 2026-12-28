import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import {
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Badge, Text } from 'react-native-paper';
import { ThemeColors } from '@theme/types';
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
  const [barWidth, setBarWidth] = useState(0);
  const count = Math.max(1, state.routes.length);
  const horizontalInset = 6;
  const tabWidth = barWidth > 0 ? (barWidth - horizontalInset * 2) / count : 0;

  const pillX = useRef(new Animated.Value(0)).current;
  const pillScale = useRef(new Animated.Value(1)).current;
  const isDragging = useRef(false);
  const startIndex = useRef(state.index);
  const dragX = useRef(0);

  useEffect(() => {
    if (tabWidth <= 0 || isDragging.current) return;
    const target = state.index * tabWidth;
    if (reduceAppAnimations) {
      pillX.setValue(target);
    } else {
      Animated.spring(pillX, {
        toValue: target,
        damping: 18,
        stiffness: 220,
        mass: 0.75,
        useNativeDriver: true,
      }).start();
    }
  }, [state.index, tabWidth, reduceAppAnimations, pillX]);

  const navigateToIndex = (index: number) => {
    const clamped = Math.max(0, Math.min(count - 1, index));
    const route = state.routes[clamped];
    if (!route) return;
    const event = navigation.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true,
    });
    if (clamped !== state.index && !event.defaultPrevented) {
      navigation.navigate(route.name, route.params);
    }
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          liquidGlass && tabWidth > 0 && Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderGrant: () => {
          isDragging.current = true;
          startIndex.current = state.index;
          dragX.current = state.index * tabWidth;
          Animated.spring(pillScale, {
            toValue: 1.08,
            damping: 14,
            stiffness: 280,
            useNativeDriver: true,
          }).start();
        },
        onPanResponderMove: (_, g) => {
          const maxX = Math.max(0, (count - 1) * tabWidth);
          const nextX = Math.max(0, Math.min(maxX, dragX.current + g.dx));
          pillX.setValue(nextX);
        },
        onPanResponderRelease: (_, g) => {
          isDragging.current = false;
          const maxX = Math.max(0, (count - 1) * tabWidth);
          const rawX = Math.max(0, Math.min(maxX, dragX.current + g.dx));
          const targetIdx = Math.round(rawX / tabWidth);
          Animated.parallel([
            Animated.spring(pillScale, {
              toValue: 1,
              damping: 16,
              stiffness: 260,
              useNativeDriver: true,
            }),
            Animated.spring(pillX, {
              toValue: targetIdx * tabWidth,
              damping: 18,
              stiffness: 220,
              mass: 0.75,
              useNativeDriver: true,
            }),
          ]).start();
          navigateToIndex(targetIdx);
        },
        onPanResponderTerminate: () => {
          isDragging.current = false;
          Animated.parallel([
            Animated.spring(pillScale, {
              toValue: 1,
              useNativeDriver: true,
            }),
            Animated.spring(pillX, {
              toValue: state.index * tabWidth,
              useNativeDriver: true,
            }),
          ]).start();
        },
      }),
    [liquidGlass, tabWidth, count, state.index, state.routes, navigation, pillX, pillScale],
  );

  const glassBorder = theme.isDark
    ? 'rgba(255, 255, 255, 0.20)'
    : 'rgba(0, 0, 0, 0.10)';
  const lensBg = theme.isDark
    ? 'rgba(255, 255, 255, 0.14)'
    : 'rgba(0, 0, 0, 0.08)';
  const lensBorder = theme.isDark
    ? 'rgba(255, 255, 255, 0.22)'
    : 'rgba(255, 255, 255, 0.75)';
  const inactiveIconColor = theme.isDark
    ? 'rgba(255, 255, 255, 0.80)'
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
        onLayout={e => setBarWidth(e.nativeEvent.layout.width)}
        {...panResponder.panHandlers}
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

        {tabWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.slidingLens,
              {
                left: horizontalInset,
                width: tabWidth,
                backgroundColor: lensBg,
                borderColor: liquidGlass ? lensBorder : 'transparent',
                transform: [{ translateX: pillX }, { scale: pillScale }],
              },
            ]}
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
            if (!reduceAppAnimations) {
              Animated.sequence([
                Animated.spring(pillScale, {
                  toValue: 1.07,
                  damping: 12,
                  stiffness: 320,
                  useNativeDriver: true,
                }),
                Animated.spring(pillScale, {
                  toValue: 1,
                  damping: 16,
                  stiffness: 260,
                  useNativeDriver: true,
                }),
              ]).start();
            }
            navigateToIndex(index);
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
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 18,
    elevation: 10,
  },
  capsuleWithLabels: {
    height: 68,
  },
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
  iconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    width: 44,
    height: 30,
  },
  label: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 1,
    textAlign: 'center',
  },
  pressable: {
    flex: 1,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  slidingLens: {
    position: 'absolute',
    top: 5,
    bottom: 5,
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
  },
  badge: {
    position: 'absolute',
    top: -5,
    end: -4,
    fontSize: 10,
    fontWeight: '700',
  },
});
