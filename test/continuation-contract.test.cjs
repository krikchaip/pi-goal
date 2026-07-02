const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");

const indexSource = readFileSync(join(__dirname, "../.pi/extensions/pi-goal/index.ts"), "utf8");

test("persisting a non-active goal cancels any queued continuation", () => {
	assert.match(
		indexSource,
		/if \(next\?\.status !== "active"\) \{\s*continuationQueued = false;\s*\}/,
	);
});

test("commands and active-goal tools refresh from persisted branch state", () => {
	assert.match(indexSource, /function refreshRuntimeStateFromSession\(pi: ExtensionAPI, ctx: ExtensionContext\)/);
	assert.match(indexSource, /async execute\(_toolCallId, _params, _signal, _onUpdate, ctx\) \{\s*refreshRuntimeStateFromSession\(pi, ctx\);\s*return \{ content: \[\{ type: "text", text: JSON\.stringify\(\{ goal \}, null, 2\) \}\], details: \{ goal \} \};\s*\}/);
	assert.match(indexSource, /async execute\(_toolCallId, params, _signal, _onUpdate, ctx\) \{\s*if \(params\.status !== "complete"\) \{/);
	assert.match(indexSource, /refreshRuntimeStateFromSession\(pi, ctx\);\s*if \(!goal\) \{/);
	assert.match(indexSource, /handler: async \(args, ctx\) => \{\s*refreshRuntimeStateFromSession\(pi, ctx\);\s*const trimmed = args\.trim\(\);/);
});
