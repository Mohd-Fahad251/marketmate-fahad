/**
 * store.js - a tiny JSON "database" (no real database is used).
 *
 * Each collection lives in data/<name>.json.
 * Problem: if two requests write the same file at once, data can be lost.
 * Solution: a "write lock". Every write waits for the previous one to finish
 * by chaining promises, so writes happen strictly one after another.
 */
const fs = require('fs/promises');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');

// The lock is just a promise that resolves when the last write is finished.
let lock = Promise.resolve();

function filePath(name) {
  return path.join(DATA_DIR, `${name}.json`);
}

// Run a task only after all earlier tasks have finished.
function withLock(task) {
  const run = lock.then(task);
  lock = run.catch(() => {}); // a failed task must not block the next one
  return run;
}

// Read a collection. Returns `fallback` if the file does not exist yet.
async function read(name, fallback = []) {
  try {
    return JSON.parse(await fs.readFile(filePath(name), 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return fallback;
    throw err;
  }
}

// Write to a temp file first, then rename: avoids half-written JSON files.
async function writeNow(name, data) {
  const tmp = filePath(name) + '.tmp';
  await fs.writeFile(tmp, JSON.stringify(data, null, 2));
  await fs.rename(tmp, filePath(name));
}

// Replace a collection (locked).
function write(name, data) {
  return withLock(() => writeNow(name, data));
}

// Read -> change -> write as ONE locked step.
// `change` receives the current data and returns the new data.
function update(name, change, fallback = []) {
  return withLock(async () => {
    const current = await read(name, fallback);
    const next = await change(current);
    await writeNow(name, next);
    return next;
  });
}

module.exports = { read, write, update };
