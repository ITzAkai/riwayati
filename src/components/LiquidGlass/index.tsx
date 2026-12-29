import type { ReactNode } from 'react';
import {
  Pressable,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import Icon from '@react-native-vector-icons/material-design-icons';

import { useAppSettings } from '@hooks/persisted/useSettings';
import type { ThemeColors } from '@theme/types';
import type { MaterialDesignIconName } from '@type/icon';
import {
  isLiquidGlassSupported,
  NativeGlassView,
} from '../../../modules/native-glass';

interface LiquidGlassProps {
  children?: ReactNode;
  cornerRadius: number;
  /** Whether the glass reacts to touches. Leave off for panels and labels. */
  interactive?: boolean;
  isDark: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Apple's Liquid Glass around its children, which have to be inside the glass
 * for it to see their touches. Before iOS 26 it is a blur, and a flat
 * translucent surface elsewhere or when Liquid Glass is turned off.
 */
export const LiquidGlass = ({
  children,
  cornerRadius,
  interactive = true,
  isDark,
  style,
}: LiquidGlassProps) => {
  const { liquidGlass = true } = useAppSettings();

  if (NativeGlassView && liquidGlass) {
    return (
      <NativeGlassView
        cornerRadius={cornerRadius}
        interactive={interactive}
        isDark={isDark}
        style={style}
      >
        {children}
        {isLiquidGlassSupported || cornerRadius === 0 ? null : (
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              styles.border,
              isDark ? styles.darkBorder : styles.lightBorder,
              { borderRadius: cornerRadius },
            ]}
          />
        )}
      </NativeGlassView>
    );
  }

  return (
    <View
      style={[
        cornerRadius > 0 && styles.border,
        styles.clip,
        isDark ? styles.darkBorder : styles.lightBorder,
        isDark ? styles.darkSurface : styles.lightSurface,
        style,
        { borderRadius: cornerRadius },
      ]}
    >
      {children}
    </View>
  );
};

interface GlassButtonProps {
  accessibilityLabel: string;
  disabled?: boolean;
  icon: MaterialDesignIconName;
  iconColor?: string;
  iconSize: number;
  onLongPress?: () => void;
  onPress: () => void;
  size: number;
  theme: ThemeColors;
}

/** Round icon button made of Liquid Glass. */
export const GlassButton = ({
  accessibilityLabel,
  disabled,
  icon,
  iconColor,
  iconSize,
  onLongPress,
  onPress,
  size,
  theme,
}: GlassButtonProps) => (
  <Pressable
    accessibilityLabel={accessibilityLabel}
    accessibilityRole="button"
    disabled={disabled}
    onLongPress={onLongPress}
    onPress={onPress}
    // Fading a view that holds glass turns the effect off, and the glass
    // already answers touches itself.
    style={({ pressed }) =>
      pressed && !isLiquidGlassSupported ? styles.pressed : undefined
    }
  >
    <LiquidGlass
      cornerRadius={size / 2}
      interactive={!disabled}
      isDark={theme.isDark}
      style={[styles.button, { height: size, width: size }]}
    >
      <Icon
        color={iconColor ?? theme.onSurface}
        name={icon}
        size={iconSize}
        style={disabled ? styles.disabled : undefined}
      />
    </LiquidGlass>
  </Pressable>
);

const styles = StyleSheet.create({
  border: { borderWidth: StyleSheet.hairlineWidth },
  button: { alignItems: 'center', justifyContent: 'center' },
  clip: { overflow: 'hidden' },
  darkBorder: { borderColor: 'rgba(255, 255, 255, 0.22)' },
  darkSurface: { backgroundColor: 'rgba(22, 22, 26, 0.88)' },
  disabled: { opacity: 0.36 },
  lightBorder: { borderColor: 'rgba(0, 0, 0, 0.10)' },
  lightSurface: { backgroundColor: 'rgba(248, 248, 252, 0.92)' },
  pressed: { opacity: 0.72 },
});
