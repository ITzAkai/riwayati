import AVFAudio
import Foundation
import NitroModules

final class TtsPlaybackCoordinator: NSObject, AVSpeechSynthesizerDelegate {
  static let shared = TtsPlaybackCoordinator()

  private let synthesizer = AVSpeechSynthesizer()
  private let remote = RemoteTtsPlayer()
  private var remoteFailed = false
  private let stateListeners = TtsListenerRegistry<TtsPlaybackState>()
  private let progressListeners = TtsListenerRegistry<TtsProgress>()
  private let errorListeners = TtsListenerRegistry<String>()
  private let sleepTimerListeners = TtsListenerRegistry<TtsSleepTimerState>()
  private let nowPlaying = TtsNowPlayingController()

  private var paragraphs: [TtsParagraph] = []
  private var currentIndex = 0
  private var isArabicQueue = false
  private var metadata: TtsMetadata?
  private var settings = TtsSettings(engineName: nil, voiceIdentifier: nil, rate: 1, pitch: 1)
  private var state: TtsPlaybackState = .idle
  private var activeUtterance: AVSpeechUtterance?
  private var expectContinuation = false
  private var sleepTimerMode: TtsSleepTimerMode?
  private var remainingSeconds = 0
  private var remainingChapters = 0
  private var chapterTimerExpired = false
  private var sleepTimer: Timer?

  private lazy var remoteCommands = TtsRemoteCommandController(
    onPlay: { [weak self] in self?.play() },
    onPause: { [weak self] in self?.pause() },
    onStop: { [weak self] in self?.stop() },
    onPrevious: { [weak self] in self?.skipPrevious() },
    onNext: { [weak self] in self?.skipNext() }
  )

  override private init() {
    super.init()
    synthesizer.delegate = self
    _ = remoteCommands
  }

