


async function playRecorded() {
  await window.electronAPI.minimizeWindow();
  await new Promise(resolve => setTimeout(resolve, 1000));
  await window.electronAPI.playAllActions();
}

window.electronAPI.onAutoStart(() => {
  playRecorded();
});
