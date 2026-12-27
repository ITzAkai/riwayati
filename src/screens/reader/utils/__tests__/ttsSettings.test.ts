import { MMKVStorage } from '@utils/mmkv/mmkv';
import { GOOGLE_TTS_KEY, toNativeTtsSettings } from '../ttsSettings';

describe('toNativeTtsSettings', () => {
  beforeEach(() => MMKVStorage.set(GOOGLE_TTS_KEY, 'my-key'));

  it('sends the API key only with a Google voice', () => {
    const voice = (identifier: string) => ({
      voice: { identifier, name: identifier, language: 'ar-XA' },
    });

    expect(
      toNativeTtsSettings(voice('google:ar-XA-Wavenet-D')).engineName,
    ).toBe('my-key');
    expect(
      toNativeTtsSettings(voice('com.apple.voice.compact.ar-001.Maged'))
        .engineName,
    ).toBeUndefined();
  });
});
