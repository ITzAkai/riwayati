import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  useWindowDimensions,
  View,
} from 'react-native';
import { BottomSheetRef } from '@components/BottomSheet/BottomSheet';
import {
  NavigationState,
  SceneRendererProps,
  TabView,
} from 'react-native-tab-view';

import {
  SearchbarV2,
  Button,
  ConfirmationDialog,
  EmptyView,
  ErrorScreenV2,
  SafeAreaView,
  TopTabBar,
} from '@components/index';
import { LibraryView } from './components/LibraryListView';
import LibraryBottomSheet from './components/LibraryBottomSheet/LibraryBottomSheet';
import { Banner } from './components/Banner';
import { Actionbar } from '@components/Actionbar/Actionbar';

import { useAppSettings, useHistory, useTheme } from '@hooks/persisted';
import { useSearch, useBackHandler, useBoolean } from '@hooks';
import { getString } from '@i18n/translations';
import { getErrorMessage } from '@utils/error';
import { showToast } from '@utils/showToast';
import { FAB, Portal } from 'react-native-paper';
import {
  markAllChaptersRead,
  markAllChaptersUnread,
} from '@database/queries/ChapterQueries';
import { removeNovelsFromLibrary } from '@database/queries/NovelQueries';
import { setNovelsPinnedInCategory } from '@database/queries/CategoryQueries';
import SetCategoryModal from '@screens/novel/components/SetCategoriesModal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SourceScreenSkeletonLoading from '@screens/browse/loadingAnimation/SourceScreenSkeletonLoading';
import { Row } from '@components/Common';
import { LibraryScreenProps } from '@navigators/types';
import { History, NovelInfo } from '@database/types';
import * as DocumentPicker from 'expo-document-picker';
import { backgroundTasks } from '@services/backgroundTasks';
import useImport from '@hooks/persisted/useImport';
import { ThemeColors } from '@theme/types';
import {
  useLibraryContext,
  useLiveLibraryWhileFocused,
} from '@components/Context/LibraryContext';
import xor from 'lodash-es/xor';
import { SelectionContext } from './SelectionContext';
import {
  getLibraryCategoryIndex,
  LibrarySortOrder,
} from './constants/constants';
import { getPinTargets, pinnedFirst } from './utils/pinned';
import { usePdfBooks } from '@hooks/persisted/usePdfBooks';
import {
  filterPdfBooks,
  isPdfNovel,
  isPdfNovelId,
  mergePdfBooks,
  pdfBookToNovel,
} from '@services/pdf/pdfBooks';
import { importPdfFile } from '@services/pdf/pdfFiles';
import { BUILT_IN_CATEGORY_IDS } from '@database/constants';

type State = NavigationState<{
  key: string;
  title: string;
}>;

type TabViewLabelProps = {
  route: {
    id: number;
    name: string;
    sort: number;
    novelIds: number[];
    pinnedNovelIds: number[];
    key: string;
    title: string;
  };
  labelText?: string;
  focused: boolean;
  color: string;
  allowFontScaling?: boolean;
  style?: StyleProp<TextStyle>;
};

