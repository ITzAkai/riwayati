import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Icon from '@react-native-vector-icons/material-design-icons';
import Animated, {
  Easing,
  ReduceMotion,
  withTiming,
} from 'react-native-reanimated';
import { useChapterContext } from '../ChapterContext';
import { useTheme } from '@hooks/persisted';
import { useNovelLayout } from '@screens/novel/NovelContext';
import { LiquidGlassBackground } from '../../../../modules/native-glass';

interface ChapterFooterProps {
  openReaderSheet: () => void;
  scrollToStart: () => void;
  openDrawer: () => void;
}

const fastOutSlowIn = Easing.bezier(0.4, 0.0, 0.2, 1.0);

const createEntering = (navigationBarHeight: number) => () => {
  'worklet';
  const animations = {
    transform: [
      {
        translateY: withTiming(0, {
          duration: 250,
          easing: fastOutSlowIn,
          reduceMotion: ReduceMotion.System,
        }),
      },
    ],
    opacity: withTiming(1, { duration: 150 }),
  };
  const initialValues = {
    transform: [{ translateY: 110 + navigationBarHeight }],
    opacity: 0,
  };
  return { initialValues, animations };
};

const createExiting = (navigationBarHeight: number) => () => {
  'worklet';
  const animations = {
    transform: [
      {
        translateY: withTiming(110 + navigationBarHeight, {
          duration: 250,
          easing: fastOutSlowIn,
          reduceMotion: ReduceMotion.System,
        }),
      },
    ],
    opacity: withTiming(0, { duration: 150 }),
  };
  const initialValues = {
    transform: [{ translateY: 0 }],
    opacity: 1,
  };
  return { initialValues, animations };
};

const ChapterFooter = ({
  openReaderSheet,
  scrollToStart,
  openDrawer,
}: ChapterFooterProps) => {
  const { nextChapter, prevChapter, navigateChapter } = useChapterContext();
  const theme = useTheme();
  const { navigationBarHeight } = useNovelLayout();

  const glassBorder = theme.isDark
    ? 'rgba(255, 255, 255, 0.18)'
    : 'rgba(0, 0, 0, 0.10)';

  const outerStyle = useMemo(
    () => ({
      paddingBottom: Math.max(navigationBarHeight, 14),
    }),
    [navigationBarHeight],
  );

  const entering = useMemo(
    () => createEntering(navigationBarHeight),
    [navigationBarHeight],
  );
  const exiting = useMemo(
    () => createExiting(navigationBarHeight),
    [navigationBarHeight],
  );

  return (
    <Animated.View
      entering={entering}
      exiting={exiting}
      pointerEvents="box-none"
      style={[styles.footer, outerStyle]}
    >
      {/* Upper floating glass buttons: Play/Chapters (left) & Settings (right) */}
      <View pointerEvents="box-none" style={styles.upperRow}>
        <Pressable
          accessibilityLabel="Chapters"
          onPress={openDrawer}
          style={({ pressed }) => [
            styles.circleBtn,
            { borderColor: glassBorder, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <LiquidGlassBackground
            cornerRadius={24}
            isDark={theme.isDark}
            interactive={true}
          />
          <Icon name="play-circle-outline" size={24} color={theme.onSurface} />
        </Pressable>

        <Pressable
          accessibilityLabel="Reader settings"
          onPress={openReaderSheet}
          style={({ pressed }) => [
            styles.circleBtn,
            { borderColor: glassBorder, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <LiquidGlassBackground
            cornerRadius={24}
            isDark={theme.isDark}
            interactive={true}
          />
          <Icon name="cog-outline" size={23} color={theme.onSurface} />
        </Pressable>
      </View>

      {/* Lower floating glass row: <  |  center capsule  |  > */}
      <View pointerEvents="box-none" style={styles.lowerRow}>
        <Pressable
          accessibilityLabel="Previous chapter"
          disabled={!prevChapter}
          onPress={() => navigateChapter('PREV')}
          style={({ pressed }) => [
            styles.circleBtn,
            {
              borderColor: glassBorder,
              opacity: !prevChapter ? 0.38 : pressed ? 0.7 : 1,
            },
          ]}
        >
          <LiquidGlassBackground
            cornerRadius={24}
            isDark={theme.isDark}
            interactive={true}
          />
          <Icon name="chevron-left" size={26} color={theme.onSurface} />
        </Pressable>

        <View style={[styles.centerPill, { borderColor: glassBorder }]}>
          <LiquidGlassBackground
            cornerRadius={24}
            isDark={theme.isDark}
            interactive={true}
          />
          <Pressable
            accessibilityLabel="Scroll to top"
            onPress={scrollToStart}
            style={({ pressed }) => [
              styles.pillAction,
              { opacity: pressed ? 0.65 : 1 },
            ]}
          >
            <Icon name="arrow-collapse-up" size={20} color={theme.onSurface} />
          </Pressable>
          <View
            style={[
              styles.pillDivider,
              { backgroundColor: glassBorder },
            ]}
          />
          <Pressable
            accessibilityLabel="Chapter list"
            onPress={openDrawer}
            style={({ pressed }) => [
              styles.pillAction,
              { opacity: pressed ? 0.65 : 1 },
            ]}
          >
            <Icon
              name="format-list-bulleted"
              size={22}
              color={theme.primary}
            />
          </Pressable>
        </View>

        <Pressable
          accessibilityLabel="Next chapter"
          disabled={!nextChapter}
          onPress={() => navigateChapter('NEXT')}
          style={({ pressed }) => [
            styles.circleBtn,
            {
              borderColor: glassBorder,
              opacity: !nextChapter ? 0.38 : pressed ? 0.7 : 1,
            },
          ]}
        >
          <LiquidGlassBackground
            cornerRadius={24}
            isDark={theme.isDark}
            interactive={true}
          />
          <Icon name="chevron-right" size={26} color={theme.onSurface} />
        </Pressable>
      </View>
    </Animated.View>
  );
};

export default React.memo(ChapterFooter);

const styles = StyleSheet.create({
  centerPill: {
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    flex: 1,
    flexDirection: 'row',
    height: 48,
    overflow: 'hidden',
  },
  circleBtn: {
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    height: 48,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 48,
  },
  footer: {
    bottom: 0,
    gap: 10,
    paddingHorizontal: 14,
    position: 'absolute',
    width: '100%',
    zIndex: 1,
  },
  lowerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  pillAction: {
    alignItems: 'center',
    flex: 1,
    height: '100%',
    justifyContent: 'center',
  },
  pillDivider: {
    height: 20,
    width: StyleSheet.hairlineWidth,
  },
  upperRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
