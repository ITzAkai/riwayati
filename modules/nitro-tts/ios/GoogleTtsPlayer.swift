import AVFAudio
import Foundation

/// Reads paragraphs with Google Cloud Text-to-Speech, using the person's own API
/// key. All calls and callbacks are on the main thread.
final class GoogleTtsPlayer: NSObject, AVAudioPlayerDelegate {
  static let voicePrefix = "google:"

  /// WaveNet is free up to 4 million characters a month; stop short of it
  private static let monthlyLimit = 3_900_000
  /// A request takes at most 5000 bytes, and an Arabic letter is two
  private static let chunkSize = 2000

  private var player: AVAudioPlayer?
  private var waiting: [Data] = []
  private var ticket: UUID?
  private var rate: Float = 1
  private var onFinish: (() -> Void)?
  private var onError: ((String) -> Void)?
  private var cache: [String: [Data]] = [:]
  private var pending: [String: [(Result<[Data], Error>) -> Void]] = [:]
  private(set) var isPaused = false

  var isActive: Bool { ticket != nil }

  func speak(
    text: String,
    next: String?,
    voice: String,
    key: String,
    rate: Float,
    onFinish: @escaping () -> Void,
    onError: @escaping (String) -> Void
  ) {
    stop()
    let mine = UUID()
    ticket = mine
    self.rate = rate.clamped(to: 0.5...2.0)
    self.onFinish = onFinish
    self.onError = onError

    // Only this paragraph and the next are kept, so replaying costs nothing
    let wanted = [text, next].compactMap { $0 }.map { voice + "\n" + $0 }
    cache = cache.filter { wanted.contains($0.key) }

    fetch(text, voice: voice, key: key) { [weak self] result in
      guard let self, self.ticket == mine else { return }
      switch result {
      case .success(let chunks):
        self.waiting = chunks
        self.playNext()
      case .failure(let error):
        self.fail(error.localizedDescription)
      }
    }
    // Fetched ahead so there is no gap, also while the app is in the background
    if let next {
      fetch(next, voice: voice, key: key) { _ in }
    }
  }

  func pause() {
    isPaused = true
    player?.pause()
  }

  func resume() {
    isPaused = false
    player?.play()
  }

  func stop() {
    ticket = nil
    isPaused = false
    waiting = []
    player?.stop()
    player = nil
  }

  func audioPlayerDidFinishPlaying(_ finished: AVAudioPlayer, successfully flag: Bool) {
    guard finished === player else { return }
    playNext()
  }

  private func playNext() {
    guard !waiting.isEmpty else {
      let finish = onFinish
      stop()
      finish?()
      return
    }
    do {
      let next = try AVAudioPlayer(data: waiting.removeFirst())
      next.delegate = self
      next.enableRate = true
      next.rate = rate
      player = next
      if !isPaused {
        next.play()
      }
    } catch {
      fail(error.localizedDescription)
    }
  }

  private func fail(_ message: String) {
    let report = onError
    stop()
    report?(message)
  }

  private func fetch(
    _ text: String,
    voice: String,
    key: String,
    completion: @escaping (Result<[Data], Error>) -> Void
  ) {
    let id = voice + "\n" + text
    if let chunks = cache[id] {
      completion(.success(chunks))
      return
    }
    if pending[id] != nil {
      pending[id]?.append(completion)
      return
    }
    pending[id] = [completion]

    let finish: (Result<[Data], Error>) -> Void = { [weak self] result in
      guard let self else { return }
      if case .success(let chunks) = result {
        self.cache[id] = chunks
      }
      let callbacks = self.pending.removeValue(forKey: id) ?? []
      callbacks.forEach { $0(result) }
    }

    guard Self.used() + text.unicodeScalars.count <= Self.monthlyLimit else {
      finish(.failure(Self.problem("This month's free Google characters are used up.")))
      return
    }
    request(Self.split(text), voice: voice, key: key, done: [], completion: finish)
  }

  private func request(
    _ parts: [String],
    voice: String,
    key: String,
    done: [Data],
    completion: @escaping (Result<[Data], Error>) -> Void
  ) {
    guard let part = parts.first else {
      completion(.success(done))
      return
    }
    var request = URLRequest(
      url: URL(string: "https://texttospeech.googleapis.com/v1/text:synthesize")!,
      timeoutInterval: 30
    )
    request.httpMethod = "POST"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.setValue(key, forHTTPHeaderField: "X-Goog-Api-Key")
    let body: [String: Any] = [
      "input": ["text": part],
      // "ar-XA-Wavenet-D" is a voice of the language "ar-XA"
      "voice": ["languageCode": voice.split(separator: "-").prefix(2).joined(separator: "-"), "name": voice],
      "audioConfig": ["audioEncoding": "MP3"],
    ]
    request.httpBody = try? JSONSerialization.data(withJSONObject: body)

    URLSession.shared.dataTask(with: request) { [weak self] data, _, error in
      DispatchQueue.main.async {
        guard let self else { return }
        let json = data.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]
        guard
          let content = json?["audioContent"] as? String,
          let audio = Data(base64Encoded: content)
        else {
          let answer = (json?["error"] as? [String: Any])?["message"] as? String
          completion(.failure(Self.problem(answer ?? error?.localizedDescription ?? "Google did not answer.")))
          return
        }
        Self.count(part.unicodeScalars.count)
        self.request(Array(parts.dropFirst()), voice: voice, key: key, done: done + [audio], completion: completion)
      }
    }.resume()
  }

  /// Cuts at spaces so no request is over the size limit
  private static func split(_ text: String) -> [String] {
    var parts: [String] = []
    var part = ""
    for word in text.split(separator: " ") {
      if !part.isEmpty && part.unicodeScalars.count + word.unicodeScalars.count >= chunkSize {
        parts.append(part)
        part = ""
      }
      part += part.isEmpty ? String(word) : " " + String(word)
    }
    if !part.isEmpty {
      parts.append(part)
    }
    return parts
  }

  private static func problem(_ message: String) -> NSError {
    NSError(domain: "GoogleTts", code: 1, userInfo: [NSLocalizedDescriptionKey: message])
  }

  private static func month() -> String {
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "en_US_POSIX")
    // Google's billing month turns over on Pacific time
    formatter.timeZone = TimeZone(identifier: "America/Los_Angeles")
    formatter.dateFormat = "yyyy-MM"
    return formatter.string(from: Date())
  }

  private static func used() -> Int {
    UserDefaults.standard.integer(forKey: "googleTtsCharacters." + month())
  }

  private static func count(_ characters: Int) {
    UserDefaults.standard.set(used() + characters, forKey: "googleTtsCharacters." + month())
  }
}
