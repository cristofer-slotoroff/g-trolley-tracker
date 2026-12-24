// TrolleyWidget.swift - Philly Trolleys widgets. Added 2026-08-15, redrawn 2026-12-24 in the app's new look.
// Small: how many PCC trolleys are out. Medium: that, plus the next trolley each way at My Stop.
// Lock screen: the same two answers in one line, one circle and one rectangle.
//
// iOS only lets a widget ask for news every 15 minutes or so. So each answer is kept as clock times and the
// widget counts the minutes down by itself. When the answer is too old to trust, it says when it is from.

import WidgetKit
import SwiftUI
import AppIntents
import Security

// MARK: - Refresh button (2026-08-17)
// iOS reloads the widget by itself when a widget button's work is done, so there is nothing to do here.

struct RefreshTrolleyWidgetIntent: AppIntent {
    static var title: LocalizedStringResource = "Refresh PCC Trolleys"
    static var description = IntentDescription("Reloads the PCC Trolleys widget now.")
    func perform() async throws -> some IntentResult { .result() }
}

// MARK: - My Stop
// The app writes the stop here when the rider picks one (SceneDelegate.swift). Both sides use the app's own
// keychain group, so nothing has to be switched on at Apple.

enum MyStop {
    static func read() -> String? {
        let query: [CFString: Any] = [kSecClass: kSecClassGenericPassword, kSecAttrService: "my-stop",
                                      kSecReturnData: true, kSecMatchLimit: kSecMatchLimitOne]
        var found: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &found) == errSecSuccess, let data = found as? Data else { return nil }
        let name = String(decoding: data, as: UTF8.self)
        return name.isEmpty ? nil : name
    }
}

// MARK: - Data

struct Status: Codable {
    struct Car: Codable, Hashable { let id: String; let direction: String; let place: String?; let waiting: Bool? }
    struct Arrival: Codable, Hashable { let id: String; let minutes: Double; let waiting: Bool }
    struct Side: Codable { let at: String?; let next: [Arrival] }
    struct Stop: Codable { let name: String; let west: Side; let east: Side }

    let updatedAt: String
    let pccCount: Int
    let vehicles: [Car]
    let stop: Stop?
    let bestTime: String?

    var date: Date {
        let reader = ISO8601DateFormatter()
        reader.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return reader.date(from: updatedAt) ?? .distantPast
    }
}

enum Feed {
    static let base = "https://septa-g-trolley-tracker.netlify.app/.netlify/functions/widget-status"
    private static let savedKey = "last-status"

    static func fetch(stop: String?) async -> Status? {
        var link = URLComponents(string: base)!
        if let stop { link.queryItems = [URLQueryItem(name: "stop", value: stop)] }
        var request = URLRequest(url: link.url!)
        request.timeoutInterval = 15
        request.cachePolicy = .reloadIgnoringLocalCacheData
        guard let (data, response) = try? await URLSession.shared.data(for: request),
              (response as? HTTPURLResponse)?.statusCode == 200,
              let status = try? JSONDecoder().decode(Status.self, from: data) else { return nil }
        UserDefaults.standard.set(data, forKey: savedKey)
        return status
    }

    // The last good answer, for a phone with no connection.
    static func saved() -> Status? {
        UserDefaults.standard.data(forKey: savedKey).flatMap { try? JSONDecoder().decode(Status.self, from: $0) }
    }
}

struct TrolleyEntry: TimelineEntry {
    let date: Date
    let status: Status?

    static let trustFor: TimeInterval = 40 * 60
    var isOld: Bool { status.map { date.timeIntervalSince($0.date) > Self.trustFor } ?? true }

    static var sample: TrolleyEntry {
        let now = Date()
        let writer = ISO8601DateFormatter()
        writer.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return TrolleyEntry(date: now, status: Status(
            updatedAt: writer.string(from: now), pccCount: 4,
            vehicles: [.init(id: "2327", direction: "Westbound", place: "27th St", waiting: false),
                       .init(id: "2332", direction: "Eastbound", place: "8th St", waiting: false),
                       .init(id: "2337", direction: "Westbound", place: "Front St", waiting: false),
                       .init(id: "2324", direction: "Eastbound", place: "54th St", waiting: false)],
            stop: .init(name: "Broad St", west: .init(at: nil, next: [.init(id: "2337", minutes: 9, waiting: false)]),
                        east: .init(at: nil, next: [.init(id: "2324", minutes: 22, waiting: false)])),
            bestTime: nil))
    }

