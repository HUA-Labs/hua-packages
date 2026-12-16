"use client";

/**
 * SDUI Renderer
 *
 * JSON 스키마를 받아서 실제 React 컴포넌트로 렌더링
 */

import React, {
  createContext,
  useContext,
  useInsertionEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
} from "react";
import type {
  SDUINode,
  SDUIRendererProps as DefaultRendererProps,
  SDUIContext,
  SDUIAction,
  SDUIComponentRegistry,
  SDUICondition,
  SDUIConditionGroup,
  SDUIRuntimeNode,
  SDUIRuntimePageSchema,
} from "./types";
import { resolveConstraints } from "./constraints";
import { resolveDot } from "../hooks/useDotMap";
import {
  evaluateCondition,
  evaluateConditionGroup,
  resolveProps,
  resolveTextBindings,
  resolveSDUINodeRuntimeFields,
  iterateEach,
  setByPath,
} from "./core";

// SDUI Context
const SDUIContextInternal = createContext<SDUIContext | null>(null);

/**
 * SDUI Context Hook
 */
export function useSDUI(): SDUIContext {
  const context = useContext(SDUIContextInternal);
  if (!context) {
    throw new Error("useSDUI must be used within SDUIRenderer");
  }
  return context;
}

/**
 * Scoped data provider for each iteration
 */
function ScopedDataProvider({
  data,
  children,
}: {
  data: Record<string, unknown>;
  children: React.ReactNode;
}) {
  const parentCtx = useSDUI();
  const scopedCtx = useMemo(() => ({ ...parentCtx, data }), [parentCtx, data]);
  return (
    <SDUIContextInternal.Provider value={scopedCtx}>
      {children}
    </SDUIContextInternal.Provider>
  );
}

/**
 * 단일 노드 렌더러
 */
export type SDUINodeDecorator = (
  node: SDUIRuntimeNode,
  element: React.ReactElement,
) => React.ReactElement;

interface NodeRendererProps {
  node: SDUIRuntimeNode;
  registry: SDUIComponentRegistry;
  decorateNode?: SDUINodeDecorator;
}

function isLegacyCondition(condition: unknown): condition is SDUICondition {
  return (
    typeof condition === "object" &&
    condition !== null &&
    !("rules" in condition) &&
    typeof (condition as SDUICondition).path === "string" &&
    typeof (condition as SDUICondition).operator === "string"
  );
}

function getNodeKey(node: SDUIRuntimeNode): string | undefined {
  const legacyKey = (node as SDUINode).key;
  if (legacyKey) return legacyKey;
  const v1Id = "id" in node ? node.id : undefined;
  return v1Id || undefined;
}

function NodeRenderer({ node, registry, decorateNode }: NodeRendererProps) {
  const { data } = useSDUI();

  const condition = node.when;
  const legacy = isLegacyCondition(condition);
  if (legacy && !evaluateCondition(condition, data)) return null;
  const conditionGroup = legacy ? undefined : condition;

  // each 처리: 배열 반복 렌더링
  if (node.each) {
    const iterations = iterateEach(node.each, data);
    if (iterations.length === 0) return null;

    return (
      <>
        {iterations.map(({ scopedData, key }) => (
          <ScopedDataProvider key={key} data={scopedData}>
            <NodeRendererInner
              node={node}
              registry={registry}
              decorateNode={decorateNode}
              conditionGroup={conditionGroup}
            />
          </ScopedDataProvider>
        ))}
      </>
    );
  }

  return (
    <NodeRendererInner
      node={node}
      registry={registry}
      decorateNode={decorateNode}
      conditionGroup={conditionGroup}
    />
  );
}

/**
 * 내부 노드 렌더러 (each 처리 이후)
 */
