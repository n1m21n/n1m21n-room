// n1m21n world, the Mac app: the built game (Resources/game) in one native window.
// A tiny server on this Mac only (127.0.0.1, fixed port so saves stay put) hands the files to WebKit; nothing is reachable from the network.
//   n1m21n-world               play
//   n1m21n-world --serve       only the file server (tests)
//   n1m21n-world --tour    play by itself for under two minutes in a throwaway save: pictures, frame times and errors into $TOUR_DIR, quit
//   n1m21n-world --check       load check.html instead of the game, print what this Mac's WebKit supports, quit
import AppKit
import WebKit
import Network

let PORTS: [UInt16] = [47121, 47122, 47123]                 // the first is the usual one: saves belong to its address
let SITE = "https://naman.infinitedevices.org"
let args = Set(CommandLine.arguments.dropFirst())
let root = (Bundle.main.resourceURL ?? URL(fileURLWithPath: ".")).appendingPathComponent("game").resolvingSymlinksInPath()

let TYPES = ["html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "json": "application/json", "css": "text/css", "wasm": "application/wasm",
             "glb": "model/gltf-binary", "webp": "image/webp", "png": "image/png", "svg": "image/svg+xml", "mp3": "audio/mpeg", "m4a": "audio/mp4", "ogg": "audio/ogg", "wav": "audio/wav", "mid": "audio/midi", "gz": "application/octet-stream"]

let TOUR_JS = """
(() => { const err = [], f = []; let last = 0;
  addEventListener('error', e => err.push(e.message || ('file ' + (e.target?.src || e.target?.href))), true); addEventListener('unhandledrejection', e => err.push('promise ' + (e.reason?.message || e.reason)));
  const ce = console.error; console.error = (...a) => { err.push('console ' + a.map(String).join(' ').slice(0, 300)); ce(...a); };
  try { localStorage.setItem('n1m21n-jukebox', 'off'); } catch {}
  const t = q => { if (last) f.push(q - last); last = q; requestAnimationFrame(t); }; requestAnimationFrame(t);
  window.__tour = { read() { const s = f.splice(0).sort((a, b) => a - b), n = s.length, sum = s.reduce((a, b) => a + b, 0); const e = err.splice(0);
      return JSON.stringify({ frames: n, fps: +(1000 * n / sum).toFixed(1), median: Math.round(s[n >> 1]), p95: Math.round(s[Math.floor(n * .95)]), worst: Math.round(s[n - 1]), over100: s.filter(x => x > 100).length, errors: [...new Set(e)].slice(0, 6), text: document.body.innerText.replace(/\\s+/g, ' ').slice(0, 260) }); },
    key(code, ms) { const o = { code, key: code.replace(/^Key/, '').toLowerCase(), bubbles: true, cancelable: true }; document.body.dispatchEvent(new KeyboardEvent('keydown', o)); setTimeout(() => document.body.dispatchEvent(new KeyboardEvent('keyup', o)), ms); } };
})();
"""

final class Files {
  let q = DispatchQueue(label: "files", attributes: .concurrent)
  var listener: NWListener?
  private(set) var port: UInt16 = 0

