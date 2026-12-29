import type { ComponentType, ReactNode } from 'react';
import { Platform, type StyleProp, type ViewStyle } from 'react-native';
import { requireNativeViewManager } from 'expo-modules-core';

export interface NativeGlassProps {
  children?: ReactNode;
  cornerRadius: number;
  interactive: boolean;
  isDark: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Holds its children inside UIGlassEffect on iOS 26 and later, and inside a
 * blur before that. Null on other platforms.
 */
export const NativeGlassView: ComponentType<NativeGlassProps> | null =
  Platform.OS === 'ios' ? requireNativeViewManager('NativeGlassModule') : null;

export const isLiquidGlassSupported =
  NativeGlassView !== null &&
  Number.parseInt(String(Platform.Version), 10) >= 26;
