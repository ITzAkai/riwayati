import { useEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { getString } from '@i18n/translations';

import { List, SafeAreaView, SwitchItem } from '@components';

import { MoreHeader } from './components/MoreHeader';
import { useLibrarySettings, useTheme } from '@hooks/persisted';
import { MoreStackScreenProps } from '@navigators/types';
import { QueuedBackgroundTask } from '@services/backgroundTasks';
import { useBackgroundTasks } from '@hooks/persisted/useBackgroundTasks';

const countTasks = (tasks: QueuedBackgroundTask[]) => tasks.length;

const MoreScreen = ({ navigation }: MoreStackScreenProps) => {
  const theme = useTheme();
  const taskCount = useBackgroundTasks(countTasks);
  const {
    incognitoMode = false,
    downloadedOnlyMode = false,
    setLibrarySettings,
  } = useLibrarySettings();

  const cardStyle = [
    styles.card,
    {
      backgroundColor: theme.isDark ? '#141416' : theme.surface,
      borderColor: theme.isDark
        ? 'rgba(255, 255, 255, 0.08)'
        : 'rgba(0, 0, 0, 0.06)',
    },
  ];

  const enableDownloadedOnlyMode = () =>
    setLibrarySettings({ downloadedOnlyMode: !downloadedOnlyMode });

  const enableIncognitoMode = () =>
    setLibrarySettings({ incognitoMode: !incognitoMode });

  return (
    <SafeAreaView excludeTop excludeBottom>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <MoreHeader
          title={''}
          navigation={navigation}
          theme={theme}
        />
        <View style={cardStyle}>
          <SwitchItem
            icon="cloud-off-outline"
            label={getString('moreScreen.downloadOnly')}
            description={getString('moreScreen.downloadOnlyDesc')}
            value={downloadedOnlyMode}
            onPress={enableDownloadedOnlyMode}
            theme={theme}
          />
          <List.Divider theme={theme} />
          <SwitchItem
            icon="glasses"
            label={getString('moreScreen.incognitoMode')}
            description={getString('moreScreen.incognitoModeDesc')}
            value={incognitoMode}
            onPress={enableIncognitoMode}
            theme={theme}
          />
        </View>

        <View style={cardStyle}>
          <List.Item
            title={'قارئ PDF (PDF Reader)'}
            description={'فتح ملفات PDF محلية + وضع النص و TTS'}
            icon="file-pdf-box"
            right="chevron-right"
            onPress={() =>
              navigation.navigate('MoreStack', {
                screen: 'PdfReader',
              })
            }
            theme={theme}
          />
          <List.Divider theme={theme} />
          <List.Item
            title={'Task Queue'}
            description={taskCount > 0 ? taskCount + ' remaining' : ''}
            icon="progress-download"
            right="chevron-right"
            onPress={() =>
              navigation.navigate('MoreStack', {
                screen: 'TaskQueue',
              })
            }
            theme={theme}
          />
          <List.Divider theme={theme} />
          <List.Item
            title={getString('common.downloads')}
            icon="folder-download"
            right="chevron-right"
            onPress={() =>
              navigation.navigate('MoreStack', {
                screen: 'Downloads',
              })
            }
            theme={theme}
          />
          <List.Divider theme={theme} />
          <List.Item
            title={getString('common.categories')}
            icon="label-outline"
            right="chevron-right"
            onPress={() =>
              navigation.navigate('MoreStack', {
                screen: 'Categories',
              })
            }
            theme={theme}
          />
          <List.Divider theme={theme} />
          <List.Item
            title={getString('statsScreen.title')}
            icon="chart-line"
            right="chevron-right"
            onPress={() =>
              navigation.navigate('MoreStack', {
                screen: 'Statistics',
              })
            }
            theme={theme}
          />
        </View>

        <View style={cardStyle}>
          <List.Item
            title={getString('common.settings')}
            icon="cog-outline"
            right="chevron-right"
            onPress={() =>
              navigation.navigate('MoreStack', {
                screen: 'SettingsStack',
                params: {
                  screen: 'Settings',
                },
              })
            }
            theme={theme}
          />
          <List.Divider theme={theme} />
          <List.Item
            title={getString('common.about')}
            icon="information-outline"
            right="chevron-right"
            onPress={() =>
              navigation.navigate('MoreStack', {
                screen: 'About',
              })
            }
            theme={theme}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default MoreScreen;

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth * 2,
    marginHorizontal: 16,
    marginBottom: 14,
    overflow: 'hidden',
  },
  scrollContent: {
    paddingBottom: 104,
  },
});
