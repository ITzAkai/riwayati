import React, { memo, useMemo } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  ActivityIndicator,
} from 'react-native';

import { LinearGradient } from 'expo-linear-gradient';
import Color from 'color';
import ListView from './ListView';

import { DisplayModes } from '@screens/library/constants/constants';
import { DBNovelInfo, NovelInfo } from '@database/types';
import { NovelItem, ImageRequestInit } from '@plugins/types';
import { ThemeColors } from '@theme/types';
import { getUserAgent } from '@hooks/persisted/useUserAgent';
import { getString } from '@i18n/translations';
import SourceScreenSkeletonLoading from '@screens/browse/loadingAnimation/SourceScreenSkeletonLoading';
import NovelCoverImage from './NovelCoverImage';
import { useNovelCoverLayout } from './NovelCoverLayoutContext';
import MaterialCommunityIcons from '@react-native-vector-icons/material-design-icons';

interface UnreadBadgeProps {
  showDownloadBadges: boolean;
  chaptersDownloaded: number | null;
  chaptersUnread: number;
  theme: ThemeColors;
}
interface DownloadBadgeProps {
  showUnreadBadges: boolean;
  chaptersDownloaded: number;
  chaptersUnread: number | null;
  theme: ThemeColors;
}

type CoverItemDB = DBNovelInfo & {
  completeRow?: number;
};

type CoverItemLibrary = NovelInfo & {
  completeRow?: number;
};

type CoverItemPlugin = NovelItem & {
  completeRow?: number;
};

interface INovelCover<TNovel> {
  item: TNovel;
  onPress: () => void;
  libraryStatus: boolean;
  theme: ThemeColors;
  isSelected: boolean;
  isPinned?: boolean;
  isPdf?: boolean;
  addSkeletonLoading?: boolean;
  skeletonTint?: string;
  inActivity?: boolean;
  onLongPress: (item: TNovel) => void;
  hasSelection?: boolean;
  selectedNovelIds?: number[];
  globalSearch?: boolean;
  imageRequestInit?: ImageRequestInit;
  onContinueReading?: () => void;
}

function isFromDB(
  item: CoverItemLibrary | CoverItemPlugin | CoverItemDB,
): item is CoverItemDB {
  return 'chaptersDownloaded' in item;
}

function NovelCover<
  TNovel extends CoverItemLibrary | CoverItemPlugin | CoverItemDB,
