import { useState } from 'react';

import { TextInput } from 'react-native-paper';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';

import {
  deleteCachedNovels,
  useAppSettings,
  useTheme,
  useUserAgent,
} from '@hooks/persisted';
import { showToast } from '@utils/showToast';

import { getString } from '@i18n/translations';
import { useBoolean } from '@hooks';
import ConfirmationDialog from '@components/ConfirmationDialog/ConfirmationDialog';
import {
  deleteReadChaptersFromDb,
  clearUpdates,
} from '@database/queries/ChapterQueries';

import { Appbar, Dialog, List, SafeAreaView, SwitchItem } from '@components';
import { AdvancedSettingsScreenProps } from '@navigators/types';
import { getUserAgentSync } from 'react-native-device-info';
import CookieManager from '@preeternal/react-native-cookie-manager';
import { store } from '@plugins/helpers/storage';
import NativeDoh, { DohProviderId } from '@modules/native-doh';
import DohProviderDialog, { DOH_PROVIDERS } from './DohProviderDialog';
import { shareCrashLogs } from '@services/crashLogs';

const AdvancedSettings = ({ navigation }: AdvancedSettingsScreenProps) => {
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
  const [isSharingCrashLogs, setIsSharingCrashLogs] = useState(false);
  const clearCookies = () => {
    CookieManager.clearAll();
    store.clearAll();
    showToast(getString('webview.cookiesCleared'));
  };

  const { userAgent, setUserAgent } = useUserAgent();
  const { siteCheckPrompt = true, setAppSettings } = useAppSettings();
  const [userAgentInput, setUserAgentInput] = useState(userAgent);
  const [dohProvider, setDohProvider] = useState<DohProviderId>(
    NativeDoh?.getProvider() ?? 0,
  );
  /**
   * Confirm Clear Database Dialog
   */
  const [clearDatabaseDialog, setClearDatabaseDialog] = useState(false);
  const showClearDatabaseDialog = () => setClearDatabaseDialog(true);
  const hideClearDatabaseDialog = () => setClearDatabaseDialog(false);

  const [clearUpdatesDialog, setClearUpdatesDialog] = useState(false);
  const showClearUpdatesDialog = () => setClearUpdatesDialog(true);
  const hideClearUpdatesDialog = () => setClearUpdatesDialog(false);
  const handleClearUpdates = async () => {
    try {
      await clearUpdates();
      showToast(getString('advancedSettingsScreen.clearUpdatesMessage'));
    } catch (error) {
      showToast(error instanceof Error ? error.message : String(error));
    }
  };

  const handleShareCrashLogs = async () => {
    setIsSharingCrashLogs(true);
    try {
      await shareCrashLogs();
    } catch (error) {
      showToast(getString('advancedSettingsScreen.shareCrashLogsFailed'));
    } finally {
      setIsSharingCrashLogs(false);
    }
  };

  const {
    value: deleteReadChaptersDialog,
    setTrue: showDeleteReadChaptersDialog,
    setFalse: hideDeleteReadChaptersDialog,
  } = useBoolean();

  const {
    value: userAgentModalVisible,
    setTrue: showUserAgentModal,
    setFalse: hideUserAgentModal,
  } = useBoolean();

  const {
    value: dohProviderDialogVisible,
    setTrue: showDohProviderDialog,
    setFalse: hideDohProviderDialog,
  } = useBoolean();

  const dohProviderLabel =
    DOH_PROVIDERS.find(provider => provider.id === dohProvider)?.label ??
    DOH_PROVIDERS[0].label;

  return (
    <SafeAreaView excludeTop>
      <Appbar
        mode="small"
        title={getString('advancedSettings')}
        handleGoBack={() => navigation.goBack()}
        theme={theme}
      />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <List.Section>
          <List.SubHeader theme={theme}>
            {getString('advancedSettingsScreen.diagnostics')}
          </List.SubHeader>
          <View style={cardStyle}>
            <List.Item
              title={getString('advancedSettingsScreen.shareCrashLogs')}
              description={getString(
                'advancedSettingsScreen.shareCrashLogsDescription',
              )}
              right="chevron-right"
              disabled={isSharingCrashLogs}
              onPress={handleShareCrashLogs}
              theme={theme}
            />
          </View>
        </List.Section>
        <List.Section>
          <List.SubHeader theme={theme}>
            {getString('advancedSettingsScreen.dataManagement')}
          </List.SubHeader>
          <View style={cardStyle}>
            <List.Item
              title={getString('advancedSettingsScreen.clearCachedNovels')}
              description={getString(
                'advancedSettingsScreen.clearCachedNovelsDesc',
              )}
              right="chevron-right"
              onPress={showClearDatabaseDialog}
              theme={theme}
            />
            <List.Divider theme={theme} />
            <List.Item
              title={getString('advancedSettingsScreen.clearUpdatesTab')}
              description={getString(
                'advancedSettingsScreen.clearupdatesTabDesc',
              )}
              right="chevron-right"
              onPress={showClearUpdatesDialog}
              theme={theme}
            />
            <List.Divider theme={theme} />
            <List.Item
              title={getString('advancedSettingsScreen.deleteReadChapters')}
              right="chevron-right"
              onPress={showDeleteReadChaptersDialog}
              theme={theme}
            />
          </View>
        </List.Section>
        <List.Section>
          <List.SubHeader theme={theme}>
            {getString('advancedSettingsScreen.networking')}
          </List.SubHeader>
          <View style={cardStyle}>
            <List.Item
              title={getString('webview.clearCookies')}
              right="chevron-right"
              onPress={clearCookies}
              theme={theme}
            />
            <List.Divider theme={theme} />
            <SwitchItem
              label={getString('advancedSettingsScreen.siteCheckPrompt')}
              description={getString(
                'advancedSettingsScreen.siteCheckPromptDescription',
              )}
              value={siteCheckPrompt}
              onPress={() =>
                setAppSettings({ siteCheckPrompt: !siteCheckPrompt })
              }
              theme={theme}
            />
            {Platform.OS === 'android' && NativeDoh ? (
              <>
                <List.Divider theme={theme} />
                <List.Item
                  title={getString('advancedSettingsScreen.dnsOverHttps')}
                  description={dohProviderLabel}
                  right="chevron-right"
                  onPress={showDohProviderDialog}
                  theme={theme}
                />
              </>
            ) : null}
            <List.Divider theme={theme} />
            <List.Item
              title={getString('advancedSettingsScreen.userAgent')}
              description={userAgent}
              right="chevron-right"
              onPress={showUserAgentModal}
              theme={theme}
            />
          </View>
        </List.Section>
      </ScrollView>
      <ConfirmationDialog
        title={getString('advancedSettingsScreen.deleteReadChapters')}
        confirmLabel={getString('common.delete')}
        message={getString(
          'advancedSettingsScreen.deleteReadChaptersDialogTitle',
        )}
        visible={deleteReadChaptersDialog}
        onConfirm={deleteReadChaptersFromDb}
        onDismiss={hideDeleteReadChaptersDialog}
      />
      <ConfirmationDialog
        title={getString('advancedSettingsScreen.clearCachedNovels')}
        confirmLabel={getString('common.clear')}
        message={getString('advancedSettingsScreen.clearDatabaseWarning')}
        visible={clearDatabaseDialog}
        onConfirm={deleteCachedNovels}
        onDismiss={hideClearDatabaseDialog}
      />
      <ConfirmationDialog
        title={getString('advancedSettingsScreen.clearUpdatesTab')}
        confirmLabel={getString('common.clear')}
        message={getString('advancedSettingsScreen.clearUpdatesWarning')}
        visible={clearUpdatesDialog}
        onConfirm={handleClearUpdates}
        onDismiss={hideClearUpdatesDialog}
      />

      <DohProviderDialog
        provider={dohProvider}
        visible={dohProviderDialogVisible}
        onDismiss={hideDohProviderDialog}
        onSelect={setDohProvider}
      />

      <Dialog.Root
        visible={userAgentModalVisible}
        onDismiss={hideUserAgentModal}
      >
        <Dialog.Title>
          {getString('advancedSettingsScreen.userAgent')}
        </Dialog.Title>
        <Dialog.Description>{userAgent}</Dialog.Description>
        <Dialog.Content>
          <TextInput
            multiline
            mode="outlined"
            defaultValue={userAgent}
            onChangeText={text => setUserAgentInput(text.trim())}
            placeholderTextColor={theme.onSurfaceDisabled}
            underlineColor={theme.outline}
            style={[{ color: theme.onSurface }, styles.textInput]}
            theme={{ colors: { ...theme } }}
          />
        </Dialog.Content>
        <Dialog.Actions>
          <Dialog.Action
            onPress={() => {
              setUserAgent(getUserAgentSync());
              hideUserAgentModal();
            }}
            title={getString('common.reset')}
          />
          <Dialog.Action
            onPress={() => {
              setUserAgent(userAgentInput);
              hideUserAgentModal();
            }}
            title={getString('common.save')}
          />
        </Dialog.Actions>
      </Dialog.Root>
    </SafeAreaView>
  );
};

export default AdvancedSettings;

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth * 2,
    marginHorizontal: 16,
    overflow: 'hidden',
  },
  scrollContent: {
    paddingBottom: 32,
  },
  textInput: {
    borderRadius: 14,
    fontSize: 12,
    height: 120,
  },
});
