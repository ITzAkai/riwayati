import AVFAudio
import NitroModules

final class HybridTtsFactory: HybridTtsFactorySpec {
  func createSession() throws -> Promise<any HybridTtsSessionSpec> {
    return Promise.resolved(withResult: HybridTtsSession())
  }

  /// iOS has no concept of swappable synthesis engines, so this always
  /// resolves to an empty array; the reader UI hides engine selection there.
  func getEngines() throws -> Promise<[TtsEngine]> {
    return Promise.resolved(withResult: [])
  }

  /// iOS ignores `engineName` and lists the system's speech-synthesis voices.
  func getVoices(engineName: String?) throws -> Promise<[TtsVoice]> {
    // Google's Arabic WaveNet voices, which need the person's own API key
    let google = [("A", "female"), ("B", "male"), ("C", "male"), ("D", "female")].map { letter, gender in
      TtsVoice(
        identifier: RemoteTtsPlayer.googlePrefix + "ar-XA-Wavenet-" + letter,
        name: "Google \(letter) (\(gender))",
        language: "ar-XA"
      )
    }
    // SILMA runs on the person's own computer, which needs its address
    let silma = TtsVoice(
      identifier: RemoteTtsPlayer.silmaPrefix + "fusha",
      name: "SILMA (your computer)",
      language: "ar-SA"
    )
    let voices = (google + [silma] + AVSpeechSynthesisVoice.speechVoices()
      .map { voice in
        TtsVoice(
          identifier: voice.identifier,
          name: voice.name,
          language: voice.language
        )
      })
      .sorted { $0.name < $1.name }
    return Promise.resolved(withResult: voices)
  }
}
