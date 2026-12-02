import { SlideOptions, EntranceMotionReturn, MotionElement } from "../types";
import { useSlideUp } from "./useSlideUp";

/**
 * 요소가 위쪽에서 출발해 아래로 이동하며 원래 위치에 나타납니다.
 *
 * 방향은 `'down'`으로 고정됩니다. `direction`을 직접 지정하려면 `useSlideUp`을 사용하세요.
 * IntersectionObserver를 통해 뷰포트 진입 시 자동으로 애니메이션이 시작됩니다.
 *
 * @example
 * ```tsx
 * const slideDown = useSlideDown({ duration: 700, distance: 50 });
 *
 * return (
 *   <div ref={slideDown.ref} style={slideDown.style}>
 *     Content slides down into view
 *   </div>
 * );
 * ```
 */
export function useSlideDown<T extends MotionElement = HTMLDivElement>(
  options: Omit<SlideOptions, "direction"> = {},
): EntranceMotionReturn<T> {
  return useSlideUp<T>({ ...options, direction: "down" });
}
