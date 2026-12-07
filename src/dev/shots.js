// Dev-only: stills of the game for checking how it looks, saved by the dev server into captures/.
// Loaded with ?dev; everything hangs off window.shots.
//   await shots.pump(3)                       three seconds of game time, without waiting for them
//   await shots.snap('name')                  the stage as the player sees it
//   shots.solve()                             the cube with every piece at home
//   await shots.finale('R', 2, 'name')        face R's little scene, two seconds in
//   await shots.after(1.5, 'a', 'b', 'c')     three more stills, a second and a half apart
//   await shots.city('name', x, z, dist, pitch, yaw)
//                                             the flat city from a camera of its own, aimed at the
//                                             city point (x, z); one unit is a tile, x east, z south
import * as THREE from 'three';

export function mountShots(scene) {
  const layer = scene.layer;
  const save = async (name) => {
    const canvas = layer.renderer.domElement;
    const blob = await new Promise((done) => canvas.toBlob(done, 'image/png'));
    const res = await fetch(`/__capture/${name}.png`, { method: 'POST', body: blob });
    return res.status;
  };
  window.shots = {
    async pump(seconds) {
      const frames = Math.round(seconds * 60);
      for (let i = 0; i < frames; i++) {
        layer.advance(1 / 60);
        if (i % 6 === 0) await Promise.resolve();
      }
    },
    async snap(name) {
      layer.advance(0);
      return save(name);
    },
    /** Every piece at home and awake, so that any face of the cube can be looked at whole. */
    solve() {
      const order = scene.order.map((_, i) => i);
      scene.order = order;
      layer.setOrder(order);
      for (let pos = 0; pos < order.length; pos++) {
        layer.awaken(pos);
        layer.lock(pos, false);
      }
      // Nothing is loose any more, so nothing is a chunk: without this the tiles that had closed
      // up on a neighbour stay shifted, and whatever stands on a seam is drawn twice over.
      if (scene.locked) scene.locked = order.map(() => true);
      scene.chunks = [];
      if (layer.setChunks) layer.setChunks([]);
    },
    /** Turns to a face (its letter), starts its little scene, and saves a still `seconds` into it. */
    async finale(face, seconds, name) {
      const i = scene.solid.faces.indexOf(face);
      layer.focusFace(i, 0.3);
      await this.pump(1);
      layer.playFinale(i);
      return this.after(seconds, name);
    },
    /** `seconds` more, and a still; `names` for several stills that far apart. */
    async after(seconds, ...names) {
      let status = 0;
      for (const name of names) {
        await this.pump(seconds);
        status = await this.snap(name);
      }
      return status;
    },
    /**
     * A close still of something on the cube: the game's camera aimed at the map point (x, z),
     * `y` above its panel, `zoom` times nearer. `low` (0..1) brings the camera down toward the
     * panel for a look at fronts; `spin` (degrees) walks it round the point.
     */
    async close(name, x, z, { y = 0.25, zoom = 2.6, low = 1, spin = 0 } = {}) {
      layer.advance(0);
      const panel = layer.panels.find((p) => {
        const ox = p.centre.x + p.origin.x - 1;
        const oz = p.centre.z + p.origin.y - 1;
        return x >= ox && x <= ox + 2 && z >= oz && z <= oz + 2;
      });
      if (!panel) return 'no panel there';
      panel.group.updateWorldMatrix(true, false);
      const at = panel.group.localToWorld(new THREE.Vector3(x - panel.origin.x, y, z - panel.origin.y));
      const normal = new THREE.Vector3(0, 1, 0).transformDirection(panel.group.matrixWorld);
      const camera = layer.camera.clone();
      const off = camera.position.clone().sub(at);
      const length = off.length();
      const out = normal.clone().multiplyScalar(off.dot(normal));
      const flat = off.clone().sub(out);
      off.copy(flat).add(out.multiplyScalar(low)).setLength(length).applyAxisAngle(normal, THREE.MathUtils.degToRad(spin));
      camera.position.copy(at).add(off);
      camera.up.copy(normal);
      camera.lookAt(at);
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
      layer.renderer.render(layer.scene, camera);
      return save(name);
    },
    /**
     * The whole flat city of the level on screen, every one of its levels finished and every
     * square up: for looking at the city as one map (then shots.city for stills of it).
     */
    async whole() {
      this.solve();
      const open = layer.unfold(2.4);
      await this.pump(3);
      await open;
      scene.finished = new Set(scene.district);
      scene.state = 'won';
      const shown = layer.showAtlas(scene.cityLevels, scene.cityAt, scene.cityFinished);
      await this.pump(4);
      await shown;
      return 'the city is up';
    },
    async city(name, x, z, dist = 12, pitch = 45, yaw = 0, fov = 30) {
      if (!layer.atlas) return 'the flat city is not up yet';
      const canvas = layer.renderer.domElement;
      const camera = new THREE.PerspectiveCamera(fov, canvas.width / canvas.height, 0.1, 500);
      const at = new THREE.Vector3(x + layer.atlas.position.x, layer.atlas.position.y, z + layer.atlas.position.z);
      const p = THREE.MathUtils.degToRad(pitch);
      const y = THREE.MathUtils.degToRad(yaw);
      camera.position.set(at.x + Math.sin(y) * Math.cos(p) * dist, at.y + Math.sin(p) * dist, at.z + Math.cos(y) * Math.cos(p) * dist);
      camera.lookAt(at);
      layer.renderer.render(layer.scene, camera);
      return save(name);
    },
  };
}
