// DSP F3 plan: keeps GitHub issues and the Google Sheet "Plan" in step, every minute.
// GitHub owns the task, its milestone (= deadline) and "Done when". Owner and Status sync both ways.
// Install: paste this file into the Sheet via Extensions > Apps Script, save, reload the Sheet,
// then use the Plan menu: "Set GitHub key", then "Set up".
// Prior art: none usable: searched web (DataFire gist and sammarks/cloudformation-github-sheets-sync are
// one-way; tomoyanakano/spreadsheet-github-integration has no licence; Unito and Stacksync are paid).

const REPO = 'boripema/dsp-zpc-f3';
const TEAM_DOC = '1A_wRr5asLOLbs73d4f75iRVLcvv2vK_qJomUXLSPru4';
const PEOPLE = { boripema: 'Bor', jaspervalk: 'Jasper', Hanna14149389: 'Hanna', 'xiealexys-u': 'Alexis', mincih: 'Maggie' };
const STATUSES = ['To do', 'Doing', 'Done'];
const HEAD = ['#', 'Task', 'Milestone', 'Deadline', 'Owner', 'Status', 'Done when', 'Link', 'Check',
  'synced owner', 'synced status', 'edited at'];
const C = { num: 1, task: 2, ms: 3, due: 4, owner: 5, status: 6, done: 7, link: 8, check: 9, sOwner: 10, sStatus: 11, edited: 12 };
const FIRST = 3; // row 1: sync line, row 2: headers
const NEW_HEAD = ['Task', 'Milestone', 'Owner', 'Done when', 'Check'];

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Plan')
    .addItem('Set GitHub key', 'setKey')
    .addItem('Set up', 'setUp')
    .addItem('Sync now', 'sync')
    .addToUi();
}

