import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassButton, LiquidGlass } from '@components/LiquidGlass';
import { getString } from '@i18n/translations';
import type { ThemeColors } from '@theme/types';

export type PdfReaderMode = 'pdf' | 'text';

interface PdfTopControlsProps {
  darkMode: boolean;
  mode: PdfReaderMode;
  onBack: () => void;
  onChangeMode: (mode: PdfReaderMode) => void;
  onCycleFontSize: () => void;
  onToggleDarkMode: () => void;
  theme: ThemeColors;
}

export const PdfTopControls = ({
  darkMode,
  mode,
  onBack,
  onChangeMode,
  onCycleFontSize,
  onToggleDarkMode,
  theme,
}: PdfTopControlsProps) => {
  const { top } = useSafeAreaInsets();
  const activeMode = {
    backgroundColor: theme.isDark
      ? 'rgba(255, 255, 255, 0.20)'
      : 'rgba(0, 0, 0, 0.10)',
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.topBar, { paddingTop: top + 8 }]}
    >
      <GlassButton
        accessibilityLabel={getString('common.back')}
        icon="chevron-left"
        iconSize={26}
        onPress={onBack}
        size={44}
        theme={theme}
      />
      <LiquidGlass
        cornerRadius={22}
        isDark={theme.isDark}
        style={styles.modePill}
      >
        {(['pdf', 'text'] as const).map(item => (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityState={{ selected: mode === item }}
            onPress={() => onChangeMode(item)}
            style={[styles.modeButton, mode === item && activeMode]}
          >
            <Text style={[styles.modeLabel, { color: theme.onSurface }]}>
              {item === 'pdf' ? 'PDF' : getString('pdfScreen.textMode')}
            </Text>
          </Pressable>
        ))}
      </LiquidGlass>
      {mode === 'pdf' ? (
        <GlassButton
          accessibilityLabel={getString('pdfScreen.darkPages')}
          icon={darkMode ? 'weather-night' : 'white-balance-sunny'}
          iconSize={22}
          onPress={onToggleDarkMode}
          size={44}
          theme={theme}
        />
      ) : (
        <GlassButton
          accessibilityLabel={getString('pdfScreen.textSize')}
          icon="format-size"
          iconSize={22}
          onPress={onCycleFontSize}
          size={44}
          theme={theme}
        />
      )}
    </View>
  );
};

interface PdfBottomControlsProps {
  canGoBack: boolean;
  canGoForward: boolean;
  isPlaying: boolean;
  onStep: (delta: number) => void;
  /** Only given in text mode. */
  onToggleTts?: () => void;
  pageLabel: string;
  theme: ThemeColors;
}

export const PdfBottomControls = ({
  canGoBack,
  canGoForward,
  isPlaying,
  onStep,
  onToggleTts,
  pageLabel,
  theme,
}: PdfBottomControlsProps) => {
  const { bottom } = useSafeAreaInsets();

  return (
    <View
      pointerEvents="box-none"
      style={[styles.bottomBar, { paddingBottom: Math.max(bottom, 14) }]}
    >
      {onToggleTts ? (
        <View pointerEvents="box-none" style={styles.row}>
          <GlassButton
            accessibilityLabel={getString(
              isPlaying ? 'common.pause' : 'pdfScreen.listen',
            )}
            icon={isPlaying ? 'pause' : 'play-circle-outline'}
            iconColor={isPlaying ? theme.primary : undefined}
            iconSize={25}
            onPress={onToggleTts}
            size={48}
            theme={theme}
          />
        </View>
      ) : null}
      <View pointerEvents="box-none" style={styles.row}>
        <GlassButton
          accessibilityLabel={getString('pdfScreen.previousPage')}
          disabled={!canGoBack}
          icon="chevron-left"
          iconSize={26}
          onPress={() => onStep(-1)}
          size={48}
          theme={theme}
        />
        <LiquidGlass
          cornerRadius={24}
          interactive={false}
          isDark={theme.isDark}
          style={styles.pagePill}
        >
          <Text style={[styles.pageText, { color: theme.onSurface }]}>
            {pageLabel}
          </Text>
        </LiquidGlass>
        <GlassButton
          accessibilityLabel={getString('pdfScreen.nextPage')}
          disabled={!canGoForward}
          icon="chevron-right"
          iconSize={26}
          onPress={() => onStep(1)}
          size={48}
          theme={theme}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  bottomBar: {
    bottom: 0,
    gap: 10,
    left: 0,
    paddingHorizontal: 14,
    position: 'absolute',
    right: 0,
  },
  modeButton: {
    alignItems: 'center',
    borderRadius: 999,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  modeLabel: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  modePill: {
    alignItems: 'center',
    flexDirection: 'row',
    height: 44,
    padding: 3,
  },
  pagePill: {
    alignItems: 'center',
    flex: 1,
    height: 48,
    justifyContent: 'center',
  },
  pageText: {
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  topBar: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    left: 0,
    paddingHorizontal: 14,
    position: 'absolute',
    right: 0,
    top: 0,
  },
});
