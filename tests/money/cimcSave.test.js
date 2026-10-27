const assert = require('node:assert/strict');
const { El, runScript } = require('./cimcDom');

// manifest.js require electron + utils (robotjs) nen stub trong require.cache
const electronPath = require.resolve('electron');
require.cache[electronPath] = {
  id: electronPath,
  filename: electronPath,
  loaded: true,
  exports: { BrowserWindow: { getAllWindows: () => [] }, dialog: { showMessageBox: async () => {} } },
};

const utilsPath = require.resolve('../../utils');
require.cache[utilsPath] = {
  id: utilsPath,
  filename: utilsPath,
  loaded: true,
  exports: {
    executeAction: async () => ({ ok: true, results: [] }),
    getCaptchacode: async () => null,
    decodeCaptcha: async () => null,
    delay: (ms) => new Promise((r) => setTimeout(r, ms)),
    splitShipCode: () => [],
  },
};

const manifest = require('../../money/manifest');

/** Trang booking co nut Save nam trong iframe cap 1 */
function buildBookingDom() {
  const root = new El('body');
  const iframe = new El('iframe');
  const frameDoc = new El('body');
  const saveBtn = new El('button', {
    attrs: { onclick: 'ChangeDangerEnable(this);return BeforeSaveEvents();' },
  });
  saveBtn.clicked = false;
  saveBtn.dispatchEvent = function (ev) {
    if (ev.type === 'click') this.clicked = true;
    return true;
  };
  frameDoc.appendChild(saveBtn);
  iframe.contentDocument = frameDoc;
  iframe.appendChild(frameDoc);
  root.appendChild(iframe);
  return { root, saveBtn };
}

(async () => {
  // Nut Save phai duoc tim thay va bam trong iframe
  {
    const dom = buildBookingDom();
    const window = {
      webContents: {
        executeJavaScript: (script) => runScript(script, dom.root),
      },
    };
    const clicked = await manifest.clickCimcSaveButton(window, manifest.CIMC_SAVE_SELECTOR);
    assert.equal(clicked, true, 'the save button must be found and clicked');
    assert.equal(dom.saveBtn.clicked, true, 'the save button must receive the click');
  }

  // Trang khong co nut Save thi phai tra false, khong nem loi
  {
    const dom = buildBookingDom();
    dom.root.children.length = 0;
    const window = {
      webContents: {
        executeJavaScript: (script) => runScript(script, dom.root),
      },
    };
    const clicked = await manifest.clickCimcSaveButton(window, manifest.CIMC_SAVE_SELECTOR);
    assert.equal(clicked, false);
  }

  console.log('All cimcSave tests passed');
})();
