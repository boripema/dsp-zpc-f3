// DSP F3 plan: keeps GitHub issues and the Google Sheet "Plan" in step, every minute.
// Task, Milestone, Owner, Status and "Done when" sync both ways. The deadline belongs to the milestone.
// Install: paste this file into the Sheet via Extensions > Apps Script, save, reload the Sheet,
// then use the Plan menu: "Set GitHub key", then "Set up". After an update, run "Set up" again.
// Prior art: none usable: searched web (DataFire gist and sammarks/cloudformation-github-sheets-sync are
// one-way; tomoyanakano/spreadsheet-github-integration has no licence; Unito and Stacksync are paid).

const REPO = 'boripema/dsp-zpc-f3';
const TEAM_DOC = '1A_wRr5asLOLbs73d4f75iRVLcvv2vK_qJomUXLSPru4';
const PEOPLE = { boripema: 'Bor', jaspervalk: 'Jasper', Hanna14149389: 'Hanna', 'xiealexys-u': 'Alexis', mincih: 'Maggie' };
const STATUSES = ['To do', 'Doing', 'Done'];
const FIELDS = ['title', 'milestone', 'owner', 'status', 'doneWhen'];
const LABEL = { title: 'Task', milestone: 'Milestone', owner: 'Owner', status: 'Status', doneWhen: 'Done when' };
const HEAD = ['#', 'Task', 'Milestone', 'Deadline', 'Owner', 'Status', 'Done when', 'Link', 'Check',
  'synced owner', 'synced status', 'edited at', 'synced task', 'synced milestone', 'synced done when'];
const C = { num: 1, task: 2, ms: 3, due: 4, owner: 5, status: 6, done: 7, link: 8, check: 9,
  sOwner: 10, sStatus: 11, edited: 12, sTask: 13, sMs: 14, sDone: 15 };
const FIRST = 3; // row 1: sync line, row 2: headers
const NEW_HEAD = ['Task', 'Milestone', 'Owner', 'Done when', 'Check'];
const DONE_LINE = /^Done when:[ \t]*(.*)$/mi;

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Plan')
    .addItem('Set GitHub key', 'setKey')
    .addItem('Set up', 'setUp')
    .addItem('Sync now', 'sync')
    .addToUi();
}

// Simple trigger: marks a row when a person edits it, so a clash can be resolved.
function onEdit(e) {
  const sh = e.range.getSheet();
  if (sh.getName() !== 'Plan' || e.range.getRow() < FIRST) return;
  if (e.range.getColumn() > C.done || e.range.getLastColumn() < C.task) return;
  sh.getRange(e.range.getRow(), C.edited, e.range.getNumRows(), 1).setValue(Date.now());
}

function setKey() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('GitHub key', 'Paste a fine-grained GitHub token with Issues read and write on ' + REPO, ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  PropertiesService.getScriptProperties().setProperty('GITHUB_TOKEN', r.getResponseText().trim());
  ui.alert('Saved. Now use Plan > Set up.');
}

