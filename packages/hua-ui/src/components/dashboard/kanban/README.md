# KanbanBoard

선택적 dnd-kit peer를 사용하는 Web 칸반 보드 컴포넌트입니다.

## Features

- **드래그앤드롭**: `@dnd-kit/core`, `@dnd-kit/sortable`,
  `@dnd-kit/utilities` 선택적 peer 기반
- **입력 센서**: 마우스 거리, 터치 지연/허용 오차, sortable 키보드 좌표
- **카드 이동**: 같은 컬럼 내 순서 변경, 다른 컬럼으로 이동
- **컬럼 이동**: 컬럼 순서 변경
- **CRUD**: 카드/컬럼 추가, 수정, 삭제
- **WIP Limit**: 컬럼별 최대 카드 수 제한
- **우선순위**: low, medium, high, urgent 4단계
- **Controlled/Uncontrolled**: 두 가지 상태 관리 방식 지원
- **트랜잭션**: hover는 preview 전용이며 유효한 drop 한 번만 상태/콜백 반영
- **접근성 기반**: bounded 안내/상태 문자열과 키보드 취소 경계. 실제 브라우저
  live-region 발화와 물리 보조기기 동작은 별도 증거가 필요합니다.

## Installation

Kanban route는 선택적 peer를 명시적으로 설치한 Web consumer에서 사용합니다.

```bash
pnpm add @hua-labs/ui @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities
```

```tsx
import {
  KanbanBoard,
  KanbanColumn,
  KanbanCard,
} from "@hua-labs/ui/interactive/kanban";
```

## Basic Usage

### Controlled Mode (권장)

```tsx
import { useState } from "react";
import {
  KanbanBoard,
  type KanbanColumnType,
  type KanbanCardType,
} from "@hua-labs/ui/interactive/kanban";

function ProjectBoard() {
  const [columns, setColumns] = useState<KanbanColumnType[]>([
    { id: "todo", title: "할 일", color: "blue" },
    { id: "doing", title: "진행 중", color: "orange", limit: 3 },
    { id: "done", title: "완료", color: "green" },
  ]);

  const [cards, setCards] = useState<KanbanCardType[]>([
    { id: "1", columnId: "todo", title: "UI 디자인", priority: "high" },
    { id: "2", columnId: "doing", title: "API 개발", priority: "medium" },
    { id: "3", columnId: "done", title: "기획 완료", priority: "low" },
  ]);

  return (
    <KanbanBoard
      columns={columns}
      cards={cards}
      onColumnsChange={setColumns}
      onCardsChange={setCards}
      allowAddColumn
      allowAddCard
    />
  );
}
```

### Uncontrolled Mode

```tsx
import { KanbanBoard } from "@hua-labs/ui/interactive/kanban";

function SimpleBoard() {
  return (
    <KanbanBoard
      defaultColumns={[
        { id: "todo", title: "할 일" },
        { id: "done", title: "완료" },
      ]}
      defaultCards={[{ id: "1", columnId: "todo", title: "첫 번째 작업" }]}
      onCardMove={(event) => {
        console.log("카드 이동:", event);
      }}
    />
  );
}
```

## Props

### KanbanBoard

