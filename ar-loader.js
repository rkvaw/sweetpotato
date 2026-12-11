// Lazy inline camera loader: no page/tab navigation and no permission request before a click.
const dialog=document.getElementById('ar-camera');
const launch=document.getElementById('ar-enable');
let apiPromise=null;
async function openCamera(){
  launch.disabled=true;
  try {
    if(!apiPromise) apiPromise=import('./ar-runtime.js?v=19').then(module=>module.createCameraExperience(dialog));
    const api=await apiPromise;
    api.open();
  } catch(error) {
    apiPromise=null;
    document.getElementById('ar-launch-status').textContent='The camera panel could not load. Refresh and try again.';
  } finally {launch.disabled=false;}
}
launch.addEventListener('click',openCamera);
