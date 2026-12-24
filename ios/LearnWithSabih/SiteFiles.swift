import Foundation

/// Finds the file in the app's copy of the site that answers a page address.
/// It follows the static export: "/topics/heaps/" is "topics/heaps/index.html".
struct SiteFiles {
    static let scheme = "lws"
    static let host = "localhost"
    static let home = URL(string: "\(scheme)://\(host)/")!

    let root: URL

    func file(for url: URL) -> URL? {
        let base = root.standardizedFileURL
        let path = url.path(percentEncoded: false)
        var file = base.appending(path: path).standardizedFileURL

        // Never serve anything outside the site folder.
        guard file.path == base.path || file.path.hasPrefix(base.path + "/") else { return nil }

        var isFolder: ObjCBool = false
        guard FileManager.default.fileExists(atPath: file.path, isDirectory: &isFolder) else { return nil }
        if isFolder.boolValue {
            file.append(path: "index.html")
            guard FileManager.default.fileExists(atPath: file.path) else { return nil }
        }
        return file
    }

    /// Next.js reads its page data only when the .txt files arrive as text/plain.
    static func contentType(of file: URL) -> String {
        switch file.pathExtension.lowercased() {
        case "html": "text/html; charset=utf-8"
        case "js": "text/javascript; charset=utf-8"
        case "css": "text/css; charset=utf-8"
        case "json": "application/json; charset=utf-8"
        case "txt": "text/plain; charset=utf-8"
        case "xml": "application/xml; charset=utf-8"
        case "svg": "image/svg+xml"
        case "png": "image/png"
        case "jpg", "jpeg": "image/jpeg"
        case "webp": "image/webp"
        case "ico": "image/x-icon"
        case "woff2": "font/woff2"
        default: "application/octet-stream"
        }
    }
}
