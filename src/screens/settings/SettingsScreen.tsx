import { ScrollView, StyleSheet, View } from 'react-native';

import { Appbar, List, SafeAreaView } from '@components';
import { useTheme } from '@hooks/persisted';

import { getString } from '@i18n/translations';
import { SettingsScreenProps } from '@navigators/types';

const SettingsScreen = ({ navigation }: SettingsScreenProps) => {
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

  return (
    <SafeAreaView excludeTop>
      <Appbar
        mode="small"
        title={getString('common.settings')}
        handleGoBack={navigation.goBack}
        theme={theme}
      />
      <ScrollView
        style={[{ backgroundColor: theme.background }, styles.flex]}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={cardStyle}>
          <List.Item
            title={getString('generalSettings')}
            icon="tune"
            right="chevron-right"
            onPress={() =>
              navigation.navigate('SettingsStack', {
                screen: 'GeneralSettings',
              })
            }
            theme={theme}
          />
          <List.Divider theme={theme} />
          <List.Item
            title={getString('appearance')}
            icon="palette-outline"
            right="chevron-right"
            onPress={() =>
              navigation.navigate('SettingsStack', {
                screen: 'AppearanceSettings',
              })
            }
            theme={theme}
          />
          <List.Divider theme={theme} />
          <List.Item
            title={getString('library')}
            icon="bookshelf"
            right="chevron-right"
            onPress={() =>
              navigation.navigate('SettingsStack', {
                screen: 'LibrarySettings',
              })
            }
            theme={theme}
          />
          <List.Divider theme={theme} />
          <List.Item
            title={getString('readerSettings.title')}
            icon="book-open-outline"
            right="chevron-right"
            onPress={() =>
              navigation.navigate('SettingsStack', {
                screen: 'ReaderSettings',
              })
            }
            theme={theme}
          />
        </View>

        <View style={cardStyle}>
          <List.Item
            title="Repositories"
            icon="github"
            right="chevron-right"
            onPress={() =>
              navigation.navigate('SettingsStack', {
                screen: 'RespositorySettings',
              })
            }
            theme={theme}
          />
          <List.Divider theme={theme} />
          <List.Item
            title={getString('tracking')}
            icon="sync"
            right="chevron-right"
            onPress={() =>
              navigation.navigate('SettingsStack', {
                screen: 'TrackerSettings',
              })
            }
            theme={theme}
          />
          <List.Divider theme={theme} />
          <List.Item
            title={getString('common.backup')}
            icon="cloud-upload-outline"
            right="chevron-right"
            onPress={() =>
              navigation.navigate('SettingsStack', {
                screen: 'BackupSettings',
              })
            }
            theme={theme}
          />
        </View>

        <View style={cardStyle}>
          <List.Item
            title="Custom Code"
            icon="code-braces"
            right="chevron-right"
            onPress={() => navigation.navigate('CustomCode')}
            theme={theme}
          />
          <List.Divider theme={theme} />
          <List.Item
            title={getString('genreStats.taxonomyTitle')}
            icon="tag-multiple-outline"
            right="chevron-right"
            onPress={() =>
              navigation.navigate('SettingsStack', {
                screen: 'GenreTaxonomy',
              })
            }
            theme={theme}
          />
          <List.Divider theme={theme} />
          <List.Item
            title="Storage"
            icon="database-outline"
            right="chevron-right"
            onPress={() =>
              navigation.navigate('SettingsStack', {
                screen: 'StorageSettings',
              })
            }
            theme={theme}
          />
          <List.Divider theme={theme} />
          <List.Item
            title={getString('advancedSettings')}
            icon="code-tags"
            right="chevron-right"
            onPress={() =>
              navigation.navigate('SettingsStack', {
                screen: 'AdvancedSettings',
              })
            }
            theme={theme}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default SettingsScreen;

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth * 2,
    marginHorizontal: 16,
    marginBottom: 14,
    overflow: 'hidden',
  },
  flex: { flex: 1 },
  scrollContent: {
    paddingTop: 8,
    paddingBottom: 28,
  },
});