function setUp() {
  const ss = SpreadsheetApp.getActive();
  const plan = ss.getSheetByName('Plan') || ss.insertSheet('Plan');
  const ms = Object.keys(milestones());
  plan.getRange(2, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold');
  plan.getRange('A1:C1').setValues([['Last synced', '', '=IF(NOW()-B1>10/1440,"SYNC STOPPED: tell Bor","OK")']]);
  plan.getRange('B1').setNumberFormat('ddd d mmm hh:mm');
  plan.setFrozenRows(2);
  plan.hideColumns(C.sOwner, HEAD.length - C.sOwner + 1);
  // shortcut: milestone dropdowns are set here only; run Set up again after adding a milestone.
  dropdown(plan.getRange(FIRST, C.ms, 500, 1), ms, false);
  dropdown(plan.getRange(FIRST, C.owner, 500, 1), Object.values(PEOPLE), true);
  dropdown(plan.getRange(FIRST, C.status, 500, 1), STATUSES, false);
  ss.setRecalculationInterval(SpreadsheetApp.RecalculationInterval.MINUTE);

  const add = ss.getSheetByName('New task') || ss.insertSheet('New task');
  add.getRange(1, 1, 1, NEW_HEAD.length).setValues([NEW_HEAD]).setFontWeight('bold');
  add.setFrozenRows(1);
  dropdown(add.getRange(2, 2, 200, 1), ms, false);
  dropdown(add.getRange(2, 3, 200, 1), Object.values(PEOPLE), false);

  // Task, Milestone, Owner, Status, Done when and the hidden edit mark stay open; the script runs as the owner.
  plan.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(p => p.remove());
  const p = plan.protect().setDescription('Deadline comes from the milestone; add tasks in "New task"');
  p.setUnprotectedRanges([plan.getRange('B3:C'), plan.getRange('E3:G'), plan.getRange('L3:L')]);
  p.addEditor(Session.getEffectiveUser());
  p.removeEditors(p.getEditors());
  if (p.canDomainEdit()) p.setDomainEdit(false);

  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sync').timeBased().everyMinutes(1).create();

  const folders = DriveApp.getFoldersByName('DSP F3');
  const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder('DSP F3');
  DriveApp.getFileById(ss.getId()).moveTo(folder);
  if (!hasShortcut(folder)) {
    try {
      DriveApp.createShortcut(TEAM_DOC).moveTo(folder);
    } catch (err) {
      SpreadsheetApp.getUi().alert('Could not add the team Doc to the folder: ' + err.message);
    }
  }
  sync();
}

function hasShortcut(folder) {
  const files = folder.getFiles();
  while (files.hasNext()) {
    if (files.next().getTargetId() === TEAM_DOC) return true;
  }
  return false;
}

function dropdown(range, values, allowOther) {
  range.setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(values, true).setAllowInvalid(allowOther).build());
}

function sync() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  const plan = SpreadsheetApp.getActive().getSheetByName('Plan');
  try {
    const ms = milestones();
    addNewTasks(ms);
    const rows = readRows(plan);
    const byNum = {};
    rows.forEach(r => { byNum[r[C.num - 1]] = r; });
    const out = fetchIssues().map(is => rowFor(is, byNum[is.number], ms));
    out.sort((a, b) => (a[C.due - 1] || '9').localeCompare(b[C.due - 1] || '9') || a[0] - b[0]);
    if (plan.getLastRow() >= FIRST) plan.getRange(FIRST, 1, plan.getLastRow() - FIRST + 1, HEAD.length).clearContent();
    if (out.length) plan.getRange(FIRST, 1, out.length, HEAD.length).setValues(out);
    plan.getRange('B1').setValue(new Date());
    plan.getRange('D1').setValue('');
  } catch (err) {
    plan.getRange('D1').setValue('Sync failed: ' + err.message);
    throw err; // Google emails the owner about failed runs
  } finally {
    lock.releaseLock();
  }
}

// shortcut: a person's edit made during the few seconds a sync runs can be overwritten; fine for a 5-person team.
function rowFor(is, r, ms) {
  const g = githubValues(is);
  const d = r ? decide(rowValues(r, C.task, C.ms, C.owner, C.status, C.done), g,
    rowValues(r, C.sTask, C.sMs, C.sOwner, C.sStatus, C.sDone),
    String(r[C.check - 1]).startsWith('Clash') && r[C.edited - 1] !== '') : { action: 'none', value: g, synced: g };
  let check = d.check || '';
  if (d.action === 'push') {
    try {
      push(is, d.value, ms);
    } catch (err) {
      d.value = g;
      d.synced = g;
      check = 'Could not update GitHub: ' + err.message.slice(0, 80);
    }
  }
  const v = d.value;
  const s = d.synced;
  const due = ms[v.milestone] ? ms[v.milestone].due : '';
  if (!v.owner) check = (check + ' No owner.').trim();
  if (!due) check = (check + ' No deadline.').trim();
  if (!v.doneWhen) check = (check + ' No "Done when".').trim();
  return [is.number, v.title, v.milestone, due, v.owner, v.status, v.doneWhen, is.html_url, check,
    s.owner, s.status, '', s.title, s.milestone, s.doneWhen];
}

function rowValues(r, title, milestone, owner, status, doneWhen) {
  const cell = col => String(r[col - 1]).trim();
  return { title: cell(title), milestone: cell(milestone), owner: cell(owner), status: cell(status), doneWhen: cell(doneWhen) };
}

function githubValues(is) {
  return { title: is.title.trim(), milestone: is.milestone ? is.milestone.title : '', owner: ownerOf(is),
    status: statusOf(is), doneWhen: (((is.body || '').match(DONE_LINE) || [])[1] || '').trim() };
}

