import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, DownloadTask, File, Paths } from 'expo-file-system';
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
const PDF_REPOS_KEY = 'PDF_CATALOG_REPOS';
const DEFAULT_BOOKS_JSON =
  'https://raw.githubusercontent.com/ITzAkai/riwayati-plugins/main/books.min.json';
const ARABIC_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

interface RecentPdfBook {
  id: string;
  catalogId?: string;
  title: string;
  author?: string;
  coverUrl?: string;
  uri: string;
  pageCount: number;
  lastPage: number;
  updatedAt: number;
}

interface CatalogBook {
  id: string;
  title: string;
  author?: string;
  coverUrl?: string;
  pdfUrl?: string;
  sizeMB?: number;
  source?: string;
  summary?: string;
}

type LibraryTab = 'mine' | 'explore';
type ReaderMode = 'pdf' | 'text';

const splitIntoParagraphs = (raw: string): string[] =>
  raw
    .split(/\r?\n+/)
    .map(line => line.replace(/\s+/g, ' ').trim())
    .filter(line => line.length > 0);

const sanitizeId = (id: string) =>
  id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || String(Date.now());

const resolveArchivePdfUrl = async (identifier: string): Promise<string> => {
  const metaRes = await fetch(
    `https://archive.org/metadata/${encodeURIComponent(identifier)}/files`,
  );
  if (!metaRes.ok) {
    throw new Error('تعذّر الوصول لبيانات الكتاب');
  }
  const meta = (await metaRes.json()) as {
    result?: { name?: string; size?: string }[];
  };
  const pdfs = (meta.result ?? []).filter(
    f => f.name && f.name.toLowerCase().endsWith('.pdf'),
  );
  if (pdfs.length === 0) {
    throw new Error('لا يوجد ملف PDF متاح لهذا الكتاب');
  }
  pdfs.sort((a, b) => Number(b.size ?? 0) - Number(a.size ?? 0));
  return `https://archive.org/download/${encodeURIComponent(identifier)}/${encodeURIComponent(pdfs[0].name!)}`;
};

