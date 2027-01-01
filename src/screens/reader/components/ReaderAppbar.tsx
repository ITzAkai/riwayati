import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from 'react-native-paper';
import Icon from '@react-native-vector-icons/material-design-icons';
import { IconButtonV2, Menu } from '../../../components';
import Animated, {
  Easing,
  ReduceMotion,
  withTiming,
} from 'react-native-reanimated';
import { ThemeColors } from '@theme/types';
import { bookmarkChapter } from '@database/queries/ChapterQueries';
import { useChapterContext } from '../ChapterContext';
import { useNovelLayout } from '@screens/novel/NovelContext';
import ReaderSearchbar from './ReaderSearchbar';
import { ReaderSearchResult } from '../types';
import { getString } from '@i18n/translations';
import { LiquidGlass } from '@components/LiquidGlass';

interface ReaderAppbarProps {
  theme: ThemeColors;
  goBack: () => void;
  bookmarked: boolean;
  setBookmarked: React.Dispatch<React.SetStateAction<boolean>>;
  searchVisible: boolean;
  setSearchVisible: React.Dispatch<React.SetStateAction<boolean>>;
  searchText: string;
  setSearchText: (text: string) => void;
  searchResult: ReaderSearchResult;
  resetSearchResult: () => void;
  resetSearch: () => void;
  openInWebView: () => void;
  openInBrowser: () => void;
  shareChapter: () => void;
  downloadAudio: () => void;
  downloadingAudio?: boolean;
  onOpenChapters: () => void;
  chaptersOpen: boolean;
}

const fastOutSlowIn = Easing.bezier(0.4, 0.0, 0.2, 1.0);

const ReaderAppbar = ({
  goBack,
  theme,
  bookmarked,
  setBookmarked,
  searchVisible,
  setSearchVisible,
  searchText,
  setSearchText,
  searchResult,
  resetSearchResult,
  resetSearch,
  openInWebView,
  openInBrowser,
  shareChapter,
  downloadAudio,
  downloadingAudio = false,
  onOpenChapters,
  chaptersOpen,
}: ReaderAppbarProps) => {
  const { chapter, novel, refetch } = useChapterContext();
  const { statusBarHeight } = useNovelLayout();
  const [menuVisible, setMenuVisible] = useState(false);

  const iconColor = theme.isDark ? '#FFFFFF' : theme.onSurface;

  const runMenuAction = useCallback((action: () => void) => {
    setMenuVisible(false);
    action();
  }, []);

  const handleToggleBookmark = useCallback(() => {
    bookmarkChapter(chapter.id).then(() => setBookmarked(current => !current));
  }, [chapter.id, setBookmarked]);

  const entering = () => {
    'worklet';
    const animations = {
      originY: withTiming(0, {
        duration: 250,
        easing: fastOutSlowIn,
        reduceMotion: ReduceMotion.System,
      }),
      opacity: withTiming(1, { duration: 150 }),
    };
    const initialValues = {
      originY: -statusBarHeight - 20,
      opacity: 0,
    };
    return {
      initialValues,
      animations,
    };
  };
  const exiting = () => {
    'worklet';
    const animations = {
      originY: withTiming(-statusBarHeight - 20, {
        duration: 250,
        easing: fastOutSlowIn,
        reduceMotion: ReduceMotion.System,
      }),
      opacity: withTiming(0, { duration: 150 }),
    };
    const initialValues = {
      originY: 0,
      opacity: 1,
    };
    return {
      initialValues,
      animations,
    };
  };

  return (
    <Animated.View
      entering={entering}
      exiting={exiting}
      style={[
        styles.container,
        {
          paddingTop: statusBarHeight + 8,
        },
      ]}
    >
      <View style={styles.appbar}>
        <LiquidGlass
          cornerRadius={22}
          isDark={theme.isDark}
          style={styles.circlePill}
        >
          <IconButtonV2
            name="chevron-left"
            onPress={goBack}
            color={iconColor}
            size={26}
            padding={8}
            theme={theme}
          />
        </LiquidGlass>

        <Pressable
          accessibilityLabel={getString('common.chapters')}
          onPress={onOpenChapters}
          style={styles.centerSlot}
        >
          <LiquidGlass
            cornerRadius={22}
            isDark={theme.isDark}
            style={styles.centerPill}
          >
            <Text
              style={[styles.chapterTitle, { color: iconColor }]}
              numberOfLines={1}
            >
              {chapter.name}
            </Text>
            <Icon
              name={chaptersOpen ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={
                theme.isDark ? 'rgba(255,255,255,0.75)' : theme.onSurfaceVariant
              }
            />
          </LiquidGlass>
        </Pressable>

        <LiquidGlass
          cornerRadius={22}
          isDark={theme.isDark}
          style={styles.circlePill}
        >
          <Menu
            visible={menuVisible}
            onDismiss={() => setMenuVisible(false)}
            anchor={
              <IconButtonV2
                accessibilityLabel={getString('common.moreOptions')}
                name="dots-horizontal"
                size={22}
                padding={8}
                onPress={() => setMenuVisible(true)}
                color={iconColor}
                theme={theme}
              />
            }
          >
            <Menu.Item
              title={
                searchVisible
                  ? getString('common.close')
                  : getString('common.search')
              }
              onPress={() =>
                runMenuAction(() => setSearchVisible(current => !current))
              }
            />
            <Menu.Item
              title={bookmarked ? 'Remove bookmark' : 'Bookmark chapter'}
              onPress={() => runMenuAction(handleToggleBookmark)}
            />
            <Menu.Item
              title={
                downloadingAudio ? 'جاري تحميل الصوت...' : 'تحميل صوت الفصل (TTS)'
              }
              onPress={() => {
                if (!downloadingAudio) {
                  runMenuAction(downloadAudio);
                }
              }}
            />
            {!novel.isLocal ? (
              <>
                <Menu.Item
                  title={getString('webview.refresh')}
                  onPress={() => runMenuAction(refetch)}
                />
                <Menu.Item
                  title={getString('webview.openInWebView')}
                  onPress={() => runMenuAction(openInWebView)}
                />
                <Menu.Item
                  title={getString('webview.openInBrowser')}
                  onPress={() => runMenuAction(openInBrowser)}
                />
                <Menu.Item
                  title={getString('webview.share')}
                  onPress={() => runMenuAction(shareChapter)}
                />
              </>
            ) : null}
          </Menu>
        </LiquidGlass>
      </View>

      {searchVisible ? (
        <ReaderSearchbar
          theme={theme}
          searchText={searchText}
          setSearchText={setSearchText}
          searchResult={searchResult}
          resetSearchResult={resetSearchResult}
          resetSearch={resetSearch}
        />
      ) : null}
    </Animated.View>
  );
};

export default ReaderAppbar;

const styles = StyleSheet.create({
  appbar: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 14,
  },
  centerPill: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 4,
    height: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  centerSlot: {
    flex: 1,
  },
  chapterTitle: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  circlePill: {
    alignItems: 'center',
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  container: {
    paddingBottom: 8,
    position: 'absolute',
    top: 0,
    width: '100%',
    zIndex: 10,
  },
});
