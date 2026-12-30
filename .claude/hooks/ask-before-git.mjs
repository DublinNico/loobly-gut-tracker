// Runs before every shell command Claude Code tries (a "PreToolUse" hook).
// Read-only git and gh commands pass. Anything else makes Claude Code stop and
// ask, so nothing is committed, pushed or pulled without approval.
// Registered in .claude/settings.json.

const READ_ONLY_GIT = new Set([
  'status', 'diff', 'log', 'show', 'blame', 'grep', 'shortlog', 'describe',
  'ls-files', 'ls-tree', 'rev-parse', 'rev-list', 'cat-file', 'merge-base',
  'check-ignore', 'help', 'version',
]);

// These can read or write, so they pass only in their read-only forms.
const READ_ONLY_FORMS = {
  branch: /^(-a|-r|-v|-vv|--all|--remotes|--list|--show-current|\s)*$/,
  tag: /^(-l|--list|\s)*$/,
  remote: /^(-v|--verbose|get-url\s.*)?$/,
  stash: /^(list|show)\b/,
  config: /^(--get|--list|-l|get|list)\b/,
};

const READ_ONLY_GH = /^(\S+\s+(view|list|status|diff|checks|watch)\b|status\b|search\b|help\b|--version|--help)/;

// Git options that come before the subcommand and take a separate value.
const TAKES_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace']);

function gitIsReadOnly(words) {
  let i = 0;
  while (i < words.length && words[i].startsWith('-')) {
    if (words[i] === '--version' || words[i] === '--help') return true;
    i += TAKES_VALUE.has(words[i]) ? 2 : 1;
  }
  const subcommand = words[i];
  if (!subcommand) return true;
  if (READ_ONLY_GIT.has(subcommand)) return true;
  const form = READ_ONLY_FORMS[subcommand];
  return form ? form.test(words.slice(i + 1).join(' ')) : false;
}

// Returns the first git/gh command that needs approval, or null.
function findRisky(command) {
  const text = command
    .replace(/[\\`]\r?\n/g, ' ') // join continued lines
    .replace(/\d?>&\d/g, ' ') // drop 2>&1
    .replace(/[\d&]?>\s*(\/dev\/null|\$null)/g, ' ');

  const calls = /(?:^|[\s;&|(){}"'`\\/])(git|gh)(?:\.exe)?["']?(?=\s|$)([^;&|\r\n)]*)/gi;
  // Step on by one character each time, so a git call inside another is seen too.
  for (let m; (m = calls.exec(text)); calls.lastIndex = m.index + 1) {
    const tool = m[1].toLowerCase();
    const words = (m[2].match(/"[^"]*"|'[^']*'|[^\s"']+/g) ?? []).map((w) =>
      w.replace(/^["']|["']$/g, ''),
    );
    const safe =
      tool === 'git' ? gitIsReadOnly(words) : words.length === 0 || READ_ONLY_GH.test(words.join(' '));
    if (!safe) return `${tool} ${words.join(' ')}`.slice(0, 120);
  }
  return null;
}

function ask(reason) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'ask',
        permissionDecisionReason: reason,
      },
    }),
  );
}

let input = '';
for await (const chunk of process.stdin) input += chunk;

try {
  const risky = findRisky(JSON.parse(input).tool_input?.command ?? '');
  if (risky) ask(`Loobly rule: this can change the repo or contact GitHub. Approve? (${risky})`);
} catch {
  ask('The git hook could not read this command, so please check it yourself.');
}
