// Offline bake rig: renders the Gatwick flight at a given scroll progress into a fixed-size canvas,
// for the pre-rendered footage the site scrubs. Not shipped: bake.html is deleted after baking.
import { FlightView } from './flight3d.js';
import { Cockpit } from './cockpit.js';

const canvas = document.getElementById('c');
const W = 1920, H = 1080;
const flight = new FlightView(canvas);
const cockpit = new Cockpit(null);
flight.resize(W, H);
// footage look: a straight-ahead plate (the cockpit DOM sits on top on the site, so no seat offset here)
flight.camera.setViewOffset(W, H, 0, H * -0.06, W, H);
flight.camera.updateProjectionMatrix();

let last = 0;
window.renderFrame = (p, t) => {
  const dt = Math.max(0, Math.min(0.05, t - last)); last = t;
  const s = cockpit.state(p, dt);
  flight.render(s, p, t);
  return true;
};
window.bakeReady = true;
