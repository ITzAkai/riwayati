import React from 'react';
import { Pressable, StatusBar, StyleSheet, View } from 'react-native';
import { Appbar as PaperAppbar } from 'react-native-paper';
import Icon from '@react-native-vector-icons/material-design-icons';
import { ThemeColors } from '../../theme/types';
import { LiquidGlassBackground } from '../../../modules/native-glass';

interface AppbarProps {
  title: string;
  handleGoBack?: () => void;
  theme: ThemeColors;
  mode?: 'small' | 'medium' | 'large' | 'center-aligned';
  children?: React.ReactNode;
}

const Appbar: React.FC<AppbarProps> = ({
  title,
  handleGoBack,
  theme,
  mode = 'large',
  children,
}) => {
  const glassFill = theme.isDark
    ? 'rgba(255, 255, 255, 0.08)'
    : 'rgba(0, 0, 0, 0.06)';
  const glassBorder = theme.isDark
    ? 'rgba(255, 255, 255, 0.14)'
    : 'rgba(0, 0, 0, 0.08)';

  const effectiveMode = handleGoBack && mode === 'large' ? 'small' : mode;

  return (
    <PaperAppbar.Header
      style={[styles.header, { backgroundColor: theme.background }]}
      statusBarHeight={StatusBar.currentHeight ?? undefined}
      mode={effectiveMode}
    >
      {handleGoBack && (
        <View style={styles.backWrapper}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={handleGoBack}
            style={({ pressed }) => [
              styles.backCircle,
              {
                borderColor: glassBorder,
                opacity: pressed ? 0.65 : 1,
              },
            ]}
          >
            <LiquidGlassBackground
              cornerRadius={20}
              isDark={theme.isDark}
              interactive={true}
            />
            <Icon name="chevron-left" size={26} color={theme.onSurface} />
          </Pressable>
        </View>
      )}
      <PaperAppbar.Content
        title={title}
        titleStyle={[
          styles.title,
          effectiveMode === 'large' ? styles.largeTitle : null,
          { color: theme.onSurface },
        ]}
      />
      {children}
    </PaperAppbar.Header>
  );
};

export default Appbar;

const styles = StyleSheet.create({
  header: {
    elevation: 0,
  },
  backWrapper: {
    marginLeft: 12,
    marginRight: 4,
  },
  backCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  largeTitle: {
    fontSize: 30,
  },
});
