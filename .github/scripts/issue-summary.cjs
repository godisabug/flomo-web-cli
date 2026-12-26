const marker = "<!-- flomo-cli-report-v1 -->";
const commands = ["list", "search", "sync", "get", "create", "random", "config"];
const fields = new Map([
  ["Summary", "a brief summary"],
  ["Steps to reproduce", "steps to reproduce"],
  ["Version", "Node.js and CLI versions"],
  ["Expected behavior", "expected behavior"],
  ["Actual behavior", "actual behavior"],
]);

// Only a closed vocabulary can reach GitHub. Never quote an issue, a flag or an argument.
function summarize(body) {
  if (!body) return null;
  const sections = new Map();
  for (const section of body.replaceAll("\r\n", "\n").split(/^### +/m).slice(1)) {
    const [heading, ...lines] = section.split("\n");
    if (fields.has(heading.trim())) sections.set(heading.trim(), lines.join("\n").trim());
  }
  if (!sections.has("Summary") || !sections.has("Steps to reproduce")) return null;

  const missing = [];
  for (const [heading, label] of fields) {
    const value = sections.get(heading);
    if (!value || value === "_No response_") missing.push(label);
  }
  const mentioned = commands.filter(command => new RegExp("\\bflomo-web[ \t]+" + command + "\\b", "i").test(body));
  if (!missing.length && (body.length < 800 || !mentioned.length)) return null;

  const lines = [marker, "**Bug report overview**"];
  if (mentioned.length) lines.push("Commands mentioned in this report include " +
    mentioned.map(command => "`flomo-web " + command + "`").join(", ") + ".");
  if (missing.length) {
    lines.push("Please add " + missing.join(", ") + ". Omit credentials, memo content and raw responses.");
  }
  return lines.join("\n\n");
}

async function comment({ github, context }) {
  const params = { ...context.repo, issue_number: context.issue.number };
  const { data: issue } = await github.rest.issues.get(params);
  if (issue.state !== "open" || issue.locked || issue.user?.type === "Bot") return;
  const body = summarize(issue.body);
  if (!body) return;
  const comments = await github.paginate(github.rest.issues.listComments, { ...params, per_page: 100 });
  if (comments.some(c => c.user?.type === "Bot" && c.user.login === "github-actions[bot]" &&
    c.body?.startsWith(marker))) return;
  await github.rest.issues.createComment({ ...params, body });
}

module.exports = { summarize, comment };