    // What to say for one direction right now.
    enum Next: Equatable { case minutes(Int, String), now(String), waiting(String), passed(String), none }
    func next(_ side: Status.Side) -> Next {
        guard let status else { return .none }
        let gone = date.timeIntervalSince(status.date) / 60
        if let car = side.next.first(where: { !$0.waiting && $0.minutes - gone > -1 }) {
            let left = Int((car.minutes - gone).rounded())
            return left < 1 ? .now(car.id) : .minutes(left, car.id)
        }
        // One that has not left the end of the line yet: nobody knows when it will.
        if let car = side.next.first(where: { $0.waiting }) { return .waiting(car.id) }
        return side.next.last.map { .passed($0.id) } ?? .none
    }
}

// MARK: - Timeline

struct TrolleyProvider: TimelineProvider {
    func placeholder(in context: Context) -> TrolleyEntry { .sample }

    func getSnapshot(in context: Context, completion: @escaping (TrolleyEntry) -> Void) {
        if context.isPreview { return completion(.sample) }
        Task { completion(TrolleyEntry(date: Date(), status: await Feed.fetch(stop: MyStop.read()) ?? Feed.saved())) }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<TrolleyEntry>) -> Void) {
        Task {
            let fresh = await Feed.fetch(stop: MyStop.read())
            let status = fresh ?? Feed.saved()
            let now = Date()
            // One picture a minute, so the countdown moves, and a last one that says how old the answer is.
            var dates = [now]
            if let status, fresh != nil {
                dates += (1...40).map { now.addingTimeInterval(Double($0) * 60) }
                dates.append(max(status.date, now).addingTimeInterval(TrolleyEntry.trustFor + 60))
            }
            // iOS allows about 60 of these a day. Trolleys run from about 6 AM to 10 PM, so the night gets few.
            var philly = Calendar(identifier: .gregorian)
            philly.timeZone = TimeZone(identifier: "America/New_York")!
            let hour = philly.component(.hour, from: now)
            let wait: Double = fresh == nil ? 5 : (5..<22).contains(hour) ? 15 : 60
            completion(Timeline(entries: dates.map { TrolleyEntry(date: $0, status: status) },
                                policy: .after(now.addingTimeInterval(wait * 60))))
        }
    }
}

// MARK: - Look (the colors of styles.css)

enum Paint {
    static let sky = Color(red: 218/255, green: 240/255, blue: 241/255)
    static let gold = Color(red: 245/255, green: 206/255, blue: 2/255)
    static let green = Color(red: 31/255, green: 81/255, blue: 54/255)
    static let ink = Color(red: 20/255, green: 33/255, blue: 26/255)
    static let paper = Color(red: 247/255, green: 242/255, blue: 226/255)
    static let red = Color(red: 138/255, green: 31/255, blue: 43/255)
    static let wire = Color(red: 74/255, green: 83/255, blue: 88/255)
    static let rail = Color(red: 86/255, green: 91/255, blue: 93/255)
}

private func clock(_ date: Date) -> String {
    let f = DateFormatter()
    f.dateFormat = "h:mm"
    return f.string(from: date)
}

extension TrolleyEntry {
    // The same words as the top of the app.
    var big: String? { status.map { $0.pccCount == 0 ? "No" : "\($0.pccCount)" } }
    var words: (String, String) {
        guard let status else { return ("Live Feed", "Is Down") }
        return (status.pccCount == 1 ? "Trolley" : "Trolleys", isOld ? "at \(clock(status.date))" : "Out Now")
    }
}

// The sky, the gold street, the wire and the rails. Seen straight on, like the top of the app.
// 0,0 is the far point behind the middle of the trolley; one unit is 1/104 of the trolley's height.
struct Street: View {
    let far: CGPoint
    let unit: CGFloat

    var body: some View {
        Canvas { ctx, size in
            func shape(_ points: [(CGFloat, CGFloat)], _ color: Color) {
                var path = Path()
                path.addLines(points.map { CGPoint(x: far.x + $0.0 * unit, y: far.y + $0.1 * unit) })
                path.closeSubpath()
                ctx.fill(path, with: .color(color))
            }
            ctx.fill(Path(CGRect(origin: .zero, size: size)), with: .color(Paint.sky))
            ctx.fill(Path(CGRect(x: 0, y: far.y + 13 * unit, width: size.width, height: size.height)), with: .color(Paint.gold))
            for side: CGFloat in [-1, 1] {
                shape([(side * 12.9, 14), (side * 11.5, 14), (side * 93, 113), (side * 104.6, 113)], Paint.rail)
            }
            shape([(-8.9, -37.7), (-51.3, -218.7), (-47.9, -218.7), (-8.2, -37.7)], Paint.wire)
        }
    }
}

