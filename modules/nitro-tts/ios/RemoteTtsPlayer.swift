import AVFAudio
import Foundation

/// Reads paragraphs with a voice made off the phone: Google Cloud Text-to-Speech
/// with the person's own API key, or SILMA running on their own computer.
/// All calls and callbacks are on the main thread.
final class RemoteTtsPlayer: NSObject, AVAudioPlayerDelegate {
  static let googlePrefix = "google:"
  static let silmaPrefix = "silma:"
  static let audarPrefix = "audar:"
  static let fasihPrefix = "fasih:"

  /// WaveNet is free up to 4 million characters a month; stop short of it
  private static let monthlyLimit = 3_900_000
  /// A request takes at most 5000 bytes, and an Arabic letter is two
  private static let googleChunkSize = 2000
  /// A home computer answers only when the whole piece is made, so keep it short
  private static let silmaChunkSize = 600

  static func isLocalServer(_ identifier: String) -> Bool {
    identifier.hasPrefix(silmaPrefix)
      || identifier.hasPrefix(audarPrefix)
      || identifier.hasPrefix(fasihPrefix)
  }

  static func localLabel(_ identifier: String) -> String {
    if identifier.hasPrefix(audarPrefix) { return "Audar-TTS" }
    if identifier.hasPrefix(fasihPrefix) { return "Fasih-TTS" }
    return "SILMA"
  }

  static func handles(_ identifier: String) -> Bool {
    identifier.hasPrefix(googlePrefix) || isLocalServer(identifier)
  }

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
    upcoming: [String],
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

    // A computer makes long audio slowly, so it is kept further ahead
    let ahead = Array(upcoming.prefix(Self.isLocalServer(voice) ? 3 : 1))
    // Only this paragraph and the ones ahead are kept, so replaying costs nothing
    let wanted = ([text] + ahead).map { voice + "\n" + $0 }
    cache = cache.filter { wanted.contains($0.key) }

    fetch(text, voice: voice, key: key) { [weak self] result in
      guard let self, self.ticket == mine else { return }
      switch result {
      case .success(let chunks):
        self.waiting = chunks
        self.playNext()
        // Fetched ahead so there is no gap, also while the app is in the background
        self.prefetch(ahead, voice: voice, key: key, ticket: mine)
      case .failure(let error):
        self.fail(error.localizedDescription)
      }
    }
  }

  /// One at a time, so a computer makes them in reading order
  private func prefetch(_ texts: [String], voice: String, key: String, ticket wanted: UUID) {
    guard let first = texts.first, ticket == wanted else { return }
    fetch(first, voice: voice, key: key) { [weak self] result in
      guard case .success = result else { return }
      self?.prefetch(Array(texts.dropFirst()), voice: voice, key: key, ticket: wanted)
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

    let isSilma = Self.isLocalServer(voice)
    guard isSilma || Self.used() + text.unicodeScalars.count <= Self.monthlyLimit else {
      finish(.failure(Self.problem("This month's free Google characters are used up.")))
      return
    }
    let size = isSilma ? Self.silmaChunkSize : Self.googleChunkSize
    request(Self.split(text, size: size), voice: voice, key: key, done: [], completion: finish)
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
    // For local computer servers (SILMA / Audar / Fasih) the key is the whole private address
    let isSilma = Self.isLocalServer(voice)
    let address = isSilma ? key : "https://texttospeech.googleapis.com/v1/text:synthesize"
    guard let url = URL(string: address), url.scheme?.hasPrefix("http") == true else {
      completion(.failure(Self.problem("The computer address is not valid. It starts with http://")))
      return
    }
    var request = URLRequest(url: url, timeoutInterval: isSilma ? 60 : 30)
    request.httpMethod = "POST"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    let body: [String: Any]
    if isSilma {
      body = ["text": part]
    } else {
      request.setValue(key, forHTTPHeaderField: "X-Goog-Api-Key")
      let name = String(voice.dropFirst(Self.googlePrefix.count))
      body = [
        "input": ["text": part],
        // "ar-XA-Wavenet-D" is a voice of the language "ar-XA"
        "voice": ["languageCode": name.split(separator: "-").prefix(2).joined(separator: "-"), "name": name],
        "audioConfig": ["audioEncoding": "MP3"],
      ]
    }
    request.httpBody = try? JSONSerialization.data(withJSONObject: body)

    URLSession.shared.dataTask(with: request) { [weak self] data, response, error in
      DispatchQueue.main.async {
        guard let self else { return }
        let audio: Data?
        let reason: String
        if isSilma {
          let status = (response as? HTTPURLResponse)?.statusCode
          audio = status == 200 ? data : nil
          reason = status == nil
            ? "Your computer did not answer. Check that \(Self.localLabel(voice)) is running and the phone is on the same Wi-Fi."
            : "Your computer refused the request. Check the address."
        } else {
          let json = data.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]
          audio = (json?["audioContent"] as? String).flatMap { Data(base64Encoded: $0) }
          let answer = (json?["error"] as? [String: Any])?["message"] as? String
          reason = answer ?? error?.localizedDescription ?? "Google did not answer."
        }
        guard let audio else {
          completion(.failure(Self.problem(reason)))
          return
        }
        if !isSilma {
          Self.count(part.unicodeScalars.count)
        }
        self.request(Array(parts.dropFirst()), voice: voice, key: key, done: done + [audio], completion: completion)
      }
    }.resume()
  }

  /// Cuts at spaces so no request is over the size limit
  private static func split(_ text: String, size: Int) -> [String] {
    var parts: [String] = []
    var part = ""
    for word in text.split(separator: " ") {
      if !part.isEmpty && part.unicodeScalars.count + word.unicodeScalars.count >= size {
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
    NSError(domain: "RemoteTts", code: 1, userInfo: [NSLocalizedDescriptionKey: message])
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