// Pure decision, tested in plan-sync.test.js. s = Sheet, g = GitHub, last = values at the previous sync.
// Per field: whichever side changed wins. Both sides changed the same field differently: a clash,
// which stays until a person edits the row in the Sheet.
function decide(s, g, last, clashResolved) {
  const value = {};
  const clashes = [];
  FIELDS.forEach(f => {
    const sheetChanged = s[f] !== last[f];
    if (sheetChanged && g[f] !== last[f] && s[f] !== g[f] && !clashResolved) clashes.push(f);
    value[f] = sheetChanged ? s[f] : g[f];
  });
  if (clashes.length) {
    return { action: 'none', value: s, synced: last,
      check: 'Clash: GitHub says ' + clashes.map(f => LABEL[f] + ' = ' + (g[f] || 'empty')).join('; ') +
        '. Choose here again.' };
  }
  const push = FIELDS.some(f => value[f] !== g[f]);
  return { action: push ? 'push' : 'none', value: value, synced: value };
}

function ownerOf(is) {
  return is.assignees.map(a => PEOPLE[a.login] || a.login).join(', ');
}

function statusOf(is) {
  if (is.state === 'closed') return 'Done';
  return is.labels.some(l => l.name === 'doing') ? 'Doing' : 'To do';
}

function push(is, v, ms) {
  if (v.milestone && !ms[v.milestone]) throw new Error('unknown milestone "' + v.milestone + '"');
  const names = v.owner ? v.owner.split(/,\s*/) : [];
  const logins = names.map(n => Object.keys(PEOPLE).find(k => PEOPLE[k] === n) || n);
  const labels = is.labels.map(l => l.name).filter(n => n !== 'doing');
  if (v.status === 'Doing') labels.push('doing');
  const body = is.body || '';
  const line = 'Done when: ' + v.doneWhen;
  let newBody = body.replace(DONE_LINE, '').trim();
  if (v.doneWhen) newBody = DONE_LINE.test(body) ? body.replace(DONE_LINE, line) : (line + '\n\n' + body).trim();
  gh('patch', '/repos/' + REPO + '/issues/' + is.number, { title: v.title, body: newBody,
    milestone: v.milestone ? ms[v.milestone].number : null,
    assignees: logins, labels: labels, state: v.status === 'Done' ? 'closed' : 'open' });
}

function addNewTasks(ms) {
  const sh = SpreadsheetApp.getActive().getSheetByName('New task');
  if (!sh || sh.getLastRow() < 2) return;
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, NEW_HEAD.length).getValues();
  for (let i = rows.length - 1; i >= 0; i--) {
    const [task, milestone, owner, doneWhen] = rows[i];
    if (!task) continue;
    if (!ms[milestone] || !doneWhen) {
      sh.getRange(i + 2, 5).setValue('Needs a Milestone and a "Done when" before it is added.');
      continue;
    }
    const login = Object.keys(PEOPLE).find(k => PEOPLE[k] === owner);
    gh('post', '/repos/' + REPO + '/issues', { title: task, body: 'Done when: ' + doneWhen,
      milestone: ms[milestone].number, assignees: login ? [login] : [] });
    sh.deleteRow(i + 2);
  }
}

function milestones() {
  const map = {};
  gh('get', '/repos/' + REPO + '/milestones?state=all&per_page=100').forEach(m => {
    map[m.title] = { number: m.number, due: m.due_on ? m.due_on.slice(0, 10) : '' };
  });
  return map;
}

function fetchIssues() {
  const all = [];
  for (let page = 1; ; page++) {
    const batch = gh('get', '/repos/' + REPO + '/issues?state=all&per_page=100&page=' + page);
    all.push(...batch.filter(is => !is.pull_request));
    if (batch.length < 100) return all;
  }
}

function readRows(sh) {
  const n = sh.getLastRow() - FIRST + 1;
  return n > 0 ? sh.getRange(FIRST, 1, n, HEAD.length).getValues().filter(r => r[0] !== '') : [];
}

function gh(method, path, body) {
  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) throw new Error('No GitHub key yet: use Plan > Set GitHub key');
  const opts = { method: method, muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' } };
  if (body) {
    opts.contentType = 'application/json';
    opts.payload = JSON.stringify(body);
  }
  const res = UrlFetchApp.fetch('https://api.github.com' + path, opts);
  if (res.getResponseCode() >= 300) {
    throw new Error('GitHub ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 150));
  }
  return JSON.parse(res.getContentText());
}
