import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import {
  ErrorScreenV2,
  SafeAreaView,
  SearchbarV2,
  SelectableChip,
} from '@components';
import NovelCover from '@components/NovelCover';
import NovelList from '@components/NovelList';
import { useSearch } from '@hooks';
import { useTheme } from '@hooks/persisted';
import { usePdfBooks, usePdfRepos } from '@hooks/persisted/usePdfBooks';
import { getString } from '@i18n/translations';
import type { PdfStoreScreenProps } from '@navigators/types';
import type { NovelItem } from '@plugins/types';
import SourceScreenSkeletonLoading from '@screens/browse/loadingAnimation/SourceScreenSkeletonLoading';
import { buildLibraryGenres } from '@screens/library/utils/genres';
import { getGenreKey } from '@screens/novel/utils/genres';
import {
  loadCatalog,
  searchCatalog,
  type CatalogBook,
} from '@services/pdf/pdfCatalog';
import { downloadPdfBook } from '@services/pdf/pdfFiles';
import { getErrorMessage } from '@utils/error';
import { showToast } from '@utils/showToast';
import PdfBookDialog from './components/PdfBookDialog';
import PdfReposDialog from './components/PdfReposDialog';

type Result = { key: string } & ({ books: CatalogBook[] } | { error: unknown });

const PdfStoreScreen = ({ navigation }: PdfStoreScreenProps) => {
  const theme = useTheme();
  const { books: savedBooks, addBooks, fillGenres } = usePdfBooks();
  const { repos, setRepos } = usePdfRepos();
  const { searchText, setSearchText, clearSearchbar } = useSearch(
    undefined,
    false,
  );

  const [query, setQuery] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Result>();
  const requestKey = JSON.stringify([attempt, query, repos]);
  const result = loaded?.key === requestKey ? loaded : undefined;
  const [genre, setGenre] = useState<string>();
  const [selected, setSelected] = useState<CatalogBook>();
  const [reposVisible, setReposVisible] = useState(false);
  const [download, setDownload] = useState<{ id: string; percent: number }>();
  const downloading = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!query) return loadCatalog(repos);
      // The archive can still be searched when no repository is reachable.
      const catalog = await loadCatalog(repos).catch(() => []);
      return searchCatalog(catalog, query);
    };
    load().then(
      books => {
        if (!cancelled) {
          setLoaded({ key: requestKey, books });
          fillGenres(books);
        }
      },
      error => {
        if (!cancelled) setLoaded({ key: requestKey, error });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [fillGenres, query, repos, requestKey]);

  const savedByCatalogId = useMemo(
    () => new Map(savedBooks.map(book => [book.catalogId, book])),
    [savedBooks],
  );

  const genres = useMemo(
    () =>
      result && 'books' in result
        ? buildLibraryGenres(
            result.books.map(book => ({
              genres: book.genres?.join(',') ?? null,
            })),
          )
        : [],
    [result],
  );
  // A search can bring books without the chosen genre, and so without its chip.
  const activeGenre = genres.some(({ name }) => name === genre)
    ? genre
    : undefined;

  const novels = useMemo<NovelItem[]>(
    () =>
      result && 'books' in result
        ? result.books
            .filter(
              book =>
                !activeGenre ||
                book.genres?.some(name => getGenreKey(name) === activeGenre),
            )
            .map(book => ({
              id: undefined,
              name: book.title,
              path: book.id,
              cover: book.coverUrl,
            }))
        : [],
    [activeGenre, result],
  );

  const findBook = (id: string) =>
    result && 'books' in result
      ? result.books.find(book => book.id === id)
      : undefined;

  const startDownload = useCallback(
    async (book: CatalogBook) => {
      if (downloading.current) return;
      downloading.current = true;
      setDownload({ id: book.id, percent: 0 });
      try {
        const saved = await downloadPdfBook(book, percent =>
          setDownload({ id: book.id, percent }),
        );
        addBooks([saved]);
        showToast(getString('browseScreen.addedToLibrary'));
      } catch (error) {
        showToast(getErrorMessage(error));
      }
      downloading.current = false;
      setDownload(undefined);
    },
    [addBooks],
  );

  const listExtraData = useMemo(
    () => ({ downloadId: download?.id, savedByCatalogId }),
    [download?.id, savedByCatalogId],
  );

  const clearSearch = () => {
    clearSearchbar();
    setQuery('');
  };

  const openSaved = (book: CatalogBook) => {
    const saved = savedByCatalogId.get(book.id);
    if (saved) {
      setSelected(undefined);
      navigation.navigate('PdfReader', { bookId: saved.id });
    }
  };

  return (
    <SafeAreaView>
      <SearchbarV2
        searchText={searchText}
        leftIcon="magnify"
        placeholder={`${getString('common.search')} ${getString('pdfScreen.storeTitle')}`}
        onChangeText={text => {
          setSearchText(text);
          if (!text) setQuery('');
        }}
        onSubmitEditing={() => setQuery(searchText.trim())}
        clearSearchbar={clearSearch}
        handleBackAction={navigation.goBack}
        rightIcons={[
          {
            accessibilityLabel: getString('pdfScreen.repositories'),
            iconName: 'link-variant-plus',
            onPress: () => setReposVisible(true),
          },
        ]}
        theme={theme}
      />
      {genres.length ? (
        <ScrollView
          horizontal
          contentContainerStyle={styles.genres}
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
          style={styles.genreRow}
        >
          {genres.map(({ name, label }) => (
            <SelectableChip
              key={name}
              label={label}
              mode="outlined"
              onPress={() => setGenre(name === activeGenre ? undefined : name)}
              selected={name === activeGenre}
              showCheckIcon={false}
              theme={theme}
            />
          ))}
        </ScrollView>
      ) : null}
      {!result ? (
        <SourceScreenSkeletonLoading theme={theme} />
      ) : 'error' in result || !novels.length ? (
        <ErrorScreenV2
          error={
            'error' in result
              ? result.error
              : getString('sourceScreen.noResultsFound')
          }
          actions={
            'error' in result
              ? [
                  {
                    iconName: 'refresh',
                    title: getString('common.retry'),
                    onPress: () => setAttempt(current => current + 1),
                  },
                ]
              : undefined
          }
        />
      ) : (
        <NovelList
          data={novels}
          extraData={listExtraData}
          renderItem={({ item }) => (
            <NovelCover
              item={item}
              theme={theme}
              libraryStatus={savedByCatalogId.has(item.path)}
              inActivity={download?.id === item.path}
              isSelected={false}
              hasSelection={false}
              onPress={() => setSelected(findBook(item.path))}
              onLongPress={() => {
                const book = findBook(item.path);
                if (book && !savedByCatalogId.has(book.id)) {
                  void startDownload(book);
                }
              }}
            />
          )}
        />
      )}
      <PdfBookDialog
        book={selected}
        busy={download !== undefined}
        isSaved={selected !== undefined && savedByCatalogId.has(selected.id)}
        onDismiss={() => setSelected(undefined)}
        onDownload={startDownload}
        onRead={openSaved}
        percent={
          download && download.id === selected?.id
            ? download.percent
            : undefined
        }
      />
      <PdfReposDialog
        onChange={setRepos}
        onDismiss={() => setReposVisible(false)}
        repos={repos}
        visible={reposVisible}
      />
    </SafeAreaView>
  );
};

export default PdfStoreScreen;

const styles = StyleSheet.create({
  genreRow: { flexGrow: 0 },
  genres: { paddingHorizontal: 8, paddingVertical: 8 },
});
