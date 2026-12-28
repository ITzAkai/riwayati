import { ScrollView, StyleSheet, View } from 'react-native';

import * as Linking from 'expo-linking';
import { setStringAsync } from 'expo-clipboard';
import { version } from '../../../package.json';

import { getString } from '@i18n/translations';
import { useTheme } from '@hooks/persisted';
import { List, SafeAreaView } from '@components';
import { showToast } from '@utils/showToast';
import { MoreHeader } from './components/MoreHeader';
import { AboutScreenProps } from '@navigators/types';
import Config from '@env';

const GIT_HASH = Config.GIT_HASH;
const RELEASE_DATE = Config.RELEASE_DATE;
const BUILD_TYPE = Config.BUILD_TYPE;

const GITHUB_PROFILE = 'https://github.com/ITzAkai';
const GITHUB_REPO = 'https://github.com/ITzAkai/riwayati';
const GITHUB_RELEASES = 'https://github.com/ITzAkai/riwayati/releases/tag/ipa';
const DISCORD_USERNAME = 'umku';

const AboutScreen = ({ navigation }: AboutScreenProps) => {
  const theme = useTheme();
  const cardStyle = [
    styles.card,
    {
      backgroundColor: theme.isDark ? '#141416' : theme.surface,
      borderColor: theme.isDark
        ? 'rgba(255, 255, 255, 0.08)'
        : 'rgba(0, 0, 0, 0.06)',
    },
  ];

  function getBuildName() {
    if (!GIT_HASH || !RELEASE_DATE || !BUILD_TYPE) {
      return `Riwayati ${version}`;
    }
    const localDateTime = isNaN(Number(RELEASE_DATE))
      ? RELEASE_DATE
      : new Date(Number(RELEASE_DATE)).toLocaleString();
    if (BUILD_TYPE === 'Release') {
      return `v${version} (${localDateTime})`;
    }
    return `v${version} (${localDateTime}) • ${GIT_HASH}`;
  }

  const copyText = (value: string, label: string) => {
    setStringAsync(value);
    showToast(`${label} copied`);
  };

  return (
    <SafeAreaView excludeTop>
      <MoreHeader
        title={getString('common.about')}
        navigation={navigation}
        theme={theme}
        goBack={true}
      />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={cardStyle}>
          <List.Item
            title={getString('aboutScreen.version')}
            description={getBuildName()}
            icon="tag-outline"
            theme={theme}
            onPress={() => copyText(getBuildName(), 'Version')}
          />
          <List.Divider theme={theme} />
          <List.Item
            title={getString('aboutScreen.whatsNew')}
            description="Latest Riwayati releases"
            icon="star-four-points-outline"
            right="chevron-right"
            theme={theme}
            onPress={() => Linking.openURL(GITHUB_RELEASES)}
          />
        </View>

        <List.SubHeader theme={theme}>Developer</List.SubHeader>
        <View style={cardStyle}>
          <List.Item
            title="ITzAkai"
            description={GITHUB_PROFILE}
            icon="account-circle-outline"
            right="chevron-right"
            theme={theme}
            onPress={() => Linking.openURL(GITHUB_PROFILE)}
          />
          <List.Divider theme={theme} />
          <List.Item
            title="Discord"
            description={DISCORD_USERNAME}
            icon="message-text-outline"
            right="content-copy"
            theme={theme}
            onPress={() => copyText(DISCORD_USERNAME, 'Discord username')}
          />
          <List.Divider theme={theme} />
          <List.Item
            title="GitHub"
            description={GITHUB_REPO}
            icon="github"
            right="chevron-right"
            theme={theme}
            onPress={() => Linking.openURL(GITHUB_REPO)}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default AboutScreen;

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth * 2,
    marginHorizontal: 16,
    marginBottom: 12,
    overflow: 'hidden',
  },
  flex: { flex: 1 },
  scrollContent: {
    paddingBottom: 32,
  },
});
