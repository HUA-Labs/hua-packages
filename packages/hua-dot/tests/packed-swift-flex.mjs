// macOS CLT. Pass an isolated consumer root and a fresh output directory.
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
const [root, out] = process.argv.slice(2);
const require = createRequire(resolve(root, "package.json"));
const { SwiftEmitter, resolveToIR } = await import(
  pathToFileURL(require.resolve("@hua-labs/dot/codegen")).href
);
mkdirSync(out);
const e = new SwiftEmitter();
for (const ir of resolveToIR([
  { name: "list", input: "flex gap-2" },
  { name: "vertical", input: "flex flex-col gap-y-2" },
  { name: "fixed", input: "flex items-center justify-between gap-x-2" },
  { name: "card", input: "w-full max-w-64 h-16 p-4 bg-white" },
]))
  e.emit(ir);
// Supply child IR directly so the allocator is independent of shorthand parsing.
for (const [name, flexBasis, flexGrow, flexShrink] of [
  ["first", 0, 1, 1],
  ["second", 0, 2, 1],
  ["half", "50%", 0, 1],
  ["auto", "auto", 0, 1],
  ["hard", 60, 0, 0],
  ["soft", 60, 0, 2],
  ["tiny", 10, 0, 20],
  ["third", 60, 0, 1],
  ["short", 80, 0.25, 0.25],
  ["long", 120, 0.25, 0.25],
])
  e.emit({ name, input: name, flexChild: { flexGrow, flexShrink, flexBasis } });
writeFileSync(resolve(out, "DotStyles.swift"), e.finalize("DotStyles"));
writeFileSync(
  resolve(out, "main.swift"),
  `import SwiftUI
import AppKit
var frames: [Int: CGRect] = [:]
let app = NSApplication.shared
struct Host: View {
 let mode:Int
 func item(_ i:Int)->some View {
   Color.red.frame(idealWidth:40, idealHeight:20).background(GeometryReader { geo in
      let _ = (frames[i] = geo.frame(in:.named("host")))
      Color.clear
   })
 }
 var body:some View {
    Group {
      switch mode {
      case 0: Self.dotListLayout { EmptyView() }
      case 1: Self.dotListLayout { item(0).dotFirst() }
      case 2: Self.dotListLayout { item(0).dotFirst();item(1).dotSecond() }
      case 3: Self.dotVerticalLayout { item(0).dotFirst();item(1).dotSecond() }
      case 4: Self.dotListLayout { item(0).dotHalf();item(1).dotFirst() }
      case 5: Self.dotListLayout { item(0).dotAuto();item(1).dotFirst() }
      case 6: Self.dotListLayout { item(0).dotHard();item(1).dotSoft();item(2).dotThird() }
      case 7: Self.dotListLayout { item(0).dotTiny();item(1).dotThird();item(2).dotThird() }
      case 8: Self.dotListLayout { item(0).dotHard();item(1).dotHard() }
      case 9: Self.dotFixedLayout { ForEach(0..<3) { i in item(i).frame(width:20,height:20) } }
      case 11: Self.dotListLayout { item(0).dotShort(); item(1).dotLong() }
      case 12: Self.dotListLayout { item(0).dotTiny(); item(1).dotShort(); item(2).dotLong() }
      case 13: Self.dotFixedLayout { item(0).dotShort(); item(1).dotLong() }
      default: item(0).dotCard()
      }
    }.coordinateSpace(name:"host")
 }
}
// Expected main-axis origins and lengths. Card probes measure the inner content.
@MainActor func check(_ mode: Int, _ extent: CGFloat, _ origins: [CGFloat], _ sizes: [CGFloat]) {
    frames = [:]
    let vertical = mode == 3
    let w: CGFloat = vertical ? 60 : extent
    let h: CGFloat = vertical ? extent : 64
    let v = NSHostingView(rootView: Host(mode: mode).frame(width: w, height: h))
    v.frame = CGRect(x: 0, y: 0, width: w, height: h)
    v.layoutSubtreeIfNeeded()
    let rects = frames.keys.sorted().map { frames[$0]! }
    print(mode, extent, rects)
    precondition(rects.count == origins.count && rects.count == sizes.count)
    for (i, rect) in rects.enumerated() {
        precondition(abs((vertical ? rect.minY : rect.minX) - origins[i]) < 0.000001)
        precondition(abs((vertical ? rect.height : rect.width) - sizes[i]) < 0.000001)
    }
}
check(0, 80, [], [])
check(1, 90, [0], [90])
check(2, 188, [0,68], [60,120])
check(3, 188, [0,68], [60,120])
check(4, 200, [0,108], [100,92])
check(5, 200, [0,48], [40,152])
check(6, 136, [0,68,96], [60,20,40])
check(7, 76, [0,8,46], [0,30,30])
check(8, 80, [0,68], [60,60])
check(9, 65, [0,28,56], [20,20,20])
check(9, 196, [0,88,176], [20,20,20])
check(10, 180, [16], [148])
check(10, 320, [16], [224])
check(11, 320, [0,116], [108,148])
check(11, 180, [0,82.4], [74.4,111.6])
check(12, 166, [0,8,84], [0,68,102])
check(13, 320, [0,172], [108,148])
`,
);
const options = { cwd: out, stdio: "inherit", timeout: 60000 };
execFileSync(
  "swiftc",
  ["-swift-version", "6", "DotStyles.swift", "main.swift", "-o", "check"],
  options,
);
execFileSync("./check", [], options);
