import { getString } from '@i18n/translations';

export const DEFAULT_BOOKS_JSON =
  'https://raw.githubusercontent.com/ITzAkai/riwayati-plugins/main/books.min.json';

export interface CatalogBook {
  id: string;
  title: string;
  author?: string;
  coverUrl?: string;
  pdfUrl?: string;
  sizeMB?: number;
  source?: string;
  summary?: string;
}

interface ArchiveDoc {
  identifier?: string;
  title?: string | string[];
  creator?: string | string[];
  description?: string | string[];
}

const first = (value?: string | string[]) =>
  Array.isArray(value) ? value[0] : value;

const fetchJson = async <T>(url: string): Promise<T> => {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(getString('pdfScreen.booksUnavailable'));
  }
  return res.json() as Promise<T>;
};

/** Merges every reachable repository; throws only when none could be read. */
export const loadCatalog = async (
  customRepos: string[],
): Promise<CatalogBook[]> => {
  const urls = Array.from(new Set([DEFAULT_BOOKS_JSON, ...customRepos]));
  const results = await Promise.allSettled(
    urls.map(url => fetchJson<unknown>(url)),
  );
  if (results.every(result => result.status === 'rejected')) {
    throw new Error(getString('pdfScreen.booksUnavailable'));
  }

  const books = new Map<string, CatalogBook>();
  for (const result of results) {
    if (result.status !== 'fulfilled' || !Array.isArray(result.value)) continue;
    for (const book of result.value as (CatalogBook | null)[]) {
      if (
        typeof book?.id === 'string' &&
        typeof book.title === 'string' &&
        !books.has(book.id)
      ) {
        books.set(book.id, book);
      }
    }
  }
  return [...books.values()];
};

/** Catalog matches followed by Arabic books from archive.org. */
export const searchCatalog = async (
  catalog: CatalogBook[],
  query: string,
): Promise<CatalogBook[]> => {
  const needle = query.toLowerCase();
  const books = new Map(
    catalog
      .filter(
        book =>
          book.title.toLowerCase().includes(needle) ||
          book.author?.toLowerCase().includes(needle),
      )
      .map(book => [book.id, book]),
  );

  const archiveQuery = `mediatype:texts language:ara (${query}) -subject:قرآن -subject:مصحف -title:مصحف -access-restricted-item:true`;
  try {
    const data = await fetchJson<{ response?: { docs?: ArchiveDoc[] } }>(
      `https://archive.org/advancedsearch.php?q=${encodeURIComponent(archiveQuery)}&fl[]=identifier,title,creator,description&sort[]=downloads+desc&rows=20&output=json`,
    );
    for (const doc of data.response?.docs ?? []) {
      if (!doc.identifier || books.has(doc.identifier)) continue;
      books.set(doc.identifier, {
        id: doc.identifier,
        title: String(first(doc.title) ?? doc.identifier).trim(),
        author: first(doc.creator)?.trim() || undefined,
        coverUrl: `https://archive.org/services/img/${doc.identifier}`,
        source: 'archive.org',
        summary: first(doc.description)
          ?.replace(/<[^>]+>/g, '')
          .slice(0, 260),
      });
    }
  } catch (error) {
    // Offline, the catalog matches are still worth showing.
    if (!books.size) throw error;
  }
  return [...books.values()];
};

/** The largest PDF of an archive.org item. */
export const resolvePdfUrl = async (book: CatalogBook): Promise<string> => {
  if (book.pdfUrl && /^https?:\/\//i.test(book.pdfUrl)) {
    return book.pdfUrl;
  }
  const item = encodeURIComponent(book.id);
  const meta = await fetchJson<{
    result?: { name?: string; size?: string }[];
  }>(`https://archive.org/metadata/${item}/files`);
  const [largest] = (meta.result ?? [])
    .filter(file => file.name?.toLowerCase().endsWith('.pdf'))
    .sort((a, b) => Number(b.size ?? 0) - Number(a.size ?? 0));
  if (!largest?.name) {
    throw new Error(getString('pdfScreen.noPdfForBook'));
  }
  return `https://archive.org/download/${item}/${encodeURIComponent(largest.name)}`;
};
