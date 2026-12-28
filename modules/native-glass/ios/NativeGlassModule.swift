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

final class NativeGlassView: ExpoView {
  private let effectView = UIVisualEffectView()
  private var currentRadius: CGFloat = 0
  private var currentIsDark: Bool = true
  private var currentInteractive: Bool = true

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    backgroundColor = .clear
    effectView.backgroundColor = .clear
    effectView.isUserInteractionEnabled = false
    addSubview(effectView)
    applyEffect()
  }

  func setCornerRadius(_ radius: CGFloat) {
    currentRadius = max(0, radius)
    layer.cornerRadius = currentRadius
    effectView.layer.cornerRadius = currentRadius
    effectView.clipsToBounds = true
    if #available(iOS 13.0, *) {
      layer.cornerCurve = .continuous
      effectView.layer.cornerCurve = .continuous
    }
  }

  func setIsDark(_ isDark: Bool) {
    guard currentIsDark != isDark else { return }
    currentIsDark = isDark
    applyEffect()
  }

  func setInteractive(_ interactive: Bool) {
    guard currentInteractive != interactive else { return }
    currentInteractive = interactive
    applyEffect()
  }

  private func applyEffect() {
    overrideUserInterfaceStyle = currentIsDark ? .dark : .light
    #if compiler(>=6.2)
    if #available(iOS 26.0, *) {
      let glass = UIGlassEffect(style: .regular)
      glass.isInteractive = currentInteractive
      effectView.effect = glass
      return
    }
    #endif
    let blurStyle: UIBlurEffect.Style = currentIsDark
      ? .systemThinMaterialDark
      : .systemThinMaterialLight
    effectView.effect = UIBlurEffect(style: blurStyle)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    effectView.frame = bounds
    effectView.layer.cornerRadius = currentRadius
    layer.cornerRadius = currentRadius
    sendSubviewToBack(effectView)
  }
}
