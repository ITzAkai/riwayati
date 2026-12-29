import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Icon from '@react-native-vector-icons/material-design-icons';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useTheme } from '@hooks/persisted';
import { useChapterContext } from '@screens/reader/ChapterContext';
import { useNovelActions, useNovelLayout, useNovelValue } from '@screens/novel/NovelContext';
import { ChapterInfo } from '@database/types';
import { LiquidGlassBackground } from '../../../../../modules/native-glass';

interface ChapterPopoverProps {
  visible: boolean;
  onClose: () => void;
}

const ARABIC_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
const ROW_HEIGHT = 56;

const ChapterPopover = ({ visible, onClose }: ChapterPopoverProps) => {
  const { chapter, getChapter, setLoading } = useChapterContext();
  const chapters = useNovelValue('chapters');
  const fetching = useNovelValue('fetching');
  const batchInformation = useNovelValue('batchInformation');
  const { loadUpToBatch } = useNovelActions();
  const { statusBarHeight } = useNovelLayout();
  const { height: windowHeight } = useWindowDimensions();
  const theme = useTheme();
  const listRef = useRef<FlatList<ChapterInfo>>(null);

  const currentIndex = useMemo(
    () => Math.max(0, chapters.findIndex(item => item.id === chapter.id)),
    [chapters, chapter.id],
  );

  useEffect(() => {
    if (!visible || chapters.length === 0) {
      return;
    }
    const timer = setTimeout(() => {
      try {
        listRef.current?.scrollToIndex({
          index: Math.max(0, currentIndex - 2),
          animated: false,
        });
      } catch {
        // Ignore if list layout is not ready yet.
      }
    }, 40);
    return () => clearTimeout(timer);
  }, [visible, currentIndex, chapters.length]);

  const handleSelect = useCallback(
    (item: ChapterInfo) => {
      onClose();
      if (item.id === chapter.id) {
        return;
      }
      setLoading(true);
      void getChapter(item);
    },
    [chapter.id, getChapter, onClose, setLoading],
  );

  const handleEndReached = useCallback(() => {
    if (fetching) {
      return;
    }
    const total = batchInformation?.total ?? 0;
    const batch = batchInformation?.batch ?? 0;
    if (batch + 1 < total) {
      loadUpToBatch?.(batch + 1);
    }
  }, [batchInformation?.batch, batchInformation?.total, fetching, loadUpToBatch]);

  const renderItem = useCallback(
    ({ item }: { item: ChapterInfo }) => {
      const isCurrent = item.id === chapter.id;
      const isRead = Boolean(item.read) || (item.progress ?? 0) >= 97;
      const isArabic = ARABIC_REGEX.test(item.name);

      return (
        <Pressable
          onPress={() => handleSelect(item)}
          style={({ pressed }) => [
            styles.row,
            pressed && styles.rowPressed,
            isCurrent && {
              backgroundColor: theme.isDark
                ? 'rgba(255, 255, 255, 0.08)'
                : 'rgba(0, 0, 0, 0.06)',
            },
          ]}
        >
          <View style={styles.checkSlot}>
            {isCurrent ? (
              <Icon
                name="check"
                size={18}
                color={theme.isDark ? '#FFFFFF' : theme.onSurface}
              />
            ) : null}
          </View>

          <View style={styles.dotSlot}>
            <View
              style={[
                styles.dot,
                isRead
                  ? {
                      backgroundColor: theme.isDark
                        ? 'rgba(255, 255, 255, 0.72)'
                        : 'rgba(20, 20, 26, 0.55)',
                    }
                  : {
                      backgroundColor: 'transparent',
                      borderColor: theme.isDark
                        ? 'rgba(255, 255, 255, 0.65)'
                        : 'rgba(20, 20, 26, 0.48)',
                      borderWidth: 1.5,
                    },
              ]}
            />
          </View>

          <Text
            numberOfLines={2}
            style={[
              styles.title,
              {
                color: theme.isDark
                  ? isRead && !isCurrent
                    ? 'rgba(255, 255, 255, 0.78)'
                    : '#FFFFFF'
                  : theme.onSurface,
                fontWeight: isCurrent ? '700' : '500',
                textAlign: isArabic ? 'right' : 'left',
              },
            ]}
          >
            {item.name}
          </Text>
        </Pressable>
      );
    },
    [chapter.id, handleSelect, theme.isDark, theme.onSurface],
  );

  if (!visible) {
    return null;
  }

  const glassBorder = theme.isDark
    ? 'rgba(255, 255, 255, 0.24)'
    : 'rgba(0, 0, 0, 0.12)';
  const fallbackBg = theme.isDark
    ? 'rgba(30, 32, 40, 0.42)'
    : 'rgba(248, 249, 252, 0.58)';
  const maxHeight = Math.min(windowHeight * 0.56, 480);

  return (
    <Animated.View
      entering={FadeIn.duration(160)}
      exiting={FadeOut.duration(130)}
      style={StyleSheet.absoluteFill}
      pointerEvents="box-none"
    >
      <Pressable
        accessibilityLabel="Close chapters"
        onPress={onClose}
        style={styles.backdrop}
      />

      <View
        style={[
          styles.popover,
          {
            top: statusBarHeight + 58,
            maxHeight,
            borderColor: glassBorder,
            backgroundColor: fallbackBg,
          },
        ]}
      >
        <LiquidGlassBackground
          cornerRadius={28}
          isDark={theme.isDark}
          interactive={false}
        />
        <FlatList
          ref={listRef}
          data={chapters}
          keyExtractor={item => String(item.id)}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          bounces={true}
          contentContainerStyle={styles.listContent}
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.4}
          getItemLayout={(_, index) => ({
            length: ROW_HEIGHT,
            offset: ROW_HEIGHT * index,
            index,
          })}
          onScrollToIndexFailed={() => {
            // Silently ignore if dynamic row heights shifted offset.
          }}
        />
      </View>
    </Animated.View>
  );
};

export default React.memo(ChapterPopover);

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.18)',
  },
  checkSlot: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 22,
  },
  dot: {
    borderRadius: 4,
    height: 8,
    width: 8,
  },
  dotSlot: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 22,
  },
  listContent: {
    paddingVertical: 10,
  },
  popover: {
    alignSelf: 'center',
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    elevation: 16,
    overflow: 'hidden',
    position: 'absolute',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.45,
    shadowRadius: 26,
    width: '68%',
    zIndex: 20,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    minHeight: ROW_HEIGHT,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  rowPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  title: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
  },
});
