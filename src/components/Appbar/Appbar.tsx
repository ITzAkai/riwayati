import React from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { Appbar as PaperAppbar } from 'react-native-paper';
import { ThemeColors } from '../../theme/types';
import { GlassButton } from '../LiquidGlass';
import { getString } from '@i18n/translations';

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
  const effectiveMode = handleGoBack && mode === 'large' ? 'small' : mode;

  return (
    <PaperAppbar.Header
      style={[styles.header, { backgroundColor: theme.background }]}
      statusBarHeight={StatusBar.currentHeight ?? undefined}
      mode={effectiveMode}
    >
      {handleGoBack && (
        <View style={styles.backWrapper}>
          <GlassButton
            accessibilityLabel={getString('common.back')}
            icon="chevron-left"
            iconSize={26}
            onPress={handleGoBack}
            size={40}
            theme={theme}
          />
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
  title: {
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  largeTitle: {
    fontSize: 30,
  },
});
