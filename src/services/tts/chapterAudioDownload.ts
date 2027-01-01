import { Share } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';

import { buildTtsQueueFromHtml } from '@screens/reader/utils/ttsQueue';
import { remoteVoice } from '@screens/reader/utils/ttsSettings';
import { MMKVStorage } from '@utils/mmkv/mmkv';

const AUDIO_FOLDER = 'chapter-audio';
const GOOGLE_CHUNK_SIZE = 1800;
const REMOTE_CHUNK_SIZE = 600;

const sanitizeName = (name: string) =>
  name
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, '_')
    .trim()
    .slice(0, 60) || 'chapter';

const base64ToBytes = (b64: string): Uint8Array => {
  const chars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const clean = b64.replace(/[^A-Za-z0-9+/=]/g, '');
  const len = clean.length;
  const pad = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  const out = new Uint8Array((len * 3) / 4 - pad);
  let p = 0;

  for (let i = 0; i < len; i += 4) {
    const a = chars.indexOf(clean[i]);
    const b = chars.indexOf(clean[i + 1]);
    const c = clean[i + 2] === '=' ? 0 : chars.indexOf(clean[i + 2]);
    const d = clean[i + 3] === '=' ? 0 : chars.indexOf(clean[i + 3]);
    const triple = (a << 18) | (b << 12) | (c << 6) | d;
    if (p < out.length) out[p++] = (triple >> 16) & 255;
    if (p < out.length) out[p++] = (triple >> 8) & 255;
    if (p < out.length) out[p++] = triple & 255;
  }
  return out;
};

const chunkParagraphs = (paragraphs: string[], maxSize: number): string[] => {
  const chunks: string[] = [];
  let current = '';

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;
    if (trimmed.length > maxSize) {
      if (current) {
        chunks.push(current);
        current = '';
      }
      let part = '';
      for (const word of trimmed.split(/\s+/)) {
        if (part && part.length + word.length + 1 > maxSize) {
          chunks.push(part);
          part = word;
        } else {
          part = part ? `${part} ${word}` : word;
        }
      }
      if (part) chunks.push(part);
      continue;
    }

    if (current && current.length + trimmed.length + 1 > maxSize) {
      chunks.push(current);
      current = trimmed;
    } else {
      current = current ? `${current}\n${trimmed}` : trimmed;
    }
  }

  if (current) chunks.push(current);
  return chunks;
};

const concatBytes = (parts: Uint8Array[]): Uint8Array => {
  const total = parts.reduce((sum, p) => sum + p.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.byteLength;
  }
  return out;
};

const findDataChunk = (wav: Uint8Array): { dataOffset: number; dataSize: number } | null => {
  if (wav.byteLength < 44) return null;
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  let offset = 12;
  while (offset + 8 <= wav.byteLength) {
    const id =
      String.fromCharCode(wav[offset]) +
      String.fromCharCode(wav[offset + 1]) +
      String.fromCharCode(wav[offset + 2]) +
      String.fromCharCode(wav[offset + 3]);
    const size = view.getUint32(offset + 4, true);
    if (id === 'data') {
      return { dataOffset: offset + 8, dataSize: Math.min(size, wav.byteLength - (offset + 8)) };
    }
    offset += 8 + size + (size % 2);
  }
  return null;
};

const concatWavFiles = (wavParts: Uint8Array[]): Uint8Array => {
  if (wavParts.length === 1) return wavParts[0];
  const first = findDataChunk(wavParts[0]);
  if (!first) return concatBytes(wavParts);

  const header = wavParts[0].slice(0, first.dataOffset);
  const pcmChunks: Uint8Array[] = [];
  for (const part of wavParts) {
    const info = findDataChunk(part);
    if (info) {
      pcmChunks.push(part.subarray(info.dataOffset, info.dataOffset + info.dataSize));
    }
  }
  const pcmData = concatBytes(pcmChunks);
  const out = new Uint8Array(header.byteLength + pcmData.byteLength);
  out.set(header, 0);
  out.set(pcmData, header.byteLength);

  const view = new DataView(out.buffer, out.byteOffset, out.byteLength);
  view.setUint32(4, out.byteLength - 8, true);
  view.setUint32(header.byteLength - 4, pcmData.byteLength, true);
  return out;
};