  func start(_ ready: @escaping (UInt16?) -> Void) { attempt(0, ready) }
  private func attempt(_ i: Int, _ ready: @escaping (UInt16?) -> Void) {
    guard i < PORTS.count else { return ready(nil) }
    let p = NWParameters.tcp
    p.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: NWEndpoint.Port(rawValue: PORTS[i])!)
    guard let l = try? NWListener(using: p) else { return attempt(i + 1, ready) }
    var done = false
    l.stateUpdateHandler = { s in
      if done { return }
      switch s {
      case .ready: done = true; self.port = PORTS[i]; ready(PORTS[i])
      case .failed, .waiting: done = true; l.cancel(); self.attempt(i + 1, ready)
      default: break
      }
    }
    l.newConnectionHandler = { c in c.start(queue: self.q); self.read(c, Data()) }
    listener = l; l.start(queue: DispatchQueue(label: "listen"))
  }

  private func read(_ c: NWConnection, _ had: Data) {
    c.receive(minimumIncompleteLength: 1, maximumLength: 16384) { d, _, end, err in
      var buf = had; if let d = d { buf.append(d) }
      if let r = buf.range(of: Data("\r\n\r\n".utf8)) { self.answer(c, String(decoding: buf[..<r.lowerBound], as: UTF8.self), Data(buf[r.upperBound...])) }
      else if end || err != nil || buf.count > 65536 { c.cancel() } else { self.read(c, buf) }
    }
  }

  private func answer(_ c: NWConnection, _ head: String, _ rest: Data) {
    let lines = head.components(separatedBy: "\r\n"), first = lines[0].split(separator: " ")
    var h: [String: String] = [:]
    for l in lines.dropFirst() { if let k = l.firstIndex(of: ":") { h[l[..<k].lowercased()] = l[l.index(after: k)...].trimmingCharacters(in: .whitespaces) } }
    func send(_ code: String, _ extra: [String], _ body: Data) {
      let t = "HTTP/1.1 \(code)\r\n" + (extra + ["Content-Length: \(body.count)", "Connection: keep-alive", "X-Content-Type-Options: nosniff"]).joined(separator: "\r\n") + "\r\n\r\n"
      let only = first.first == "HEAD"
      c.send(content: Data(t.utf8) + (only ? Data() : body), completion: .contentProcessed { e in if e == nil { self.read(c, rest) } else { c.cancel() } })
    }
    guard first.count >= 2, first[0] == "GET" || first[0] == "HEAD" else { return send("405 Method Not Allowed", [], Data()) }
    guard h["host"] == "127.0.0.1:\(port)" else { return send("403 Forbidden", [], Data()) }     // a web page elsewhere cannot reach it under another name
    var path = String(first[1].split(separator: "?", maxSplits: 1, omittingEmptySubsequences: false)[0]).removingPercentEncoding ?? "/"
    if path == "/world" { path = "/world.html" }
    let f = root.appendingPathComponent(path).standardizedFileURL.resolvingSymlinksInPath()
    var dir: ObjCBool = false
    guard f.path.hasPrefix(root.path + "/"), FileManager.default.fileExists(atPath: f.path, isDirectory: &dir), !dir.boolValue,
          let data = try? Data(contentsOf: f, options: .mappedIfSafe) else { FileHandle.standardError.write(Data("missing \(path)\n".utf8)); return send("404 Not Found", [], Data("not here".utf8)) }
    let type = "Content-Type: " + (TYPES[f.pathExtension.lowercased()] ?? "application/octet-stream")
    // songs are asked for in pieces
    if let r = h["range"], r.hasPrefix("bytes="), !r.contains(",") {
      let p = r.dropFirst(6).split(separator: "-", omittingEmptySubsequences: false).map(String.init), n = data.count
      var a = 0, b = n - 1
      if p.count == 2, let s = Int(p[0]) { a = s; if let e = Int(p[1]) { b = min(e, n - 1) } } else if p.count == 2, let s = Int(p[1]) { a = max(0, n - s) }
      guard a <= b, a < n, a >= 0 else { return send("416 Range Not Satisfiable", ["Content-Range: bytes */\(n)"], Data()) }
      return send("206 Partial Content", [type, "Accept-Ranges: bytes", "Content-Range: bytes \(a)-\(b)/\(n)"], data.subdata(in: a..<(b + 1)))
    }
    send("200 OK", [type, "Accept-Ranges: bytes", "Cache-Control: no-cache"], data)
  }
}