struct TrolleyPicture: View {
    let height: CGFloat
    var body: some View {
        Group {
            if #available(iOS 18.0, *) {
                Image("Trolley").resizable().widgetAccentedRenderingMode(.desaturated)
            } else {
                Image("Trolley").resizable()
            }
        }
        .frame(width: height * 377 / 480, height: height)
        .accessibilityHidden(true)
    }
}

// The left side of both home screen widgets: the count, the trolley, and the refresh button.
struct CountScene: View {
    let entry: TrolleyEntry
    let side: CGFloat
    let ink: Color

    static func trolleyHeight(_ side: CGFloat) -> CGFloat { side * 0.57 }
    static let feet = 0.765
    static func far(_ side: CGFloat) -> CGPoint {
        let h = trolleyHeight(side)
        return CGPoint(x: side * 0.965 - h * 377 / 480 / 2, y: side * feet - h + 77.8 / 104 * h)
    }

    var body: some View {
        let h = Self.trolleyHeight(side)
        ZStack(alignment: .topLeading) {
            TrolleyPicture(height: h)
                .position(x: Self.far(side).x, y: side * Self.feet - h / 2)
            VStack(alignment: .leading, spacing: 0) {
                if let big = entry.big {
                    Text(big)
                        .font(.system(size: side * (big == "No" ? 0.23 : 0.31), weight: .heavy))
                        .tracking(-1)
                        .contentTransition(.numericText())
                        .invalidatableContent()
                }
                Text("\(entry.words.0)\n\(entry.words.1)")
                    .font(.system(size: side * 0.088, weight: .heavy))
                    .fixedSize()
            }
            .foregroundStyle(ink)
            .padding(.leading, side * 0.08)
            .padding(.top, side * (entry.big == nil ? 0.10 : entry.big == "No" ? 0.075 : 0.045))
            .accessibilityElement(children: .combine)
            RefreshButton(entry: entry, side: side)
                .padding(.leading, side * 0.07)
                .frame(width: side, height: side * 0.93, alignment: .bottomLeading)
        }
        .frame(width: side, height: side)
    }
}

struct RefreshButton: View {
    @Environment(\.widgetRenderingMode) private var mode
    let entry: TrolleyEntry
    let side: CGFloat

    var body: some View {
        Button(intent: RefreshTrolleyWidgetIntent()) {
            HStack(spacing: 4) {
                Image(systemName: "arrow.clockwise").font(.system(size: side * 0.066, weight: .heavy))
                Text(entry.isOld ? "Refresh" : entry.status.map { clock($0.date) } ?? "").font(.system(size: side * 0.072, weight: .bold)).monospacedDigit()
            }
            .fixedSize()
            .foregroundStyle(.white)
            .padding(.horizontal, side * 0.055)
            .frame(height: side * 0.155)
            .background(mode == .fullColor ? Paint.red : .white.opacity(0.2), in: RoundedRectangle(cornerRadius: side * 0.05))
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Refresh")
    }
}

struct SmallWidget: View {
    @Environment(\.showsWidgetContainerBackground) private var hasBackground
    @Environment(\.widgetRenderingMode) private var mode
    let entry: TrolleyEntry

    var body: some View {
        GeometryReader { box in
            CountScene(entry: entry, side: min(box.size.width, box.size.height), ink: hasBackground && mode == .fullColor ? Paint.ink : .white)
        }
        .containerBackground(for: .widget) {
            GeometryReader { box in
                let side = min(box.size.width, box.size.height)
                Street(far: CountScene.far(side), unit: CountScene.trolleyHeight(side) / 104)
            }
        }
    }
}

// MARK: - Medium

struct MediumWidget: View {
    @Environment(\.showsWidgetContainerBackground) private var hasBackground
    @Environment(\.widgetRenderingMode) private var mode
    let entry: TrolleyEntry

    var body: some View {
        GeometryReader { box in
            let side = box.size.height
            HStack(spacing: 0) {
                CountScene(entry: entry, side: side, ink: hasBackground && mode == .fullColor ? Paint.ink : .white)
                panel(side: side)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(mode == .fullColor ? Paint.paper : .white.opacity(0.12), in: RoundedRectangle(cornerRadius: side * 0.09))
                    .padding(EdgeInsets(top: side * 0.075, leading: side * 0.04, bottom: side * 0.075, trailing: side * 0.075))
            }
        }
        .containerBackground(for: .widget) {
            GeometryReader { box in
                Street(far: CountScene.far(box.size.height), unit: CountScene.trolleyHeight(box.size.height) / 104)
            }
        }
    }

