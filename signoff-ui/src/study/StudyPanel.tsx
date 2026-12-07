// The moderator's panel for the usability test. Opens with Shift+M; a participant never needs it.

import { useEffect, useState } from "react";
import { forgetSession } from "../model/session";
import { setDemo } from "../model/demo";
import { attachLogger, clearStudy, isRecording, log, PARTICIPANTS, setStudy, startTask, stopTask, TASKS, toCsv, useStudy } from "./study";
import "./study.css";

export function StudyPanel() {
  const study = useStudy();
  const recording = isRecording(study);
  const [, tick] = useState(0);

  useEffect(() => attachLogger(), []);

  // The running task shows its time; one repaint a second is enough.
  useEffect(() => {
    if (study.task === null) return;
    const timer = window.setInterval(() => tick((n) => n + 1), 1000);
    return () => window.clearInterval(timer);
  }, [study.task]);

  if (!study.open) return null;

  const running = study.task !== null && study.taskStartedAt !== null ? Math.round((Date.now() - study.taskStartedAt) / 1000) : null;

  function download() {
    const blob = new Blob([toCsv()], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `countersign-${study.participant || "no-code"}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  function clearAll() {
    clearStudy();
    forgetSession();
    setDemo({ queueFailed: false });
  }

  return (
    <aside className="st" aria-label="Usability test, for the moderator">
      <div className="st__head">
        <h2 className="st__title">Usability test</h2>
        <button type="button" className="st__btn" onClick={() => setStudy({ open: false })}>
          Hide ({study.participantMode ? "Ctrl+Alt+Shift+M" : "Shift+M"})
        </button>
      </div>

      <p className="st__state" role="status">
        {recording ? `Recording for ${study.participant}. ${study.events.length} events.` : "Not recording. Choose a code and tick the consent form first."}
      </p>

      <label className="st__check">
        <input type="checkbox" checked={study.participantMode} onChange={(e) => setStudy({ participantMode: e.target.checked })} />
        <span>
          Participant mode: hides “About the data”, the wrong-state switches and “Forget this session”. This panel then
          opens only with Ctrl+Alt+Shift+M.
        </span>
      </label>

      <label className="st__field">
        <span>Participant code</span>
        <select value={study.participant} onChange={(e) => setStudy({ participant: e.target.value })}>
          <option value="">Choose a code</option>
          {PARTICIPANTS.map((code) => (
            <option key={code} value={code}>
              {code}
            </option>
          ))}
        </select>
        <small>A code, never a name.</small>
      </label>

      <label className="st__check">
        <input type="checkbox" checked={study.consent} onChange={(e) => setStudy({ consent: e.target.checked })} />
        <span>The consent form is signed. Nothing is recorded before this is ticked.</span>
      </label>

      <fieldset className="st__tasks" disabled={!recording}>
        <legend>Tasks</legend>
        {TASKS.map((task) => {
          const active = study.task === task;
          const done = study.times[task];
          return (
            <div key={task} className="st__task">
              <span>Task {task}</span>
              <span className="st__time">{active ? `${running} s` : done !== undefined ? `${done} s` : "–"}</span>
              {active ? (
                <button type="button" className="st__btn st__btn--on" onClick={stopTask}>
                  Stop
                </button>
              ) : (
                <button type="button" className="st__btn" onClick={() => startTask(task)} disabled={study.task !== null}>
                  {done !== undefined ? "Start again" : "Start"}
                </button>
              )}
            </div>
          );
        })}
        <div className="st__marks">
          <button type="button" className="st__btn" onClick={() => log("mark", "Error")}>
            Mark an error
          </button>
          <button type="button" className="st__btn" onClick={() => log("mark", "Hesitation")}>
            Mark a hesitation
          </button>
        </div>
      </fieldset>

      <label className="st__field">
        <span>Notes</span>
        <textarea rows={4} value={study.notes} onChange={(e) => setStudy({ notes: e.target.value })} />
      </label>

      <div className="st__out">
        <button type="button" className="st__btn st__btn--on" onClick={download} disabled={study.events.length === 0 && study.notes.trim() === ""}>
          Export as one CSV file
        </button>
        <button type="button" className="st__btn" onClick={clearAll}>
          Clear this session
        </button>
      </div>
      <p className="st__where">
        The file goes to the university's research storage and never into the repository. Nothing leaves this browser tab
        until you export. Logged: screens and controls with their time. Not logged: anything a participant types.
      </p>
    </aside>
  );
}
