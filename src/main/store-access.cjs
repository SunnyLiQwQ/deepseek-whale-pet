// Settings persistence is app.getPath('userData')/settings.json.
const { app } = require('electron');
const { createSettingsStore } = require('./settings-store.cjs');
let store = null;
function getStore() {
  if (!store) store = createSettingsStore(app.getPath('userData'));
  return store;
}
module.exports = { getStore };
