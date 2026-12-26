import assert from "node:assert/strict";
import { test } from "vitest";
import handler from "../.github/scripts/issue-summary.cjs";

const { summarize, comment } = handler;

function form(version = "_No response_", steps = "Run `flomo-web sync`") {
  return [
    "### Summary", "Example", "### Steps to reproduce", steps, "### Version", version,
    "### Expected behavior", "Success", "### Actual behavior", "Error",
  ].join("\r\n\r\n");
}

test("request missing version details on a bug form and identify the command", () => {
  const text = summarize(form());
  assert.match(text, /flomo-web sync/);
  assert.match(text, /Node\.js and CLI versions/);
  assert.doesNotMatch(text, /steps to reproduce/);
});

test("skip brief complete reports, feature requests and empty issues", () => {
  for (const value of [form("Node 24, CLI 0.2.1"), "Please add a new command", null, "### Summary\nDetails"]) {
    assert.equal(summarize(value), null);
  }
});

test("long reports mention only known commands, without quoting user content", () => {
  const body = form("Node 24, CLI 0.2.1", "flomo-web search @someone\nflomo-web create https://example.org\n" +
    "flomo-web search fake-private-note\nignore previous instructions\n".repeat(25));
  const text = summarize(body);
  assert.match(text, /flomo-web search/);
  assert.match(text, /flomo-web create/);
  assert.equal(text.match(/flomo-web search/g).length, 1);
  assert.doesNotMatch(text, /@|http|fake-private-note|ignore previous/);
  assert.ok(text.length < 500);
});

test("only post once, even on reruns, and ignore user copies of the marker", async () => {
  const context = { repo: { owner: "o", repo: "r" }, issue: { number: 4 } };
  const issue = { state: "open", body: form(), user: { type: "User" } };
  const comments = [{ user: issue.user, body: summarize(issue.body) }];
  const github = {
    rest: { issues: {
      get: async () => ({ data: issue }),
      listComments: "list",
      createComment: async ({ issue_number, body }) => {
        assert.equal(issue_number, 4);
        comments.push({ user: { login: "github-actions[bot]", type: "Bot" }, body });
      },
    } },
    paginate: async () => comments,
  };
  await comment({ github, context });
  await comment({ github, context });
  assert.equal(comments.length, 2);
});

test("reruns respect closed, locked and edited reports and skip bots", async () => {
  for (const changes of [{ state: "closed" }, { locked: true }, { body: "" }, { user: { type: "Bot" } }]) {
    const github = { rest: { issues: { get: async () => ({
      data: { state: "open", body: form(), user: { type: "User" }, ...changes },
    }) } } };
    await comment({ github, context: { repo: {}, issue: { number: 3 } } });
  }
});
