import { SlideOptions, EntranceMotionReturn, MotionElement } from "../types";
import { useSlideUp } from "./useSlideUp";

/**
 * 요소가 오른쪽에서 출발해 왼쪽으로 이동하며 원래 위치에 나타납니다.
 *
 * 방향은 `'left'`으로 고정됩니다. `direction`을 직접 지정하려면 `useSlideUp`을 사용하세요.
 * IntersectionObserver를 통해 뷰포트 진입 시 자동으로 애니메이션이 시작됩니다.
 *
 * @example
 * ```tsx
 * const slideLeft = useSlideLeft({ duration: 700, distance: 50 });
 *
 * return (
 *   <div ref={slideLeft.ref} style={slideLeft.style}>
 *     Content slides in from right
 *   </div>
 * );
 * ```
 */
export function useSlideLeft<T extends MotionElement = HTMLDivElement>(
  options: Omit<SlideOptions, "direction"> = {},
): EntranceMotionReturn<T> {
  return useSlideUp<T>({ ...options, direction: "left" });
}