const PdfReaderScreen = ({ navigation }: { navigation: any }) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const readerSettings = useChapterReaderSettings();
  const [recentBooks = [], setRecentBooks] =
    useMMKVObject<RecentPdfBook[]>(RECENT_PDFS_KEY);
  const [customRepos = [], setCustomRepos] =
    useMMKVObject<string[]>(PDF_REPOS_KEY);

  const [tab, setTab] = useState<LibraryTab>('mine');
  const [catalogBooks, setCatalogBooks] = useState<CatalogBook[]>([]);
  const [searchResults, setSearchResults] = useState<CatalogBook[] | null>(
    null,
  );
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBook, setSelectedBook] = useState<CatalogBook | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [repoModalOpen, setRepoModalOpen] = useState(false);
  const [repoInput, setRepoInput] = useState('');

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

  const loadCatalogs = useCallback(async () => {
    setLoadingCatalog(true);
    const urls = Array.from(new Set([DEFAULT_BOOKS_JSON, ...customRepos]));
    const collected: CatalogBook[] = [];
    const seen = new Set<string>();

    await Promise.allSettled(
      urls.map(async url => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const data = (await res.json()) as unknown;
          if (!Array.isArray(data)) return;
          for (const item of data) {
            if (!item || typeof item !== 'object') continue;
            const b = item as CatalogBook;
            if (!b.id || !b.title || seen.has(b.id)) continue;
            seen.add(b.id);
            collected.push(b);
          }
        } catch {
          // Skip unreachable repo
        }
      }),
    );

    setCatalogBooks(collected);
    setLoadingCatalog(false);
  }, [customRepos]);

  useEffect(() => {
    if (tab === 'explore' && catalogBooks.length === 0) {
      void loadCatalogs();
    }
  }, [catalogBooks.length, loadCatalogs, tab]);

  const runSearch = useCallback(async () => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults(null);
      return;
    }
    setLoadingCatalog(true);
    const localMatches = catalogBooks.filter(
      b =>
        b.title.toLowerCase().includes(q.toLowerCase()) ||
        (b.author ?? '').toLowerCase().includes(q.toLowerCase()),
    );
    const seen = new Set(localMatches.map(b => b.id));
    const combined: CatalogBook[] = [...localMatches];

    try {
      const archiveQuery = `mediatype:texts language:ara (${q}) -subject:قرآن -subject:مصحف -title:مصحف -access-restricted-item:true`;
      const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(archiveQuery)}&fl[]=identifier,title,creator,description&sort[]=downloads+desc&rows=20&output=json`;
      const res = await fetch(url);
      if (res.ok) {
        const data = (await res.json()) as {
          response?: {
            docs?: {
              identifier: string;
              title?: string | string[];
              creator?: string | string[];
              description?: string | string[];
            }[];
          };
        };
        for (const doc of data.response?.docs ?? []) {
          if (!doc.identifier || seen.has(doc.identifier)) continue;
          seen.add(doc.identifier);
          const title = Array.isArray(doc.title)
            ? doc.title[0]
            : (doc.title ?? doc.identifier);
          const author = Array.isArray(doc.creator)
            ? doc.creator[0]
            : (doc.creator ?? '');
          const desc = Array.isArray(doc.description)
            ? doc.description[0]
            : (doc.description ?? '');
          combined.push({
            id: doc.identifier,
            title: String(title).trim(),
            author: String(author || 'أرشيف الإنترنت').trim(),
            coverUrl: `https://archive.org/services/img/${doc.identifier}`,
            source: 'archive.org',
            summary: String(desc).replace(/<[^>]+>/g, '').slice(0, 260),
          });
        }
      }
    } catch {
      // Keep local matches if offline
    }

    setSearchResults(combined);
    setLoadingCatalog(false);
  }, [catalogBooks, searchQuery]);

  const addCustomRepo = useCallback(() => {
    const trimmed = repoInput.trim();
    if (!/^https?:\/\/.+\.json(\?.*)?$/i.test(trimmed)) {
      showToast('أدخل رابط JSON صحيح يبدأ بـ https://');
      return;
    }
    if (customRepos.includes(trimmed) || trimmed === DEFAULT_BOOKS_JSON) {
      showToast('هذا الرابط مضاف مسبقاً');
      setRepoModalOpen(false);
      return;
    }
    setCustomRepos([...customRepos, trimmed]);
    setRepoInput('');
    setRepoModalOpen(false);
    setCatalogBooks([]);
    showToast('تمت إضافة مستودع PDF');
  }, [customRepos, repoInput, setCustomRepos]);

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

  const openBook = useCallback((book: RecentPdfBook) => {
    setSelectedBook(null);
    setMode('pdf');
    setCurrentPage(book.lastPage ?? 0);
    setTargetPage(book.lastPage ?? 0);
    setTotalPages(book.pageCount ?? 0);
    setActiveBook(book);
  }, []);

  const findDownloaded = useCallback(
    (catalogId: string) =>
      recentBooks.find(b => b.catalogId === catalogId || b.id === catalogId),
    [recentBooks],
  );

  const downloadCatalogBook = useCallback(
    async (book: CatalogBook) => {
      if (downloading) return;
      const existing = findDownloaded(book.id);
      if (existing) {
        openBook(existing);
        return;
      }

      setDownloading(true);
      setDownloadProgress(0);
      try {
        const pdfUrl =
          book.pdfUrl && /^https?:\/\//i.test(book.pdfUrl)
            ? book.pdfUrl
            : await resolveArchivePdfUrl(book.id);

        const pdfDir = new Directory(Paths.document, 'pdfs');
        if (!pdfDir.exists) {
          pdfDir.create({ intermediates: true });
        }
        const destFile = new File(pdfDir, `${sanitizeId(book.id)}.pdf`);
        const task = new DownloadTask(pdfUrl, destFile, {
          onProgress: ({ bytesWritten, totalBytes }) => {
            if (totalBytes > 0) {
              setDownloadProgress(
                Math.min(100, Math.round((bytesWritten / totalBytes) * 100)),
              );
            }
          },
        });
        await task.downloadAsync();

        const info = await getPdfInfo(destFile.uri);
        const saved: RecentPdfBook = {
          id: `${Date.now()}_${sanitizeId(book.id)}`,
          catalogId: book.id,
          title: book.title || info.title,
          author: book.author,
          coverUrl: book.coverUrl,
          uri: destFile.uri,
          pageCount: info.pageCount,
          lastPage: 0,
          updatedAt: Date.now(),
        };

        setRecentBooks(prev => [
          saved,
          ...(prev ?? []).filter(b => b.catalogId !== book.id),
        ]);
        showToast('تم تحميل الكتاب بنجاح');
      } catch (e: any) {
        showToast(e?.message || 'فشل تحميل الكتاب');
      } finally {
        setDownloading(false);
        setDownloadProgress(0);
      }
    },
    [downloading, findDownloaded, openBook, setRecentBooks],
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
        const destFile = new File(pdfDir, `${Date.now()}.pdf`);
        const sourceFile = new File(asset.uri);
        sourceFile.copy(destFile);
        savedUri = destFile.uri;
      } catch {
        // Fallback to cached URI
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

      setRecentBooks(prev => [book, ...(prev ?? []).slice(0, 49)]);
      openBook(book);
    } catch (e: any) {
      showToast(e?.message || 'تعذّر فتح ملف PDF');
    }
  }, [openBook, setRecentBooks]);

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
              // Ignore delete errors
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
      showToast('هذه الصفحة مصوّرة بدون نص للـ TTS');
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
  const cardBg = theme.isDark ? '#10141E' : theme.surface;

  const displayedCatalog = searchResults ?? catalogBooks;
  const selectedDownloaded = selectedBook
    ? findDownloaded(selectedBook.id)
    : undefined;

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
            مكتبة PDF
          </Text>

          {tab === 'mine' ? (
            <Pressable
              onPress={pickPdfFile}
              style={({ pressed }) => [
                styles.addPill,
                {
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
          ) : (
            <Pressable
              onPress={() => setRepoModalOpen(true)}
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
              <Icon name="link-variant-plus" size={20} color={iconColor} />
            </Pressable>
          )}
        </View>

        {/* Tabs: كتبي | استكشاف */}
        <View
          style={[
            styles.tabsTrack,
            {
              backgroundColor: theme.isDark
                ? 'rgba(255,255,255,0.07)'
                : 'rgba(0,0,0,0.05)',
              borderColor: glassBorder,
            },
          ]}
        >
          {(
            [
              { key: 'mine', label: 'كتبي' },
              { key: 'explore', label: 'استكشاف' },
            ] as const
          ).map(item => {
            const active = tab === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setTab(item.key)}
                style={[
                  styles.tabItem,
                  active
                    ? {
                        backgroundColor: theme.isDark
                          ? 'rgba(255,255,255,0.18)'
                          : '#FFFFFF',
                      }
                    : null,
                ]}
              >
                <Text
                  style={[
                    styles.tabLabel,
                    {
                      color: active ? iconColor : mutedColor,
                      fontWeight: active ? '700' : '500',
                    },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {tab === 'mine' ? (
          recentBooks.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Icon name="file-pdf-box" size={64} color={theme.primary} />
              <Text style={[styles.emptyTitle, { color: iconColor }]}>
                لا توجد كتب PDF بعد
              </Text>
              <Text style={[styles.emptyDesc, { color: mutedColor }]}>
                اضغط &quot;استكشاف&quot; لتحميل روايات PDF مجانية مباشرة، أو
                اختر ملف PDF من جهازك.
              </Text>
              <View style={styles.emptyActions}>
                <Pressable
                  onPress={() => setTab('explore')}
                  style={[styles.emptyBtn, { backgroundColor: theme.primary }]}
                >
                  <Icon
                    name="compass-outline"
                    size={20}
                    color={theme.onPrimary}
                  />
                  <Text
                    style={[styles.emptyBtnText, { color: theme.onPrimary }]}
                  >
                    استكشاف الكتب
                  </Text>
                </Pressable>
                <Pressable
                  onPress={pickPdfFile}
                  style={[
                    styles.emptyBtnOutline,
                    { borderColor: glassBorder },
                  ]}
                >
                  <Icon
                    name="folder-open-outline"
                    size={20}
                    color={iconColor}
                  />
                  <Text style={[styles.emptyBtnText, { color: iconColor }]}>
                    ملف محلي
                  </Text>
                </Pressable>
              </View>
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
                      backgroundColor: cardBg,
                      borderColor: glassBorder,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  {item.coverUrl ? (
                    <Image
                      source={{ uri: item.coverUrl }}
                      style={styles.bookThumb}
                    />
                  ) : (
                    <View
                      style={[
                        styles.bookIconWrap,
                        { backgroundColor: theme.primaryContainer },
                      ]}
                    >
                      <Icon
                        name="file-pdf-box"
                        size={26}
                        color={theme.primary}
                      />
                    </View>
                  )}
                  <View style={styles.bookInfo}>
                    <Text
                      numberOfLines={1}
                      style={[styles.bookTitle, { color: iconColor }]}
                    >
                      {item.title}
                    </Text>
                    <Text style={[styles.bookMeta, { color: mutedColor }]}>
                      صفحة {Math.min(item.pageCount, (item.lastPage ?? 0) + 1)}{' '}
                      / {Math.max(1, item.pageCount)}
                    </Text>
                  </View>
                  <Pressable
                    hitSlop={10}
                    onPress={() => removeBook(item)}
                    style={styles.deleteBtn}
                  >
                    <Icon
                      name="trash-can-outline"
                      size={20}
                      color={mutedColor}
                    />
                  </Pressable>
                </Pressable>
              )}
            />
          )
        ) : (
          <View style={styles.screen}>
            {/* Search bar */}
            <View
              style={[
                styles.searchBox,
                {
                  backgroundColor: theme.isDark
                    ? 'rgba(255,255,255,0.08)'
                    : 'rgba(0,0,0,0.05)',
                  borderColor: glassBorder,
                },
              ]}
            >
              <Icon name="magnify" size={20} color={mutedColor} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                onSubmitEditing={runSearch}
                returnKeyType="search"
                placeholder="ابحث عن رواية أو مؤلف..."
                placeholderTextColor={mutedColor}
                style={[styles.searchInput, { color: iconColor }]}
              />
              {searchQuery ? (
                <Pressable
                  onPress={() => {
                    setSearchQuery('');
                    setSearchResults(null);
                  }}
                >
                  <Icon name="close-circle" size={18} color={mutedColor} />
                </Pressable>
              ) : null}
            </View>

            {loadingCatalog ? (
              <View style={styles.centerLoader}>
                <ActivityIndicator size="large" color={theme.primary} />
              </View>
            ) : displayedCatalog.length === 0 ? (
              <View style={styles.centerLoader}>
                <Icon name="book-search-outline" size={44} color={mutedColor} />
                <Text style={[styles.emptyDesc, { color: mutedColor }]}>
                  لم يتم العثور على كتب. جرب كلمة بحث أخرى أو اضغط تحديث.
                </Text>
                <Pressable
                  onPress={() => {
                    setSearchResults(null);
                    void loadCatalogs();
                  }}
                  style={[styles.emptyBtn, { backgroundColor: theme.primary }]}
                >
                  <Text
                    style={[styles.emptyBtnText, { color: theme.onPrimary }]}
                  >
                    إعادة المحاولة
                  </Text>
                </Pressable>
              </View>
            ) : (
              <FlatList
                key="explore-grid"
                data={displayedCatalog}
                numColumns={2}
                keyExtractor={item => item.id}
                columnWrapperStyle={styles.gridRow}
                contentContainerStyle={[
                  styles.gridContent,
                  { paddingBottom: Math.max(insets.bottom, 24) + 20 },
                ]}
                renderItem={({ item }) => {
                  const downloaded = Boolean(findDownloaded(item.id));
                  return (
                    <Pressable
                      onPress={() => setSelectedBook(item)}
                      style={({ pressed }) => [
                        styles.gridCard,
                        {
                          backgroundColor: cardBg,
                          borderColor: glassBorder,
                          opacity: pressed ? 0.8 : 1,
                        },
                      ]}
                    >
                      <View style={styles.gridCoverWrap}>
                        {item.coverUrl ? (
                          <Image
                            source={{ uri: item.coverUrl }}
                            style={styles.gridCover}
                            resizeMode="cover"
                          />
                        ) : (
                          <View
                            style={[
                              styles.gridCoverPlaceholder,
                              { backgroundColor: theme.primaryContainer },
                            ]}
                          >
                            <Icon
                              name="file-pdf-box"
                              size={36}
                              color={theme.primary}
                            />
                          </View>
                        )}
                        {downloaded ? (
                          <View
                            style={[
                              styles.downloadedBadge,
                              { backgroundColor: theme.primary },
                            ]}
                          >
                            <Icon
                              name="check"
                              size={12}
                              color={theme.onPrimary}
                            />
                          </View>
                        ) : null}
                      </View>
                      <Text
                        numberOfLines={2}
                        style={[styles.gridTitle, { color: iconColor }]}
                      >
                        {item.title}
                      </Text>
                      {item.author ? (
                        <Text
                          numberOfLines={1}
                          style={[styles.gridAuthor, { color: mutedColor }]}
                        >
                          {item.author}
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                }}
              />
            )}
          </View>
        )}

        {/* Book details & Download modal */}
        <Modal
          visible={selectedBook !== null}
          transparent
          animationType="fade"
          onRequestClose={() => !downloading && setSelectedBook(null)}
        >
          <View style={styles.modalBackdrop}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => !downloading && setSelectedBook(null)}
            />
            {selectedBook ? (
              <View
                style={[
                  styles.modalCard,
                  {
                    backgroundColor: theme.isDark ? '#121622' : theme.surface,
                    borderColor: glassBorder,
                    paddingBottom: Math.max(insets.bottom, 18),
                  },
                ]}
              >
                <View style={styles.modalHeader}>
                  {selectedBook.coverUrl ? (
                    <Image
                      source={{ uri: selectedBook.coverUrl }}
                      style={styles.modalCover}
                    />
                  ) : (
                    <View
                      style={[
                        styles.modalCoverPlaceholder,
                        { backgroundColor: theme.primaryContainer },
                      ]}
                    >
                      <Icon
                        name="file-pdf-box"
                        size={38}
                        color={theme.primary}
                      />
                    </View>
                  )}
                  <View style={styles.modalMeta}>
                    <Text
                      numberOfLines={3}
                      style={[styles.modalTitle, { color: iconColor }]}
                    >
                      {selectedBook.title}
                    </Text>
                    {selectedBook.author ? (
                      <Text
                        numberOfLines={1}
                        style={[styles.modalAuthor, { color: mutedColor }]}
                      >
                        {selectedBook.author}
                      </Text>
                    ) : null}
                    {selectedBook.sizeMB ? (
                      <Text style={[styles.modalSize, { color: theme.primary }]}>
                        PDF • {selectedBook.sizeMB} MB
                      </Text>
                    ) : null}
                  </View>
                </View>

                {selectedBook.summary ? (
                  <Text
                    numberOfLines={5}
                    style={[styles.modalSummary, { color: mutedColor }]}
                  >
                    {selectedBook.summary}
                  </Text>
                ) : null}

                <View style={styles.modalActions}>
                  {selectedDownloaded ? (
                    <Pressable
                      onPress={() => openBook(selectedDownloaded)}
                      style={[
                        styles.primaryBtn,
                        { backgroundColor: theme.primary },
                      ]}
                    >
                      <Icon
                        name="book-open-page-variant-outline"
                        size={20}
                        color={theme.onPrimary}
                      />
                      <Text
                        style={[
                          styles.primaryBtnText,
                          { color: theme.onPrimary },
                        ]}
                      >
                        فتح في القارئ
                      </Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      disabled={downloading}
                      onPress={() => void downloadCatalogBook(selectedBook)}
                      style={[
                        styles.primaryBtn,
                        {
                          backgroundColor: theme.primary,
                          opacity: downloading ? 0.8 : 1,
                        },
                      ]}
                    >
                      {downloading ? (
                        <ActivityIndicator
                          size="small"
                          color={theme.onPrimary}
                        />
                      ) : (
                        <Icon
                          name="download-outline"
                          size={20}
                          color={theme.onPrimary}
                        />
                      )}
                      <Text
                        style={[
                          styles.primaryBtnText,
                          { color: theme.onPrimary },
                        ]}
                      >
                        {downloading
                          ? downloadProgress > 0
                            ? `جاري التحميل ${downloadProgress}%`
                            : 'جاري التحميل...'
                          : 'تحميل الكتاب (PDF)'}
                      </Text>
                    </Pressable>
                  )}
                  <Pressable
                    disabled={downloading}
                    onPress={() => setSelectedBook(null)}
                    style={[styles.cancelBtn, { borderColor: glassBorder }]}
                  >
                    <Text style={[styles.cancelBtnText, { color: iconColor }]}>
                      إغلاق
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </View>
        </Modal>

        {/* Add custom PDF JSON repo modal */}
        <Modal
          visible={repoModalOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setRepoModalOpen(false)}
        >
          <View style={styles.modalBackdrop}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setRepoModalOpen(false)}
            />
            <View
              style={[
                styles.modalCard,
                {
                  backgroundColor: theme.isDark ? '#121622' : theme.surface,
                  borderColor: glassBorder,
                  paddingBottom: Math.max(insets.bottom, 18),
                },
              ]}
            >
              <Text style={[styles.modalTitle, { color: iconColor }]}>
                إضافة مستودع PDF (.json)
              </Text>
              <Text style={[styles.modalAuthor, { color: mutedColor }]}>
                أضف رابط ملف books.min.json مخصص لإضافة المزيد من الكتب.
              </Text>
              <TextInput
                value={repoInput}
                onChangeText={setRepoInput}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="https://.../books.min.json"
                placeholderTextColor={mutedColor}
                style={[
                  styles.repoInput,
                  {
                    color: iconColor,
                    borderColor: glassBorder,
                    backgroundColor: theme.isDark
                      ? 'rgba(255,255,255,0.06)'
                      : 'rgba(0,0,0,0.04)',
                  },
                ]}
              />
              <View style={styles.modalActions}>
                <Pressable
                  onPress={addCustomRepo}
                  style={[
                    styles.primaryBtn,
                    { backgroundColor: theme.primary },
                  ]}
                >
                  <Text
                    style={[styles.primaryBtnText, { color: theme.onPrimary }]}
                  >
                    إضافة
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setRepoModalOpen(false)}
                  style={[styles.cancelBtn, { borderColor: glassBorder }]}
                >
                  <Text style={[styles.cancelBtnText, { color: iconColor }]}>
                    إلغاء
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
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
    height: 52,
    justifyContent: 'center',
    width: 40,
  },
  bookInfo: {
    flex: 1,
    gap: 2,
  },
  bookMeta: {
    fontSize: 12.5,
  },
  bookThumb: {
    borderRadius: 8,
    height: 56,
    width: 40,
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
  cancelBtn: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    height: 46,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  centerLoader: {
    alignItems: 'center',
    flex: 1,
    gap: 14,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 60,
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
  downloadedBadge: {
    alignItems: 'center',
    borderRadius: 11,
    height: 22,
    justifyContent: 'center',
    position: 'absolute',
    right: 8,
    top: 8,
    width: 22,
  },
  emptyActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  emptyBtn: {
    alignItems: 'center',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  emptyBtnOutline: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  emptyBtnText: {
    fontSize: 14,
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
  gridAuthor: {
    fontSize: 11.5,
    marginTop: 2,
    paddingHorizontal: 10,
  },
  gridCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    flex: 1,
    overflow: 'hidden',
    paddingBottom: 10,
  },
  gridContent: {
    gap: 12,
    paddingHorizontal: 14,
    paddingTop: 4,
  },
  gridCover: {
    height: '100%',
    width: '100%',
  },
  gridCoverPlaceholder: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  gridCoverWrap: {
    aspectRatio: 0.72,
    overflow: 'hidden',
    position: 'relative',
    width: '100%',
  },
  gridRow: {
    gap: 12,
  },
  gridTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    lineHeight: 18,
    marginTop: 8,
    paddingHorizontal: 10,
  },
  headerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 10,
    paddingHorizontal: 16,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
  },
  lowerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  modalAuthor: {
    fontSize: 13.5,
    marginTop: 4,
  },
  modalBackdrop: {
    backgroundColor: 'rgba(0,0,0,0.6)',
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalCard: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  modalCover: {
    borderRadius: 12,
    height: 112,
    width: 80,
  },
  modalCoverPlaceholder: {
    alignItems: 'center',
    borderRadius: 12,
    height: 112,
    justifyContent: 'center',
    width: 80,
  },
  modalHeader: {
    flexDirection: 'row',
    gap: 14,
  },
  modalMeta: {
    flex: 1,
    justifyContent: 'center',
  },
  modalSize: {
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 8,
  },
  modalSummary: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 23,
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
  primaryBtn: {
    alignItems: 'center',
    borderRadius: 999,
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    height: 46,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  repoInput: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    fontSize: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  screen: {
    flex: 1,
  },
  searchBox: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 8,
    height: 44,
    marginBottom: 12,
    marginHorizontal: 14,
    paddingHorizontal: 14,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    paddingVertical: 0,
    textAlign: 'right',
  },
  tabItem: {
    alignItems: 'center',
    borderRadius: 999,
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 8,
  },
  tabLabel: {
    fontSize: 14,
  },
  tabsTrack: {
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    marginBottom: 12,
    marginHorizontal: 16,
    padding: 3,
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
