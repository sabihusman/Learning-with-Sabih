import WebKit

/// Answers every lws:// request from the site files packed in the app, so
/// nothing here needs a connection.
final class SiteSchemeHandler: NSObject, WKURLSchemeHandler {
    private let files: SiteFiles

    init(files: SiteFiles) {
        self.files = files
    }

    // The files are small and local, so each one is read and sent in one step.
    // That also means there is never unfinished work for `stop` to cancel.
    func webView(_ webView: WKWebView, start urlSchemeTask: any WKURLSchemeTask) {
        guard let url = urlSchemeTask.request.url else {
            urlSchemeTask.didFailWithError(URLError(.badURL))
            return
        }
        if let file = files.file(for: url), let data = try? Data(contentsOf: file) {
            send(data, type: SiteFiles.contentType(of: file), status: 200, for: url, to: urlSchemeTask)
        } else {
            let page = files.root.appending(path: "404.html")
            let data = (try? Data(contentsOf: page)) ?? Data("Page not found".utf8)
            send(data, type: "text/html; charset=utf-8", status: 404, for: url, to: urlSchemeTask)
        }
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: any WKURLSchemeTask) {}

    private func send(_ data: Data, type: String, status: Int, for url: URL, to task: any WKURLSchemeTask) {
        let headers = ["Content-Type": type, "Content-Length": String(data.count)]
        guard let response = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: headers) else {
            task.didFailWithError(URLError(.badServerResponse))
            return
        }
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }
}