  func load(
    paragraphs nextParagraphs: [TtsParagraph],
    initialIndex: Int,
    metadata nextMetadata: TtsMetadata,
    settings nextSettings: TtsSettings,
    options: TtsLoadOptions
  ) throws {
    precondition(Thread.isMainThread)
    let readableParagraphs = nextParagraphs.filter { !$0.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
    guard !readableParagraphs.isEmpty else {
      throw RuntimeError.error(withMessage: "The TTS queue contains no readable paragraphs.")
    }

    interruptSpeech()
    paragraphs = readableParagraphs
    isArabicQueue = Self.isMostlyArabic(readableParagraphs.map { $0.text }.joined())
    remoteFailed = false
    currentIndex = min(max(initialIndex, 0), readableParagraphs.count - 1)
    metadata = nextMetadata
    settings = nextSettings
    expectContinuation = options.expectContinuation
    state = .paused
    emitProgress()
    emitState()
  }

  func play() {
    precondition(Thread.isMainThread)
    guard !paragraphs.isEmpty else {
      fail("Load a paragraph queue before starting TTS.")
      return
    }
    if synthesizer.isPaused || remote.isPaused {
      if remote.isPaused {
        remote.resume()
      } else {
        synthesizer.continueSpeaking()
      }
      state = .playing
      startDurationTimerIfNeeded()
      emitState()
      return
    }
    speakCurrent()
  }

  func pause() {
    precondition(Thread.isMainThread)
    guard state == .playing else { return }
    if remote.isActive {
      remote.pause()
    } else {
      synthesizer.pauseSpeaking(at: .immediate)
    }
    sleepTimer?.invalidate()
    sleepTimer = nil
    state = .paused
    emitState()
  }

  func stop() {
    precondition(Thread.isMainThread)
    interruptSpeech()
    paragraphs = []
    currentIndex = 0
    metadata = nil
    expectContinuation = false
    cancelSleepTimer()
    state = .idle
    nowPlaying.clear()
    emitState()
    try? AVAudioSession.sharedInstance().setActive(
      false,
      options: .notifyOthersOnDeactivation
    )
  }

  func skipPrevious() {
    precondition(Thread.isMainThread)
    guard !paragraphs.isEmpty else { return }
    currentIndex = max(currentIndex - 1, 0)
    speakCurrent()
  }

  func skipNext() {
    precondition(Thread.isMainThread)
    guard !paragraphs.isEmpty else { return }
    guard currentIndex < paragraphs.count - 1 else {
      completeQueue()
      return
    }
    currentIndex += 1
    speakCurrent()
  }

  func replayCurrent() {
    precondition(Thread.isMainThread)
    guard !paragraphs.isEmpty else { return }
    speakCurrent()
  }

  func seekTo(index: Int) {
    precondition(Thread.isMainThread)
    guard !paragraphs.isEmpty else { return }
    currentIndex = min(max(index, 0), paragraphs.count - 1)
    speakCurrent()
  }

  func updateSettings(_ nextSettings: TtsSettings) {
    precondition(Thread.isMainThread)
    let shouldResume = state == .playing
    settings = nextSettings
    remoteFailed = false
    if shouldResume {
      speakCurrent()
    }
  }

  func setSleepTimer(_ config: TtsSleepTimerConfig) throws {
    sleepTimer?.invalidate()
    sleepTimer = nil
    chapterTimerExpired = false
    sleepTimerMode = config.mode
    switch config.mode {
    case .duration:
      guard let seconds = config.durationSeconds.map(Int.init), (60...86_340).contains(seconds) else {
        throw RuntimeError.error(withMessage: "Duration must be between 1 minute and 23 hours 59 minutes.")
      }
      remainingSeconds = seconds
      remainingChapters = 0
      startDurationTimerIfNeeded()
    case .chapters:
      guard let chapters = config.chapterCount.map(Int.init), (1...999).contains(chapters) else {
        throw RuntimeError.error(withMessage: "Chapter count must be between 1 and 999.")
      }
      remainingChapters = chapters
      remainingSeconds = 0
    }
    emitSleepTimer()
  }

  func cancelSleepTimer() {
    sleepTimer?.invalidate()
    sleepTimer = nil
    sleepTimerMode = nil
    remainingSeconds = 0
    remainingChapters = 0
    chapterTimerExpired = false
    emitSleepTimer()
  }

  func addStateListener(
    _ listener: @escaping (TtsPlaybackState) -> Void
  ) -> () -> Void {
    DispatchQueue.main.async { [weak self] in
      guard let self else { return }
      listener(self.state)
    }
    return stateListeners.add(listener)
  }

  func addProgressListener(
    _ listener: @escaping (TtsProgress) -> Void
  ) -> () -> Void {
    DispatchQueue.main.async { [weak self] in
      guard let progress = self?.currentProgress() else { return }
      listener(progress)
    }
    return progressListeners.add(listener)
  }

  func addErrorListener(_ listener: @escaping (String) -> Void) -> () -> Void {
    return errorListeners.add(listener)
  }

  func addSleepTimerListener(
    _ listener: @escaping (TtsSleepTimerState) -> Void
  ) -> () -> Void {
    DispatchQueue.main.async { [weak self] in
      guard let self else { return }
      listener(self.sleepTimerState())
    }
    return sleepTimerListeners.add(listener)
  }

  func speechSynthesizer(
    _ synthesizer: AVSpeechSynthesizer,
    didFinish utterance: AVSpeechUtterance
  ) {
    guard utterance === activeUtterance else { return }
    activeUtterance = nil
    advance()
  }

  private func advance() {
    if currentIndex >= paragraphs.count - 1 {
      completeQueue()
    } else {
      currentIndex += 1
      speakCurrent()
    }
  }

  func speechSynthesizer(
    _ synthesizer: AVSpeechSynthesizer,
    didCancel utterance: AVSpeechUtterance
  ) {
    if utterance === activeUtterance {
      activeUtterance = nil
    }
  }

  private func speakCurrent() {
    interruptSpeech()
    do {
      let audioSession = AVAudioSession.sharedInstance()
      try audioSession.setCategory(.playback, mode: .spokenAudio)
      try audioSession.setActive(true)
    } catch {
      fail("Unable to activate the audio session: \(error.localizedDescription)")
      return
    }

    // Set first: a remote voice can report a failure before speak() returns
    state = .playing
    if let voice = remoteVoice() {
      // iOS has no speech engines, so the engine name carries the API key or address
      remote.speak(
        text: paragraphs[currentIndex].text,
        upcoming: paragraphs.dropFirst(currentIndex + 1).prefix(3).map { $0.text },
        voice: voice,
        key: settings.engineName ?? "",
        rate: Float(settings.rate),
        onFinish: { [weak self] in self?.advance() },
        onError: { [weak self] message in
          // The rest of the chapter is read by the iPhone's own voice
          guard let self else { return }
          self.remoteFailed = true
          let name = RemoteTtsPlayer.isLocalServer(voice)
            ? RemoteTtsPlayer.localLabel(voice)
            : "Google"
          self.errorListeners.emit(name + " voice: " + message)
          if self.state == .playing {
            self.speakCurrent()
          }
        }
      )
    } else {
      speakWithSystemVoice()
    }
    startDurationTimerIfNeeded()
    emitProgress()
    emitState()
  }

  private func speakWithSystemVoice() {
    let paragraph = paragraphs[currentIndex]
    let utterance = AVSpeechUtterance(string: paragraph.text)
    utterance.rate = (
      Float(settings.rate) * AVSpeechUtteranceDefaultSpeechRate
    ).clamped(
      to: AVSpeechUtteranceMinimumSpeechRate...AVSpeechUtteranceMaximumSpeechRate
    )
    utterance.pitchMultiplier = Float(settings.pitch).clamped(to: 0.5...2.0)
    utterance.voice = voiceForQueue()
    activeUtterance = utterance
    synthesizer.speak(utterance)
  }

  /// The remote voice to read this chapter with, if one is chosen and usable
  private func remoteVoice() -> String? {
    guard
      isArabicQueue, !remoteFailed,
      let identifier = settings.voiceIdentifier,
      RemoteTtsPlayer.handles(identifier)
    else { return nil }
    if (settings.engineName ?? "").isEmpty {
      remoteFailed = true
      errorListeners.emit(
        RemoteTtsPlayer.isLocalServer(identifier)
          ? "Add your computer's address to use this voice."
          : "Add your Google API key to use this voice."
      )
      return nil
    }
    return identifier
  }

  /// Without a voice iOS reads in the device's language, so an Arabic chapter
  /// on an English phone needs an Arabic voice picked for it. A chosen voice
  /// that cannot read the chapter is passed over the same way.
  private func voiceForQueue() -> AVSpeechSynthesisVoice? {
    let chosen = settings.voiceIdentifier.flatMap { AVSpeechSynthesisVoice(identifier: $0) }
    if isArabicQueue {
      if let chosen, chosen.language.hasPrefix("ar") {
        return chosen
      }
      return Self.bestArabicVoice()
    }
    let language = chosen?.language ?? AVSpeechSynthesisVoice.currentLanguageCode()
    return language.hasPrefix("ar") ? AVSpeechSynthesisVoice(language: "en-US") : chosen
  }

  /// The best installed quality (premium, enhanced, then compact)
  private static func bestArabicVoice() -> AVSpeechSynthesisVoice? {
    let standard = AVSpeechSynthesisVoice(language: "ar-SA")
    let best = AVSpeechSynthesisVoice.speechVoices()
      .filter { $0.language.hasPrefix("ar") }
      .max { $0.quality.rawValue < $1.quality.rawValue }
    guard let best else { return standard }
    if let standard, standard.quality.rawValue >= best.quality.rawValue {
      return standard
    }
    return best
  }

  private static func isMostlyArabic(_ text: String) -> Bool {
    var arabic = 0
    var letters = 0
    for scalar in text.unicodeScalars where scalar.properties.isAlphabetic {
      letters += 1
      switch scalar.value {
      case 0x0600...0x06FF, 0x0750...0x077F, 0x08A0...0x08FF, 0xFB50...0xFDFF, 0xFE70...0xFEFF:
        arabic += 1
      default:
        break
      }
    }
    return arabic * 2 > letters
  }

  private func interruptSpeech() {
    activeUtterance = nil
    remote.stop()
    if synthesizer.isSpeaking || synthesizer.isPaused {
      synthesizer.stopSpeaking(at: .immediate)
    }
  }

  private func completeQueue() {
    guard state != .loading, state != .completed else { return }
    interruptSpeech()
    sleepTimer?.invalidate()
    sleepTimer = nil
    if sleepTimerMode == .chapters {
      remainingChapters = max(0, remainingChapters - 1)
      if remainingChapters == 0 {
        sleepTimerMode = nil
        chapterTimerExpired = true
      }
      emitSleepTimer()
    }
    state = expectContinuation ? .loading : .completed
    emitState()
    if !expectContinuation {
      cancelSleepTimer()
      try? AVAudioSession.sharedInstance().setActive(
        false,
        options: .notifyOthersOnDeactivation
      )
    }
  }

  private func fail(_ message: String) {
    sleepTimer?.invalidate()
    sleepTimer = nil
    state = .error
    errorListeners.emit(message)
    emitState()
  }

  private func emitState() {
    stateListeners.emit(state)
    nowPlaying.update(
      metadata: metadata,
      state: state,
      progress: currentProgress()
    )
  }

  private func emitProgress() {
    guard let progress = currentProgress() else { return }
    progressListeners.emit(progress)
    nowPlaying.update(metadata: metadata, state: state, progress: progress)
  }

  private func currentProgress() -> TtsProgress? {
    guard paragraphs.indices.contains(currentIndex) else { return nil }
    return TtsProgress(
      index: Double(currentIndex),
      total: Double(paragraphs.count),
      paragraphId: paragraphs[currentIndex].id
    )
  }

  private func startDurationTimerIfNeeded() {
    guard sleepTimerMode == .duration, state == .playing, sleepTimer == nil else { return }
    sleepTimer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] timer in
      guard let self else {
        timer.invalidate()
        return
      }
      self.remainingSeconds = max(0, self.remainingSeconds - 1)
      if self.remainingSeconds == 0 {
        timer.invalidate()
        self.sleepTimer = nil
        self.sleepTimerMode = nil
        self.pause()
      }
      self.emitSleepTimer()
    }
  }

  private func sleepTimerState() -> TtsSleepTimerState {
    return TtsSleepTimerState(
      active: sleepTimerMode != nil,
      expired: chapterTimerExpired,
      mode: sleepTimerMode,
      remainingSeconds: sleepTimerMode == .duration ? Double(remainingSeconds) : nil,
      remainingChapters: sleepTimerMode == .chapters ? Double(remainingChapters) : nil
    )
  }

  private func emitSleepTimer() {
    sleepTimerListeners.emit(sleepTimerState())
  }
}
