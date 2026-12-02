import type {
  StyleObject,
  RNStyleObject,
  DotOptions,
  DotTarget,
  DotAdapterOutput,
  DotStyleMap,
} from "./types";
import type { FlutterRecipe } from "./adapters/flutter-types";
import type { DeepReadonly } from "./immutable";
export type DotOutput<T extends DotTarget> = T extends "native"
  ? RNStyleObject
  : T extends "flutter"
    ? FlutterRecipe
    : StyleObject;
/** Target-aware readonly public resolution. Dynamic runtime retains the legacy explicit-target caveat. */
export interface DotFunction<T extends DotTarget = "web"> {
  (
    input: string | undefined | null,
    options: DotOptions & { target: "web" },
  ): DeepReadonly<StyleObject>;
  (
    input: string | undefined | null,
    options: DotOptions & { target: "native" },
  ): DeepReadonly<RNStyleObject>;
  (
    input: string | undefined | null,
    options: DotOptions & { target: "flutter" },
  ): DeepReadonly<FlutterRecipe>;
  (
    input: string | undefined | null,
    options: DotOptions & { target: DotTarget },
  ): DeepReadonly<DotAdapterOutput>;
  (
    input: string | undefined | null,
    options?: DotOptions,
  ): DeepReadonly<DotOutput<T>>;
}
export interface DotMapFunction<T extends DotTarget = "web"> {
  (
    input: string | undefined | null,
    options: DotOptions & { target: "web" },
  ): DeepReadonly<DotStyleMap<StyleObject>>;
  (
    input: string | undefined | null,
    options: DotOptions & { target: "native" },
  ): DeepReadonly<DotStyleMap<RNStyleObject>>;
  (
    input: string | undefined | null,
    options: DotOptions & { target: "flutter" },
  ): DeepReadonly<DotStyleMap<FlutterRecipe>>;
  (
    input: string | undefined | null,
    options: DotOptions & { target: DotTarget },
  ): DeepReadonly<DotStyleMap>;
  (
    input: string | undefined | null,
    options?: DotOptions,
  ): DeepReadonly<DotStyleMap<DotOutput<T>>>;
}