>({
  item,
  onPress,
  libraryStatus,
  theme,
  isSelected,
  isPinned,
  isPdf,
  addSkeletonLoading,
  skeletonTint,
  inActivity,
  onLongPress,
  hasSelection,
  globalSearch,
  selectedNovelIds,
  imageRequestInit,
  onContinueReading,
}: INovelCover<TNovel>) {
  const selectionActive =
    hasSelection ?? (selectedNovelIds != null && selectedNovelIds.length > 0);
  const {
    coverHeight,
    coverWidth,
    displayMode,
    numColumns,
    showDownloadBadges,
    showUnreadBadges,
  } = useNovelCoverLayout();

  const selectNovel = () => onLongPress(item);

  const requestInit = useMemo<ImageRequestInit>(
    () => ({
      ...imageRequestInit,
      headers: imageRequestInit?.headers || {
        'User-Agent': getUserAgent(),
      },
    }),
    [imageRequestInit],
  );

  const continueReadingButton =
    onContinueReading && !selectionActive ? (
      <Pressable
        accessibilityLabel={getString('novelScreen.continueReading')}
        accessibilityRole="button"
        android_ripple={{ color: theme.rippleColor }}
        onPress={event => {
          event.stopPropagation();
          onContinueReading();
        }}
        style={[
          styles.continueReadingButton,
          { backgroundColor: Color(theme.primary).alpha(0.9).string() },
        ]}
      >
        <MaterialCommunityIcons name="play" size={20} color={theme.onPrimary} />
      </Pressable>
    ) : null;

  if (item.completeRow) {
    if (!addSkeletonLoading) {
      return <></>;
    }
    return (
      <SourceScreenSkeletonLoading
        theme={theme}
        completeRow={item.completeRow}
        tintColor={skeletonTint}
      />
    );
  }

  const flex = globalSearch ? 1 : 1 / numColumns;
  const margin = globalSearch ? 0 : 2;

  return displayMode !== DisplayModes.List || globalSearch ? (
    <View
      style={[
        {
          flex,
          width: coverWidth,
          margin,
        },
        styles.standardNovelCover,
        isSelected && {
          backgroundColor: theme.primary,
          ...styles.selectedNovelCover,
        },
      ]}
    >
      <Pressable
        android_ripple={{ color: theme.rippleColor }}
        style={styles.opac}
        onPress={selectionActive ? selectNovel : onPress}
        onLongPress={selectNovel}
      >
        <View style={styles.badgeContainer}>
          {isPdf ? <LabelBadge label="PDF" theme={theme} /> : null}
          {libraryStatus ? <InLibraryBadge theme={theme} /> : null}
          {isPinned ? <PinBadge theme={theme} /> : null}
          {isFromDB(item) ? (
            <>
              {showDownloadBadges &&
              item.chaptersDownloaded &&
              item.chaptersDownloaded > 0 ? (
                <DownloadBadge
                  showUnreadBadges={showUnreadBadges}
                  chaptersDownloaded={item.chaptersDownloaded}
                  chaptersUnread={item.chaptersUnread}
                  theme={theme}
                />
              ) : null}
              {showUnreadBadges &&
              item.chaptersUnread &&
              item.chaptersUnread > 0 ? (
                <UnreadBadge
                  theme={theme}
                  chaptersDownloaded={item.chaptersDownloaded}
                  chaptersUnread={item.chaptersUnread}
                  showDownloadBadges={showDownloadBadges}
                />
              ) : null}
            </>
          ) : null}
          {inActivity ? <InActivityBadge theme={theme} /> : null}
        </View>
        <NovelCoverImage
          uri={item.cover}
          requestInit={requestInit}
          theme={theme}
          iconSize={36}
          style={[
            {
              height: coverHeight,
            },
            styles.standardBorderRadius,
            libraryStatus && styles.opacityPoint5,
          ]}
        />
        <View style={styles.compactTitleContainer}>
          {displayMode === DisplayModes.Compact ? (
            <CompactTitle novelName={item.name} />
          ) : null}
        </View>
        {displayMode === DisplayModes.Comfortable ? (
          <ComfortableTitle
            novelName={item.name}
            theme={theme}
            width={coverWidth}
          />
        ) : null}
        {continueReadingButton ? (
          <View
            style={[styles.continueReadingOverlay, { top: coverHeight - 40 }]}
          >
            {continueReadingButton}
          </View>
        ) : null}
      </Pressable>
    </View>
  ) : (
    <ListView
      item={item}
      downloadBadge={
        showDownloadBadges && isFromDB(item) && item.chaptersDownloaded ? (
          <DownloadBadge
            theme={theme}
            showUnreadBadges={showUnreadBadges}
            chaptersDownloaded={item.chaptersDownloaded}
            chaptersUnread={item.chaptersUnread}
          />
        ) : null
      }
      unreadBadge={
        showUnreadBadges && isFromDB(item) && item.chaptersUnread ? (
          <UnreadBadge
            theme={theme}
            chaptersDownloaded={item.chaptersDownloaded}
            chaptersUnread={item.chaptersUnread}
            showDownloadBadges={showDownloadBadges}
          />
        ) : null
      }
      inLibraryBadge={libraryStatus && <InLibraryBadge theme={theme} />}
      // A PDF book cannot be pinned, so the slot is free.
      pinBadge={
        isPdf ? (
          <LabelBadge label="PDF" theme={theme} />
        ) : isPinned ? (
          <PinBadge theme={theme} />
        ) : null
      }
      theme={theme}
      onPress={selectionActive ? selectNovel : onPress}
      onLongPress={selectNovel}
      isSelected={isSelected}
      continueReadingButton={continueReadingButton}
      requestInit={requestInit}
    />
  );
}

export default memo(NovelCover);

const ComfortableTitle = ({
  theme,
  novelName,
  width,
}: {
  theme: ThemeColors;
  novelName: string;
  width?: number;
}) => (
  <Text
    numberOfLines={2}
    style={[
      styles.title,
      styles.padding4,
      {
        color: theme.onSurface,
        maxWidth: width,
      },
    ]}
  >
    {novelName}
  </Text>
);

const CompactTitle = ({ novelName }: { novelName: string }) => (
  <View style={styles.titleContainer}>
    <LinearGradient
      colors={['transparent', 'rgba(0,0,0,0.45)', 'rgba(0,0,0,0.88)']}
      style={styles.linearGradient}
    >
      <Text numberOfLines={2} style={[styles.title, styles.compactTitle]}>
        {novelName}
      </Text>
    </LinearGradient>
  </View>
);