| Prop              | Type                                                 | Default      | Description              |
| ----------------- | ---------------------------------------------------- | ------------ | ------------------------ |
| `columns`         | `KanbanColumn[]`                                     | -            | 컬럼 목록 (controlled)   |
| `cards`           | `KanbanCard[]`                                       | -            | 카드 목록 (controlled)   |
| `defaultColumns`  | `KanbanColumn[]`                                     | -            | 기본 컬럼 (uncontrolled) |
| `defaultCards`    | `KanbanCard[]`                                       | -            | 기본 카드 (uncontrolled) |
| `onColumnsChange` | `(columns) => void`                                  | -            | 컬럼 변경 콜백           |
| `onCardsChange`   | `(cards) => void`                                    | -            | 카드 변경 콜백           |
| `onCardMove`      | `(event) => void`                                    | -            | 카드 이동 콜백           |
| `onColumnMove`    | `(event) => void`                                    | -            | 컬럼 이동 콜백           |
| `onCardClick`     | `(card) => void`                                     | -            | 카드 클릭 콜백           |
| `variant`         | `'default' \| 'gradient' \| 'outline' \| 'elevated'` | `'elevated'` | 스타일 variant           |
| `color`           | `Color`                                              | `'blue'`     | 기본 색상                |
| `allowAddColumn`  | `boolean`                                            | `false`      | 컬럼 추가 버튼 표시      |
| `allowAddCard`    | `boolean`                                            | `true`       | 카드 추가 버튼 표시      |
| `allowColumnDrag` | `boolean`                                            | `true`       | 컬럼 드래그 허용         |
| `allowCardDrag`   | `boolean`                                            | `true`       | 카드 드래그 허용         |
| `readOnly`        | `boolean`                                            | `false`      | 읽기 전용 모드           |

### KanbanColumn Type

```typescript
interface KanbanColumn {
  id: string; // 고유 ID
  title: string; // 컬럼 제목
  color?: Color; // 컬럼 색상 (blue, purple, green, orange, red, indigo, pink, gray)
  limit?: number; // WIP 제한 (최대 카드 수)
  collapsed?: boolean; // 접힘 상태
}
```

### KanbanCard Type

```typescript
interface KanbanCard {
  id: string; // 고유 ID
  columnId: string; // 소속 컬럼 ID
  title: string; // 카드 제목
  description?: string; // 설명
  priority?: "low" | "medium" | "high" | "urgent"; // 우선순위
  tags?: string[]; // 태그 목록
  assignee?: {
    // 담당자
    name: string;
    avatar?: string;
  };
  dueDate?: Date | string; // 마감일
  metadata?: Record<string, unknown>; // 추가 데이터
}
```

## Events

### onCardMove

카드가 드래그앤드롭으로 이동할 때 호출됩니다.

```typescript
interface KanbanCardMoveEvent {
  cardId: string;       // 이동한 카드 ID
  fromColumnId: string; // 출발 컬럼
  toColumnId: string;   // 도착 컬럼
  toIndex: number;      // 새 인덱스
}

<KanbanBoard
  onCardMove={(event) => {
    console.log(`${event.cardId}가 ${event.fromColumnId}에서 ${event.toColumnId}로 이동`);
  }}
/>
```

### onColumnMove

컬럼이 드래그앤드롭으로 이동할 때 호출됩니다.

```typescript
interface KanbanColumnMoveEvent {
  columnId: string; // 이동한 컬럼 ID
  toIndex: number; // 새 인덱스
}
```

## Styling

### Variants

```tsx
// 기본
<KanbanBoard variant="default" />

// 그라디언트
<KanbanBoard variant="gradient" color="purple" />

// 아웃라인
<KanbanBoard variant="outline" />

// 엘리베이티드 (기본값)
<KanbanBoard variant="elevated" />
```

### 컬럼별 색상

```tsx
const columns = [
  { id: "backlog", title: "백로그", color: "gray" },
  { id: "todo", title: "할 일", color: "blue" },
  { id: "doing", title: "진행 중", color: "orange" },
  { id: "review", title: "리뷰", color: "purple" },
  { id: "done", title: "완료", color: "green" },
];
```

### 우선순위 스타일

카드의 `priority`는 라벨 badge 색상에 적용됩니다. 자동 좌측 테두리가 아닙니다:

- `low`: 회색
- `medium`: 파란색
- `high`: 주황색
- `urgent`: 빨간색

## Keyboard Navigation

