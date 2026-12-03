# @hua-labs/dot-aot

Extract statically verified Dot styles in Vite or Babel builds.

## Installation

```bash
npm install --engine-strict --save-exact @hua-labs/dot@0.4.0
npm install --engine-strict --save-dev --save-exact @hua-labs/dot-aot@0.3.0
```

## Quick Start

```js
import { transformSource } from "@hua-labs/dot-aot";

const result = transformSource('import { dot } from "@hua-labs/dot"; export const style = dot("p-4");');
console.log(result.extractions); // 1
```

[Detailed Guide](./DETAILED_GUIDE.md) · [AI Guide](https://github.com/HUA-Labs/hua-packages/blob/main/ai-docs/dot-aot.ai.yaml)
