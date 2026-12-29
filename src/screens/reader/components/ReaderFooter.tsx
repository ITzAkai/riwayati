import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  withTiming,
} from 'react-native-reanimated';
import { useChapterContext } from '../ChapterContext';
import { useTheme } from '@hooks/persisted';
import { useNovelLayout } from '@screens/novel/NovelContext';
import { GlassButton, LiquidGlass } from '@components/LiquidGlass';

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
        <GlassButton
          accessibilityLabel={
            playMode === 'autoScroll' ? 'Toggle auto-scroll' : 'Toggle TTS'
          }
          icon={playIcon}
          iconColor={iconColor}
          iconSize={24}
          onPress={onPlayPress}
          size={48}
          theme={theme}
        />

        <GlassButton
          accessibilityLabel="Reader settings"
          icon="cog-outline"
          iconColor={iconColor}
          iconSize={23}
          onPress={openReaderSheet}
          size={48}
          theme={theme}
        />
      </View>

      {/* Lower row: <  |  horizontal progress slider capsule  |  > */}
      <View pointerEvents="box-none" style={styles.lowerRow}>
        <GlassButton
          accessibilityLabel="Previous chapter"
          disabled={!prevChapter}
          icon="chevron-left"
          iconColor={iconColor}
          iconSize={26}
          onPress={() => navigateChapter('PREV')}
          size={48}
          theme={theme}
        />

        <LiquidGlass
          cornerRadius={24}
          isDark={theme.isDark}
          style={styles.sliderCapsule}
        >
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
        </LiquidGlass>

        <GlassButton
          accessibilityLabel="Next chapter"
          disabled={!nextChapter}
          icon="chevron-right"
          iconColor={iconColor}
          iconSize={26}
          onPress={() => navigateChapter('NEXT')}
          size={48}
          theme={theme}
        />
      </View>
    </Animated.View>
  );
};

export default React.memo(ChapterFooter);

const styles = StyleSheet.create({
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
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    height: 48,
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
