# @hua-labs/dot

Resolve utility strings to Web, React Native, or Flutter style data.

[![npm version](https://img.shields.io/npm/v/@hua-labs/dot.svg)](https://www.npmjs.com/package/@hua-labs/dot)
[![npm monthly downloads](https://img.shields.io/npm/dm/@hua-labs/dot.svg)](https://www.npmjs.com/package/@hua-labs/dot)
[![license](https://img.shields.io/npm/l/@hua-labs/dot.svg)](https://github.com/HUA-Labs/hua-packages/blob/main/LICENSE)

Use `dot()` for resolved styles, `dotMap()` for base and state styles, and
`dotExplain()` for output and target capability notes.

On Web, use `@hua-labs/dot/class` for browser-driven breakpoints and hover.
Apply the class returned by `dotClass("p-4 md:p-8 hover:bg-blue-500")` and
ensure its generated CSS is loaded in the page. The Flutter entry returns
recipe data for a consumer to render.

## Installation

Requires Node.js `^24.22.3 || ^26.13.1`.

```bash
npm install --engine-strict --save-exact @hua-labs/dot@0.4.0
```

## Quick Start

**Web · CSS style object**

```js
import { dot } from "@hua-labs/dot";
console.log(dot("p-4").padding); // "16px"
```

**React Native · numeric style**

```js
import { dot } from "@hua-labs/dot/native";
console.log(dot("p-4").padding); // 16
```

**Flutter · JavaScript recipe data for a Flutter consumer**

```js
import { dot } from "@hua-labs/dot/flutter";
console.log(dot("p-4").padding.top); // 16
```

[Detailed Guide](./DETAILED_GUIDE.md) · [AI Guide](./AI_GUIDE.md)