    private var ink: Color { mode == .fullColor ? Paint.ink : .white }

    @ViewBuilder private func panel(side: CGFloat) -> some View {
        let status = entry.status
        if entry.isOld {
            Text(status == nil ? "Tap to Open\nthe App" : "Refresh for\nNew Times").font(.system(size: side * 0.11, weight: .heavy)).multilineTextAlignment(.center).foregroundStyle(ink)
        } else if let status, status.pccCount == 0 {
            bestTime(status.bestTime, side: side)
        } else if let stop = status?.stop {
            VStack(spacing: side * 0.05) {
                VStack(spacing: side * 0.02) {
                    Text("Next at My Stop").font(.system(size: side * 0.072, weight: .bold)).foregroundStyle(ink)
                    Text(stop.name)
                        .font(.system(size: side * 0.092, weight: .heavy))
                        .lineLimit(1).minimumScaleFactor(0.7)
                        .foregroundStyle(.white)
                        .padding(.horizontal, side * 0.06).padding(.vertical, side * 0.015)
                        .background(mode == .fullColor ? Paint.red : .white.opacity(0.2), in: RoundedRectangle(cornerRadius: side * 0.04))
                }
                HStack(spacing: side * 0.035) {
                    way(stop.west, "\u{25C0}\u{FE0E} WB", Paint.gold, Paint.ink, side: side)
                    way(stop.east, "EB \u{25B6}\u{FE0E}", Paint.green, .white, side: side)
                }
            }
            .padding(side * 0.05)
        } else {
            whereTheyAre(status?.vehicles ?? [], side: side)
        }
    }

    // One direction: "◀ WB", the minutes, the trolley's number.
    private func way(_ next: Status.Side, _ label: String, _ color: Color, _ text: Color, side: CGFloat) -> some View {
        let words: (String, String)
        switch entry.next(next) {
        case .minutes(let m, let id): words = ("\(m) min", "#\(id)")
        case .now(let id): words = ("Now", "#\(id)")
        case .waiting(let id): words = ("Waiting", "#\(id)")
        case .none: words = ("None", "On the Way")
        case .passed(let id): words = ("Passed", "#\(id)")
        }
        return VStack(spacing: side * 0.005) {
            Text(label).font(.system(size: side * 0.078, weight: .heavy))
            Text(words.0)
                .font(.system(size: side * 0.135, weight: .heavy)).monospacedDigit()
                .lineLimit(1).minimumScaleFactor(0.6)
                .frame(height: side * 0.16)
                .contentTransition(.numericText())
                .invalidatableContent()
            // Four stops serve one direction only. Then it matters more where to stand than which car it is.
            Text(next.at.map { "at \($0)" } ?? words.1)
                .font(.system(size: side * 0.074, weight: .bold)).lineLimit(1).minimumScaleFactor(0.6)
        }
        .foregroundStyle(mode == .fullColor ? text : .white)
        .padding(.horizontal, 3)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(mode == .fullColor ? color : .white.opacity(0.15), in: RoundedRectangle(cornerRadius: side * 0.05))
        .accessibilityElement(children: .combine)
    }

    // No stop picked yet: where each trolley is.
    private func whereTheyAre(_ cars: [Status.Car], side: CGFloat) -> some View {
        let shown = cars.count > 4 ? 3 : 4
        return VStack(spacing: side * 0.035) {
            ForEach(cars.prefix(shown), id: \.self) { car in
                let west = car.direction == "Westbound"
                HStack(spacing: side * 0.04) {
                    Text(west ? "\u{25C0}\u{FE0E}" : "\u{25B6}\u{FE0E}")
                        .font(.system(size: side * 0.07, weight: .heavy))
                        .foregroundStyle(mode == .fullColor && west ? Paint.ink : .white)
                        .frame(width: side * 0.15, height: side * 0.15)
                        .background(mode != .fullColor ? .white.opacity(0.2) : west ? Paint.gold : Paint.green, in: RoundedRectangle(cornerRadius: side * 0.035))
                    Text("#\(car.id)").font(.system(size: side * 0.084, weight: .heavy)).monospacedDigit().fixedSize()
                    Spacer(minLength: 0)
                    Text(car.place ?? "").font(.system(size: side * 0.082, weight: .semibold)).lineLimit(1).minimumScaleFactor(0.7)
                }
                .foregroundStyle(ink)
                .accessibilityElement(children: .combine)
            }
            if cars.count > shown {
                Text("And \(cars.count - shown) More").font(.system(size: side * 0.078, weight: .bold)).foregroundStyle(ink)
            }
        }
        .padding(.horizontal, side * 0.07)
    }

