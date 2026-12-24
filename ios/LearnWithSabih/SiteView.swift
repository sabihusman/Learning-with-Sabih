import SwiftUI
import WebKit

/// The whole app: one web view showing the packed site.
struct SiteView: UIViewRepresentable {
    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeUIView(context: Context) -> WKWebView {
        guard let root = Bundle.main.url(forResource: "www", withExtension: nil) else {
            fatalError("The site is missing from the app. Run ios/prepare.sh, then build again.")
        }
        let files = SiteFiles(root: root)

        let configuration = WKWebViewConfiguration()
        configuration.setURLSchemeHandler(SiteSchemeHandler(files: files), forURLScheme: SiteFiles.scheme)

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true
        webView.isOpaque = false
        webView.backgroundColor = UIColor(named: "Paper")
        webView.scrollView.backgroundColor = UIColor(named: "Paper")
        #if DEBUG
        webView.isInspectable = true
        #endif

        context.coordinator.rememberPage(of: webView)
        webView.load(URLRequest(url: LastPage.load(from: files)))
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
        private var pageObserver: NSKeyValueObservation?

        /// Page changes inside the site do not reload the web view, so the
        /// address is watched instead of the navigation events.
        func rememberPage(of webView: WKWebView) {
            pageObserver = webView.observe(\.url, options: [.new]) { _, change in
                if let url = change.newValue ?? nil {
                    LastPage.save(url)
                }
            }
        }

        /// Site pages stay in the app. Everything else, such as a source link, opens in Safari.
        func webView(
            _ webView: WKWebView,
            decidePolicyFor navigationAction: WKNavigationAction,
            decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void
        ) {
            guard let url = navigationAction.request.url else {
                decisionHandler(.cancel)
                return
            }
            if url.scheme == SiteFiles.scheme || url.scheme == "about" {
                decisionHandler(.allow)
            } else {
                openOutside(url)
                decisionHandler(.cancel)
            }
        }

        /// Links that ask for a new tab arrive here.
        func webView(
            _ webView: WKWebView,
            createWebViewWith configuration: WKWebViewConfiguration,
            for navigationAction: WKNavigationAction,
            windowFeatures: WKWindowFeatures
        ) -> WKWebView? {
            if let url = navigationAction.request.url {
                if url.scheme == SiteFiles.scheme {
                    webView.load(navigationAction.request)
                } else {
                    openOutside(url)
                }
            }
            return nil
        }

        /// iOS can stop the page to free memory while the app is in the background.
        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            webView.reload()
        }

        private func openOutside(_ url: URL) {
            guard url.scheme == "https" || url.scheme == "http" else { return }
            UIApplication.shared.open(url)
        }
    }
}

/// The page to reopen on the next launch.
enum LastPage {
    private static let key = "lastPage"

    static func save(_ url: URL) {
        guard url.scheme == SiteFiles.scheme else { return }
        UserDefaults.standard.set(url.absoluteString, forKey: key)
    }

    /// Falls back to the home page if a later version of the site no longer has the page.
    static func load(from files: SiteFiles) -> URL {
        guard
            let saved = UserDefaults.standard.string(forKey: key),
            let url = URL(string: saved),
            url.scheme == SiteFiles.scheme,
            files.file(for: url) != nil
        else { return SiteFiles.home }
        return url
    }
}