// Simple trigger: marks a row when a person edits its Owner or Status, so a clash can be resolved.
function onEdit(e) {
  const sh = e.range.getSheet();
  if (sh.getName() !== 'Plan' || e.range.getRow() < FIRST) return;
  if (e.range.getColumn() > C.status || e.range.getLastColumn() < C.owner) return;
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
  plan.getRange(2, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold');
  plan.getRange('A1:C1').setValues([['Last synced', '', '=IF(NOW()-B1>10/1440,"SYNC STOPPED: tell Bor","OK")']]);
  plan.getRange('B1').setNumberFormat('ddd d mmm hh:mm');
  plan.setFrozenRows(2);
  plan.hideColumns(C.sOwner, 3);
  dropdown(plan.getRange(FIRST, C.owner, 500, 1), Object.values(PEOPLE), true);
  dropdown(plan.getRange(FIRST, C.status, 500, 1), STATUSES, false);
  ss.setRecalculationInterval(SpreadsheetApp.RecalculationInterval.MINUTE);

  const add = ss.getSheetByName('New task') || ss.insertSheet('New task');
  add.getRange(1, 1, 1, NEW_HEAD.length).setValues([NEW_HEAD]).setFontWeight('bold');
  add.setFrozenRows(1);
  dropdown(add.getRange(2, 2, 200, 1), Object.keys(milestones()), false);
  dropdown(add.getRange(2, 3, 200, 1), Object.values(PEOPLE), false);

  // Only Owner, Status and the hidden edit mark stay open to editors; the script runs as the owner.
  plan.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(p => p.remove());
  const p = plan.protect().setDescription('Edit Owner and Status only; add tasks in "New task"');
  p.setUnprotectedRanges([plan.getRange('E3:F'), plan.getRange('L3:L')]);
  p.addEditor(Session.getEffectiveUser());
  p.removeEditors(p.getEditors());
  if (p.canDomainEdit()) p.setDomainEdit(false);

  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sync').timeBased().everyMinutes(1).create();

  const folders = DriveApp.getFoldersByName('DSP F3');
  const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder('DSP F3');
  DriveApp.getFileById(ss.getId()).moveTo(folder);
  try {
    DriveApp.createShortcut(TEAM_DOC).moveTo(folder);
  } catch (err) {
    SpreadsheetApp.getUi().alert('Could not add the team Doc to the folder: ' + err.message);
  }
  sync();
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
    addNewTasks();
    const rows = readRows(plan);
    const byNum = {};
    rows.forEach(r => { byNum[r[C.num - 1]] = r; });
    const out = fetchIssues().map(is => rowFor(is, byNum[is.number]));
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
function rowFor(is, r) {
  const g = { owner: ownerOf(is), status: statusOf(is) };
  const d = r ? decide(
    { owner: r[C.owner - 1], status: r[C.status - 1] }, g,
    { owner: r[C.sOwner - 1], status: r[C.sStatus - 1] },
    String(r[C.check - 1]).startsWith('Clash') && r[C.edited - 1] !== '') : { action: 'github', value: g, synced: g };
  let check = d.check || '';
  if (d.action === 'push') {
    try {
      push(is, d.value);
    } catch (err) {
      d.value = g;
      d.synced = g;
      check = 'Could not update GitHub: ' + err.message.slice(0, 80);
    }
  }
  if (!d.value.owner) check = (check + ' No owner.').trim();
  if (!is.milestone || !is.milestone.due_on) check = (check + ' No deadline.').trim();
  const doneWhen = ((is.body || '').match(/^Done when:\s*(.+)$/mi) || [])[1] || '';
  if (!doneWhen) check = (check + ' No "Done when".').trim();
  return [is.number, is.title, is.milestone ? is.milestone.title : '',
    is.milestone && is.milestone.due_on ? is.milestone.due_on.slice(0, 10) : '',
    d.value.owner, d.value.status, doneWhen, is.html_url, check, d.synced.owner, d.synced.status, ''];
}

// Pure decision, tested in plan-sync.test.js. s = Sheet, g = GitHub, last = values at the previous sync.
function decide(s, g, last, clashResolved) {
  const same = (a, b) => a.owner === b.owner && a.status === b.status;
  if (same(s, g)) return { action: 'none', value: g, synced: g };
  const sheetChanged = !same(s, last);
  const githubChanged = !same(g, last);
  if (sheetChanged && githubChanged && !clashResolved) {
    return { action: 'none', value: s, synced: last,
      check: 'Clash: GitHub says ' + (g.owner || 'no owner') + ' / ' + g.status + '. Choose Owner and Status here again.' };
  }
  if (sheetChanged) return { action: 'push', value: s, synced: s };
  return { action: 'github', value: g, synced: g };
}

function ownerOf(is) {
  return is.assignees.map(a => PEOPLE[a.login] || a.login).join(', ');
}

function statusOf(is) {
  if (is.state === 'closed') return 'Done';
  return is.labels.some(l => l.name === 'doing') ? 'Doing' : 'To do';
}

function push(is, s) {
  const names = s.owner ? String(s.owner).split(/,\s*/) : [];
  const logins = names.map(n => Object.keys(PEOPLE).find(k => PEOPLE[k] === n) || n);
  const labels = is.labels.map(l => l.name).filter(n => n !== 'doing');
  if (s.status === 'Doing') labels.push('doing');
  gh('patch', '/repos/' + REPO + '/issues/' + is.number,
    { assignees: logins, labels: labels, state: s.status === 'Done' ? 'closed' : 'open' });
}

function addNewTasks() {
  const sh = SpreadsheetApp.getActive().getSheetByName('New task');
  if (!sh || sh.getLastRow() < 2) return;
  const ms = milestones();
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
      milestone: ms[milestone], assignees: login ? [login] : [] });
    sh.deleteRow(i + 2);
  }
}

function milestones() {
  const map = {};
  gh('get', '/repos/' + REPO + '/milestones?state=open&per_page=100').forEach(m => { map[m.title] = m.number; });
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
