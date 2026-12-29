import { useCallback } from 'react';
import { useMMKVObject } from 'react-native-mmkv';

import { fillPdfGenres, type PdfBook } from '@services/pdf/pdfBooks';
import type { CatalogBook } from '@services/pdf/pdfCatalog';
import { deletePdfFile } from '@services/pdf/pdfFiles';

export const PDF_BOOKS = 'RECENT_PDF_BOOKS';
export const PDF_REPOS = 'PDF_CATALOG_REPOS';

const NO_BOOKS: PdfBook[] = [];
const NO_REPOS: string[] = [];

export const usePdfBooks = () => {
  const [books = NO_BOOKS, setBooks] = useMMKVObject<PdfBook[]>(PDF_BOOKS);

  const addBooks = useCallback(
    (added: PdfBook[]) =>
      setBooks(previous => [
        ...added,
        ...(previous ?? []).filter(
          book =>
            !book.catalogId ||
            !added.some(({ catalogId }) => catalogId === book.catalogId),
        ),
      ]),
    [setBooks],
  );

  const removeBooks = useCallback(
    (removed: PdfBook[]) => {
      const ids = new Set(removed.map(book => book.id));
      setBooks(previous => (previous ?? []).filter(book => !ids.has(book.id)));
      for (const book of removed) {
        try {
          deletePdfFile(book.uri);
        } catch {
          // The book is gone from the library; a stray file is harmless.
        }
      }
    },
    [setBooks],
  );

  const updateProgress = useCallback(
    (id: string, lastPage: number, pageCount: number) =>
      setBooks(previous =>
        (previous ?? []).map(book =>
          book.id === id
            ? {
                ...book,
                lastPage,
                pageCount: pageCount || book.pageCount,
                updatedAt: Date.now(),
              }
            : book,
        ),
      ),
    [setBooks],
  );

  const fillGenres = useCallback(
    (catalog: CatalogBook[]) =>
      setBooks(previous => fillPdfGenres(previous ?? [], catalog)),
    [setBooks],
  );

  return { books, addBooks, fillGenres, removeBooks, updateProgress };
};

export const usePdfRepos = () => {
  const [repos = NO_REPOS, setRepos] = useMMKVObject<string[]>(PDF_REPOS);
  return { repos, setRepos };
};
