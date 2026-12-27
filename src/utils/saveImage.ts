import { File, FileMode } from 'expo-file-system';
import {
  EncodingType,
  StorageAccessFramework,
  writeAsStringAsync,
} from 'expo-file-system/legacy';
import { Platform } from 'react-native';

import NativeFile from '@modules/native-file';
import { downloadFile } from '@plugins/helpers/fetch';
import type { ImageRequestInit } from '@plugins/types';

const IMAGE_EXTENSIONS = [
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'avif',
  'bmp',
  'svg',
];

const mimeTypeFor = (extension: string) => {
  switch (extension) {
    case 'jpg':
      return 'image/jpeg';
    case 'svg':
      return 'image/svg+xml';
    default:
      return `image/${extension}`;
  }
};

const extensionFromMimeSubtype = (subtype: string) => {
  const normalized = subtype.toLowerCase();
  if (normalized === 'jpeg') {
    return 'jpg';
  }
  if (normalized === 'svg+xml') {
    return 'svg';
  }
  return IMAGE_EXTENSIONS.includes(normalized) ? normalized : 'png';
};

const extensionFromUri = (uri: string) => {
  const raw = uri.split(/[?#]/)[0].split('.').pop()?.toLowerCase() ?? '';
  return IMAGE_EXTENSIONS.includes(raw) ? raw : 'png';
};

const HEADER_LENGTH = 256;

/** Identifies an image format from the first bytes of the file. */
export const sniffImageExtension = (bytes: Uint8Array): string | undefined => {
  const ascii = (start: number, end?: number) =>
    String.fromCharCode(...bytes.slice(start, end));
  if (bytes[0] === 0x89 && ascii(1, 4) === 'PNG') {
    return 'png';
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpg';
  }
  if (ascii(0, 4) === 'GIF8') {
    return 'gif';
  }
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') {
    return 'webp';
  }
  if (ascii(4, 8) === 'ftyp' && ['avif', 'avis'].includes(ascii(8, 12))) {
    return 'avif';
  }
  if (ascii(0, 2) === 'BM') {
    return 'bmp';
  }
  if (/^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(ascii(0))) {
    return 'svg';
  }
  return undefined;
};

/**
 * Downloaded chapter images are all stored as `<index>.b64.png`, whatever
 * their format, and remote URLs often have no extension, so the file's own
 * bytes decide its type.
 */
const detectFileExtension = async (path: string, fallback: string) => {
  try {
    const file = new File(path.includes('://') ? path : `file://${path}`);
    const handle = file.open(FileMode.ReadOnly);
    try {
      return (
        sniffImageExtension(await handle.readBytes(HEADER_LENGTH)) ?? fallback
      );
    } finally {
      handle.close();
    }
  } catch {
    return fallback;
  }
};

export const sanitizeFileName = (name: string) =>
  name.replace(/[^a-zA-Z0-9]/g, '_');

/** Returns `undefined` when the user closes the picker without a folder. */
const pickFolder = async (): Promise<string | undefined> => {
  // The Storage Access Framework is Android only
  if (Platform.OS === 'ios') {
    try {
      return (await NativeFile.pickDirectory()).uri;
    } catch (error) {
      if ((error as { code?: string }).code === 'ECANCELLED') {
        return undefined;
      }
      throw error;
    }
  }
  const permissions =
    await StorageAccessFramework.requestDirectoryPermissionsAsync();
  return permissions.granted ? permissions.directoryUri : undefined;
};

/** iOS refuses to overwrite, so number repeats the way Android does */
const copyIntoIosFolder = async (
  path: string,
  directoryUri: string,
  baseName: string,
  extension: string,
) => {
  const folder = directoryUri.replace(/\/$/, '');
  let fileName = `${baseName}.${extension}`;
  for (let copy = 1; await NativeFile.exists(`${folder}/${fileName}`); copy++) {
    fileName = `${baseName}_${copy}.${extension}`;
  }
  await NativeFile.copyFileToDirectory(
    path,
    directoryUri,
    fileName,
    mimeTypeFor(extension),
    false,
  );
};

const writeDataUri = async (
  directoryUri: string,
  baseName: string,
  uri: string,
) => {
  const commaIndex = uri.indexOf(',');
  const meta = uri.slice('data:'.length, commaIndex);
  const payload = uri.slice(commaIndex + 1);
  const [mimeType, ...params] = meta.split(';');
  const isBase64 = params.some(param => param.toLowerCase() === 'base64');
  const extension = extensionFromMimeSubtype(mimeType.split('/')[1] ?? '');
  const content = isBase64 ? payload : decodeURIComponent(payload);
  const options = {
    encoding: isBase64 ? EncodingType.Base64 : EncodingType.UTF8,
  };

  if (Platform.OS === 'ios') {
    const tempPath = `${NativeFile.ExternalCachesDirectoryPath}/${baseName}.data`;
    try {
      await writeAsStringAsync(`file://${tempPath}`, content, options);
      await copyIntoIosFolder(tempPath, directoryUri, baseName, extension);
    } finally {
      await NativeFile.unlink(tempPath).catch(() => undefined);
    }
    return;
  }

  const destination = await StorageAccessFramework.createFileAsync(
    directoryUri,
    `${baseName}.${extension}`,
    mimeTypeFor(extension),
  );
  await StorageAccessFramework.writeAsStringAsync(
    destination,
    content,
    options,
  );
};

const copyLocalFile = async (
  directoryUri: string,
  baseName: string,
  path: string,
  fallbackExtension: string,
) => {
  const extension = await detectFileExtension(path, fallbackExtension);
  if (Platform.OS === 'ios') {
    await copyIntoIosFolder(path, directoryUri, baseName, extension);
    return;
  }
  const destination = await StorageAccessFramework.createFileAsync(
    directoryUri,
    `${baseName}.${extension}`,
    mimeTypeFor(extension),
  );
  await NativeFile.copyFile(path, destination);
};

/**
 * Asks for a folder and writes the image at `uri` into it as
 * `<baseName>.<ext>`. Handles remote URLs, local paths (with or without a
 * `file://` scheme) and `data:` URIs.
 *
 * @returns `false` when the user did not grant a folder.
 */
export const saveImage = async ({
  uri,
  baseName,
  requestInit,
}: {
  uri: string;
  baseName: string;
  requestInit?: ImageRequestInit;
}): Promise<boolean> => {
  const directoryUri = await pickFolder();
  if (!directoryUri) {
    return false;
  }

  if (uri.startsWith('data:')) {
    await writeDataUri(directoryUri, baseName, uri);
    return true;
  }

  if (/^https?:/i.test(uri)) {
    const tempPath = `${NativeFile.ExternalCachesDirectoryPath}/${baseName}.download`;
    try {
      // `downloadFile` merges default headers into the init it is given.
      await downloadFile(
        uri,
        tempPath,
        requestInit && { ...requestInit, headers: { ...requestInit.headers } },
      );
      await copyLocalFile(
        directoryUri,
        baseName,
        tempPath,
        extensionFromUri(uri),
      );
    } finally {
      await NativeFile.unlink(tempPath).catch(() => undefined);
    }
    return true;
  }

  await copyLocalFile(directoryUri, baseName, uri, extensionFromUri(uri));
  return true;
};
