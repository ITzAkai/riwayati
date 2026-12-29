import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';
import { StyleSheet, View } from 'react-native';

import { EmptyView } from '@components';
import { useChapterReaderSettings, useTheme } from '@hooks/persisted';
import { usePdfBooks } from '@hooks/persisted/usePdfBooks';
import { getString } from '@i18n/translations';
import type { PdfReaderScreenProps } from '@navigators/types';
import { useTtsSession } from '@screens/reader/hooks/useTtsSession';
import { toNativeTtsSettings } from '@screens/reader/utils/ttsSettings';
import { pdfFileExists, resolvePdfUri } from '@services/pdf/pdfFiles';
import { loadPdfParagraphs } from '@services/pdf/pdfText';
import { showToast } from '@utils/showToast';
import {
  NativePdfView,
  type PdfPageChangeEvent,
} from '../../../modules/native-pdf';
import {
  PdfBottomControls,
  PdfTopControls,
  type PdfReaderMode,
} from './components/PdfReaderControls';
import PdfTextPage from './components/PdfTextPage';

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
  const [pageText, setPageText] = useState<{
    page: number;
    paragraphs: string[];
  }>();
  const pageCacheRef = useRef(new Map<number, Promise<string[]>>());
  /** Changes when speech is started or stopped, which ends an older start. */
  const playRequestRef = useRef(0);

  const {
    command: runTtsCommand,
    error: ttsError,
    loadAndPlay,
    state: ttsState,
  } = useTtsSession();

  useEffect(() => {
    if (ttsError) {
      showToast(ttsError);
    }
  }, [ttsError]);

  const stopTts = useCallback(() => {
    playRequestRef.current += 1;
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

  const loadPage = useCallback(
    (page: number) => {
      const cached = pageCacheRef.current.get(page);
      if (cached) {
        return cached;
      }
      const loading = loadPdfParagraphs(bookUri ?? '', page);
      pageCacheRef.current.set(page, loading);
      // Not kept, so that opening the page again tries again.
      loading.catch(() => pageCacheRef.current.delete(page));
      return loading;
    },
    [bookUri],
  );

  useEffect(() => {
    if (!bookUri || mode !== 'text') {
      return;
    }
    let cancelled = false;
    const show = (paragraphs: string[]) => {
      if (!cancelled) {
        setPageText({ page: currentPage, paragraphs });
      }
    };
    // Reading a picture takes a moment, so pages that are flipped past are skipped.
    const timer = setTimeout(() => {
      loadPage(currentPage).then(show, () => {
        show([]);
        if (!cancelled) {
          showToast(getString('pdfScreen.textUnreadable'));
        }
      });
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [bookUri, currentPage, loadPage, mode]);

  const paragraphs =
    pageText?.page === currentPage ? pageText.paragraphs : undefined;

  const goToPage = (page: number) => {
    setCurrentPage(page);
    setTargetPage(page);
    if (bookId) {
      updateProgress(bookId, page, totalPages);
    }
  };

  const labelOf = (page: number) =>
    getString('pdfScreen.page', {
      page: page + 1,
      total: Math.max(1, totalPages),
    });

  /** Speaks from a page on, passing over pages without text. */
  const playFrom = async (firstPage: number) => {
    const request = ++playRequestRef.current;
    const isCurrent = () => request === playRequestRef.current;
    for (let page = firstPage; page < Math.max(1, totalPages); page++) {
      let queue: string[];
      try {
        queue = await loadPage(page);
      } catch {
        if (isCurrent()) {
          stopTts();
          showToast(getString('pdfScreen.textUnreadable'));
        }
        return;
      }
      if (!isCurrent()) {
        return;
      }
      if (queue.length > 0) {
        if (page !== currentPage) {
          goToPage(page);
        }
        const hasNext = page < totalPages - 1;
        if (hasNext) {
          // Read ahead, so that speech goes on without a gap.
          loadPage(page + 1).catch(() => undefined);
        }
        void loadAndPlay(
          queue,
          0,
          { novelName: book?.title ?? '', chapterName: labelOf(page) },
          toNativeTtsSettings(readerSettings.tts),
          hasNext,
        );
        return;
      }
      if (ttsState !== 'loading') {
        // Asked for this page, not on the way from an earlier one.
        break;
      }
    }
    stopTts();
    showToast(getString('pdfScreen.noTextForTts'));
  };

  // The native player is "loading" once it has read a page that others follow.
  const playNextPage = useEffectEvent(() => {
    void playFrom(currentPage + 1);
  });
  useEffect(() => {
    if (ttsState === 'loading') {
      // oxlint-disable-next-line react/set-state-in-effect -- set after a page is read
      playNextPage();
    }
  }, [ttsState]);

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

  const toggleTts = () => {
    if (ttsState === 'playing') {
      runTtsCommand('pause');
    } else if (ttsState === 'paused') {
      runTtsCommand('play');
    } else if (ttsState === 'loading') {
      stopTts();
    } else {
      void playFrom(currentPage);
    }
  };

  const stepPage = (delta: number) => {
    stopTts();
    goToPage(
      Math.max(0, Math.min(Math.max(0, totalPages - 1), currentPage + delta)),
    );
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
        isPlaying={ttsState === 'playing' || ttsState === 'loading'}
        onStep={stepPage}
        onToggleTts={mode === 'text' ? toggleTts : undefined}
        pageLabel={labelOf(currentPage)}
        theme={theme}
      />
    </View>
  );
};

export default PdfReaderScreen;

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
