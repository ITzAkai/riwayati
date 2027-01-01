import { useRef, useCallback, useState, useEffect } from 'react';
import {
  useChapterGeneralSettings,
  useChapterReaderSettings,
  useTheme,
} from '@hooks/persisted';
import { showToast } from '@utils/showToast';
import { downloadChapterAudio } from '@services/tts/chapterAudioDownload';

import ReaderAppbar from './components/ReaderAppbar';
import ReaderFooter from './components/ReaderFooter';

import WebViewReader from './components/WebViewReader';
import { buildReaderChromeScript } from './utils/buildReaderChromeScript';
import ReaderBottomSheetV2 from './components/ReaderBottomSheet/ReaderBottomSheet';
import ChapterPopover from './components/ChapterPopover';
import ChapterLoadingScreen from './ChapterLoadingScreen/ChapterLoadingScreen';
import { ErrorScreenV2 } from '@components';
import { ChapterScreenProps } from '@navigators/types';
import { getString } from '@i18n/translations';
import KeepScreenAwake from './components/KeepScreenAwake';
import {
  ChapterContextProvider,
  useChapterContext,
  useReaderChromeHidden,
} from './ChapterContext';
import { BottomSheetRef } from '@components/BottomSheet/BottomSheet';
import { useBackHandler } from '@hooks/index';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Keyboard, Share, StyleSheet, View } from 'react-native';
import { EMPTY_READER_SEARCH_RESULT, ReaderSearchResult } from './types';
import * as Linking from 'expo-linking';
import { resolveUrl } from '@services/plugin/fetch';

const Chapter = ({ route, navigation }: ChapterScreenProps) => (
  <ChapterContextProvider
    novel={route.params.novel}
    initialChapter={route.params.chapter}
  >
    <ChapterContent route={route} navigation={navigation} />
  </ChapterContextProvider>
);