final class App: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
  let files = Files(); var win: NSWindow!, web: WKWebView!

  func applicationDidFinishLaunching(_ n: Notification) {
    menu()
    files.start { port in DispatchQueue.main.async { port == nil ? self.fail("Another program is using the game's ports. Close other copies of the game and open it again.") : self.open(port!) } }
  }
  func open(_ port: UInt16) {
    let cfg = WKWebViewConfiguration()
    cfg.mediaTypesRequiringUserActionForPlayback = []
    cfg.userContentController.add(self, name: "check")
    if args.contains("--tour") {
      cfg.websiteDataStore = .nonPersistent()
      cfg.userContentController.addUserScript(WKUserScript(source: TOUR_JS, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }
    web = WKWebView(frame: .zero, configuration: cfg)
    web.navigationDelegate = self; web.uiDelegate = self; web.allowsMagnification = false; web.allowsBackForwardNavigationGestures = false
    let s = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1280, height: 800)
    win = NSWindow(contentRect: NSRect(x: 0, y: 0, width: min(1440, s.width * 0.92), height: min(900, s.height * 0.92)), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
    win.title = "n1m21n world"; win.backgroundColor = .black; win.collectionBehavior = .fullScreenPrimary; win.contentView = web; win.center(); win.setFrameAutosaveName("world")
    win.isReleasedWhenClosed = false; win.makeKeyAndOrderFront(nil); win.makeFirstResponder(web); NSApp.activate(ignoringOtherApps: true)
    web.load(URLRequest(url: URL(string: "http://127.0.0.1:\(port)/\(args.contains("--check") ? "check.html" : "world.html")")!))
    if args.contains("--tour") { tour() }
    if args.contains("--check") { DispatchQueue.main.asyncAfter(deadline: .now() + 20) { print("check: no answer in 20 s"); exit(1) } }
  }
  // [second, name, keys to press (ms held)]
  func tour() {
    let dir = URL(fileURLWithPath: ProcessInfo.processInfo.environment["TOUR_DIR"] ?? NSTemporaryDirectory())
    let steps: [(Double, String, [(String, Int)])] = [(20, "1-start", [("KeyW", 7000)]), (32, "2-walk", [("KeyW", 9000), ("ShiftLeft", 9000)]), (44, "3-run", [("KeyJ", 80)]), (50, "4-phone", [("KeyJ", 80)]),
      (54, "5-street", [("Tab", 80)]), (60, "6-map", [("Tab", 80)]), (66, "7-after-map", [("KeyD", 1500), ("KeyW", 9000)]), (80, "8-end", [])]
    for (t, name, keys) in steps {
      DispatchQueue.main.asyncAfter(deadline: .now() + t) {
        self.web.takeSnapshot(with: nil) { im, e in
          if let d = im?.tiffRepresentation, let b = NSBitmapImageRep(data: d)?.representation(using: .jpeg, properties: [.compressionFactor: 0.8]) { try? b.write(to: dir.appendingPathComponent(name + ".jpg")) } else { print("no picture \(name) \(String(describing: e))") }
          self.web.evaluateJavaScript("__tour.read()") { v, _ in print(name, v ?? "no answer"); fflush(stdout)
            for (k, ms) in keys { self.web.evaluateJavaScript("__tour.key('\(k)',\(ms))") }
            if name == steps.last!.1 { exit(0) } }
        }
      }
    }
    DispatchQueue.main.asyncAfter(deadline: .now() + 100) { print("tour: stopped at 100 s"); exit(1) }
  }
  func fail(_ t: String) { let a = NSAlert(); a.messageText = "The game could not start"; a.informativeText = t; a.runModal(); NSApp.terminate(nil) }
  func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { true }
  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { guard args.contains("--check") else { return }; print(m.body); fflush(stdout); exit(0) }

  // the game stays in the window; every other link opens in the browser (the room and the credits are pages of the site)
  func outside(_ u: URL) {
    var t = u
    if u.host == "127.0.0.1" { t = URL(string: SITE + (u.path.hasPrefix("/playlist") ? "/music/naraka/" : u.path))! }
    if t.scheme == "https" || t.scheme == "http" { NSWorkspace.shared.open(t) }
  }
  func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
    guard let u = a.request.url, a.targetFrame?.isMainFrame ?? false else { return decisionHandler(.allow) }
    if u.host == "127.0.0.1", ["/world", "/world.html", "/check.html"].contains(u.path) { return decisionHandler(.allow) }
    decisionHandler(.cancel); outside(u)
  }
  func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? { if let u = a.request.url { outside(u) }; return nil }
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.reload() }                      // out of memory: start again from the save
  // mouse look: WebKit asks the app before it hides the pointer
  @objc(_webViewDidRequestPointerLock:completionHandler:) func lock(_ w: WKWebView, completionHandler: @escaping (Bool) -> Void) { completionHandler(true) }
  @objc(_webViewDidLosePointerLock:) func unlock(_ w: WKWebView) {}

  func menu() {
    let bar = NSMenu(), app = NSMenu(), view = NSMenu(title: "View")
    app.addItem(withTitle: "Hide", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
    app.addItem(withTitle: "Quit n1m21n world", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
    view.addItem(withTitle: "Restart the game", action: #selector(again), keyEquivalent: "r")
    let f = view.addItem(withTitle: "Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f"); f.keyEquivalentModifierMask = [.command, .control]
    for m in [app, view] { let i = NSMenuItem(); i.submenu = m; bar.addItem(i) }
    NSApp.mainMenu = bar
  }
  @objc func again() { web?.reload() }
}

if args.contains("--serve") {
  let f = Files(); f.start { p in print(p.map { "serving \($0)" } ?? "no port"); fflush(stdout); if p == nil { exit(1) } }
  dispatchMain()
} else {
  let app = NSApplication.shared, d = App(); app.delegate = d; app.setActivationPolicy(.regular); app.run()
}
