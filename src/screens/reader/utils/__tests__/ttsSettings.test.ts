import { MMKVStorage } from '@utils/mmkv/mmkv';
import { toNativeTtsSettings } from '../ttsSettings';

describe('toNativeTtsSettings', () => {
  beforeEach(() => {
    MMKVStorage.set('GOOGLE_TTS_KEY', 'my-key');
    MMKVStorage.set('SILMA_TTS_URL', 'http://192.168.1.5:8765/abc');
  });

  it('sends each private value only with its own voice', () => {
    const voice = (identifier: string) => ({
      voice: { identifier, name: identifier, language: 'ar-XA' },
    });

    expect(
      toNativeTtsSettings(voice('google:ar-XA-Wavenet-D')).engineName,
    ).toBe('my-key');
    expect(toNativeTtsSettings(voice('silma:fusha')).engineName).toBe(
      'http://192.168.1.5:8765/abc',
    );
    expect(
      toNativeTtsSettings(voice('com.apple.voice.compact.ar-001.Maged'))
        .engineName,
    ).toBeUndefined();
  });
});