export interface ChapterAudioProgress {
  done: number;
  total: number;
}

export const downloadChapterAudio = async ({
  chapterHtml,
  chapterName,
  novelName,
  voiceIdentifier,
  onProgress,
}: {
  chapterHtml: string;
  chapterName: string;
  novelName: string;
  voiceIdentifier?: string;
  onProgress?: (progress: ChapterAudioProgress) => void;
}): Promise<string> => {
  const remote = remoteVoice(voiceIdentifier);
  if (!remote || !voiceIdentifier) {
    throw new Error(
      'اختر صوتاً خارجياً أولاً (Google WaveNet أو SILMA/Audar/Fasih) من إعدادات TTS لتحميل صوت الفصل.',
    );
  }

  const secretOrUrl = MMKVStorage.getString(remote.storageKey)?.trim();
  if (!secretOrUrl) {
    throw new Error(
      remote.prefix !== 'google:'
        ? 'أضف عنوان الكمبيوتر (http://...) في إعدادات TTS أولاً.'
        : 'أضف مفتاح Google API Key في إعدادات TTS أولاً.',
    );
  }

  const paragraphs = buildTtsQueueFromHtml(chapterHtml);
  if (paragraphs.length === 0) {
    throw new Error('لم يتم العثور على نص قابل للقراءة في هذا الفصل.');
  }

  const isLocalServer = remote.prefix !== 'google:';
  const chunks = chunkParagraphs(
    paragraphs,
    isLocalServer ? REMOTE_CHUNK_SIZE : GOOGLE_CHUNK_SIZE,
  );
  const audioParts: Uint8Array[] = [];

  for (let i = 0; i < chunks.length; i++) {
    onProgress?.({ done: i, total: chunks.length });
    const part = chunks[i];

    if (isLocalServer) {
      const res = await fetch(secretOrUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: part }),
      });
      if (!res.ok) {
        throw new Error(`تعذّر الاتصال بالسيرفر (${res.status}). تأكد أنه يعمل وعلى نفس Wi-Fi.`);
      }
      const buf = await res.arrayBuffer();
      audioParts.push(new Uint8Array(buf));
    } else {
      const voiceName = voiceIdentifier.slice(remote.prefix.length);
      const languageCode = voiceName.split('-').slice(0, 2).join('-');
      const res = await fetch(
        'https://texttospeech.googleapis.com/v1/text:synthesize',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': secretOrUrl,
          },
          body: JSON.stringify({
            input: { text: part },
            voice: { languageCode, name: voiceName },
            audioConfig: { audioEncoding: 'MP3' },
          }),
        },
      );
      const data = (await res.json()) as {
        audioContent?: string;
        error?: { message?: string };
      };
      if (!res.ok || !data.audioContent) {
        throw new Error(data.error?.message || 'تعذّر جلب الصوت من Google TTS.');
      }
      audioParts.push(base64ToBytes(data.audioContent));
    }
  }

  onProgress?.({ done: chunks.length, total: chunks.length });

  const ext = isLocalServer ? 'wav' : 'mp3';
  const merged = isLocalServer ? concatWavFiles(audioParts) : concatBytes(audioParts);

  const dir = new Directory(Paths.document, AUDIO_FOLDER);
  if (!dir.exists) {
    dir.create({ intermediates: true });
  }
  const fileName = `${sanitizeName(novelName)}_${sanitizeName(chapterName)}.${ext}`;
  const outFile = new File(dir, fileName);
  if (outFile.exists) {
    outFile.delete();
  }
  outFile.create({ intermediates: true });
  outFile.write(merged);

  await Share.share({
    url: outFile.uri,
    title: `${novelName} - ${chapterName}`,
  });

  return outFile.uri;
};
