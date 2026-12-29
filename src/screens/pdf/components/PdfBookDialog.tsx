import { StyleSheet, Text, View } from 'react-native';

import { Dialog } from '@components';
import Chip from '@components/Chip/Chip';
import NovelCoverImage from '@components/NovelCoverImage';
import { useTheme } from '@hooks/persisted';
import { getString } from '@i18n/translations';
import type { CatalogBook } from '@services/pdf/pdfCatalog';

interface PdfBookDialogProps {
  book?: CatalogBook;
  /** A download is running, for this book or another one. */
  busy: boolean;
  isSaved: boolean;
  onDismiss: () => void;
  onDownload: (book: CatalogBook) => void;
  onRead: (book: CatalogBook) => void;
  /** Download progress of this book. */
  percent?: number;
}

const PdfBookDialog = ({
  book,
  busy,
  isSaved,
  onDismiss,
  onDownload,
  onRead,
  percent,
}: PdfBookDialogProps) => {
  const theme = useTheme();
  const details = [
    book?.author,
    book?.sizeMB
      ? getString('pdfScreen.size', { size: book.sizeMB })
      : undefined,
  ].filter(Boolean);

  return (
    <Dialog.Root visible={book !== undefined} onDismiss={onDismiss}>
      {book ? (
        <>
          <Dialog.Content>
            <View style={styles.row}>
              <NovelCoverImage
                uri={book.coverUrl}
                theme={theme}
                iconSize={28}
                style={styles.cover}
              />
              <View style={styles.details}>
                <Text
                  numberOfLines={4}
                  style={[styles.title, { color: theme.onSurface }]}
                >
                  {book.title}
                </Text>
                {details.map(detail => (
                  <Text
                    key={detail}
                    numberOfLines={2}
                    style={{ color: theme.onSurfaceVariant }}
                  >
                    {detail}
                  </Text>
                ))}
              </View>
            </View>
            {book.genres ? (
              <View style={styles.genres}>
                {book.genres.map(genre => (
                  <Chip key={genre} label={genre} theme={theme} />
                ))}
              </View>
            ) : null}
            {book.summary ? (
              <Text
                numberOfLines={8}
                style={[styles.summary, { color: theme.onSurfaceVariant }]}
              >
                {book.summary}
              </Text>
            ) : null}
          </Dialog.Content>
          <Dialog.Actions>
            <Dialog.Action onPress={onDismiss}>
              {getString('common.close')}
            </Dialog.Action>
            {isSaved ? (
              <Dialog.Action onPress={() => onRead(book)}>
                {getString('pdfScreen.read')}
              </Dialog.Action>
            ) : (
              <Dialog.Action
                disabled={busy}
                loading={percent !== undefined}
                onPress={() => onDownload(book)}
              >
                {percent === undefined
                  ? getString('pdfScreen.download')
                  : `${percent}%`}
              </Dialog.Action>
            )}
          </Dialog.Actions>
        </>
      ) : null}
    </Dialog.Root>
  );
};

export default PdfBookDialog;

const styles = StyleSheet.create({
  cover: {
    borderRadius: 12,
    height: 132,
    width: 90,
  },
  details: {
    flex: 1,
    gap: 6,
  },
  genres: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 8,
  },
  row: {
    flexDirection: 'row',
    gap: 16,
  },
  summary: {
    fontSize: 14,
    lineHeight: 20,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    lineHeight: 24,
  },
});
