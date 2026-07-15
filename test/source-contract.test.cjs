const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");

const indexSource = readFileSync(join(__dirname, "../.pi/extensions/pi-goal/index.ts"), "utf8");
const readme = readFileSync(join(__dirname, "../README.md"), "utf8");

test("create_goal tool carries strong goal-writing contract", () => {
	assert.match(indexSource, /A goal must be a durable, evidence-checkable work contract/);
	for (const phrase of [
		"outcome, verification surface, constraints, boundaries, iteration policy, and blocked stop condition",
		"Do not infer goals from ordinary coding tasks or one-off prompts",
		"Use this objective shape when possible",
		"verified by <specific evidence>, while preserving <constraints>",
		"Prefer a self-contained objective that survives continuation turns and context compaction",
		"ask a clarifying question if missing success criteria or boundaries materially affect the contract",
	]) {
		assert.match(indexSource, new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
	}
});

test("create_goal uses upsert semantics for explicitly requested goals", () => {
	assert.match(indexSource, /sets or replaces the current thread goal/);
	assert.match(indexSource, /When called, create_goal replaces any existing goal with the new objective/);
	assert.doesNotMatch(indexSource, /replaceExisting/);
	assert.doesNotMatch(indexSource, /This thread already has a goal/);
});

test("update_goal remains completion-only in schema and guidance", () => {
	assert.match(indexSource, /name: "update_goal"/);
	assert.match(indexSource, /enum: \["complete"\]/);
	assert.match(indexSource, /Do not use update_goal to pause, resume, abandon, or budget-limit a goal/);
});

test("pause_goal pauses only active goals and is hidden outside active goal mode", () => {
	assert.match(indexSource, /const ACTIVE_GOAL_TOOL_NAMES = \["get_goal", "update_goal", "pause_goal"\]/);
	assert.match(indexSource, /name: "pause_goal"/);
	assert.match(indexSource, /required: \["reason"\]/);
	assert.match(indexSource, /if \(!goal \|\| goal\.status !== "active"\)/);
	assert.match(indexSource, /const next = pauseGoal\(pi, ctx, goal, reason\);/);
	assert.match(indexSource, /function pauseGoal\([\s\S]*?status: "paused"[\s\S]*?persist\(pi, ctx, next\);[\s\S]*?emitGoalEvent\(pi, reason \? "paused_by_agent" : "paused", next\);/);
});

test("session recovery pauses every restored active goal and requires explicit resume", () => {
	assert.match(indexSource, /const recovered = pauseActiveGoalForRecovery\(goal\);/);
	assert.match(indexSource, /if \(recovered !== goal\) \{[\s\S]*?persist\(pi, ctx, goal\);[\s\S]*?Use \/goal resume to continue/);
	assert.doesNotMatch(indexSource, /Goal restored:/);
	assert.doesNotMatch(indexSource, /event\.reason === "reload"/);
});

test("every paused turn receives an execution fence without disabling unrelated tools", () => {
	assert.match(indexSource, /pi\.on\("before_agent_start", \(event, ctx\) => \{/);
	assert.match(indexSource, /refreshRuntimeStateFromSession\(pi, ctx\);[\s\S]*?goal\.status !== "paused"[\s\S]*?pausedGoalReminder\(goal\)/);
	for (const phrase of [
		"Only the user's explicit /goal resume command may reactivate it",
		"an ordinary message asking to continue, providing requested input, or granting permission does not count",
		"Built-in tools remain available for unrelated one-shot work requested in the current prompt",
		"Do not use them to advance the paused objective",
	]) {
		assert.match(indexSource, new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
	}
});

test("resume delivers one resumed continuation with the original goal and prior pause reason", () => {
	assert.match(indexSource, /function resumePrompt\(state: GoalState\)/);
	assert.match(indexSource, /Previous pause reason:/);
	assert.match(indexSource, /The user ran \/goal resume\. Reassess any prior blocker/);
	assert.match(indexSource, /emitGoalEvent\(pi, "resumed", next, ctx\.isIdle\(\) \? \{ triggerTurn: true, deliverAs: "followUp" \} : undefined\);/);
	assert.doesNotMatch(indexSource, /if \(status === "active" && ctx\.isIdle\(\) queueContinuation\(pi, next\);/);
});

test("README documents recovery, model-set goal, and completion accounting contracts", () => {
	assert.match(readme, /Any restored active goal is paused before another agent turn can continue it/);
	assert.match(readme, /Every paused turn reminds the model not to advance the goal unless the user explicitly runs `\/goal resume`/);
	assert.match(readme, /`create_goal` tool: model can set or replace the current goal only when explicitly requested/);
	assert.match(readme, /The final turn is still accounted even when the model completes the goal mid-turn/);
});
