import ExpoModulesCore
import PDFKit
import UIKit

public class NativePdfModule: Module {
  public func definition() -> ModuleDefinition {
    Name("NativePdfModule")

    AsyncFunction("getInfo") { (uriString: String) -> [String: Any] in
      guard let url = resolveFileURL(uriString),
            let doc = PDFDocument(url: url) else {
        throw Exception(name: "PDFOpenError", description: "Could not open PDF file.")
      }
      let rawTitle = (doc.documentAttributes?[PDFDocumentAttribute.titleAttribute] as? String)?
        .trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
      let fallbackTitle = url.deletingPathExtension().lastPathComponent
      return [
        "pageCount": doc.pageCount,
        "title": rawTitle.isEmpty ? fallbackTitle : rawTitle
      ]
    }

    AsyncFunction("getPageText") { (uriString: String, pageIndex: Int) -> String in
      guard let url = resolveFileURL(uriString),
            let doc = PDFDocument(url: url),
            pageIndex >= 0,
            pageIndex < doc.pageCount,
            let page = doc.page(at: pageIndex) else {
        return ""
      }
      return page.string ?? ""
    }

    View(NativePdfView.self) {
      Events("onPageChange")

      Prop("uri") { (view: NativePdfView, uri: String?) in
        view.setUri(uri)
      }

      Prop("initialPage") { (view: NativePdfView, page: Int) in
        view.setInitialPage(page)
      }

      Prop("targetPage") { (view: NativePdfView, page: Int?) in
        if let page = page {
          view.goToPage(page)
        }
      }

      Prop("darkMode") { (view: NativePdfView, darkMode: Bool) in
        view.setDarkMode(darkMode)
      }
    }
  }
}

private func resolveFileURL(_ raw: String) -> URL? {
  let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
  guard !trimmed.isEmpty else { return nil }
  if trimmed.hasPrefix("file://") {
    if let url = URL(string: trimmed) {
      return url
    }
    let stripped = String(trimmed.dropFirst("file://".count))
    let decoded = stripped.removingPercentEncoding ?? stripped
    return URL(fileURLWithPath: decoded)
  }
  return URL(fileURLWithPath: trimmed)
}

final class NativePdfView: ExpoView {
  let onPageChange = EventDispatcher()
  private let pdfView = PDFView()
  private let dimOverlay = UIView()
  private var loadedUri: String?
  private var pendingInitialPage: Int = 0
  private var currentDarkMode: Bool = true
  private var pageObserver: NSObjectProtocol?

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true

    pdfView.autoScales = true
    pdfView.displayMode = .singlePageContinuous
    pdfView.displayDirection = .vertical
    pdfView.displaysPageBreaks = true
    pdfView.pageBreakMargins = UIEdgeInsets(top: 10, left: 0, bottom: 10, right: 0)
    pdfView.usePageViewController(false)
    addSubview(pdfView)

    dimOverlay.backgroundColor = .black
    dimOverlay.isUserInteractionEnabled = false
    dimOverlay.alpha = 0
    addSubview(dimOverlay)

    applyDarkMode()

    pageObserver = NotificationCenter.default.addObserver(
      forName: .PDFViewPageChanged,
      object: pdfView,
      queue: .main
    ) { [weak self] _ in
      self?.emitCurrentPage()
    }
  }

  deinit {
    if let observer = pageObserver {
      NotificationCenter.default.removeObserver(observer)
    }
  }

  func setInitialPage(_ page: Int) {
    pendingInitialPage = max(0, page)
  }

  func setUri(_ uri: String?) {
    guard let uri = uri, !uri.isEmpty else {
      loadedUri = nil
      pdfView.document = nil
      return
    }
    guard loadedUri != uri else { return }
    loadedUri = uri

    guard let url = resolveFileURL(uri), let doc = PDFDocument(url: url) else {
      pdfView.document = nil
      return
    }
    pdfView.document = doc
    let targetIdx = max(0, min(doc.pageCount - 1, pendingInitialPage))
    if doc.pageCount > 0, let page = doc.page(at: targetIdx) {
      DispatchQueue.main.async { [weak self] in
        self?.pdfView.go(to: page)
        self?.emitCurrentPage()
      }
    } else {
      emitCurrentPage()
    }
  }

  func goToPage(_ index: Int) {
    guard let doc = pdfView.document, doc.pageCount > 0 else { return }
    let clamped = max(0, min(doc.pageCount - 1, index))
    if let page = doc.page(at: clamped) {
      pdfView.go(to: page)
    }
  }

  func setDarkMode(_ darkMode: Bool) {
    currentDarkMode = darkMode
    applyDarkMode()
  }

  private func applyDarkMode() {
    overrideUserInterfaceStyle = currentDarkMode ? .dark : .light
    pdfView.backgroundColor = currentDarkMode
      ? UIColor(red: 0.05, green: 0.06, blue: 0.09, alpha: 1.0)
      : UIColor.systemGroupedBackground
    dimOverlay.alpha = currentDarkMode ? 0.16 : 0.0
  }

  private func emitCurrentPage() {
    guard let doc = pdfView.document, doc.pageCount > 0 else { return }
    let idx: Int
    if let current = pdfView.currentPage {
      idx = max(0, doc.index(for: current))
    } else {
      idx = 0
    }
    onPageChange([
      "page": idx,
      "totalPages": doc.pageCount
    ])
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    pdfView.frame = bounds
    dimOverlay.frame = bounds
  }
}
