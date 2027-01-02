// Run the app with a temporary profile. The test runs inside Electron, on the
// actual main window, using no remote debugging connection.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const passed = 'Desktop smoke passed';

async function verifyWindow(contents) {
  async function waitFor(description, condition) {
    const deadline = Date.now() + 10000;
    while (Date.now() < deadline) {
      if (await contents.executeJavaScript(condition)) return;
      await new Promise((resolve) => setTimeout(resolve, 75));
    }
    throw new Error('Timed out waiting for ' + description);
  }

  await waitFor("the first-run instrument chooser", "document.getElementById('instrumentDialog')?.open");
  await contents.executeJavaScript(`(() => {
    document.querySelector('input[name="firstInstrument"][value="baritone"]').click();
    document.getElementById('instrumentOk').click();
  })()`);
  await waitFor('the public-domain library', `(() => {
    const shown = (id) => document.getElementById(id)?.checkVisibility();
    return shown('library') && shown('libFirstSong') &&
      document.getElementById('libHeading').textContent === 'Public-domain songs';
  })()`);
  const instrument = await contents.executeJavaScript(`
    window.ukemusic.configRead().then(({ config }) => config.song.instrument)
  `);
  assert.equal(instrument, 'baritone', 'the startup choice is saved');
  await contents.executeJavaScript("document.getElementById('libFirstSong').click()");
  await waitFor('the first song and its chord diagrams', `(() =>
    !document.getElementById('library').checkVisibility() &&
    !!document.getElementById('preview').contentDocument?.querySelector('.chord-diagram svg')
  )()`);
  // Only on GitHub, so running this here never replaces what you have copied
  if (process.env.CI) {
    assert.equal(await contents.executeJavaScript("window.ukemusic.copyText('Copied\\nby the test')"), true, 'copying works');
  }
}

function runInElectron() {
  const { app } = require('electron');
  assert.ok(process.env.UKEMUSIC_USER_DATA, 'Use npm run test:desktop to create an isolated profile.');
  const fail = (error) => { console.error(error); app.exit(1); };
  app.once('browser-window-created', (_event, window) => {
    const contents = window.webContents;
    contents.on('preload-error', (_event, _file, error) => fail(error));
    contents.on('render-process-gone', (_event, detail) => fail(new Error('Renderer exited: ' + detail.reason)));
    contents.on('did-fail-load', (_event, _code, description, _url, isMainFrame) => {
      if (isMainFrame) fail(new Error('Main window could not load: ' + description));
    });
    contents.once('did-finish-load', async () => {
      try {
        await verifyWindow(contents);
        console.log(passed);
        app.exit(0);
      } catch (error) { fail(error); }
    });
  });
  require('../main');
}

function runFromTerminal() {
  const runtime = process.env.UKEMUSIC_ELECTRON || require('electron');
  const tmp = fs.realpathSync(os.tmpdir());
  const profile = fs.mkdtempSync(path.join(tmp, 'chordmusic-desktop-smoke-'));
  try {
    const env = { ...process.env, UKEMUSIC_USER_DATA: profile, ELECTRON_ENABLE_LOGGING: '1' };
    delete env.ELECTRON_RUN_AS_NODE;
    const result = spawnSync(runtime, [__filename], { env, encoding: 'utf8', timeout: 45000 });
    if (result.stdout) process.stdout.write(result.stdout);
    if (result.stderr) process.stderr.write(result.stderr);
    if (result.error) throw result.error;
    assert.equal(result.status, 0, `Electron startup test exited with ${result.status ?? result.signal}`);
    assert.ok(result.stdout?.includes(passed), 'Electron exited before the desktop checks completed.');
  } finally {
    if (fs.existsSync(profile) && path.dirname(fs.realpathSync(profile)) === tmp) {
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    }
  }
}

if (process.versions.electron) runInElectron();
else runFromTerminal();
