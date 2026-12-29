import type { NovelInfo } from '@database/types';
import { LibrarySortOrder } from '@screens/library/constants/constants';

import {
  fillPdfGenres,
  filterPdfBooks,
  mergePdfBooks,
  type PdfBook,
} from '../pdfBooks';

const book = (
  id: number,
  title: string,
  progress: Partial<PdfBook> = {},
): PdfBook => ({
  id: `${id}_x`,
  title,
  uri: `file:///pdfs/${id}.pdf`,
  pageCount: 10,
  lastPage: 0,
  updatedAt: id,
  ...progress,
});

const novel = (id: number, name: string, lastReadAt?: string) =>
  ({ id, name, lastReadAt, pluginId: 'p', path: name }) as unknown as NovelInfo;

const names = (novels: NovelInfo[]) => novels.map(item => item.name);

describe('mergePdfBooks', () => {
  const books = [book(1000, 'B'), book(2000, 'D')];

  it('places books alphabetically in both directions', () => {
    const sorted = [novel(1, 'A'), novel(2, 'C'), novel(3, 'E')];
    expect(
      names(mergePdfBooks(sorted, books, LibrarySortOrder.Alphabetically_ASC)),
    ).toEqual(['A', 'B', 'C', 'D', 'E']);
    expect(
      names(
        mergePdfBooks(
          [...sorted].reverse(),
          books,
          LibrarySortOrder.Alphabetically_DESC,
        ),
      ),
    ).toEqual(['E', 'D', 'C', 'B', 'A']);
  });

  it('orders by the last read time, unread books last', () => {
    const read = book(1, 'Read', {
      lastPage: 3,
      updatedAt: Date.parse('2026-01-02T00:00:00'),
    });
    const sorted = [
      novel(1, 'New', '2026-01-03 00:00:00'),
      novel(2, 'Old', '2026-01-01 00:00:00'),
    ];
    expect(
      names(
        mergePdfBooks(
          sorted,
          [book(2, 'Unread'), read],
          LibrarySortOrder.LastRead_DESC,
        ),
      ),
    ).toEqual(['New', 'Read', 'Old', 'Unread']);
  });

  it('counts books as newest by date and lowest by chapters', () => {
    const sorted = [novel(1, 'A')];
    expect(
      names(mergePdfBooks(sorted, books, LibrarySortOrder.DateAdded_DESC)),
    ).toEqual(['D', 'B', 'A']);
    expect(
      names(mergePdfBooks(sorted, books, LibrarySortOrder.TotalChapters_DESC)),
    ).toEqual(['A', 'D', 'B']);
  });

  it('gives books ids no database novel can have', () => {
    const [merged] = mergePdfBooks([], books, LibrarySortOrder.DateAdded_ASC);
    expect(merged.id).toBe(-1000);
  });
});

it('filters books by reading state', () => {
  const books = [
    book(1, 'Unread'),
    book(2, 'Started', { lastPage: 4 }),
    book(3, 'Finished', { lastPage: 9 }),
  ];
  const titles = (options: Parameters<typeof filterPdfBooks>[1]) =>
    filterPdfBooks(books, options).map(item => item.title);

  expect(titles({ filters: {} })).toHaveLength(3);
  expect(titles({ filters: { unread: 'include' } })).toEqual(['Unread']);
  expect(titles({ filters: { completed: 'exclude' } })).toEqual([
    'Unread',
    'Started',
  ]);
  expect(titles({ filters: { downloaded: 'exclude' } })).toEqual([]);
});

it('filters books by genre as the library filters novels', () => {
  const books = [
    book(1, 'Novel', { genres: ['رواية', 'Sci-Fi'] }),
    book(2, 'Poems', { genres: ['شعر'] }),
    book(3, 'Imported'),
  ];
  const titles = (options: Parameters<typeof filterPdfBooks>[1]) =>
    filterPdfBooks(books, options).map(item => item.title);

  expect(titles({ filters: {}, includedGenres: ['scifi', 'رواية'] })).toEqual([
    'Novel',
  ]);
  expect(titles({ filters: {}, excludedGenres: ['شعر'] })).toEqual([
    'Novel',
    'Imported',
  ]);
});

it('fills missing genres from the store and keeps saved ones', () => {
  const filled = fillPdfGenres(
    [
      book(1, 'Old', { catalogId: 'a' }),
      book(2, 'Saved', { catalogId: 'b', genres: ['شعر'] }),
      book(3, 'Imported'),
    ],
    [
      { id: 'a', genres: ['رواية'] },
      { id: 'b', genres: ['أدب'] },
    ],
  );
  expect(filled.map(item => item.genres)).toEqual([
    ['رواية'],
    ['شعر'],
    undefined,
  ]);
});