export const ChapterContent = ({ navigation }: ChapterScreenProps) => {
  const { left, right } = useSafeAreaInsets();
  const {
    novel,
    chapter,
    chapterText,
    onUserInteraction,
    loading,
    error,
    webViewRef,
    hiddenRef,
    hideHeader,
    refetch,
  } = useChapterContext();
  const hidden = useReaderChromeHidden();
  const readerSheetRef = useRef<BottomSheetRef>(null);
  const theme = useTheme();
  const readerSettings = useChapterReaderSettings();
  const [downloadingAudio, setDownloadingAudio] = useState(false);
  const {
    pageReader = false,
    keepScreenOn,
    autoScroll = false,
    playButtonAction = 'tts',
    setChapterGeneralSettings,
  } = useChapterGeneralSettings();
  const [bookmarked, setBookmarked] = useState<boolean>(
    chapter.bookmark ?? false,
  );
  const [chaptersOpen, setChaptersOpen] = useState(false);
  const [ttsPlaying, setTtsPlaying] = useState(false);
  const [scrollProgress, setScrollProgress] = useState<number>(
    Math.max(0, Math.min(100, Math.round(chapter.progress ?? 0))),
  );
  const [searchVisible, setSearchVisible] = useState(false);
  const searchVisibleRef = useRef(searchVisible);
  useEffect(() => {
    searchVisibleRef.current = searchVisible;
  }, [searchVisible]);
  const [searchResult, setSearchResult] = useState<ReaderSearchResult>(
    EMPTY_READER_SEARCH_RESULT,
  );
  const [searchText, setSearchTextState] = useState('');
  const searchTextRef = useRef('');
  const [readerSheetMounted, setReaderSheetMounted] = useState(false);
  const pendingSheetPresentRef = useRef(false);

  const setSearchText = useCallback((text: string) => {
    searchTextRef.current = text;
    setSearchTextState(text);
  }, []);

  const resetSearchResult = useCallback(() => {
    setSearchResult(EMPTY_READER_SEARCH_RESULT);
  }, []);

  const resetSearch = useCallback(() => {
    setSearchText('');
    resetSearchResult();
  }, [resetSearchResult, setSearchText]);

  const openReaderSheet = useCallback(() => {
    setChaptersOpen(false);
    if (readerSheetMounted) {
      readerSheetRef.current?.present();
      return;
    }
    pendingSheetPresentRef.current = true;
    setReaderSheetMounted(true);
  }, [readerSheetMounted]);

  useEffect(() => {
    if (readerSheetMounted && pendingSheetPresentRef.current) {
      pendingSheetPresentRef.current = false;
      readerSheetRef.current?.present();
    }
  }, [readerSheetMounted]);

  useBackHandler(
    useCallback(() => {
      if (chaptersOpen) {
        setChaptersOpen(false);
        return true;
      }
      if (searchVisible) {
        setSearchVisible(false);
        return true;
      }

      return false;
    }, [chaptersOpen, searchVisible]),
  );

  useEffect(() => {
    setBookmarked(chapter.bookmark ?? false);
  }, [chapter]);

  useEffect(() => {
    setSearchVisible(false);
    setChaptersOpen(false);
    resetSearch();
    setScrollProgress(
      Math.max(0, Math.min(100, Math.round(chapter.progress ?? 0))),
    );
  }, [chapter.id, chapter.progress, resetSearch]);

  useEffect(() => {
    if (hidden) {
      setSearchVisible(false);
      setChaptersOpen(false);
    }
  }, [hidden]);

  useEffect(() => {
    if (hidden) {
      return;
    }

    webViewRef.current?.injectJavaScript(
      buildReaderChromeScript(false, searchVisible),
    );
  }, [hidden, searchVisible, webViewRef]);

  const seekToPercent = useCallback(
    (percent: number) => {
      const clamped = Math.max(0, Math.min(100, Math.round(percent)));
      setScrollProgress(clamped);
      onUserInteraction();
      webViewRef.current?.injectJavaScript(
        pageReader
          ? `(()=>{
              if (window.pageReader) {
                const total = Math.max(1, (window.pageReader.totalPages?.val ?? 1) - 1);
                window.pageReader.movePage(Math.round((${clamped} / 100) * total));
              }
            })()`
          : `(()=>{
              const top = window.reader?.chapterTop ?? 0;
              const h = Math.max(
                0,
                (window.reader?.chapterHeight ?? document.documentElement.scrollHeight) -
                  (window.reader?.layoutHeight ?? window.innerHeight)
              );
              window.scrollTo({ top: top + h * (${clamped} / 100), behavior: 'auto' });
            })()`,
      );
    },
    [onUserInteraction, pageReader, webViewRef],
  );

  const handlePlayPress = useCallback(() => {
    onUserInteraction();
    if (playButtonAction === 'autoScroll') {
      setChapterGeneralSettings({ autoScroll: !autoScroll });
      return;
    }
    webViewRef.current?.injectJavaScript(`(()=>{
      if (!window.tts) return;
      if (!window.tts.started) {
        window.tts.start();
      } else if (window.tts.reading) {
        window.tts.pause();
      } else {
        window.tts.resume();
      }
    })(); true;`);
  }, [autoScroll, onUserInteraction, playButtonAction, setChapterGeneralSettings, webViewRef]);

  const handleToggleChapters = useCallback(() => {
    setSearchVisible(false);
    setChaptersOpen(current => !current);
  }, []);

  const handleReaderTouchStart = useCallback(() => {
    if (searchVisible) {
      Keyboard.dismiss();
    }
  }, [searchVisible]);

  const handleReaderPress = useCallback(() => {
    onUserInteraction();
    if (chaptersOpen) {
      setChaptersOpen(false);
      return;
    }
    if (searchVisible) {
      setSearchVisible(false);
      return;
    }
    hideHeader();
  }, [chaptersOpen, hideHeader, onUserInteraction, searchVisible]);

  const chapterUrl = resolveUrl(novel.pluginId, chapter.path);
  const openChapterInWebView = useCallback(() => {
    navigation.navigate('WebviewScreen', {
      name: novel.name,
      url: chapter.path,
      pluginId: novel.pluginId,
    });
  }, [chapter.path, navigation, novel.name, novel.pluginId]);
  const openChapterInBrowser = useCallback(() => {
    void Linking.openURL(chapterUrl);
  }, [chapterUrl]);
  const shareChapter = useCallback(() => {
    void Share.share({ message: chapterUrl });
  }, [chapterUrl]);

  const handleDownloadAudio = useCallback(() => {
    if (downloadingAudio) return;
    setDownloadingAudio(true);
    showToast('جاري تجهيز المقطع الصوتي للفصل...');
    void downloadChapterAudio({
      chapterHtml: chapterText,
      chapterName: chapter.name,
      novelName: novel.name,
      voiceIdentifier: readerSettings.tts?.voice?.identifier,
      onProgress: ({ done, total }) => {
        if (done > 0 && done < total && done % 2 === 0) {
          showToast(`جاري تحويل الصوت (${done}/${total})...`);
        }
      },
    })
      .then(() => {
        showToast('تم حفظ المقطع الصوتي للفصل');
      })
      .catch((err: unknown) => {
        showToast(
          err instanceof Error ? err.message : 'فشل تحميل المقطع الصوتي',
        );
      })
      .finally(() => {
        setDownloadingAudio(false);
      });
  }, [
    chapter.name,
    chapterText,
    downloadingAudio,
    novel.name,
    readerSettings.tts?.voice?.identifier,
  ]);

  if (error) {
    return (
      <ErrorScreenV2
        error={error}
        actions={[
          {
            iconName: 'refresh',
            title: getString('common.retry'),
            onPress: refetch,
          },
          {
            iconName: 'earth',
            title: 'WebView',
            onPress: () =>
              navigation.navigate('WebviewScreen', {
                name: novel.name,
                url: chapter.path,
                pluginId: novel.pluginId,
              }),
          },
        ]}
      />
    );
  }
  return (
    <View style={[{ paddingStart: left, paddingEnd: right }, styles.container]}>
      {keepScreenOn ? <KeepScreenAwake /> : null}
      {loading ? (
        <ChapterLoadingScreen />
      ) : (
        <WebViewReader
          hiddenRef={hiddenRef}
          searchVisibleRef={searchVisibleRef}
          onPress={handleReaderPress}
          onTouchStart={handleReaderTouchStart}
          onSearchResult={setSearchResult}
          searchTextRef={searchTextRef}
          onTtsStateChange={setTtsPlaying}
          onProgressChange={setScrollProgress}
        />
      )}
      {readerSheetMounted ? (
        <ReaderBottomSheetV2 bottomSheetRef={readerSheetRef} />
      ) : null}
      {!hidden ? (
        <>
          <ChapterPopover
            visible={chaptersOpen}
            onClose={() => setChaptersOpen(false)}
          />
          <ReaderAppbar
            goBack={navigation.goBack}
            theme={theme}
            bookmarked={bookmarked}
            setBookmarked={setBookmarked}
            searchVisible={searchVisible}
            setSearchVisible={setSearchVisible}
            searchText={searchText}
            setSearchText={setSearchText}
            searchResult={searchResult}
            resetSearchResult={resetSearchResult}
            resetSearch={resetSearch}
            openInWebView={openChapterInWebView}
            openInBrowser={openChapterInBrowser}
            shareChapter={shareChapter}
            downloadAudio={handleDownloadAudio}
            downloadingAudio={downloadingAudio}
            onOpenChapters={handleToggleChapters}
            chaptersOpen={chaptersOpen}
          />
          {!searchVisible ? (
            <ReaderFooter
              openReaderSheet={openReaderSheet}
              progress={scrollProgress}
              onSeek={seekToPercent}
              isPlaying={playButtonAction === 'autoScroll' ? autoScroll : ttsPlaying}
              onPlayPress={handlePlayPress}
              playMode={playButtonAction}
            />
          ) : null}
        </>
      ) : null}
    </View>
  );
};

export default Chapter;

const styles = StyleSheet.create({
  container: { flex: 1 },
});
