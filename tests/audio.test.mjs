import { test } from "node:test";
import assert from "node:assert/strict";
import { setupAudio } from "../src/audio.ts";

test("menu changes update the active player and persist for future previews", t => {
  const values = new Map();
  const commands = new Map();
  let input;
  let errors = 0;
  const mocks = {
    GM_getValue: (key, fallback) => values.get(key) ?? fallback,
    GM_setValue: (key, value) => values.set(key, value),
    GM_registerMenuCommand(label, run, { id = commands.size }) {
      commands.set(id, { label, run });
      return id;
    },
    prompt: () => input,
    alert: () => errors++,
  };
  Object.assign(globalThis, mocks);
  t.after(() => { for (const key of Object.keys(mocks)) delete globalThis[key]; });
  const choose = label => [...commands.values()].find(c => c.label.includes(label)).run();
  const player = {};
  setupAudio(() => player)(player);
  assert.deepEqual(player, { muted: false, volume: 0.65 });
  choose("sound off");
  input = " 35 ";
  choose("65%");
  assert.deepEqual(player, { muted: true, volume: 0.35 });
  assert.equal(commands.size, 2);
  for (input of [null, "", "-1", "101", "3.5", "abc"]) choose("35%");
  assert.equal(errors, 5);
  commands.clear(); // Simulate a reload without clearing Tampermonkey storage.
  const next = {};
  setupAudio(() => next)(next);
  assert.deepEqual(next, { muted: true, volume: 0.35 });
  choose("sound on");
  input = "0";
  choose("35%");
  assert.deepEqual(next, { muted: false, volume: 0 });
  input = "100";
  choose("(0%)");
  assert.equal(next.volume, 1);
});