function NodeRendererInner({
  node,
  registry,
  conditionGroup,
  decorateNode,
}: NodeRendererProps & { conditionGroup?: SDUIConditionGroup }) {
  const { data, handleAction } = useSDUI();
  if (conditionGroup && !evaluateConditionGroup(conditionGroup, data))
    return null;

  // 컴포넌트 찾기
  const Component = Object.prototype.hasOwnProperty.call(registry, node.type)
    ? registry[node.type]
    : undefined;
  if (!Component) {
    console.warn(`[SDUI] Unknown component type: ${node.type}`);
    return (
      <div
        style={{
          ...resolveDot("p-4"),
          border: "1px solid #ef4444",
          ...resolveDot("rounded"),
          fontSize: 14,
          color: "#ef4444",
          backgroundColor: "rgba(239,68,68,0.1)",
        }}
      >
        Unknown component: {node.type}
      </div>
    );
  }

  // Props 처리
  const resolvedProps = node.props ? resolveProps(node.props, data) : {};
  const runtimeFields = resolveSDUINodeRuntimeFields(node, data);

  // dot 처리: legacy dot 또는 canonical V1 style intent를 props에 주입
  if (runtimeFields.dot) {
    resolvedProps.dot = runtimeFields.dot;
  }

  // constraints → aria-* + style 매핑
  if (node.constraints) {
    const { attrs, style: constraintStyle } = resolveConstraints(
      node.constraints,
    );
    Object.assign(resolvedProps, attrs);
    if (Object.keys(constraintStyle).length > 0) {
      resolvedProps.style = {
        ...((resolvedProps.style as React.CSSProperties) || {}),
        ...constraintStyle,
      };
    }
  }

  // 이벤트 핸들러 처리
  const eventProps: Record<string, unknown> = {};
  if (runtimeFields.on) {
    if (runtimeFields.on.click) {
      eventProps.onClick = () => handleAction(runtimeFields.on!.click!);
    }
    if (runtimeFields.on.submit) {
      eventProps.onSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        handleAction(runtimeFields.on!.submit!);
      };
    }
    if (runtimeFields.on.change) {
      eventProps.onChange = () => handleAction(runtimeFields.on!.change!);
    }
  }

  // Children 처리
  let children: React.ReactNode = null;
  if (node.children) {
    if (typeof node.children === "string") {
      children = resolveTextBindings(node.children, data);
    } else if (Array.isArray(node.children)) {
      children = node.children.map((child, index) => (
        <NodeRenderer
          key={getNodeKey(child) ?? `child-${index}`}
          node={child}
          registry={registry}
          decorateNode={decorateNode}
        />
      ));
    }
  }

  // void 엘리먼트는 children을 받지 않음
  const voidElements = [
    "Divider",
    "Input",
    "Textarea",
    "Checkbox",
    "Switch",
    "Progress",
    "Skeleton",
    "Image",
    "ScrollProgress",
    // Batch A2/A3 void elements
    "PageNavigation",
    "DotNav",
    "StatsPanel",
    "LanguageToggle",
    "ThemeToggle",
    "SectionHeader",
    "Pagination",
  ];
  const isVoidElement = voidElements.includes(node.type);

  const element =
    isVoidElement || children === null ? (
      <Component {...resolvedProps} {...eventProps} />
    ) : (
      <Component {...resolvedProps} {...eventProps}>
        {children}
      </Component>
    );
  return decorateNode ? decorateNode(node, element) : element;
}

export type SDUIRendererProps = Omit<DefaultRendererProps, "components"> & {
  /** The full allowlist of components to render. */
  registry: SDUIComponentRegistry;
  /** Optional host decoration after props and keyed children have been resolved. */
  decorateNode?: SDUINodeDecorator;
};
export type {
  SDUIAction,
  SDUIComponentRegistry,
  SDUIContext,
  SDUINode,
  SDUINodeV1,
  SDUIPageSchema,
  SDUIPageSchemaV1,
} from "./types";

/**
 * SDUI Renderer 메인 컴포넌트
 */
export function SDUIRenderer({
  schema,
  registry,
  data: initialData = {},
  bindingData,
  onAction,
  onNavigate,
  decorateNode,
}: SDUIRendererProps) {
  // 페이지 스키마인지 노드인지 확인
  const isPageSchema = "root" in schema;
  const rootNode = isPageSchema
    ? (schema as SDUIRuntimePageSchema).root
    : (schema as SDUIRuntimeNode);
  const schemaData = isPageSchema ? (schema as SDUIRuntimePageSchema).data : {};

  // 데이터 상태
  const [state, setDataState] = useState<Record<string, unknown>>({
    ...schemaData,
    ...initialData,
  });
  const data = useMemo(
    () => (bindingData ? { ...state, ...bindingData } : state),
    [state, bindingData],
  );

  const committedBindings = useRef(bindingData);
  // Publish ownership during commit, before child layout effects can write.
  useInsertionEffect(() => {
    committedBindings.current = bindingData;
  }, [bindingData]);

  // 데이터 업데이트
  const setData = useCallback((path: string, value: unknown) => {
    const bindings = committedBindings.current;
    if (
      bindings &&
      Object.prototype.hasOwnProperty.call(bindings, path.split(".", 1)[0])
    )
      return;
    setDataState((prev) => setByPath(prev, path, value));
  }, []);

  // 네비게이션
  const navigate = useCallback(
    (path: string) => {
      if (onNavigate) {
        onNavigate(path);
      } else if (typeof window !== "undefined") {
        window.location.href = path;
      }
    },
    [onNavigate],
  );

  // 액션 핸들러
  const handleAction = useCallback(
    (action: SDUIAction) => {
      switch (action.type) {
        case "navigate":
          navigate(action.payload?.path as string);
          break;
        case "setState":
          if (action.payload?.path && action.payload?.value !== undefined) {
            setData(action.payload.path as string, action.payload.value);
          }
          break;
        case "api":
          // API 호출은 외부에서 처리
          onAction?.(action);
          break;
        case "custom":
          onAction?.(action);
          break;
        default:
          onAction?.(action);
      }
    },
    [navigate, setData, onAction],
  );

  // Context 값
  const contextValue: SDUIContext = useMemo(
    () => ({
      data,
      setData,
      handleAction,
      navigate,
    }),
    [data, setData, handleAction, navigate],
  );

  return (
    <SDUIContextInternal.Provider value={contextValue}>
      <NodeRenderer
        key={getNodeKey(rootNode)}
        node={rootNode}
        registry={registry}
        decorateNode={decorateNode}
      />
    </SDUIContextInternal.Provider>
  );
}
