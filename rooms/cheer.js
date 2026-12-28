// A cheer squad behind the rope: five motion-captured dancers in the team's colours.
// They dance all match, and the camera cuts to them after fours, sixes, wickets and milestones.
(() => {
  const SIZE = 5, RADIUS = 66.2, CENTRE = -10.06, ANGLE = .3; // to the right of the far end
  const SKIN = [1, 1.75, 1.35, 2.05, 1.15]; // how much lighter than the model's own skin
  let rig, from = 0, to = 0, color, last = 0, dressed, kind = 'idle';
  // Where each dancer stands, how fast they dance, and their jumps and spins, for each kind of celebration.
  const ROUTINES = {
    idle: { speed: 1, spot: (i) => [(i - 2) * 1.35, i % 2 ? -.75 : 0] },
    four: { speed: 1.15, spot: (i, t) => [(i - 2) * 1.3 + Math.sin(t * 3.1) * .35, 0] },
    six: { speed: 1.4, spot: (i) => [(i - 2) * 1.2, -Math.abs(i - 2) * .6], jump: (i, t) => Math.max(0, Math.sin(t * 5.2 - Math.abs(i - 2) * .7)) * .42 },
    wicket: { speed: 1.2, spot: (i) => [(i - 2) * 1.35, i % 2 ? .55 : -.35], turn: (i, t) => { const k = Math.min(1, Math.max(0, (t % 2.4) - i * .22) / .75); return k * k * (3 - 2 * k) * Math.PI * 2; } },
    milestone: { speed: 1.3, spot: (i, t) => [(i - 2) * 1.35, Math.sin(t * 2.6 + i * 1.25) * .5], jump: (i, t) => Math.max(0, Math.sin(t * 4.4 - i * .8)) * .25 },
    win: { speed: 1.5, spot: (i, t) => [Math.sin(t * .8 + i * 1.2566) * 1.75, Math.cos(t * .8 + i * 1.2566) * 1.05], jump: (i, t) => Math.max(0, Math.sin(t * 5.6 + i * 2.5)) * .38 },
  };

  async function attach(scene) {
    const [T, { GLTFLoader }, { clone }] = await Promise.all(['three', 'GLTFLoader', 'SkeletonUtils'].map((f) => import(`/dancers/${f}.js`)));
    const { scene: model, animations } = await new GLTFLoader().loadAsync('/dancers/dancer.glb');
    const dance = animations.find((a) => a.name === 'SambaDance'), squad = new T.Group(), dancers = [];
    let art; model.traverse((o) => { if (o.isMesh) art = o.material.map; });
    const original = document.createElement('canvas'); original.width = art.image.width; original.height = art.image.height;
    const ink = original.getContext('2d', { willReadFrequently: true }); ink.drawImage(art.image, 0, 0);
    const pixels = ink.getImageData(0, 0, original.width, original.height);
    const strand = new T.BoxGeometry(.012, .15, .004), kit = new T.MeshStandardMaterial({ roughness: .5, side: T.DoubleSide }), gold = new T.MeshStandardMaterial({ roughness: .4, color: '#ffd257' });
    for (let i = 0; i < SIZE; i++) {
      const body = clone(model), canvas = document.createElement('canvas'); canvas.width = original.width; canvas.height = original.height;
      const map = new T.CanvasTexture(canvas); map.flipY = art.flipY; map.colorSpace = art.colorSpace; map.wrapS = art.wrapS; map.wrapT = art.wrapT;
      body.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.map = map; o.material.metalness = 0; o.material.metalnessMap = null; o.frustumCulled = false; } });
      const mixer = new T.AnimationMixer(body); mixer.clipAction(dance).play(); mixer.setTime(i % 2 * .03);
      const place = new T.Group(); place.add(body); place.scale.setScalar([1, .97, 1.02, .98, 1.01][i]);
      place.position.set((i - (SIZE - 1) / 2) * 1.35, 0, i % 2 ? -.75 : 0);
      place.updateMatrixWorld(true);
      for (const side of ['Left', 'Right']) { // shiny streamers around each hand
        const hand = body.getObjectByName(`mixamorig${side}Hand`) || body.getObjectByName(`mixamorig:${side}Hand`), pom = new T.Group(), size = hand.getWorldScale(new T.Vector3()).x;
        for (const [material, count] of [[kit, 150], [gold, 90]]) {
          const mesh = new T.InstancedMesh(strand, material, count), m = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
          for (let n = 0; n < count; n++) {
            const y = 1 - 2 * (n + .5) / count, a = n * 2.4 + count, r = Math.sqrt(1 - y * y), out = new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
            mesh.setMatrixAt(n, m.compose(out.clone().multiplyScalar(.075), q.setFromUnitVectors(up, out), new T.Vector3(1, .8 + (n % 5) * .1, 1)));
          }
          mesh.frustumCulled = false; pom.add(mesh);
        }
        pom.scale.setScalar(1 / size); pom.position.y = .08 / size; hand.add(pom);
      }
      squad.add(place); dancers.push({ mixer, canvas, map, place, body });
    }
    scene.add(squad);
    rig = { T, squad, dancers, pixels, kit };
  }

  // Repaint the model's yellow trousers and grey top in the team's colours.
  function dress(tint) {
    if (dressed === tint) return;
    dressed = tint;
    const { T, dancers, pixels, kit } = rig, c = new T.Color(tint).getRGB({}, T.SRGBColorSpace), team = [c.r * 255, c.g * 255, c.b * 255];
    kit.color.set(tint);
    dancers.forEach(({ canvas, map }, i) => {
      const out = new ImageData(new Uint8ClampedArray(pixels.data), pixels.width, pixels.height), d = out.data;
      for (let p = 0; p < d.length; p += 4) {
        const r = d[p], g = d[p + 1], b = d[p + 2], hi = Math.max(r, g, b), lo = Math.min(r, g, b);
        if (r > 95 && g > r * .66 && b < g * .72) { const k = hi / 245; for (let n = 0; n < 3; n++) d[p + n] = team[n] * k; } // trousers
        else if (hi > 88 && hi < 150 && hi - lo < 26) { const k = hi / 118; d[p] = 238 * k; d[p + 1] = 241 * k; d[p + 2] = 250 * k; } // top
        else if (r > 55 && r < 190 && r > g * 1.25 && g > b * 1.1 && g > r * .42) { const k = SKIN[i]; d[p] = r * (1 + (k - 1) * .85); d[p + 1] = g * (1 + (k - 1) * 1.05); d[p + 2] = b * (1 + (k - 1) * 1.15); } // skin
      }
      canvas.getContext('2d').putImageData(out, 0, 0); map.needsUpdate = true;
    });
  }

  window.CHEER = {
    attach(scene) { attach(scene).catch((e) => console.warn('No cheer squad', e)); },
    cut(tint, delay, ms, what = 'four') { color = tint; from = performance.now() + delay; to = from + ms; kind = what; },
    get routine() { return performance.now() < to ? kind : 'idle'; },
    stop() { from = to = 0; },
    // Moves the dancers; during a cutaway also moves the camera and returns its focus distance.
    frame(view, camera) {
      if (!rig) return 0;
      const now = view.now, step = Math.min(.1, Math.max(0, (now - last) / 1000)), on = now >= from && now <= to; last = now;
      dress(color ?? view.battingKit);
      const across = [Math.cos(ANGLE), Math.sin(ANGLE)], out = [Math.sin(ANGLE), -Math.cos(ANGLE)];
      rig.squad.position.set(out[0] * RADIUS, 0, CENTRE + out[1] * RADIUS); rig.squad.rotation.y = -ANGLE;
      const move = ROUTINES[on ? kind : 'idle'], t = (now - from) / 1000, glide = Math.min(1, step * 5);
      rig.dancers.forEach(({ mixer, place }, i) => {
        mixer.update(step * move.speed); const [x, z] = move.spot(i, t);
        place.position.x += (x - place.position.x) * glide; place.position.z += (z - place.position.z) * glide;
        place.position.y = move.jump?.(i, t) ?? 0; place.rotation.y = move.turn?.(i, t) ?? 0;
      });
      if (!on) return 0;
      const k = (now - from) / (to - from), ease = k * k * (3 - 2 * k), far = 6.6 - 1.5 * ease, side = -1.5 + 3 * ease;
      const at = (r, s, y) => [out[0] * r + across[0] * s, y, CENTRE + out[1] * r + across[1] * s];
      camera.position.set(...at(RADIUS - far, side, 1.15 + .2 * ease)); camera.lookAt(...at(RADIUS, side * .25, .98));
      camera.fov = 34 + Math.max(0, 1.5 - camera.aspect) * 24;
      return far;
    },
  };
})();