    private func bestTime(_ words: String?, side: CGFloat) -> some View {
        let parts = (words ?? "").components(separatedBy: ", ")
        return VStack(spacing: side * 0.02) {
            if parts.count == 2 {
                Text("Best Time").font(.system(size: side * 0.085, weight: .bold))
                Text(parts[0]).font(.system(size: side * 0.125, weight: .heavy))
                Text(parts[1]).font(.system(size: side * 0.125, weight: .heavy)).minimumScaleFactor(0.7).lineLimit(1)
            } else {
                Text("Buses Only\nRight Now").font(.system(size: side * 0.11, weight: .heavy)).multilineTextAlignment(.center)
            }
        }
        .foregroundStyle(ink)
        .padding(.horizontal, side * 0.05)
    }
}

// MARK: - Lock screen

struct LockCircle: View {
    let entry: TrolleyEntry
    var body: some View {
        ZStack {
            AccessoryWidgetBackground()
            VStack(spacing: -1) {
                Image("TrolleyMark").resizable().scaledToFit().frame(height: 26)
                Text(entry.status.map { "\($0.pccCount)" } ?? "?").font(.system(size: 21, weight: .heavy)).monospacedDigit()
            }
            .offset(y: -1)
        }
        .widgetLabel(entry.lockLine)
        .containerBackground(for: .widget) { Color.clear }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(entry.lockLine)
    }
}

struct LockRectangle: View {
    let entry: TrolleyEntry
    var body: some View {
        HStack(spacing: 7) {
            Image("TrolleyMark").resizable().scaledToFit().frame(height: 46)
            VStack(alignment: .leading, spacing: 1) {
                Text(entry.lockLine).font(.system(size: 14, weight: .heavy)).lineLimit(1).minimumScaleFactor(0.6)
                if let status = entry.status, status.pccCount > 0, !entry.isOld {
                    if let stop = status.stop {
                        Text(stop.name).font(.system(size: 13, weight: .semibold)).lineLimit(1).minimumScaleFactor(0.7)
                        Text("WB \(short(stop.west))  EB \(short(stop.east))").font(.system(size: 13, weight: .bold)).monospacedDigit().lineLimit(1).minimumScaleFactor(0.6)
                    } else {
                        Text(status.vehicles.prefix(4).map { "#" + $0.id }.joined(separator: " ")).font(.system(size: 13, weight: .semibold)).lineLimit(2)
                    }
                } else if let best = entry.status?.bestTime, !entry.isOld {
                    Text("Best Time: \(best)").font(.system(size: 12, weight: .semibold)).lineLimit(2).minimumScaleFactor(0.8)
                }
            }
            Spacer(minLength: 0)
        }
        .containerBackground(for: .widget) { Color.clear }
        .accessibilityElement(children: .combine)
    }

    private func short(_ side: Status.Side) -> String {
        switch entry.next(side) {
        case .minutes(let m, _): return "\(m) min"
        case .now: return "Now"
        case .waiting: return "Waiting"
        case .none: return "None"
        case .passed: return "Passed"
        }
    }
}

extension TrolleyEntry {
    var lockLine: String {
        guard let status else { return "Live Feed Is Down" }
        let count = status.pccCount == 0 ? "No" : "\(status.pccCount)"
        return "\(count) \(status.pccCount == 1 ? "Trolley" : "Trolleys") \(isOld ? "at \(clock(status.date))" : "Out Now")"
    }
}

// MARK: - Widget

struct TrolleyWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: TrolleyEntry

    var body: some View {
        switch family {
        case .accessoryCircular: LockCircle(entry: entry)
        case .accessoryRectangular: LockRectangle(entry: entry)
        case .accessoryInline: Text(entry.lockLine).containerBackground(for: .widget) { Color.clear }
        case .systemMedium: MediumWidget(entry: entry)
        default: SmallWidget(entry: entry)
        }
    }
}

struct TrolleyWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "TrolleyWidget", provider: TrolleyProvider()) { TrolleyWidgetView(entry: $0) }
            .configurationDisplayName("PCC Trolleys Now")
            .description("How many vintage PCC Trolleys are out on the G Line right now, and when the next one reaches your stop.")
            .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular, .accessoryInline])
            .contentMarginsDisabled()
    }
}

#if !PICTURES
@main
struct TrolleyWidgetBundle: WidgetBundle {
    var body: some Widget { TrolleyWidget() }
}
#endif