const LabelBadge = ({
  label,
  theme,
}: {
  label: string;
  theme: ThemeColors;
}) => (
  <Text
    style={[
      styles.inLibraryBadge,
      {
        backgroundColor: theme.primary,
        color: theme.onPrimary,
      },
      styles.standardBorderRadius,
    ]}
  >
    {label}
  </Text>
);

const InLibraryBadge = ({ theme }: { theme: ThemeColors }) => (
  <LabelBadge label={getString('novelScreen.inLibaray')} theme={theme} />
);

const PinBadge = ({ theme }: { theme: ThemeColors }) => (
  <View
    style={[
      styles.pinBadge,
      { backgroundColor: theme.primary },
      styles.standardBorderRadius,
    ]}
  >
    <MaterialCommunityIcons name="pin" size={12} color={theme.onPrimary} />
  </View>
);

const InActivityBadge = ({ theme }: { theme: ThemeColors }) => (
  <View
    style={[
      styles.activityBadge,
      {
        backgroundColor: theme.primary,
      },
      styles.standardBorderRadius,
    ]}
  >
    <ActivityIndicator animating={true} size={12} color={theme.onPrimary} />
  </View>
);

const UnreadBadge: React.FC<UnreadBadgeProps> = ({
  chaptersDownloaded,
  chaptersUnread,
  showDownloadBadges,
  theme,
}: UnreadBadgeProps) => (
  <Text
    style={[
      styles.unreadBadge,
      !chaptersDownloaded && styles.LeftBorderRadius,
      !showDownloadBadges && styles.standardBorderRadius,
      {
        backgroundColor: theme.primary,
        color: theme.onPrimary,
      },
    ]}
  >
    {chaptersUnread}
  </Text>
);

const DownloadBadge: React.FC<DownloadBadgeProps> = ({
  chaptersDownloaded,
  showUnreadBadges,
  chaptersUnread,
  theme,
}: DownloadBadgeProps) => (
  <Text
    style={[
      styles.downloadBadge,
      !chaptersUnread && styles.RightBorderRadius,
      !showUnreadBadges && styles.standardBorderRadius,
      {
        backgroundColor: theme.tertiary,
        color: theme.onTertiary,
      },
    ]}
  >
    {chaptersDownloaded}
  </Text>
);

const styles = StyleSheet.create({
  LeftBorderRadius: {
    borderBottomLeftRadius: 999,
    borderTopLeftRadius: 999,
  },
  RightBorderRadius: {
    borderBottomRightRadius: 999,
    borderTopRightRadius: 999,
  },
  activityBadge: {
    borderRadius: 999,
    marginHorizontal: 4,
    padding: 4,
  },
  badgeContainer: {
    flexDirection: 'row',
    left: 11,
    position: 'absolute',
    top: 11,
    zIndex: 1,
  },
  compactTitle: {
    color: 'rgba(255,255,255,1)',
    fontWeight: '600',
    textShadowColor: 'rgba(0, 0, 0, 0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  compactTitleContainer: {
    bottom: 4.8,
    left: 4.8,
    position: 'absolute',
    right: 4.8,
  },
  continueReadingButton: {
    alignItems: 'center',
    borderRadius: 999,
    height: 34,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 34,
  },
  continueReadingOverlay: {
    position: 'absolute',
    right: 12,
  },
  downloadBadge: {
    borderBottomLeftRadius: 999,
    borderTopLeftRadius: 999,
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  extensionIcon: {
    borderRadius: 10,
    height: 42,
    width: 42,
  },
  inLibraryBadge: {
    borderRadius: 999,
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  linearGradient: {
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    paddingTop: 18,
  },
  listView: {
    alignItems: 'center',
    borderRadius: 12,
    flex: 1,
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },

  pinBadge: {
    borderRadius: 999,
    marginEnd: 4,
    padding: 4,
  },
  opac: {
    borderRadius: 12,
    flex: 1,
    padding: 4.8,
  },
  opacityPoint5: { opacity: 0.5 },
  padding4: { padding: 4 },
  selectedNovelCover: {
    opacity: 0.85,
  },
  standardBorderRadius: {
    borderRadius: 12,
  },
  standardNovelCover: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  title: {
    fontFamily: 'pt-sans-bold',
    fontSize: 13,
    paddingHorizontal: 8,
    paddingBottom: 7,
    paddingTop: 4,
  },
  titleContainer: {
    borderRadius: 12,
    flex: 1,
    overflow: 'hidden',
  },
  unreadBadge: {
    borderBottomRightRadius: 999,
    borderTopRightRadius: 999,
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
});
