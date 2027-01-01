import type { ChapterReaderSettings } from '@hooks/persisted/useSettings';
import type { TtsSettings } from '@modules/nitro-tts';
import { MMKVStorage } from '@utils/mmkv/mmkv';

/**
 * Voices made off the phone, each with one private value of the person's own.
 * The values are kept apart from the reader settings so backups leave them out.
 */
export const REMOTE_VOICES = [
  {
    prefix: 'google:',
    storageKey: 'GOOGLE_TTS_KEY',
    label: 'Google API key',
    placeholder: 'Paste your key',
    secret: true,
  },
  {
    prefix: 'silma:',
    storageKey: 'SILMA_TTS_URL',
    label: 'SILMA computer address',
    placeholder: 'http://192.168.1.5:8765/...',
    secret: false,
  },
  {
    prefix: 'audar:',
    storageKey: 'AUDAR_TTS_URL',
    label: 'Audar-TTS computer address',
    placeholder: 'http://192.168.68.106:5050/tts',
    secret: false,
  },
  {
    prefix: 'fasih:',
    storageKey: 'FASIH_TTS_URL',
    label: 'Fasih-TTS computer address',
    placeholder: 'http://192.168.68.106:5051/tts',
    secret: false,
  },
];

export const remoteVoice = (identifier?: string) =>
  REMOTE_VOICES.find(voice => identifier?.startsWith(voice.prefix));

export const toNativeTtsSettings = (
  settings: ChapterReaderSettings['tts'],
): TtsSettings => {
  const remote = remoteVoice(settings?.voice?.identifier);
  return {
    // iOS has no speech engines, so a remote voice sends its value in this slot
    engineName: remote
      ? MMKVStorage.getString(remote.storageKey)
      : settings?.engine?.name,
    voiceIdentifier: settings?.voice?.identifier,
    rate: settings?.rate ?? 1,
    pitch: settings?.pitch ?? 1,
  };
};
