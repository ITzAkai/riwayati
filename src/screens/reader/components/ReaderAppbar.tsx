import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from 'react-native-paper';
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
import { LiquidGlassBackground } from '../../../../modules/native-glass';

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
}: ReaderAppbarProps) => {
  const { chapter, novel, refetch } = useChapterContext();
  const { statusBarHeight } = useNovelLayout();
  const [menuVisible, setMenuVisible] = useState(false);

  const glassBg = theme.isDark
    ? 'rgba(22, 22, 26, 0.88)'
    : 'rgba(248, 248, 252, 0.92)';
  const glassBorder = theme.isDark
    ? 'rgba(255, 255, 255, 0.14)'
    : 'rgba(0, 0, 0, 0.10)';

  const runMenuAction = useCallback((action: () => void) => {
    setMenuVisible(false);
    action();
  }, []);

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
        <View style={[styles.circlePill, { borderColor: glassBorder }]}>
          <LiquidGlassBackground cornerRadius={22} isDark={theme.isDark} interactive={true} />
          <IconButtonV2
            name="chevron-left"
            onPress={goBack}
            color={theme.onSurface}
            size={26}
            padding={8}
            theme={theme}
          />
        </View>
        <View style={[styles.centerPill, { borderColor: glassBorder }]}>
          <LiquidGlassBackground cornerRadius={22} isDark={theme.isDark} interactive={false} />
          <Text
            style={[styles.subtitle, { color: theme.onSurface }]}
            numberOfLines={1}
          >
            {chapter.name}
          </Text>
          <Text
            style={[styles.title, { color: theme.onSurfaceVariant }]}
            numberOfLines={1}
          >
            {novel.name}
          </Text>
        </View>
        <View style={[styles.actionGroupPill, { borderColor: glassBorder }]}>
          <LiquidGlassBackground cornerRadius={22} isDark={theme.isDark} interactive={true} />
          <IconButtonV2
            name={searchVisible ? 'close' : 'magnify'}
            size={22}
            padding={8}
            onPress={() => setSearchVisible(current => !current)}
            color={searchVisible ? theme.primary : theme.onSurface}
            theme={theme}
          />
          <IconButtonV2
            name={bookmarked ? 'bookmark' : 'bookmark-outline'}
            size={22}
            padding={8}
            onPress={() => {
              bookmarkChapter(chapter.id).then(() =>
                setBookmarked(!bookmarked),
              );
            }}
            color={bookmarked ? theme.primary : theme.onSurface}
            theme={theme}
          />
          {!novel.isLocal ? (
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
                  color={theme.onSurface}
                  theme={theme}
                />
              }
            >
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
            </Menu>
          ) : null}
        </View>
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
  actionGroupPill: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    height: 44,
    overflow: 'hidden',
    paddingHorizontal: 2,
  },
  appbar: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    minHeight: 52,
    paddingHorizontal: 12,
  },
  centerPill: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    flex: 1,
    justifyContent: 'center',
    height: 44,
    overflow: 'hidden',
    paddingHorizontal: 14,
  },
  circlePill: {
    alignItems: 'center',
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    height: 44,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 44,
  },
  container: {
    paddingBottom: 8,
    position: 'absolute',
    top: 0,
    width: '100%',
    zIndex: 1,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 16,
  },
  title: {
    fontSize: 11,
    lineHeight: 14,
  },
});
