import { spawnSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
const [root, output] = process.argv.slice(2);
if (!root || !output)
  throw new Error(
    "usage: packed-native-variants.mjs <installed-root> <new-result.json>",
  );
const results = [];
for (const mode of ["web", "native", "condition"]) {
  const entry = mode === "native" ? "@hua-labs/dot/native" : "@hua-labs/dot";
  const script = `
    import {dot,dotVariants,createDotConfig} from '${entry}';
    const styles=dotVariants({base:'p-4 translate-x-2 cursor-pointer',
      variants:{active:{true:'m-2',false:'m-1'}},defaultVariants:{active:true},
      compoundVariants:[{conditions:{active:true},dot:'rounded-lg'}]});
    console.log(JSON.stringify({direct:dot('p-4 translate-x-2'),defaults:styles(),off:styles({active:false})}));
  `;
  const child = spawnSync(
    process.execPath,
    [
      ...(mode === "condition" ? ["--conditions=react-native"] : []),
      "--input-type=module",
      "-e",
      script,
    ],
    { cwd: root, encoding: "utf8", timeout: 10000 },
  );
  results.push({
    mode,
    entry,
    status: child.status,
    stderr: child.stderr,
    value: child.status === 0 ? JSON.parse(child.stdout) : null,
  });
}
const passed = results.every((row) => {
  if (row.status !== 0) return false;
  const native = row.mode !== "web";
  return (
    row.value.defaults.padding === (native ? 16 : "16px") &&
    row.value.off.margin === (native ? 4 : "4px") &&
    row.value.defaults.borderRadius === (native ? 8 : "8px") &&
    (native
      ? Array.isArray(row.value.defaults.transform) &&
        !("cursor" in row.value.defaults)
      : typeof row.value.defaults.transform === "string")
  );
});
await writeFile(
  output,
  JSON.stringify(
    {
      passed,
      results,
      scope:
        "Actual installed public entries and Node react-native export condition; not Metro or RN device rendering",
    },
    null,
    2,
  ) + "\n",
  { flag: "wx" },
);
console.log(JSON.stringify({ passed, results }));
if (!passed) process.exitCode = 1;
