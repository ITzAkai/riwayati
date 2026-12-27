import type { ChapterReaderSettings } from '@hooks/persisted/useSettings';
import type { TtsSettings } from '@modules/nitro-tts';
import { MMKVStorage } from '@utils/mmkv/mmkv';

/** Kept apart from the reader settings so that backups can leave it out */
export const GOOGLE_TTS_KEY = 'GOOGLE_TTS_KEY';

export const isGoogleVoice = (identifier?: string) =>
  identifier?.startsWith('google:') === true;

export const toNativeTtsSettings = (
  settings: ChapterReaderSettings['tts'],
): TtsSettings => ({
  // iOS has no speech engines, so a Google voice sends its API key in this slot
  engineName: isGoogleVoice(settings?.voice?.identifier)
    ? MMKVStorage.getString(GOOGLE_TTS_KEY)
    : settings?.engine?.name,
  voiceIdentifier: settings?.voice?.identifier,
  rate: settings?.rate ?? 1,
  pitch: settings?.pitch ?? 1,
});
