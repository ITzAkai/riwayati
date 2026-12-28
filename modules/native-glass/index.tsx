import React from 'react';
import {
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { requireNativeViewManager } from 'expo-modules-core';

interface NativeGlassProps {
  cornerRadius?: number;
  isDark?: boolean;
  interactive?: boolean;
  pointerEvents?: 'box-none' | 'none' | 'box-only' | 'auto';
  style?: StyleProp<ViewStyle>;
}

let NativeGlassNative: React.ComponentType<NativeGlassProps> | null = null;
if (Platform.OS === 'ios') {
  try {
    NativeGlassNative = requireNativeViewManager(
      'NativeGlassModule',
    ) as React.ComponentType<NativeGlassProps>;
  } catch {
    NativeGlassNative = null;
  }
}

/**
 * Renders Apple's real native iOS 26 Liquid Glass (UIGlassEffect) when available,
 * UIBlurEffect (.systemThinMaterial) on iOS 15-25, and a translucent fallback
 * on Android/web/tests.
 */
export function LiquidGlassBackground({
  cornerRadius = 24,
  isDark = true,
  interactive = true,
  style,
}: Omit<NativeGlassProps, 'pointerEvents'>) {
  if (NativeGlassNative) {
    return (
      <NativeGlassNative
        cornerRadius={cornerRadius}
        isDark={isDark}
        interactive={interactive}
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, style]}
      />
    );
  }

  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          borderRadius: cornerRadius,
          backgroundColor: isDark
            ? 'rgba(22, 22, 26, 0.88)'
            : 'rgba(248, 248, 252, 0.92)',
        },
        style,
      ]}
    />
  );
}
