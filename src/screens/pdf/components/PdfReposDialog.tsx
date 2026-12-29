import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TextInput } from 'react-native-paper';

import { Dialog, IconButtonV2 } from '@components';
import { useTheme } from '@hooks/persisted';
import { getString } from '@i18n/translations';
import { DEFAULT_BOOKS_JSON } from '@services/pdf/pdfCatalog';
import { showToast } from '@utils/showToast';

interface PdfReposDialogProps {
  onChange: (repos: string[]) => void;
  onDismiss: () => void;
  repos: string[];
  visible: boolean;
}

const PdfReposDialog = ({
  onChange,
  onDismiss,
  repos,
  visible,
}: PdfReposDialogProps) => {
  const theme = useTheme();
  const [url, setUrl] = useState('');

  const addRepo = () => {
    const trimmed = url.trim();
    if (!/^https?:\/\/.+\.json(\?.*)?$/i.test(trimmed)) {
      showToast(getString('pdfScreen.invalidRepository'));
      return;
    }
    if (repos.includes(trimmed) || trimmed === DEFAULT_BOOKS_JSON) {
      showToast(getString('pdfScreen.repositoryExists'));
      return;
    }
    onChange([...repos, trimmed]);
    setUrl('');
    onDismiss();
  };

  return (
    <Dialog.Root visible={visible} onDismiss={onDismiss}>
      <Dialog.Header>
        <Dialog.Title>{getString('pdfScreen.repositories')}</Dialog.Title>
        <Dialog.Description>
          {getString('pdfScreen.repositoriesDesc')}
        </Dialog.Description>
      </Dialog.Header>
      <Dialog.Content>
        {repos.map(repo => (
          <View key={repo} style={styles.repo}>
            <Text
              numberOfLines={2}
              style={[styles.url, { color: theme.onSurface }]}
            >
              {repo}
            </Text>
            <IconButtonV2
              accessibilityLabel={getString('common.remove')}
              name="delete-outline"
              color={theme.onSurfaceVariant}
              onPress={() => onChange(repos.filter(item => item !== repo))}
              theme={theme}
            />
          </View>
        ))}
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          mode="outlined"
          onChangeText={setUrl}
          placeholder="https://example.com/books.json"
          theme={{ colors: { ...theme } }}
          underlineColor={theme.outline}
          value={url}
        />
      </Dialog.Content>
      <Dialog.Actions>
        <Dialog.Action onPress={onDismiss}>
          {getString('common.cancel')}
        </Dialog.Action>
        <Dialog.Action onPress={addRepo}>
          {getString('common.add')}
        </Dialog.Action>
      </Dialog.Actions>
    </Dialog.Root>
  );
};

export default PdfReposDialog;

const styles = StyleSheet.create({
  repo: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  url: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
});