const LibraryScreen = ({ navigation }: LibraryScreenProps) => {
  const { searchText, setSearchText, clearSearchbar } = useSearch();
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const {
    bottom: bottomInset,
    left: leftInset,
    right: rightInset,
  } = useSafeAreaInsets();
  const {
    library: novelLibrary,
    categories: novelCategories,
    refetchLibrary,
    isLoading,
    error: libraryError,
    settings: {
      showNumberOfNovels,
      showContinueReadingButton = false,
      downloadedOnlyMode,
      incognitoMode,
      lastUsedCategoryId,
      sortOrder = LibrarySortOrder.DateAdded_DESC,
      filters,
      includedGenres,
      excludedGenres,
      setLibrarySettings,
    },
  } = useLibraryContext();
  const { books: pdfBooks, addBooks, removeBooks } = usePdfBooks();
  useLiveLibraryWhileFocused();

  const shownPdfBooks = useMemo(
    () => filterPdfBooks(pdfBooks, { filters, includedGenres, excludedGenres }),
    [excludedGenres, filters, includedGenres, pdfBooks],
  );
  const library = useMemo(
    () => mergePdfBooks(novelLibrary, shownPdfBooks, sortOrder),
    [novelLibrary, shownPdfBooks, sortOrder],
  );
  // PDF books are not in the database, so they join the default category here,
  // or the first one while the default is hidden for being empty.
  const categories = useMemo(() => {
    if (!shownPdfBooks.length) return novelCategories;
    const target =
      novelCategories.find(({ id }) => id === BUILT_IN_CATEGORY_IDS.default) ??
      novelCategories[0];
    const pdfIds = shownPdfBooks.map(book => pdfBookToNovel(book).id);
    return novelCategories.map(category =>
      category === target
        ? { ...category, novelIds: [...category.novelIds, ...pdfIds] }
        : category,
    );
  }, [novelCategories, shownPdfBooks]);

  const { importNovel } = useImport();
  const { reduceAppAnimations = false, useLibraryFAB = false } =
    useAppSettings();

  const { isLoading: isHistoryLoading, history, error } = useHistory();
  const historyByNovelId = useMemo(() => {
    const chapters = new Map<number, History>();
    history.forEach(chapter => chapters.set(chapter.novelId, chapter));
    return chapters;
  }, [history]);

  const layout = useWindowDimensions();

  const bottomSheetRef = useRef<BottomSheetRef | null>(null);

  const [selectedCategoryId, setSelectedCategoryId] =
    useState(lastUsedCategoryId);
  const index = getLibraryCategoryIndex(categories, selectedCategoryId);
  const setIndex = useCallback(
    (nextIndex: number) => {
      const categoryId = categories[nextIndex]?.id;
      if (categoryId !== undefined) {
        setSelectedCategoryId(categoryId);
        setLibrarySettings({ lastUsedCategoryId: categoryId });
      }
    },
    [categories, setLibrarySettings],
  );

  const {
    value: setCategoryModalVisible,
    setTrue: showSetCategoryModal,
    setFalse: closeSetCategoryModal,
  } = useBoolean();

  const [selectedNovelIds, setSelectedNovelIds] = useState<number[]>([]);

  const selectedIdsSet = useMemo(
    () => new Set(selectedNovelIds),
    [selectedNovelIds],
  );
  const hasSelection = selectedNovelIds.length > 0;
  // Everything but removing only exists for novels in the database.
  const selectedDbIds = useMemo(
    () => selectedNovelIds.filter(id => !isPdfNovelId(id)),
    [selectedNovelIds],
  );

  const toggleSelection = useCallback(
    (id: number) => setSelectedNovelIds(prev => xor(prev, [id])),
    [],
  );

  const selectionContextValue = useMemo(
    () => ({
      selectedIdsSet,
      hasSelection,
      toggleSelection,
      setSelectedNovelIds,
    }),
    [selectedIdsSet, hasSelection, toggleSelection],
  );

  const currentNovels = useMemo(() => {
    if (!categories.length) return [];
    const idsSet = new Set(categories[index].novelIds);
    return pinnedFirst(
      library.filter(l => idsSet.has(l.id)),
      new Set(categories[index].pinnedNovelIds),
    );
  }, [categories, index, library]);

  useBackHandler(() => {
    if (selectedNovelIds.length) {
      setSelectedNovelIds([]);
      return true;
    }

    return false;
  });

  const searchbarPlaceholder =
    selectedNovelIds.length === 0
      ? getString('libraryScreen.searchbar')
      : `${selectedNovelIds.length} selected`;

  const openNovel = useCallback(
    (novel: NovelInfo) => {
      if (isPdfNovel(novel)) {
        navigation.navigate('PdfReader', { bookId: novel.path });
      } else {
        navigation.navigate('ReaderStack', {
          screen: 'Novel',
          params: novel,
        });
      }
    },
    [navigation],
  );

  const openRandom = useCallback(() => {
    const randomNovel =
      currentNovels[Math.floor(Math.random() * currentNovels.length)];
    if (randomNovel) {
      openNovel(randomNovel);
    }
  }, [currentNovels, openNovel]);

  const pickAndImport = useCallback(() => {
    DocumentPicker.getDocumentAsync({
      type: 'application/epub+zip',
      copyToCacheDirectory: false,
      multiple: true,
    }).then(importNovel);
  }, [importNovel]);

  const importPdf = useCallback(async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
        multiple: true,
      });
      if (picked.canceled) return;
      const results = await Promise.allSettled(
        picked.assets.map(importPdfFile),
      );
      const imported = results.flatMap(result =>
        result.status === 'fulfilled' ? [result.value] : [],
      );
      if (imported.length) {
        addBooks(imported);
        showToast(getString('browseScreen.addedToLibrary'));
      }
      const failed = results.find(result => result.status === 'rejected');
      if (failed) {
        showToast(getErrorMessage(failed.reason));
      }
    } catch (importError) {
      showToast(getErrorMessage(importError));
    }
  }, [addBooks]);

  const searchLower = searchText.toLowerCase();

  const renderTabBar = useCallback(
    (props: SceneRendererProps & { navigationState: State }) => {
      return categories.length ? (
        <TopTabBar
          {...props}
          scrollEnabled
          indicatorStyle={styles.tabBarIndicator}
          style={[
            {
              backgroundColor: theme.surface,
              borderBottomColor: theme.outlineVariant,
            },
            styles.tabBar,
          ]}
          tabStyle={styles.tabStyle}
          gap={8}
          inactiveColor={theme.secondary}
          activeColor={theme.primary}
          android_ripple={{ color: theme.rippleColor }}
        />
      ) : null;
    },
    [
      categories.length,
      styles.tabBar,
      styles.tabBarIndicator,
      styles.tabStyle,
      theme.outlineVariant,
      theme.primary,
      theme.rippleColor,
      theme.secondary,
      theme.surface,
    ],
  );
  const renderScene = useCallback(
    ({
      route,
    }: {
      route: {
        id: number;
        name: string;
        sort: number;
        novelIds: number[];
        pinnedNovelIds: number[];
        key: string;
        title: string;
      };
    }) => {
      const idsSet = new Set(route.novelIds);
      const unfilteredNovels = library.filter(l => idsSet.has(l.id));

      const matchingNovels = searchLower
        ? unfilteredNovels.filter(
            n =>
              n.name.toLowerCase().includes(searchLower) ||
              (n.author?.toLowerCase().includes(searchLower) ?? false),
          )
        : unfilteredNovels;
      const pinnedIds = new Set(route.pinnedNovelIds);
      const novels = pinnedFirst(matchingNovels, pinnedIds);

      return (
        <>
          {searchText ? (
            <Button
              title={`${getString(
                'common.searchFor',
              )} "${searchText}" ${getString('common.globally')}`}
              style={styles.globalSearchBtn}
              onPress={() =>
                navigation.navigate('GlobalSearchScreen', {
                  searchText,
                })
              }
            />
          ) : null}
          <LibraryView
            categoryId={route.id}
            categoryName={route.name}
            novels={novels}
            pinnedIds={pinnedIds}
            pickAndImport={pickAndImport}
            navigation={navigation}
            onOpenNovel={openNovel}
            historyByNovelId={historyByNovelId}
            showContinueReadingButton={showContinueReadingButton}
          />
        </>
      );
    },
    [
      library,
      historyByNovelId,
      showContinueReadingButton,
      navigation,
      openNovel,
      pickAndImport,
      searchText,
      searchLower,
      styles.globalSearchBtn,
    ],
  );

  const renderLabel = useCallback(
    ({ route, color }: TabViewLabelProps) => {
      const novelIds = route?.novelIds?.filter(id => id !== 0);

      return (
        <Row>
          {/* react-native-tab-view overlays the active label in a box sized to
              the inactive one; on Android, rounding can make it a hair too
              narrow and wrap the last glyph onto a hidden second line. */}
          <Text
            numberOfLines={1}
            ellipsizeMode="clip"
            style={[{ color }, styles.fontWeight500]}
          >
            {route.title}
          </Text>
          {showNumberOfNovels ? (
            <View
              style={[
                styles.badgeCtn,
                { backgroundColor: theme.surfaceVariant },
              ]}
            >
              <Text
                style={[styles.badgetText, { color: theme.onSurfaceVariant }]}
              >
                {novelIds.length}
              </Text>
            </View>
          ) : null}
        </Row>
      );
    },
    [
      showNumberOfNovels,
      styles.badgeCtn,
      styles.badgetText,
      styles.fontWeight500,
      theme.onSurfaceVariant,
      theme.surfaceVariant,
    ],
  );

  const handleLeftIconPress = useCallback(() => {
    setSelectedNovelIds([]);
  }, []);

  const rightIcons = useMemo(
    () =>
      selectedNovelIds.length
        ? [
            {
              iconName: 'select-all' as const,
              onPress: () =>
                setSelectedNovelIds(currentNovels.map(novel => novel.id)),
            },
          ]
        : [
            {
              iconName: 'filter-variant' as const,
              onPress: () => bottomSheetRef.current?.present(),
            },
          ],
    [selectedNovelIds.length, currentNovels],
  );

  const menuButtons = useMemo(
    () => [
      {
        title: getString('libraryScreen.extraMenu.updateLibrary'),
        onPress: () => backgroundTasks.enqueue({ name: 'UPDATE_LIBRARY' }),
      },
      {
        title: getString('libraryScreen.extraMenu.updateCategory'),
        onPress: () =>
          categories[index]?.id !== 2 &&
          backgroundTasks.enqueue({
            name: 'UPDATE_LIBRARY',
            data: {
              categoryId: categories[index].id,
              categoryName: categories[index].name,
            },
          }),
      },
      {
        title: getString('libraryScreen.extraMenu.importEpub'),
        onPress: pickAndImport,
      },
      {
        title: getString('libraryScreen.extraMenu.importPdf'),
        onPress: importPdf,
      },
      {
        title: getString('libraryScreen.extraMenu.openRandom'),
        onPress: openRandom,
      },
    ],
    [categories, index, pickAndImport, importPdf, openRandom],
  );

  const handleFABPress = useCallback(() => {
    if (history?.[0]) {
      navigation.navigate('ReaderStack', {
        screen: 'Chapter',
        params: {
          novel: {
            path: history[0].novelPath,
            pluginId: history[0].pluginId,
            name: history[0].novelName,
          } as NovelInfo,
          chapter: history[0],
        },
      });
    }
  }, [history, navigation]);

  const handleEditCategories = useCallback(() => setSelectedNovelIds([]), []);

  const handleCategorySuccess = useCallback(() => {
    setSelectedNovelIds([]);
    refetchLibrary();
  }, [refetchLibrary]);

  const bottomSheetStyle = useMemo(
    () => ({ marginStart: leftInset, marginEnd: rightInset }),
    [leftInset, rightInset],
  );

  const actionbarViewStyle = useMemo(
    () => ({ paddingStart: leftInset, paddingEnd: rightInset }),
    [leftInset, rightInset],
  );

  const markAllRead = useCallback(async () => {
    await markAllChaptersRead(selectedDbIds);
    setSelectedNovelIds([]);
    refetchLibrary();
  }, [selectedDbIds, refetchLibrary]);

  const markAllUnread = useCallback(async () => {
    await markAllChaptersUnread(selectedDbIds);
    setSelectedNovelIds([]);
    refetchLibrary();
  }, [selectedDbIds, refetchLibrary]);

  const {
    value: confirmRemoval,
    setTrue: showRemovalConfirmation,
    setFalse: closeRemovalConfirmation,
  } = useBoolean();

  const deleteSelected = useCallback(async () => {
    try {
      if (selectedDbIds.length) {
        await removeNovelsFromLibrary(selectedDbIds);
      }
      removeBooks(
        pdfBooks.filter(book => selectedIdsSet.has(pdfBookToNovel(book).id)),
      );
      setSelectedNovelIds([]);
      refetchLibrary();
    } catch (error) {
      showToast(getErrorMessage(error));
    }
  }, [pdfBooks, refetchLibrary, removeBooks, selectedDbIds, selectedIdsSet]);

  const currentCategory = categories[index];
  // Selection survives tab changes, so only the selected novels that are in
  // this tab decide between pin and unpin, and only they are written.
  const { targets: pinTargets, allPinned: allSelectedPinned } = useMemo(
    () =>
      currentCategory
        ? getPinTargets(
            selectedDbIds,
            currentCategory.novelIds,
            currentCategory.pinnedNovelIds,
          )
        : { targets: [], allPinned: false },
    [currentCategory, selectedDbIds],
  );

  const togglePinSelected = useCallback(async () => {
    if (!currentCategory || !pinTargets.length) return;
    const pin = !allSelectedPinned;
    try {
      await setNovelsPinnedInCategory(pinTargets, currentCategory.id, pin);
      showToast(
        getString(pin ? 'libraryScreen.pinned' : 'libraryScreen.unpinned', {
          count: pinTargets.length,
          category: currentCategory.name,
        }),
      );
      setSelectedNovelIds([]);
    } catch (pinError) {
      showToast(getErrorMessage(pinError));
    }
  }, [allSelectedPinned, currentCategory, pinTargets]);

  const actionbarActions = useMemo(
    () => [
      ...(selectedDbIds.length
        ? [
            { icon: 'label-outline' as const, onPress: showSetCategoryModal },
            {
              icon: allSelectedPinned
                ? ('pin-off-outline' as const)
                : ('pin-outline' as const),
              onPress: togglePinSelected,
            },
            { icon: 'check' as const, onPress: markAllRead },
            { icon: 'check-outline' as const, onPress: markAllUnread },
          ]
        : []),
      { icon: 'delete-outline' as const, onPress: showRemovalConfirmation },
    ],
    [
      selectedDbIds.length,
      showSetCategoryModal,
      allSelectedPinned,
      togglePinSelected,
      markAllRead,
      markAllUnread,
      showRemovalConfirmation,
    ],
  );

  const navigationState = useMemo(
    () => ({
      index,
      routes: categories.map(category => ({
        key: String(category.id),
        title: category.name,
        id: category.id,
        name: category.name,
        sort: category.sort ?? 0,
        novelIds: category.novelIds,
        pinnedNovelIds: category.pinnedNovelIds,
      })),
    }),
    [categories, index],
  );

  return (
    <SafeAreaView excludeBottom>
      <SearchbarV2
        searchText={searchText}
        clearSearchbar={clearSearchbar}
        placeholder={searchbarPlaceholder}
        onLeftIconPress={
          selectedNovelIds.length ? handleLeftIconPress : undefined
        }
        onChangeText={setSearchText}
        leftIcon={selectedNovelIds.length ? 'close' : 'magnify'}
        rightIcons={rightIcons}
        menuButtons={menuButtons}
        theme={theme}
      />
      {downloadedOnlyMode ? (
        <Banner
          icon="cloud-off-outline"
          label={getString('moreScreen.downloadOnly')}
          theme={theme}
        />
      ) : null}
      {incognitoMode ? (
        <Banner
          icon="incognito"
          label={getString('moreScreen.incognitoMode')}
          theme={theme}
          backgroundColor={theme.tertiary}
          textColor={theme.onTertiary}
        />
      ) : null}

      <SelectionContext.Provider value={selectionContextValue}>
        {isLoading ? (
          <SourceScreenSkeletonLoading theme={theme} />
        ) : libraryError ? (
          <ErrorScreenV2
            error={libraryError}
            actions={[
              {
                iconName: 'refresh',
                title: getString('common.retry'),
                onPress: refetchLibrary,
              },
            ]}
          />
        ) : categories.length ? (
          <TabView
            animationEnabled={!reduceAppAnimations}
            commonOptions={{
              label: renderLabel,
            }}
            lazy
            navigationState={navigationState}
            renderTabBar={renderTabBar}
            renderScene={renderScene}
            onIndexChange={setIndex}
            initialLayout={{ width: layout.width }}
          />
        ) : (
          <EmptyView
            theme={theme}
            icon="Σ(ಠ_ಠ)"
            description={getString('libraryScreen.emptyCategory')}
            actions={[
              {
                iconName: 'compass-outline',
                title: getString('browse'),
                onPress: () => navigation.navigate('Browse'),
              },
            ]}
          />
        )}
      </SelectionContext.Provider>

      {useLibraryFAB &&
      !isHistoryLoading &&
      history &&
      history.length !== 0 &&
      !error ? (
        <FAB
          style={[
            styles.fab,
            {
              backgroundColor: theme.primary,
              marginBottom: bottomInset + 16,
              marginEnd: rightInset + 16,
            },
          ]}
          color={theme.onPrimary}
          uppercase={false}
          label={getString('common.resume')}
          icon="play"
          onPress={handleFABPress}
        />
      ) : null}
      <ConfirmationDialog
        visible={confirmRemoval && hasSelection}
        title={getString('libraryScreen.removeSelectedTitle')}
        message={[
          getString('libraryScreen.removeSelectedMessage', {
            count: selectedNovelIds.length,
          }),
          ...(selectedNovelIds.some(isPdfNovelId)
            ? [getString('pdfScreen.removeMessage')]
            : []),
        ].join('\n')}
        confirmLabel={getString('common.remove')}
        onConfirm={deleteSelected}
        onDismiss={closeRemovalConfirmation}
      />
      <SetCategoryModal
        novelIds={selectedDbIds}
        closeModal={closeSetCategoryModal}
        onEditCategories={handleEditCategories}
        visible={setCategoryModalVisible}
        onSuccess={handleCategorySuccess}
      />
      <LibraryBottomSheet
        bottomSheetRef={bottomSheetRef}
        style={bottomSheetStyle}
      />
      <Portal>
        <Actionbar
          viewStyle={actionbarViewStyle}
          active={hasSelection}
          actions={actionbarActions}
        />
      </Portal>
    </SafeAreaView>
  );
};

export default React.memo(LibraryScreen);

function createStyles(theme: ThemeColors) {
  return StyleSheet.create({
    badgeCtn: {
      borderRadius: 50,
      marginStart: 4,
      paddingHorizontal: 6,
      paddingVertical: 2,
      position: 'relative',
    },
    badgetText: {
      fontSize: 12,
    },
    fab: {
      bottom: 0,
      margin: 16,
      position: 'absolute',
      end: 0,
    },
    fontWeight500: {
      fontWeight: 500,
    },
    globalSearchBtn: {
      margin: 16,
    },
    tabBar: {
      borderBottomWidth: 1,
      elevation: 0,
    },
    tabBarIndicator: {
      backgroundColor: theme.primary,
      height: 3,
    },
    tabStyle: {
      minWidth: 100,
      width: 'auto',
    },
  });
}
