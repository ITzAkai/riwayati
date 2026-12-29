import ExpoModulesCore
import UIKit

public class NativeGlassModule: Module {
  public func definition() -> ModuleDefinition {
    Name("NativeGlassModule")

    View(NativeGlassView.self) {
      Prop("cornerRadius") { (view: NativeGlassView, radius: CGFloat) in
        view.setCornerRadius(radius)
      }

      Prop("isDark") { (view: NativeGlassView, isDark: Bool) in
        view.setIsDark(isDark)
      }

      Prop("interactive") { (view: NativeGlassView, interactive: Bool) in
        view.setInteractive(interactive)
      }
    }
  }
}

/// Hosts its React children in the content view of the glass, so touches on them
/// pass through the effect view and interactive glass can react to them.
final class NativeGlassView: ExpoView {
  private let effectView = UIVisualEffectView()
  private var cornerRadius: CGFloat = 0
  private var isDark = true
  private var isInteractive = true
  private var isEffectInstalled = false

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    backgroundColor = .clear
    addSubview(effectView)
  }

  // MARK: - Props

  func setCornerRadius(_ radius: CGFloat) {
    cornerRadius = max(0, radius)
    applyCorners()
  }

  func setIsDark(_ isDark: Bool) {
    self.isDark = isDark
    reinstallEffect()
  }

  func setInteractive(_ interactive: Bool) {
    isInteractive = interactive
    reinstallEffect()
  }

  // MARK: - React children

  override func mountChildComponentView(_ childComponentView: UIView, index: Int) {
    effectView.contentView.insertSubview(childComponentView, at: index)
  }

  override func unmountChildComponentView(_ childComponentView: UIView, index: Int) {
    childComponentView.removeFromSuperview()
  }

  // MARK: - Effect

  override func layoutSubviews() {
    super.layoutSubviews()
    effectView.frame = bounds

    guard !isEffectInstalled, window != nil else { return }
    if isVisible {
      installEffect()
    } else {
      // Fading in: UIKit skips glass set on a transparent view, so look again.
      let retry = #selector(UIView.setNeedsLayout)
      NSObject.cancelPreviousPerformRequests(withTarget: self, selector: retry, object: nil)
      perform(retry, with: nil, afterDelay: 0.03)
    }
  }

  override func willMove(toWindow newWindow: UIWindow?) {
    super.willMove(toWindow: newWindow)
    if newWindow == nil {
      // Live glass leaves state behind that can stop later glass from rendering.
      effectView.effect = UIVisualEffect()
    }
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    // Glass does not come back by itself after leaving the window.
    reinstallEffect()
  }

  private var isVisible: Bool {
    var opacity: CGFloat = 1
    var view: UIView? = self
    while let current = view {
      if current.isHidden { return false }
      opacity *= current.alpha
      view = current.superview
    }
    return opacity > 0.02
  }

  /// Glass only renders reliably when it is set during a layout pass.
  private func reinstallEffect() {
    isEffectInstalled = false
    setNeedsLayout()
  }

  private func installEffect() {
    isEffectInstalled = true
    effectView.overrideUserInterfaceStyle = isDark ? .dark : .light
    // A changed `isInteractive` is ignored unless the old effect goes first.
    effectView.effect = UIVisualEffect()
    effectView.effect = makeEffect()
    applyCorners()
  }

  private func makeEffect() -> UIVisualEffect {
    #if compiler(>=6.2)
    if #available(iOS 26.0, *) {
      let glass = UIGlassEffect(style: .regular)
      glass.isInteractive = isInteractive
      return glass
    }
    #endif
    return UIBlurEffect(style: isDark ? .systemThinMaterialDark : .systemThinMaterialLight)
  }

  private func applyCorners() {
    #if compiler(>=6.2)
    if #available(iOS 26.0, *) {
      // Shapes the glass without clipping it, so it can grow under a finger.
      effectView.cornerConfiguration = .corners(radius: .fixed(Double(cornerRadius)))
      return
    }
    #endif
    effectView.layer.cornerRadius = cornerRadius
    effectView.layer.cornerCurve = .continuous
    effectView.clipsToBounds = true
  }
}
