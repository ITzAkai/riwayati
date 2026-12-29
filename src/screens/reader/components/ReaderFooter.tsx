import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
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
  progress: number;
  onSeek: (percent: number) => void;
  isPlaying: boolean;
  onPlayPress: () => void;
  playMode: 'tts' | 'autoScroll';
}

const fastOutSlowIn = Easing.bezier(0.4, 0.0, 0.2, 1.0);
const THUMB_WIDTH = 30;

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
    transform: [{ translateY: 120 + navigationBarHeight }],
    opacity: 0,
  };
  return { initialValues, animations };
};

const createExiting = (navigationBarHeight: number) => () => {
  'worklet';
  const animations = {
    transform: [
      {
        translateY: withTiming(120 + navigationBarHeight, {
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

const clampPercent = (value: number) =>
  Math.max(0, Math.min(100, Math.round(value)));

const ChapterFooter = ({
  openReaderSheet,
  progress,
  onSeek,
  isPlaying,
  onPlayPress,
  playMode,
}: ChapterFooterProps) => {
  const { nextChapter, prevChapter, navigateChapter } = useChapterContext();
  const theme = useTheme();
  const { navigationBarHeight } = useNovelLayout();

  const [trackWidth, setTrackWidth] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [dragPercent, setDragPercent] = useState(clampPercent(progress));
  const trackWidthRef = useRef(0);
  const lastEmitRef = useRef(0);
  const onSeekRef = useRef(onSeek);
  onSeekRef.current = onSeek;

  useEffect(() => {
    if (!dragging) {
      setDragPercent(clampPercent(progress));
    }
  }, [dragging, progress]);

  const computePercent = (locationX: number) => {
    const w = trackWidthRef.current;
    if (w <= THUMB_WIDTH) {
      return 0;
    }
    const usable = w - THUMB_WIDTH;
    const raw = ((locationX - THUMB_WIDTH / 2) / usable) * 100;
    return clampPercent(raw);
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: evt => {
          setDragging(true);
          const pct = computePercent(evt.nativeEvent.locationX);
          setDragPercent(pct);
          onSeekRef.current(pct);
        },
        onPanResponderMove: evt => {
          const pct = computePercent(evt.nativeEvent.locationX);
          setDragPercent(pct);
          const now = Date.now();
          if (now - lastEmitRef.current > 45) {
            lastEmitRef.current = now;
            onSeekRef.current(pct);
          }
        },
        onPanResponderRelease: evt => {
          const pct = computePercent(evt.nativeEvent.locationX);
          setDragPercent(pct);
          setDragging(false);
          onSeekRef.current(pct);
        },
        onPanResponderTerminate: () => {
          setDragging(false);
        },
      }),
    [],
  );

  const displayedPercent = dragging ? dragPercent : clampPercent(progress);
  const usableTrack = Math.max(0, trackWidth - THUMB_WIDTH);
  const thumbLeft = (displayedPercent / 100) * usableTrack;

  const glassBorder = theme.isDark
    ? 'rgba(255, 255, 255, 0.22)'
    : 'rgba(0, 0, 0, 0.10)';
  const iconColor = theme.isDark ? '#FFFFFF' : theme.onSurface;
  const mutedTextColor = theme.isDark
    ? 'rgba(255, 255, 255, 0.85)'
    : theme.onSurface;
  const trackBg = theme.isDark
    ? 'rgba(255, 255, 255, 0.22)'
    : 'rgba(0, 0, 0, 0.16)';
  const fillBg = theme.isDark ? '#FFFFFF' : theme.onSurface;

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

  const playIcon = isPlaying
    ? 'pause'
    : playMode === 'autoScroll'
      ? 'play-outline'
      : 'play-circle-outline';

  return (
    <Animated.View
      entering={entering}
      exiting={exiting}
      pointerEvents="box-none"
      style={[styles.footer, outerStyle]}
    >
      {/* Upper row: Play (TTS or Auto-scroll) left & Settings gear right */}
      <View pointerEvents="box-none" style={styles.upperRow}>
        <Pressable
          accessibilityLabel={
            playMode === 'autoScroll' ? 'Toggle auto-scroll' : 'Toggle TTS'
          }
          onPress={onPlayPress}
          style={({ pressed }) => [
            styles.circleBtn,
            {
              borderColor: isPlaying ? fillBg : glassBorder,
              opacity: pressed ? 0.72 : 1,
            },
          ]}
        >
          <LiquidGlassBackground
            cornerRadius={24}
            isDark={theme.isDark}
            interactive={true}
          />
          <Icon name={playIcon} size={24} color={iconColor} />
        </Pressable>

        <Pressable
          accessibilityLabel="Reader settings"
          onPress={openReaderSheet}
          style={({ pressed }) => [
            styles.circleBtn,
            { borderColor: glassBorder, opacity: pressed ? 0.72 : 1 },
          ]}
        >
          <LiquidGlassBackground
            cornerRadius={24}
            isDark={theme.isDark}
            interactive={true}
          />
          <Icon name="cog-outline" size={23} color={iconColor} />
        </Pressable>
      </View>

      {/* Lower row: <  |  horizontal progress slider capsule  |  > */}
      <View pointerEvents="box-none" style={styles.lowerRow}>
        <Pressable
          accessibilityLabel="Previous chapter"
          disabled={!prevChapter}
          onPress={() => navigateChapter('PREV')}
          style={({ pressed }) => [
            styles.circleBtn,
            {
              borderColor: glassBorder,
              opacity: !prevChapter ? 0.36 : pressed ? 0.72 : 1,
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

        <View style={[styles.sliderCapsule, { borderColor: glassBorder }]}>
          <LiquidGlassBackground
            cornerRadius={24}
            isDark={theme.isDark}
            interactive={true}
          />
          <Text
            numberOfLines={1}
            style={[styles.percentText, { color: mutedTextColor }]}
          >
            {displayedPercent}%
          </Text>

          <View
            style={styles.trackArea}
            onLayout={e => {
              const w = e.nativeEvent.layout.width;
              trackWidthRef.current = w;
              setTrackWidth(w);
            }}
            {...panResponder.panHandlers}
          >
            <View
              pointerEvents="none"
              style={[styles.trackLine, { backgroundColor: trackBg }]}
            />
            <View
              pointerEvents="none"
              style={[
                styles.trackFill,
                {
                  backgroundColor: fillBg,
                  width: thumbLeft + THUMB_WIDTH / 2,
                },
              ]}
            />
            <View
              pointerEvents="none"
              style={[
                styles.thumb,
                {
                  backgroundColor: fillBg,
                  left: thumbLeft,
                  transform: [{ scale: dragging ? 1.12 : 1 }],
                },
              ]}
            />
          </View>

          <Text
            numberOfLines={1}
            style={[styles.percentEndText, { color: mutedTextColor }]}
          >
            100%
          </Text>
        </View>

        <Pressable
          accessibilityLabel="Next chapter"
          disabled={!nextChapter}
          onPress={() => navigateChapter('NEXT')}
          style={({ pressed }) => [
            styles.circleBtn,
            {
              borderColor: glassBorder,
              opacity: !nextChapter ? 0.36 : pressed ? 0.72 : 1,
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
    </Animated.View>
  );
};

export default React.memo(ChapterFooter);

const styles = StyleSheet.create({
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
    zIndex: 10,
  },
  lowerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  percentEndText: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
    textAlign: 'right',
    width: 42,
  },
  percentText: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
    textAlign: 'left',
    width: 38,
  },
  sliderCapsule: {
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    height: 48,
    overflow: 'hidden',
    paddingHorizontal: 14,
  },
  thumb: {
    borderRadius: 9,
    height: 18,
    position: 'absolute',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    width: THUMB_WIDTH,
  },
  trackArea: {
    flex: 1,
    height: 36,
    justifyContent: 'center',
  },
  trackFill: {
    borderRadius: 2,
    height: 4,
    left: 0,
    position: 'absolute',
  },
  trackLine: {
    borderRadius: 2,
    height: 4,
    left: 0,
    position: 'absolute',
    right: 0,
  },
  upperRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
