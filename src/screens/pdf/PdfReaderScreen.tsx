import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { EmptyView } from '@components';
import { useChapterReaderSettings, useTheme } from '@hooks/persisted';
import { usePdfBooks } from '@hooks/persisted/usePdfBooks';
import { getString } from '@i18n/translations';
import type { PdfReaderScreenProps } from '@navigators/types';
import { useTtsSession } from '@screens/reader/hooks/useTtsSession';
import { toNativeTtsSettings } from '@screens/reader/utils/ttsSettings';
import { pdfFileExists, resolvePdfUri } from '@services/pdf/pdfFiles';
import { showToast } from '@utils/showToast';
import {
  NativePdfView,
  getPdfPageText,
  type PdfPageChangeEvent,
} from '../../../modules/native-pdf';
import {
  PdfBottomControls,
  PdfTopControls,
  type PdfReaderMode,
} from './components/PdfReaderControls';
import PdfTextPage from './components/PdfTextPage';

const splitIntoParagraphs = (raw: string): string[] =>
  raw
    .split(/\r?\n+/)
    .map(line => line.replace(/\s+/g, ' ').trim())
    .filter(line => line.length > 0);

const PdfReaderScreen = ({ navigation, route }: PdfReaderScreenProps) => {
  const theme = useTheme();
  const readerSettings = useChapterReaderSettings();
  const { books, updateProgress } = usePdfBooks();
  // Saving progress updates `books`; the view must keep the page it opened at.
  const [book] = useState(() => {
    const saved = books.find(({ id }) => id === route.params.bookId);
    return saved && pdfFileExists(saved.uri)
      ? { ...saved, uri: resolvePdfUri(saved.uri) }
      : undefined;
  });

  const [mode, setMode] = useState<PdfReaderMode>('pdf');
  const [currentPage, setCurrentPage] = useState(book?.lastPage ?? 0);
  /** Where the PDF view starts each time it mounts. */
  const [startPage, setStartPage] = useState(currentPage);
  const [targetPage, setTargetPage] = useState<number>();
  const [totalPages, setTotalPages] = useState(book?.pageCount ?? 0);
  const [darkMode, setDarkMode] = useState(theme.isDark);
  const [fontSize, setFontSize] = useState(19);
  const [pageText, setPageText] = useState<{ page: number; text: string }>();

  const {
    command: runTtsCommand,
    loadAndPlay,
    state: ttsState,
  } = useTtsSession();

  const stopTts = useCallback(() => {
    runTtsCommand('stop');
  }, [runTtsCommand]);

  useEffect(() => stopTts, [stopTts]);

  const bookId = book?.id;
  const bookUri = book?.uri;

  const handlePageChange = useCallback(
    (event: PdfPageChangeEvent) => {
      const { page, totalPages: count } = event.nativeEvent;
      setCurrentPage(page);
      // Cleared so that asking for the same page again still moves the view.
      setTargetPage(undefined);
      setTotalPages(count);
      if (bookId) {
        updateProgress(bookId, page, count);
      }
    },
    [bookId, updateProgress],
  );

  useEffect(() => {
    if (!bookUri || mode !== 'text') {
      return;
    }
    let cancelled = false;
    const show = (text: string) => {
      if (!cancelled) {
        setPageText({ page: currentPage, text });
      }
    };
    getPdfPageText(bookUri, currentPage).then(show, () => show(''));
    return () => {
      cancelled = true;
    };
  }, [bookUri, currentPage, mode]);

  const loadedText = pageText?.page === currentPage ? pageText.text : undefined;
  const paragraphs = useMemo(
    () =>
      loadedText === undefined ? undefined : splitIntoParagraphs(loadedText),
    [loadedText],
  );

  if (!book) {
    return (
      <View style={[styles.screen, { backgroundColor: theme.background }]}>
        <EmptyView
          theme={theme}
          description={getString('pdfScreen.fileMissing')}
          actions={[
            {
              iconName: 'arrow-left',
              title: getString('common.back'),
              onPress: navigation.goBack,
            },
          ]}
        />
      </View>
    );
  }

  const pageLabel = getString('pdfScreen.page', {
    page: currentPage + 1,
    total: Math.max(1, totalPages),
  });

  const toggleTts = () => {
    if (ttsState === 'playing') {
      runTtsCommand('pause');
    } else if (ttsState === 'paused') {
      runTtsCommand('play');
    } else if (!paragraphs?.length) {
      showToast(getString('pdfScreen.noTextForTts'));
    } else {
      void loadAndPlay(
        paragraphs,
        0,
        { novelName: book.title, chapterName: pageLabel },
        toNativeTtsSettings(readerSettings.tts),
        false,
      );
    }
  };

  const stepPage = (delta: number) => {
    stopTts();
    const next = Math.max(
      0,
      Math.min(Math.max(0, totalPages - 1), currentPage + delta),
    );
    setCurrentPage(next);
    setTargetPage(next);
    updateProgress(book.id, next, totalPages);
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      {mode === 'pdf' ? (
        <NativePdfView
          uri={book.uri}
          initialPage={startPage}
          targetPage={targetPage}
          darkMode={darkMode}
          onPageChange={handlePageChange}
          style={StyleSheet.absoluteFill}
        />
      ) : (
        <PdfTextPage
          fontSize={fontSize}
          paragraphs={paragraphs}
          theme={theme}
        />
      )}
      <PdfTopControls
        darkMode={darkMode}
        mode={mode}
        onBack={navigation.goBack}
        onChangeMode={nextMode => {
          stopTts();
          setStartPage(currentPage);
          setTargetPage(undefined);
          setMode(nextMode);
        }}
        onCycleFontSize={() =>
          setFontSize(size => (size >= 26 ? 16 : size + 2))
        }
        onToggleDarkMode={() => setDarkMode(dark => !dark)}
        theme={theme}
      />
      <PdfBottomControls
        canGoBack={currentPage > 0}
        canGoForward={totalPages === 0 || currentPage < totalPages - 1}
        isPlaying={ttsState === 'playing'}
        onStep={stepPage}
        onToggleTts={mode === 'text' ? toggleTts : undefined}
        pageLabel={pageLabel}
        theme={theme}
      />
    </View>
  );
};

export default PdfReaderScreen;

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
