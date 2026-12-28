import { Image, StyleSheet, Text, View } from 'react-native';

import { Appbar } from '@components';
import { AboutScreenProps, MoreStackScreenProps } from '@navigators/types';
import { ThemeColors } from '@theme/types';

interface MoreHeaderProps {
  title: string;
  navigation:
    | AboutScreenProps['navigation']
    | MoreStackScreenProps['navigation'];
  theme: ThemeColors;
  goBack?: boolean;
}

export const MoreHeader = ({
  title,
  navigation,
  theme,
  goBack,
}: MoreHeaderProps) => (
  <>
    <Appbar
      title={title}
      handleGoBack={goBack ? navigation.goBack : undefined}
      mode="small"
      theme={theme}
    />
    <View style={[styles.logoContainer, { backgroundColor: theme.background }]}>
      <Image
        source={require('../../../../assets/native/riwayati_icon.png')}
        style={[
          styles.logo,
          {
            borderColor: theme.isDark
              ? 'rgba(255, 255, 255, 0.14)'
              : 'rgba(0, 0, 0, 0.08)',
          },
        ]}
      />
      <Text style={[styles.appName, { color: theme.onSurface }]}>Riwayati</Text>
      <Text style={[styles.arabicName, { color: theme.primary }]}>رواياتي</Text>
    </View>
  </>
);

const styles = StyleSheet.create({
  appName: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
    marginTop: 12,
  },
  arabicName: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 2,
  },
  logo: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth * 2,
    height: 86,
    width: 86,
  },
  logoContainer: {
    alignItems: 'center',
    paddingBottom: 20,
    paddingTop: 4,
  },
});
