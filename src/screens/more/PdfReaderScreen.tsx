import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import Icon from '@react-native-vector-icons/material-design-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMMKVObject } from 'react-native-mmkv';

import { useChapterReaderSettings, useTheme } from '@hooks/persisted';
import { useTtsSession } from '@screens/reader/hooks/useTtsSession';
import { toNativeTtsSettings } from '@screens/reader/utils/ttsSettings';
import { showToast } from '@utils/showToast';
import { LiquidGlassBackground } from '../../../modules/native-glass';
import {
  NativePdfView,
  getPdfInfo,
  getPdfPageText,
  type PdfPageChangeEvent,
} from '../../../modules/native-pdf';

const RECENT_PDFS_KEY = 'RECENT_PDF_BOOKS';
const ARABIC_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

interface RecentPdfBook {
  id: string;
  title: string;
  uri: string;
  pageCount: number;
  lastPage: number;
  updatedAt: number;
}

type ReaderMode = 'pdf' | 'text';

const splitIntoParagraphs = (raw: string): string[] =>
  raw
    .split(/\r?\n+/)
    .map(line => line.replace(/\s+/g, ' ').trim())
    .filter(line => line.length > 0);

const PdfReaderScreen = ({ navigation }: { navigation: any }) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const readerSettings = useChapterReaderSettings();
  const [recentBooks = [], setRecentBooks] =
    useMMKVObject<RecentPdfBook[]>(RECENT_PDFS_KEY);

  const [activeBook, setActiveBook] = useState<RecentPdfBook | null>(null);
  const [mode, setMode] = useState<ReaderMode>('pdf');
  const [currentPage, setCurrentPage] = useState(0);
  const [targetPage, setTargetPage] = useState<number | undefined>(undefined);
  const [totalPages, setTotalPages] = useState(0);
  const [darkDim, setDarkDim] = useState(theme.isDark);
  const [fontSize, setFontSize] = useState(19);
  const [pageText, setPageText] = useState('');
  const [loadingText, setLoadingText] = useState(false);

  const {
    command: runTtsCommand,
    loadAndPlay,
    state: ttsState,
  } = useTtsSession();

  const stopTts = useCallback(() => {
    runTtsCommand('stop');
  }, [runTtsCommand]);

  useEffect(() => {
    return () => {
      runTtsCommand('stop');
    };
  }, [runTtsCommand]);

  const updateBookProgress = useCallback(
    (bookId: string, page: number, count: number) => {
      setRecentBooks(prev => {
        const list = prev ?? [];
        return list.map(item =>
          item.id === bookId
            ? {
                ...item,
                lastPage: page,
                pageCount: count > 0 ? count : item.pageCount,
                updatedAt: Date.now(),
              }
            : item,
        );
      });
    },
    [setRecentBooks],
  );

  const pickPdfFile = useCallback(async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.[0]) {
        return;
      }
      const asset = result.assets[0];
      let savedUri = asset.uri;

      try {
        const pdfDir = new Directory(Paths.document, 'pdfs');
        if (!pdfDir.exists) {
          pdfDir.create({ intermediates: true });
        }
        const safeName = `${Date.now()}.pdf`;
        const destFile = new File(pdfDir, safeName);
        const sourceFile = new File(asset.uri);
        sourceFile.copy(destFile);
        savedUri = destFile.uri;
      } catch {
        // Fallback to cached URI if persistent copy fails.
      }

      const info = await getPdfInfo(savedUri);
      const fallbackTitle = (asset.name || info.title || 'PDF').replace(
        /\.pdf$/i,
        '',
      );
      const book: RecentPdfBook = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        title: fallbackTitle || info.title,
        uri: savedUri,
        pageCount: info.pageCount,
        lastPage: 0,
        updatedAt: Date.now(),
      };

      setRecentBooks(prev => [book, ...(prev ?? []).slice(0, 29)]);
      setMode('pdf');
      setCurrentPage(0);
      setTargetPage(0);
      setTotalPages(info.pageCount);
      setActiveBook(book);
    } catch (e: any) {
      showToast(e?.message || 'Could not open PDF file');
    }
  }, [setRecentBooks]);

  const openBook = useCallback((book: RecentPdfBook) => {
    setMode('pdf');
    setCurrentPage(book.lastPage ?? 0);
    setTargetPage(book.lastPage ?? 0);
    setTotalPages(book.pageCount ?? 0);
    setActiveBook(book);
  }, []);

  const removeBook = useCallback(
    (book: RecentPdfBook) => {
      Alert.alert('حذف من القائمة؟', book.title, [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'حذف',
          style: 'destructive',
          onPress: () => {
            setRecentBooks(prev => (prev ?? []).filter(b => b.id !== book.id));
            try {
              if (book.uri.includes('/pdfs/')) {
                const file = new File(book.uri);
                if (file.exists) file.delete();
              }
            } catch {
              // Ignore file delete errors.
            }
          },
        },
      ]);
    },
    [setRecentBooks],
  );

  const handlePageChange = useCallback(
    (event: PdfPageChangeEvent) => {
      const { page, totalPages: nextTotal } = event.nativeEvent;
      setCurrentPage(page);
      setTotalPages(nextTotal);
      if (activeBook) {
        updateBookProgress(activeBook.id, page, nextTotal);
      }
    },
    [activeBook, updateBookProgress],
  );

  useEffect(() => {
    if (!activeBook || mode !== 'text') {
      return;
    }
    let cancelled = false;
    setLoadingText(true);
    void getPdfPageText(activeBook.uri, currentPage)
      .then(txt => {
        if (!cancelled) {
          setPageText(txt);
          setLoadingText(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPageText('');
          setLoadingText(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeBook, currentPage, mode]);

  const paragraphs = useMemo(() => splitIntoParagraphs(pageText), [pageText]);
  const isArabicText = useMemo(() => ARABIC_REGEX.test(pageText), [pageText]);
  const isTtsPlaying = ttsState === 'playing';

  const handleToggleTts = useCallback(() => {
    if (!activeBook) return;
    if (ttsState === 'playing') {
      runTtsCommand('pause');
      return;
    }
    if (ttsState === 'paused') {
      runTtsCommand('play');
      return;
    }
    if (paragraphs.length === 0) {
      showToast('هذه الصفحة مصورة بدون نص للـ TTS');
      return;
    }
    void loadAndPlay(
      paragraphs,
      0,
      {
        novelName: activeBook.title,
        chapterName: `صفحة ${currentPage + 1} / ${Math.max(1, totalPages)}`,
      },
      toNativeTtsSettings(readerSettings.tts),
      false,
    );
  }, [
    activeBook,
    currentPage,
    loadAndPlay,
    paragraphs,
    readerSettings.tts,
    runTtsCommand,
    totalPages,
    ttsState,
  ]);

  const stepPage = useCallback(
    (delta: number) => {
      stopTts();
      const maxIdx = Math.max(0, totalPages - 1);
      const next = Math.max(0, Math.min(maxIdx, currentPage + delta));
      setCurrentPage(next);
      setTargetPage(next);
      if (activeBook) {
        updateBookProgress(activeBook.id, next, totalPages);
      }
    },
    [activeBook, currentPage, stopTts, totalPages, updateBookProgress],
  );

  const glassBorder = theme.isDark
    ? 'rgba(255, 255, 255, 0.22)'
    : 'rgba(0, 0, 0, 0.10)';
  const iconColor = theme.isDark ? '#FFFFFF' : theme.onSurface;
  const mutedColor = theme.isDark
    ? 'rgba(255, 255, 255, 0.65)'
    : theme.onSurfaceVariant;

  if (!activeBook) {
    return (
      <View
        style={[
          styles.screen,
          { backgroundColor: theme.background, paddingTop: insets.top + 8 },
        ]}
      >
        <View style={styles.headerRow}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={({ pressed }) => [
              styles.circleBtn,
              { borderColor: glassBorder, opacity: pressed ? 0.72 : 1 },
            ]}
          >
            <LiquidGlassBackground
              cornerRadius={22}
              isDark={theme.isDark}
              interactive={true}
            />
            <Icon name="chevron-left" size={26} color={iconColor} />
          </Pressable>

          <Text style={[styles.headerTitle, { color: iconColor }]}>
            قارئ PDF
          </Text>

          <Pressable
            onPress={pickPdfFile}
            style={({ pressed }) => [
              styles.addPill,
              {
                borderColor: glassBorder,
                backgroundColor: theme.primary,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Icon name="plus" size={18} color={theme.onPrimary} />
            <Text style={[styles.addPillText, { color: theme.onPrimary }]}>
              فتح PDF
            </Text>
          </Pressable>
        </View>

        {recentBooks.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Icon name="file-pdf-box" size={64} color={theme.primary} />
            <Text style={[styles.emptyTitle, { color: iconColor }]}>
              افتح أي كتاب PDF من جهازك
            </Text>
            <Text style={[styles.emptyDesc, { color: mutedColor }]}>
              يدعم وضع الصفحات الأصلي (PDFKit) ووضع استخراج النص العربي مع القراءة
              الصوتية (TTS).
            </Text>
            <Pressable
              onPress={pickPdfFile}
              style={[styles.emptyBtn, { backgroundColor: theme.primary }]}
            >
              <Icon name="folder-open-outline" size={20} color={theme.onPrimary} />
              <Text style={[styles.emptyBtnText, { color: theme.onPrimary }]}>
                اختيار ملف PDF
              </Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={recentBooks}
            keyExtractor={item => item.id}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: Math.max(insets.bottom, 24) + 20 },
            ]}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => openBook(item)}
                style={({ pressed }) => [
                  styles.bookCard,
                  {
                    backgroundColor: theme.isDark ? '#10141E' : theme.surface,
                    borderColor: glassBorder,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <View
                  style={[
                    styles.bookIconWrap,
                    { backgroundColor: theme.primaryContainer },
                  ]}
                >
                  <Icon name="file-pdf-box" size={26} color={theme.primary} />
                </View>
                <View style={styles.bookInfo}>
                  <Text
                    numberOfLines={1}
                    style={[styles.bookTitle, { color: iconColor }]}
                  >
                    {item.title}
                  </Text>
                  <Text style={[styles.bookMeta, { color: mutedColor }]}>
                    صفحة {Math.min(item.pageCount, (item.lastPage ?? 0) + 1)} /{' '}
                    {Math.max(1, item.pageCount)}
                  </Text>
                </View>
                <Pressable
                  hitSlop={10}
                  onPress={() => removeBook(item)}
                  style={styles.deleteBtn}
                >
                  <Icon name="trash-can-outline" size={20} color={mutedColor} />
                </Pressable>
              </Pressable>
            )}
          />
        )}
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      {mode === 'pdf' ? (
        <NativePdfView
          uri={activeBook.uri}
          initialPage={activeBook.lastPage ?? 0}
          targetPage={targetPage}
          darkMode={darkDim}
          onPageChange={handlePageChange}
          style={StyleSheet.absoluteFill}
        />
      ) : (
        <ScrollView
          style={styles.screen}
          contentContainerStyle={{
            paddingTop: insets.top + 74,
            paddingBottom: insets.bottom + 140,
            paddingHorizontal: 20,
          }}
        >
          {loadingText ? (
            <View style={styles.centerLoader}>
              <ActivityIndicator size="large" color={theme.primary} />
            </View>
          ) : paragraphs.length === 0 ? (
            <View style={styles.centerLoader}>
              <Icon name="image-text" size={44} color={mutedColor} />
              <Text style={[styles.emptyDesc, { color: mutedColor }]}>
                هذه الصفحة مصوّرة كصورة بدون نص قابل للاستخراج — ارجع إلى وضع
                &quot;PDF&quot; لقراءتها.
              </Text>
            </View>
          ) : (
            paragraphs.map((line, i) => (
              <Text
                key={i}
                style={[
                  styles.paragraph,
                  {
                    color: theme.onBackground,
                    fontSize,
                    lineHeight: Math.round(fontSize * 1.65),
                    textAlign: isArabicText ? 'right' : 'left',
                    writingDirection: isArabicText ? 'rtl' : 'ltr',
                  },
                ]}
              >
                {line}
              </Text>
            ))
          )}
        </ScrollView>
      )}

      {/* Top floating Liquid Glass bar */}
      <View
        pointerEvents="box-none"
        style={[styles.topBar, { paddingTop: insets.top + 8 }]}
      >
        <Pressable
          onPress={() => {
            stopTts();
            setActiveBook(null);
          }}
          style={({ pressed }) => [
            styles.circleBtn,
            { borderColor: glassBorder, opacity: pressed ? 0.72 : 1 },
          ]}
        >
          <LiquidGlassBackground
            cornerRadius={22}
            isDark={theme.isDark}
            interactive={true}
          />
          <Icon name="chevron-left" size={26} color={iconColor} />
        </Pressable>

        <View style={[styles.modePill, { borderColor: glassBorder }]}>
          <LiquidGlassBackground
            cornerRadius={22}
            isDark={theme.isDark}
            interactive={true}
          />
          <Pressable
            onPress={() => {
              stopTts();
              setMode('pdf');
            }}
            style={[
              styles.modeBtn,
              mode === 'pdf'
                ? {
                    backgroundColor: theme.isDark
                      ? 'rgba(255,255,255,0.20)'
                      : 'rgba(0,0,0,0.10)',
                  }
                : null,
            ]}
          >
            <Text style={[styles.modeLabel, { color: iconColor }]}>PDF</Text>
          </Pressable>
          <Pressable
            onPress={() => setMode('text')}
            style={[
              styles.modeBtn,
              mode === 'text'
                ? {
                    backgroundColor: theme.isDark
                      ? 'rgba(255,255,255,0.20)'
                      : 'rgba(0,0,0,0.10)',
                  }
                : null,
            ]}
          >
            <Text style={[styles.modeLabel, { color: iconColor }]}>
              نص / TTS
            </Text>
          </Pressable>
        </View>

        {mode === 'pdf' ? (
          <Pressable
            onPress={() => setDarkDim(v => !v)}
            style={({ pressed }) => [
              styles.circleBtn,
              { borderColor: glassBorder, opacity: pressed ? 0.72 : 1 },
            ]}
          >
            <LiquidGlassBackground
              cornerRadius={22}
              isDark={theme.isDark}
              interactive={true}
            />
            <Icon
              name={darkDim ? 'weather-night' : 'white-balance-sunny'}
              size={22}
              color={iconColor}
            />
          </Pressable>
        ) : (
          <Pressable
            onPress={() => setFontSize(s => (s >= 26 ? 16 : s + 2))}
            style={({ pressed }) => [
              styles.circleBtn,
              { borderColor: glassBorder, opacity: pressed ? 0.72 : 1 },
            ]}
          >
            <LiquidGlassBackground
              cornerRadius={22}
              isDark={theme.isDark}
              interactive={true}
            />
            <Icon name="format-size" size={22} color={iconColor} />
          </Pressable>
        )}
      </View>

      {/* Bottom floating Liquid Glass controls */}
      <View
        pointerEvents="box-none"
        style={[
          styles.bottomBar,
          { paddingBottom: Math.max(insets.bottom, 14) },
        ]}
      >
        {mode === 'text' ? (
          <View pointerEvents="box-none" style={styles.upperRow}>
            <Pressable
              onPress={handleToggleTts}
              style={({ pressed }) => [
                styles.circleBtnLarge,
                {
                  borderColor: isTtsPlaying ? theme.primary : glassBorder,
                  opacity: pressed ? 0.72 : 1,
                },
              ]}
            >
              <LiquidGlassBackground
                cornerRadius={24}
                isDark={theme.isDark}
                interactive={true}
              />
              <Icon
                name={isTtsPlaying ? 'pause' : 'play-circle-outline'}
                size={25}
                color={isTtsPlaying ? theme.primary : iconColor}
              />
            </Pressable>
          </View>
        ) : null}

        <View pointerEvents="box-none" style={styles.lowerRow}>
          <Pressable
            disabled={currentPage <= 0}
            onPress={() => stepPage(-1)}
            style={({ pressed }) => [
              styles.circleBtnLarge,
              {
                borderColor: glassBorder,
                opacity: currentPage <= 0 ? 0.36 : pressed ? 0.72 : 1,
              },
            ]}
          >
            <LiquidGlassBackground
              cornerRadius={24}
              isDark={theme.isDark}
              interactive={true}
            />
            <Icon name="chevron-left" size={26} color={iconColor} />
          </Pressable>

          <View style={[styles.pagePill, { borderColor: glassBorder }]}>
            <LiquidGlassBackground
              cornerRadius={24}
              isDark={theme.isDark}
              interactive={false}
            />
            <Text style={[styles.pageText, { color: iconColor }]}>
              صفحة {currentPage + 1} / {Math.max(1, totalPages)}
            </Text>
          </View>

          <Pressable
            disabled={totalPages > 0 && currentPage >= totalPages - 1}
            onPress={() => stepPage(1)}
            style={({ pressed }) => [
              styles.circleBtnLarge,
              {
                borderColor: glassBorder,
                opacity:
                  totalPages > 0 && currentPage >= totalPages - 1
                    ? 0.36
                    : pressed
                      ? 0.72
                      : 1,
              },
            ]}
          >
            <LiquidGlassBackground
              cornerRadius={24}
              isDark={theme.isDark}
              interactive={true}
            />
            <Icon name="chevron-right" size={26} color={iconColor} />
          </Pressable>
        </View>
      </View>
    </View>
  );
};

export default PdfReaderScreen;

const styles = StyleSheet.create({
  addPill: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 4,
    height: 40,
    paddingHorizontal: 14,
  },
  addPillText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  bookCard: {
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 12,
    marginBottom: 10,
    padding: 12,
  },
  bookIconWrap: {
    alignItems: 'center',
    borderRadius: 12,
    height: 46,
    justifyContent: 'center',
    width: 46,
  },
  bookInfo: {
    flex: 1,
    gap: 2,
  },
  bookMeta: {
    fontSize: 12.5,
  },
  bookTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  bottomBar: {
    bottom: 0,
    gap: 10,
    left: 0,
    paddingHorizontal: 14,
    position: 'absolute',
    right: 0,
  },
  centerLoader: {
    alignItems: 'center',
    gap: 14,
    justifyContent: 'center',
    paddingVertical: 80,
  },
  circleBtn: {
    alignItems: 'center',
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    height: 44,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 44,
  },
  circleBtnLarge: {
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    height: 48,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 48,
  },
  deleteBtn: {
    padding: 6,
  },
  emptyBtn: {
    alignItems: 'center',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  emptyBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  emptyDesc: {
    fontSize: 14,
    lineHeight: 22,
    maxWidth: 300,
    textAlign: 'center',
  },
  emptyTitle: {
    fontSize: 19,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyWrap: {
    alignItems: 'center',
    flex: 1,
    gap: 12,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  headerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 12,
    paddingHorizontal: 16,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  lowerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  modeBtn: {
    alignItems: 'center',
    borderRadius: 999,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  modeLabel: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  modePill: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    height: 44,
    overflow: 'hidden',
    padding: 3,
  },
  pagePill: {
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    flex: 1,
    height: 48,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pageText: {
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
  },
  paragraph: {
    marginBottom: 14,
  },
  screen: {
    flex: 1,
  },
  topBar: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    left: 0,
    paddingHorizontal: 14,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  upperRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'flex-start',
  },
});
