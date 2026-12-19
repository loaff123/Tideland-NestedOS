import { controller } from './programs.js'

export const flightGuideEN = `
<h2>Flight 24</h2>
<p>In any child desktop, double-click <code>/Demo/24.scene</code> and press Play. The recorded flight lasts 15 seconds. Pause to advance one frame at a time. The default frame interval is 1/30 second. Drag the timeline or enter a time to jump. The cinematic camera moves between viewpoints in the scene file. The follow camera tracks the aircraft. In orbit mode, drag to rotate and use the wheel to adjust distance. Click the aircraft to identify a part and check its condition.</p>
<p>For your first rehearsal, set wind to 0, heading to 0° and failure time to −1. The default controller lifts off from pad A, stabilises the aircraft and lands on pad B, 42 metres away, at about 14.8 seconds. A failure time of −1 disables the fault. Enter 8 to start losing rotor lift at eight seconds. Once a fault occurs, restart the rehearsal to clear it. Click the ground to send the bearing from the aircraft to the controller.</p>
<p>To compare two runs, keep wind, heading and failure time the same. After lift-off, lower the budget limit for an ancestor's host process to 300. Watch the interval between control updates and note where the aircraft lands. Restore the normal limit, change the roll feedback gain from 59 to 2 in the controller, save it and start again. Playing a recorded flight with a smaller budget can delay the picture. The recorded commands still determine the impact point.</p>
<h3>Save a flight and try another ending</h3>
<p>Rehearsals are saved as .scene files in the current desktop's <code>/Documents</code> folder. Each file contains the scene, its starting conditions and a chronological list of <code>events</code>. Each event records the time <code>t</code> in seconds and any updates to <code>wind</code>, <code>heading</code>, <code>fault</code> or the four controls <code>lift</code>, <code>pitch</code>, <code>roll</code> and <code>yaw</code>. Other values hold their last setting. Reopen the file, seek to a point before the failure and resume as a rehearsal. Change the inputs or controller and save the new run separately. For a copy that also includes program positions, messages and desktop state, take a snapshot in the parent system.</p>
<h3>Edit a scene</h3>
<p>Save this JSON in the editor as <code>/Documents/RedBox.scene</code> and double-click the file. A red box moves and rotates over ten seconds. Change <code>#ba3322</code> to <code>#1167ab</code> and reopen it to see a blue box. Scene files contain data only.</p>
<pre>{
  "duration": 15, "fps": 30,
  "materials": {"red": {"color": "#ba3322"}},
  "nodes": [{
    "name": "Box", "shape": "box", "m": "red",
    "p": [0,1,0], "size": [2,2,2],
    "keys": [[0,0,1,0,0,0,0], [10,1,1,0,0,1,0]]
  }],
  "lights": [{"p":[6,10,4], "color":"#fff8f0", "power":2}],
  "cameras": {"show": [[0,3,2,6,0,1,0]]}
}</pre>
<ul>
<li>Each node in <code>nodes</code> can have <code>children</code> positioned relative to it. Set <code>p</code> to its XYZ position and <code>r</code> to its three rotation angles in radians. Each row of <code>keys</code> holds the time in seconds, three position values and three angles. A <code>box</code> takes three side lengths, a <code>ball</code> takes three radii and a <code>cylinder</code> takes the top radius, bottom radius, height and segment count. Each row of <code>shell.profile</code> specifies a cross-section's X position, Y centre, vertical radius and horizontal radius.</li>
<li><code>m</code> names a material. Both <code>metalness</code> and <code>roughness</code> range from 0 to 1. The drawing commands in <code>materials.skin.texture.ops</code> paint both sides of the fuselage. The texture wraps around its curved cross-sections. Each row of <code>cameras.show</code> gives the time, three camera offsets from the subject and three offsets for the point to look at. A light's <code>p</code> specifies the direction of the sun.</li>
<li>The two XZ pairs in <code>pads</code> enable flight physics and set the origin and destination. A node with <code>body</code> follows the aircraft. <code>spin</code> sets the axis index and speed multiplier. <code>fragment</code> selects a starting position, impulse, angular velocity and collision radius from <code>fragments</code>. Adjust <code>ground.height</code> to change the terrain relief. Each entry in <code>colliders</code> uses zero-based <code>node</code> and <code>part</code> indices to select visible obstacle geometry. Move the control tower's <code>p</code> from [26,0,-13] to [19,0,0] and replay the original commands. The aircraft will strike the tower before the rotor fails.</li>
</ul>
<h3>Flight controller</h3>
<p>Edit <code>/System/control.td</code> in the current desktop and start a rehearsal. <code>sys m sensor</code> reads the latest completed sample, timestamped <code>t</code> in seconds. <code>fields $m</code> copies the fields into registers with matching names. Position <code>x y z</code> is in metres, with Y pointing up. <code>vx vy vz</code> give velocity. <code>pitch roll yaw</code> give angles in radians and <code>dp dr dy</code> give the corresponding angular rates. <code>tx ty tz th</code> give the current target position and target heading in radians. <code>rpm</code> is the fraction of full rotor speed. The external inputs are <code>wind heading fault</code>, with heading in degrees.</p>
<p><code>sys ok control</code> writes collective, pitch, roll and yaw, in that order. Collective ranges from 0 to 2.05. At full rotor speed in level flight, 1 balances gravity. Pitch and roll commands are limited to ±14, yaw to ±4. The default controller below corrects attitude using position error. Velocity and angular rates provide damping. Only the controller process launched by this player can drive it.</p>
<pre>${controller}</pre>
<h3>Simulation limits</h3>
<p>The timing process reads the virtual clock and sends the same sample time to the flight and effects processes. Flight physics runs at 120 substeps per second. Events take effect at the nearest substep. If the controller misses a cycle, the last command stays in force until the next update. A system service integrates the physics. The display device draws submitted values through one shared WebGL 2 context and copies the result into each window at its own size. It rebuilds the graphics resources from scene data after context loss.</p>
<p>This model demonstrates scheduling feedback. Rotor aerodynamics and angular motion are simplified. Collisions use a triangular ground mesh, obstacle footprints and an approximate aircraft envelope. Grass, trees and distant peaks are scenery. Fragments bounce and settle independently without colliding with each other. Depth-tested particles represent smoke and fire. The model is unsuitable for flight training or accident analysis.</p>
`