제목 편집은 컬럼 제목 버튼의 Enter/Space 또는 클릭으로 시작합니다.
편집 input은 이름을 가지며 Enter는 한 번 제안하고 Escape는 취소합니다.
두 경우 제목 버튼으로 포커스를 돌려주고, IME 조합 중 Enter/반복 키는
제출하지 않습니다. 카드/컬럼 추가 input도 같은 조합 경계를 사용합니다.
카드 삭제 버튼은 키보드 포커스에서 보이며, 지연된 삭제는 최신 readOnly와
동일 카드 ID를 확인합니다. unmount 시 예약을 취소하고 한 pending 요청만
유지합니다. controlled 부모가 삭제 제안을 반영하지 않으면 카드 표시가
복구되며 성공 receipt로 해석하지 않습니다.

| Key               | Action                    |
| ----------------- | ------------------------- |
| `Tab`             | 카드 간 포커스 이동       |
| `Enter` / `Space` | 드래그 시작/종료          |
| `Arrow Keys`      | 드래그 모드에서 카드 이동 |
| `Escape`          | 드래그 취소               |

키보드 드래그의 `Enter`/`Space`는 카드 클릭을 실행하지 않습니다. Escape,
drop target 부재, WIP 거부, controlled authority 변경은 외부 카드 변경 콜백
없이 현재 drag lifecycle을 지웁니다. 시작이 승인된 drag는 성공 여부와
관계없이 `onKanbanDragEnd(type, id)`를 정확히 한 번 호출하며, 중복 cancel/end
이벤트 또는 그 뒤의 unmount는 terminal callback을 다시 호출하지 않습니다.
Board가 drag 도중 실제 unmount되어도 최신 callback으로 end를 한 번 균형 있게
보내며, callback prop rerender나 active drag가 없는 StrictMode cleanup은 end로
취급하지 않습니다. 각 terminal 뒤의 독립적인 click-only activation은 억제하지
않습니다.

키보드 start 직후 native sensor의 지연된 listener 설치/측정이 끝나기 전에
연속 종료 키를 보내는 자동화에서는 start만 관측되고 end가 없던 증거가
있습니다. 렌더 완료 후 별도 입력한 재정렬/취소 증거와 구분하며, 이 짧은
구간의 원인이나 복구를 이번 입력 교정으로 완료했다고 주장하지 않습니다.

Drag authority에 포함되는 `metadata`는 bounded plain-data tree만 허용합니다.
원본 card의 own `metadata` descriptor를 spread/value read 전에 검사하므로
absent와 own enumerable data `undefined`는 동일하게 metadata를 snapshot에서
생략합니다. Inherited/accessor/non-enumerable/symbol-bearing card authority는
drag start 전에 fail-closed 되고 top-level accessor getter는 실행되지 않습니다.
Nested descriptor view의 cycle, sparse/extra-key array, accessor, hidden/symbol
member, unsupported defined/non-finite value 또는 resource budget 초과도
거부합니다. Object key insertion order만 다른 같은 plain metadata는 같은
authority로 정규화됩니다.

브라우저 JavaScript는 transparent Proxy를 trap 실행 없이 plain descriptor
view와 구별할 수 없습니다. Reflection은 bounded/test-visible하게 실행하며,
같은 traversal에서 detached plain-data snapshot과 canonical bytes를 만듭니다.
Stable transparent view는 detached snapshot만 commit할 수 있고 throwing/revoked
view는 fail-closed, time-varying view는 controlled drift로 cancel됩니다. 이는
deterministic transaction integrity 계약이지 same-realm hostile-code sandbox나
trap-free Proxy 판별 주장이 아닙니다.

유효한 card drop은 uncontrolled 내부 state와 `onCardsChange`에 서로 다른
detached card graph를 전달합니다. Consumer가 callback payload의 card, tags,
assignee, `Date`, nested metadata를 변경해도 board state에는 반영되지 않습니다.
`onCardMove`의 column/index scalar는 change callback 전에 고정되므로 같은
consumer mutation이 move event를 바꿀 수도 없습니다. Consumer callback이
throw하더라도 terminal drag ownership은 먼저 정리되어 다음 drag를 막지
않습니다.

