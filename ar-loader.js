// Static lightweight UI, but no model download or permission request on page load.
import {createCameraExperience} from './ar-runtime.js?v=25';
const dialog = document.getElementById('ar-camera');
const launch = document.getElementById('ar-enable');
const status = document.getElementById('ar-launch-status');
let api;
launch.addEventListener('click', () => {
  try {
    status.textContent = '';
    api ??= createCameraExperience(dialog);
    api.open(); // Native dialog and getUserMedia, directly in this click.
  } catch {
    status.textContent = 'The camera panel could not open. Refresh and try again.';
  }
});
launch.disabled = false;
