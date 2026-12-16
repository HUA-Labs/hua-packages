export const SWIFT_FLEX = `private enum DotBasis {
    case auto, points(CGFloat), percent(CGFloat)
}

@available(iOS 16.0, macOS 13.0, tvOS 16.0, watchOS 9.0, *)
private struct DotFlex: LayoutValueKey {
    struct Value {
        var grow: CGFloat = 0
        var shrink: CGFloat = 1
        var basis: DotBasis = .auto
    }
    static let defaultValue = Value()
}

private extension View {
    @ViewBuilder
    func dotFlexChild(grow: CGFloat, shrink: CGFloat, basis: DotBasis) -> some View {
        if #available(iOS 16.0, macOS 13.0, tvOS 16.0, watchOS 9.0, *) {
            layoutValue(key: DotFlex.self, value: .init(grow: grow, shrink: shrink, basis: basis))
        } else {
            self
        }
    }
}`;

// Scoped to generated files that expose a stack. Measure intrinsic children
// and use the actual placement bounds to distribute any remaining space.
export const SWIFT_STACK = `@available(iOS 16.0, macOS 13.0, tvOS 16.0, watchOS 9.0, *)
private struct DotStackLayout: Layout {
    enum Distribution { case start, center, end, between, around, evenly }
    let row: Bool
    let gap: CGFloat
    let distribution: Distribution
    let cross: CGFloat

    private func main(_ size: CGSize) -> CGFloat { row ? size.width : size.height }
    private func breadth(_ size: CGSize) -> CGFloat { row ? size.height : size.width }
    private func proposal(_ extent: CGFloat) -> ProposedViewSize {
        row ? ProposedViewSize(width: extent, height: nil)
            : ProposedViewSize(width: nil, height: extent)
    }

    private func measure(_ children: Subviews, extent: CGFloat?) -> (slots: [CGFloat], length: CGFloat, breadth: CGFloat) {
        let traits = children.map { $0[DotFlex.self] }
        let gaps = gap * CGFloat(max(0, children.count - 1))
        let bases: [CGFloat] = children.indices.map { i in
            switch traits[i].basis {
            case .points(let n): return n
            case .percent(let n):
                if let extent { return extent * (n / 100) }
            case .auto: break
            }
            return main(children[i].sizeThatFits(.unspecified))
        }
        var slots = bases
        if let extent {
            let budget = extent - gaps
            let free = budget - bases.reduce(0, +)
            let growth = traits.reduce(CGFloat.zero) { $0 + $1.grow }
            if free > 0 && growth > 0 {
                for i in slots.indices { slots[i] += free * (traits[i].grow / max(1, growth)) }
            } else if free < 0 {
                // Recalculate from the original bases after each zero clamp.
                // The partial-shrink cap uses unscaled factors and the initial deficit.
                var active = slots.indices.filter { traits[$0].shrink > 0 }
                var remaining = -free
                while remaining > 0 && !active.isEmpty {
                    let factors = active.reduce(CGFloat.zero) { $0 + traits[$1].shrink }
                    let weight = active.reduce(CGFloat.zero) { $0 + traits[$1].shrink * bases[$1] }
                    guard weight > 0 else { break }
                    let deficit = min(remaining, -free * min(1, factors))
                    var froze = false
                    for i in active {
                        let share = traits[i].shrink * bases[i] / weight
                        slots[i] = bases[i] - deficit * share
                        if slots[i] < 0 {
                            remaining -= bases[i]
                            froze = true
                        }
                    }
                    if !froze { break }
                    active.removeAll { i in
                        guard slots[i] < 0 else { return false }
                        slots[i] = 0
                        return true
                    }
                }
            }
        }
        var wide: CGFloat = 0
        for i in slots.indices {
            let size = children[i].sizeThatFits(proposal(slots[i]))
            // A fixed SwiftUI frame can refuse a smaller proposal.
            slots[i] = max(slots[i], main(size))
            wide = max(wide, breadth(size))
        }
        return (slots, slots.reduce(gaps, +), wide)
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let offered = row ? proposal.width : proposal.height
        let result = measure(subviews, extent: offered.flatMap { $0.isFinite ? $0 : nil })
        let ideal = row ? CGSize(width: result.length, height: result.breadth)
                        : CGSize(width: result.breadth, height: result.length)
        let size = proposal.replacingUnspecifiedDimensions(by: ideal)
        return CGSize(width: size.width.isFinite ? size.width : ideal.width,
                      height: size.height.isFinite ? size.height : ideal.height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        guard !subviews.isEmpty else { return }
        // With no definite main proposal, percentage bases stay intrinsic.
        let offered = row ? proposal.width : proposal.height
        let result = measure(subviews, extent: offered?.isFinite == true ? main(bounds.size) : nil)
        let free = main(bounds.size) - result.length
        let count = CGFloat(subviews.count)
        var offset: CGFloat = 0
        var step = gap
        switch distribution {
        case .start: break
        case .center: offset = free / 2
        case .end: offset = free
        case .between: if count > 1 { step += max(0, free) / (count - 1) }
        case .around:
            let extra = max(0, free) / count
            offset = extra / 2
            step += extra
        case .evenly:
            offset = max(0, free) / (count + 1)
            step += offset
        }
        for (child, slot) in zip(subviews, result.slots) {
            let offer = self.proposal(slot)
            let size = child.sizeThatFits(offer)
            let inset = (breadth(bounds.size) - breadth(size)) * cross
            let point = CGPoint(x: bounds.minX + (row ? offset : inset),
                                y: bounds.minY + (row ? inset : offset))
            child.place(at: point, anchor: .topLeading, proposal: offer)
            offset += slot + step
        }
    }
}`;
