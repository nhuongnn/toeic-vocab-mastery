/** Past forms that come up when developers talk about work, with their base form. */
const IRREGULAR_PAST: Record<string, string> = {
  broke: 'break', came: 'come', did: 'do', found: 'find', gave: 'give', got: 'get', knew: 'know', made: 'make',
  ran: 'run', saw: 'see', sent: 'send', took: 'take', went: 'go', wrote: 'write', built: 'build', thought: 'think',
  spent: 'spend', lost: 'lose', kept: 'keep', left: 'leave', told: 'tell', said: 'say', forgot: 'forget', began: 'begin',
  chose: 'choose', caught: 'catch', brought: 'bring', felt: 'feel', met: 'meet', threw: 'throw', rewrote: 'rewrite',
};

const REGULAR_PAST: Record<string, string> = {
  worked: 'work', fixed: 'fix', tested: 'test', deployed: 'deploy', merged: 'merge', failed: 'fail',
  finished: 'finish', changed: 'change', checked: 'check', happened: 'happen', crashed: 'crash',
  tried: 'try', noticed: 'notice', realized: 'realize', updated: 'update', pushed: 'push', started: 'start',
  reviewed: 'review', called: 'call', passed: 'pass', used: 'use', wanted: 'want', needed: 'need',
};

export const PAST_TO_BASE: Record<string, string> = { ...IRREGULAR_PAST, ...REGULAR_PAST };
