import { Directory, DownloadTask, File, Paths } from 'expo-file-system';

import { getPdfInfo } from '../../../modules/native-pdf';
import type { PdfBook } from './pdfBooks';
import { resolvePdfUrl, type CatalogBook } from './pdfCatalog';

const PDF_FOLDER = 'pdfs';

const pdfFile = (name: string) => {
  const directory = new Directory(Paths.document, PDF_FOLDER);
  if (!directory.exists) {
    directory.create({ intermediates: true });
  }
  return new File(directory, name);
};

/**
 * iOS moves the app container on updates, so the folder part of a saved uri
 * goes stale; only the file name can be trusted.
 */
export const resolvePdfUri = (uri: string): string => {
  const name = uri.split(`/${PDF_FOLDER}/`)[1];
  return name ? new File(Paths.document, PDF_FOLDER, name).uri : uri;
};

export const pdfFileExists = (uri: string) =>
  new File(resolvePdfUri(uri)).exists;

export const deletePdfFile = (uri: string) => {
  if (!uri.includes(`/${PDF_FOLDER}/`)) return;
  const file = new File(resolvePdfUri(uri));
  if (file.exists) {
    file.delete();
  }
};

const sanitizeId = (id: string) =>
  id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || String(Date.now());

export const downloadPdfBook = async (
  book: CatalogBook,
  onProgress: (percent: number) => void,
): Promise<PdfBook> => {
  const url = await resolvePdfUrl(book);
  const file = pdfFile(`${sanitizeId(book.id)}.pdf`);
  // Left over from an interrupted download.
  if (file.exists) {
    file.delete();
  }
  try {
    const task = new DownloadTask(url, file, {
      onProgress: ({ bytesWritten, totalBytes }) => {
        if (totalBytes > 0) {
          onProgress(
            Math.min(100, Math.round((bytesWritten / totalBytes) * 100)),
          );
        }
      },
    });
    await task.downloadAsync();
    const info = await getPdfInfo(file.uri);
    const now = Date.now();
    return {
      id: `${now}_${sanitizeId(book.id)}`,
      catalogId: book.id,
      title: book.title || info.title,
      author: book.author,
      coverUrl: book.coverUrl,
      genres: book.genres,
      uri: file.uri,
      pageCount: info.pageCount,
      lastPage: 0,
      updatedAt: now,
    };
  } catch (error) {
    if (file.exists) {
      file.delete();
    }
    throw error;
  }
};

/** Copies a picked PDF into the app. `index` keeps ids of one batch unique. */
export const importPdfFile = async (
  { name, uri }: { name: string; uri: string },
  index = 0,
): Promise<PdfBook> => {
  const now = Date.now() + index;
  const file = pdfFile(`${now}.pdf`);
  try {
    await new File(uri).copy(file);
    const info = await getPdfInfo(file.uri);
    return {
      id: `${now}_${Math.random().toString(36).slice(2, 8)}`,
      title: name.replace(/\.pdf$/i, '') || info.title,
      uri: file.uri,
      pageCount: info.pageCount,
      lastPage: 0,
      updatedAt: now,
    };
  } catch (error) {
    if (file.exists) {
      file.delete();
    }
    throw error;
  }
};
