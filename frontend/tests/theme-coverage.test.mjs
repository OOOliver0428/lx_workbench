import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

function extractBlock(css, startMarker) {
  const start = css.indexOf(startMarker);
  assert.notEqual(start, -1, `missing block start: ${startMarker}`);
  let depth = 0;
  for (let i = start; i < css.length; i += 1) {
    if (css[i] === "{") depth += 1;
    if (css[i] === "}") {
      depth -= 1;
      if (depth === 0) return { body: css.slice(start, i + 1), end: i + 1 };
    }
  }
  throw new Error(`unclosed block: ${startMarker}`);
}

function declaredVariables(block) {
  return new Set(
    [...block.matchAll(/(--[a-z0-9-]+)\s*:/gi)].map((match) =>
      match[1].toLowerCase(),
    ),
  );
}

// Lines outside the variable-definition blocks that are allowed to keep a
// hex literal. Must stay empty: new literals need a variable instead.
const HEX_LITERAL_WHITELIST = [];

test("every :root theme variable has a dark-theme override", async () => {
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  const root = extractBlock(css, ":root {");
  const dark = extractBlock(css, '[data-theme="dark"] {');
  const rootVars = declaredVariables(root.body);
  const darkVars = declaredVariables(dark.body);

  assert.ok(rootVars.size > 0, ":root should declare theme variables");
  const missing = [...rootVars].filter((name) => !darkVars.has(name));
  assert.deepEqual(
    missing,
    [],
    `variables missing in [data-theme="dark"]: ${missing.join(", ")}`,
  );
});

test("no hex color literals outside the variable-definition blocks", async () => {
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  const root = extractBlock(css, ":root {");
  const dark = extractBlock(css, '[data-theme="dark"] {');
  const withoutBlocks = css.replace(root.body, "").replace(dark.body, "");

  const offenders = [];
  withoutBlocks.split("\n").forEach((line, index) => {
    const matches = line.match(/#[0-9a-fA-F]{3,8}\b/g);
    if (matches) {
      offenders.push(`${index + 1}: ${line.trim()}`);
    }
  });
  const unexpected = offenders.filter(
    (line) => !HEX_LITERAL_WHITELIST.some((allowed) => line.includes(allowed)),
  );
  assert.deepEqual(unexpected, [], `hex literals outside :root/dark blocks:\n${unexpected.join("\n")}`);
  assert.equal(
    HEX_LITERAL_WHITELIST.length,
    0,
    "the hex-literal whitelist must stay empty",
  );
});

test("system mode is resolved in JS, not by a CSS media-query fork", async () => {
  const [css, layout, profileSettings, workspaceApp] = await Promise.all([
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(
      new URL("../app/components/profile-settings-view.tsx", import.meta.url),
      "utf8",
    ),
    readFile(new URL("../app/workspace-app.tsx", import.meta.url), "utf8"),
  ]);

  assert.doesNotMatch(css, /\[data-theme="system"\]/);
  assert.match(layout, /matchMedia\('\(prefers-color-scheme: dark\)'\)/);
  assert.match(layout, /dataset\.theme=d\?'dark':'light'/);
  assert.match(profileSettings, /root\.dataset\.theme = resolved/);
  // The live system-theme listener is registered exactly once, at the
  // always-mounted app root, so every view follows OS theme changes.
  assert.match(workspaceApp, /addEventListener\("change", followSystemTheme\)/);
  assert.match(workspaceApp, /removeEventListener\("change", followSystemTheme\)/);
  assert.doesNotMatch(profileSettings, /addEventListener\("change"/);
});

function luminance(hex) {
  const [r, g, b] = hex.match(/[\da-f]{2}/gi).map((pair) => {
    const channel = Number.parseInt(pair, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test("the profile keeps its own background and light text stays readable on accent fills", async () => {
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  const workspace = await readFile(new URL("../app/workspace.css", import.meta.url), "utf8");
  assert.match(extractBlock(css, ".profile-identity-card {").body, /background:\s*var\(--identity-gradient\)/);
  assert.doesNotMatch(workspace, /\.profile-identity-card[^{}]*\{[^{}]*background(?:-color)?:/);

  for (const theme of [":root {", '[data-theme="dark"] {']) {
    const { body } = extractBlock(css, theme);
    const colors = (name) => {
      const value = body.match(new RegExp("--" + name + ":\\s*([^;]+);"))?.[1];
      const stops = value?.match(/#[\da-f]{6}\b/gi);
      assert.ok(stops?.length, theme + " missing colors for " + name);
      return stops;
    };
    const fills = [
      "identity-gradient", "accent-gradient", "accent-gradient-hover", "ai-gradient",
      "action", "success-fill", "danger-fill", "tooltip-bg",
      ...Array.from({ length: 7 }, (_, i) => "group-" + (i + 1)),
    ];
    for (const fill of fills) {
      const labels = fill === "identity-gradient" ? ["on-accent", "on-accent-soft"] : ["on-accent"];
      for (const label of labels) {
        for (const stop of colors(fill)) {
          const ratio = (luminance(colors(label)[0]) + 0.05) / (luminance(stop) + 0.05);
          assert.ok(ratio >= 4.5, [theme, label, "on", fill, stop, ratio.toFixed(2)].join(" "));
        }
      }
    }
  }
});