유효한 column drop도 uncontrolled 내부 state와 `onColumnsChange`에 서로 다른
column array/record graph를 전달합니다. Callback payload의 title, color, WIP
limit, collapsed 값을 변경해도 board state나 원본 default input에는 반영되지
않으며, `onColumnMove`의 column/index scalar는 change callback 전에 고정됩니다.
Column callback이 throw해도 terminal ownership은 이미 정리되어 다음 drag를
수락할 수 있습니다.

## WIP Limits

Work In Progress 제한을 설정하면 해당 컬럼에 더 이상 카드를 추가할 수 없습니다.

```tsx
const columns = [
  { id: "doing", title: "진행 중", limit: 3 }, // 최대 3개
];
```

제한에 도달하면:

- 카드 추가 진입 숨김과 WIP 안내 표시
- 다른 컬럼에서 드롭 불가
- 헤더에 경고 표시

## Accessibility

- `role="region"`: 보드 전체
- `role="group"`: 각 컬럼
- `aria-label`: 기존 보드, 컬럼, 카드 이름 경계
- dnd-kit draggable instruction과 start/over/drop/block/cancel announcement는
  정제된 표시명만 사용하고 raw ID/metadata/error/object를 포함하지 않습니다.
- 표시명은 80 Unicode scalar, 전체 announcement는 별도 180 scalar budget을
  사용하며 C0/C1 control, lone surrogate, U+2028/U+2029를 제거합니다.
- 동일 target announcement는 연속 중복을 내보내지 않습니다.

실제 packed public entry의 SSR placeholder → hydrated Chromium에서 키보드
재정렬/취소, 추가/편집/삭제 입력과 readOnly 경계를 확인합니다.
이것은 touch long-press/scroll, live-region의 실제 발화, VoiceOver/NVDA 등
물리 보조기기 증거를 대신하지 않습니다. DnD 안내 문자열은 영문이고
기본 CRUD 표시 문구는 한글이며 별도 전역 locale API는 없습니다.

## State and current limits

`columns`를 주면 board 전체가 controlled입니다. `cards`와 두 change callback도
함께 넘기세요. `cards`만 주는 혼합 모드는 지원하지 않으며 내부 defaultCards를
사용합니다. 추가 callback은 제안 통지이며 원격 저장 receipt가 아닙니다.
추가 input은 제출 후 비워지므로 비동기 저장/실패 복구가 필요하면 외부 draft와
상태를 소유하세요. 이 컴포넌트가 서버 persistence/자동 retry를 제공하지 않습니다.

SSR은 placeholder이며 실제 DnD UI는 client mount 뒤 나타납니다. 선택적 peer
설치가 필요하고 브라우저 번들러와 Node SSR은 해당 peer의 실제 package entry를
소비해야 합니다. 좁은 화면은 가로 스크롤 board이지 자동 단일 컬럼 전환이 아닙니다.
카드·컬럼·추가 입력의 중립 표면과 텍스트는 가장 가까운 CSS semantic token
(`--color-card`, `--color-card-foreground`, `--color-muted`,
`--color-muted-foreground`, `--color-foreground`, `--color-border`)을 따릅니다.
기본 액션/드롭 표시는 `--color-primary`/`--color-primary-foreground`를 사용합니다.
추천 테마 또는 같은 공개 토큰을 공급하면 light/dark 전환이 CSS로 반영되며,
토큰이 없는 소비자는 기존 light fallback을 유지합니다. 별도 JS theme 감지는 없습니다.
직접 전달한 `dot`/`style`의 기존 우선순위는 유지합니다. 명시적 컬럼 hue,
urgent/high/medium 우선순위·WIP·삭제/기한 경고 팔레트는 고정된 의미 색상입니다.
이를 모든 badge의 자동 dark 변환이나 임의 테마의 대비 인증으로 확대하지 마세요.
빠른 키 입력은 센서의 문서 리스너 등록과 현재 위치 측정 뒤 입력 순서대로 처리합니다.

## 관련 컴포넌트

- `StatCard` - 통계 카드
- `MetricCard` - 메트릭 카드
- `ActivityFeed` - 활동 피드
- `TransactionsTable` - 트랜잭션 테이블
