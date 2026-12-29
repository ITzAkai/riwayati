import type { NovelInfo } from '@database/types';
import {
  LibrarySortOrder,
  type LibraryFilters,
} from '@screens/library/constants/constants';
import { filterNovelsByGenres } from '@screens/library/utils/genres';

/** Stored under `RECENT_PDF_BOOKS`; existing installs already hold this shape. */
export interface PdfBook {
  /** `<creation time in ms>_<suffix>` */
  id: string;
  /** Store id, for books downloaded from the PDF store. */
  catalogId?: string;
  title: string;
  author?: string;
  coverUrl?: string;
  /** Imported files have none. */
  genres?: string[];
  uri: string;
  pageCount: number;
  lastPage: number;
  updatedAt: number;
}

export const PDF_PLUGIN_ID = 'pdf-book';

export const isPdfNovel = (novel: { pluginId?: string }) =>
  novel.pluginId === PDF_PLUGIN_ID;

/** Novel ids come from SQLite and are positive, so PDF books take negatives. */
export const isPdfNovelId = (id: number) => id < 0;

export const pdfBookToNovel = (book: PdfBook): NovelInfo => ({
  id: -Number.parseInt(book.id, 10),
  path: book.id,
  pluginId: PDF_PLUGIN_ID,
  name: book.title,
  author: book.author,
  cover: book.coverUrl,
  genres: book.genres?.join(','),
  inLibrary: true,
  isLocal: true,
});

interface PdfLibraryFilters {
  filters: LibraryFilters;
  includedGenres?: string[];
  excludedGenres?: string[];
}

/** Applies the library filters to what is known about a PDF book. */
export const filterPdfBooks = (
  books: PdfBook[],
  { filters, includedGenres, excludedGenres }: PdfLibraryFilters,
) => {
  return books.filter(book => {
    const started = book.lastPage > 0;
    const state = {
      downloaded: true,
      unread: !started,
      started,
      completed: started && book.lastPage >= book.pageCount - 1,
      customUpdateFrequency: false,
    };
    return (
      (Object.keys(state) as (keyof typeof state)[]).every(
        key => !filters[key] || (filters[key] === 'include') === state[key],
      ) &&
      filterNovelsByGenres([pdfBookToNovel(book)], {
        included: includedGenres,
        excluded: excludedGenres,
      }).length > 0
    );
  });
};

/** Gives books saved without genres those of their store entry. */
export const fillPdfGenres = (
  books: PdfBook[],
  catalog: { id: string; genres?: string[] }[],
): PdfBook[] => {
  const genresById = new Map(catalog.map(({ id, genres }) => [id, genres]));
  return books.map(book => {
    const genres = book.catalogId ? genresById.get(book.catalogId) : undefined;
    return genres && !book.genres ? { ...book, genres } : book;
  });
};

/**
 * Puts PDF books among novels the database already sorted. Orders a PDF book
 * has no value for (chapter counts) treat it as zero.
 */
export const mergePdfBooks = (
  novels: NovelInfo[],
  books: PdfBook[],
  sortOrder: LibrarySortOrder,
): NovelInfo[] => {
  if (!books.length) return novels;

  const [column, order] = sortOrder.split(' ');
  const descending = order === 'DESC';
  const lastReadAt = (book: PdfBook) =>
    book.lastPage > 0 ? book.updatedAt : 0;
  const compare = (a: PdfBook, b: PdfBook) =>
    column === 'name'
      ? a.title < b.title
        ? -1
        : Number(a.title > b.title)
      : column === 'lastReadAt'
        ? lastReadAt(a) - lastReadAt(b)
        : Number.parseInt(a.id, 10) - Number.parseInt(b.id, 10);
  const sorted = [...books].sort((a, b) =>
    descending ? compare(b, a) : compare(a, b),
  );

  if (column !== 'name' && column !== 'lastReadAt') {
    // Novels have no added time to compare with, so new PDFs count as newest.
    const pdfFirst = (column === 'id') === descending;
    const pdfs = sorted.map(pdfBookToNovel);
    return pdfFirst ? [...pdfs, ...novels] : [...novels, ...pdfs];
  }

  const isLess = (book: PdfBook, novel: NovelInfo) => {
    if (column === 'name') return book.title < novel.name;
    const readAt = (novel as { lastReadAt?: string | null }).lastReadAt;
    // SQLite writes "YYYY-MM-DD HH:mm:ss", which only parses with the "T".
    const novelTime = readAt ? Date.parse(readAt.replace(' ', 'T')) || 0 : 0;
    return lastReadAt(book) < novelTime;
  };

  const merged: NovelInfo[] = [];
  let next = 0;
  for (const novel of novels) {
    while (next < sorted.length && isLess(sorted[next], novel) !== descending) {
      merged.push(pdfBookToNovel(sorted[next]));
      next += 1;
    }
    merged.push(novel);
  }
  return [...merged, ...sorted.slice(next).map(pdfBookToNovel)];
};
