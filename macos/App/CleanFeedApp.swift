import SwiftUI
import Combine
import SafariServices

let extensionBundleID = "io.github.cleanfeed.app.extension"

@main
struct CleanFeedApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) var appDelegate

    var body: some Scene {
        Window("Clean Feed", id: "main") {
            ContentView()
                .frame(width: 500)
                .fixedSize()
        }
        .windowResizability(.contentSize)
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate {
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
}

@MainActor
final class ExtensionStatus: ObservableObject {
    enum State { case unknown, on, off, error(String) }
    @Published var state: State = .unknown

    func refresh() {
        SFSafariExtensionManager.getStateOfSafariExtension(withIdentifier: extensionBundleID) { state, error in
            Task { @MainActor in
                if let state {
                    self.state = state.isEnabled ? .on : .off
                } else {
                    self.state = .error(error?.localizedDescription ?? "Safari could not find the extension.")
                }
            }
        }
    }

    func openSafariSettings() {
        SFSafariApplication.showPreferencesForExtension(withIdentifier: extensionBundleID) { _ in
            Task { @MainActor in self.refresh() }
        }
    }
}

struct ContentView: View {
    @StateObject private var status = ExtensionStatus()
    private let timer = Timer.publish(every: 2, on: .main, in: .common).autoconnect()

    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            HStack(spacing: 14) {
                Image(nsImage: NSApp.applicationIconImage)
                    .resizable()
                    .frame(width: 64, height: 64)
                VStack(alignment: .leading, spacing: 2) {
                    Text("Clean Feed").font(.title.bold())
                    Text("Free and open source. Collects no data.")
                        .foregroundStyle(.secondary)
                }
            }

            VStack(alignment: .leading, spacing: 8) {
                Feature(icon: "play.slash", text: "YouTube Shorts, ads and adult content")
                Feature(icon: "film.stack", text: "Instagram Reels and Facebook Reels")
                Feature(icon: "hand.raised", text: "Whole sites: Instagram, Facebook, TikTok, X, Reddit, Snapchat, Threads, Pinterest, LinkedIn")
                Feature(icon: "lock.shield", text: "Private: everything stays on this Mac. Nothing is ever sent anywhere.")
            }

            GroupBox {
                HStack(spacing: 10) {
                    statusIcon
                    VStack(alignment: .leading, spacing: 2) {
                        Text(statusTitle).font(.headline)
                        Text(statusDetail).font(.callout).foregroundStyle(.secondary)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    Spacer()
                }
                .padding(6)
            }

            HStack {
                Text("Turn each blocker on or off from the Clean Feed icon in Safari's toolbar.")
                    .font(.footnote).foregroundStyle(.secondary)
                Spacer()
                Button("Open Safari Settings…") { status.openSafariSettings() }
                    .keyboardShortcut(.defaultAction)
            }

            Divider()
            HStack {
                Text("Version \(appVersion) · Made by \(author)")
                Spacer()
                Text("Free & open source · MIT License")
            }
            .font(.caption)
            .foregroundStyle(.secondary)
        }
        .padding(24)
        .onAppear { status.refresh() }
        .onReceive(timer) { _ in status.refresh() }
    }

    @ViewBuilder private var statusIcon: some View {
        switch status.state {
        case .on: Image(systemName: "checkmark.circle.fill").foregroundStyle(.green).font(.title)
        case .off: Image(systemName: "exclamationmark.circle.fill").foregroundStyle(.orange).font(.title)
        case .error: Image(systemName: "xmark.circle.fill").foregroundStyle(.red).font(.title)
        case .unknown: ProgressView().controlSize(.small)
        }
    }

    private var statusTitle: String {
        switch status.state {
        case .on: "Clean Feed is on in Safari"
        case .off: "Clean Feed is off in Safari"
        case .error: "Safari can't see Clean Feed yet"
        case .unknown: "Checking Safari…"
        }
    }

    private var statusDetail: String {
        switch status.state {
        case .on: "Make sure it's allowed on youtube.com, instagram.com and facebook.com."
        case .off: "Click Open Safari Settings and tick Clean Feed."
        case .error: "In Safari, turn on Develop → Allow Unsigned Extensions, then reopen this app."
        case .unknown: ""
        }
    }
}

private let appVersion = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "?"
private let author = Bundle.main.object(forInfoDictionaryKey: "FCAuthor") as? String ?? "Clean Feed contributors"

struct Feature: View {
    let icon: String
    let text: String
    var body: some View {
        Label {
            Text(text).fixedSize(horizontal: false, vertical: true)
        } icon: {
            Image(systemName: icon).foregroundStyle(.red).frame(width: 20)
        }
    }
}
