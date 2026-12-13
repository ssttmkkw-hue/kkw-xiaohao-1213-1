// The island in the bottle — a hand-held diorama. Turning the bottle turns the island's day:
// the sun keeps one bearing in the shop, so as the island rotates under it, its "east" (+x local)
// meets the sunrise and its "west" (−x local) the sunset.
import * as T from '../../vendor/three.min.js';

const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const SEA = -0.55;

export function height(x, z) {
  const r = Math.hypot(x, z);
  let h = -0.66 + 0.46 * (1 - sstep(0.12, 1.02, r));
  h += 0.11 * Math.exp(-((x - 0.42) ** 2 + (z + 0.28) ** 2) / 0.07); // lighthouse knoll
  h += 0.018 * Math.sin(x * 9.1 + 1.3) * Math.cos(z * 7.7) + 0.01 * Math.sin(x * 23 + z * 17);
  return h;
}

// Places on the island (local frame). East is +x.
export const P = {
  lighthouse: [0.42, -0.28], cottage: [-0.3, 0.1], garden: [-0.05, 0.5], tree: [0.2, 0.36], jetty: [-0.62, 0.52],
  mailbox: [0.42, -0.5], rocks: [0.15, -1.05],
};
const at = (k, dy = 0) => new T.Vector3(P[k][0], height(P[k][0], P[k][1]) + dy, P[k][1]);

const mat = (color, { flat, ...o } = {}) => new T.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0, flatShading: !!flat, ...o });

export class Diorama {
  constructor(canvas) {
    this.canvas = canvas;
    const r = (this.renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.autoClear = false; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
    r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    this.scene = new T.Scene(); // inside the glass: lit by the island's own sun and by you, the moon
    this.shop = new T.Scene();  // outside: lit only by the shop lamp (rendered first, depth kept)
    this.camera = new T.PerspectiveCamera(32, 1, 0.05, 60);
    this.cam = { dist: 15, y: 0.6, look: 0.15, target: { dist: 15, y: 0.6, look: 0.15 } };
    this.theta = 0; this.vel = 0; this.time = 6.3; this.lampOn = false; this.ship = null; this.t = 0;
    this.spots = [];
    this._build();
    this.resize();
  }

  // ───────── construction ─────────
  _build() {
    const S = this.scene;
    // lights
    this.hemi = new T.HemisphereLight(0xbcd0ff, 0x3a2a1a, 0.5); S.add(this.hemi);
    this.sun = new T.DirectionalLight(0xffffff, 2); this.sun.castShadow = true;
    const sc = this.sun.shadow.camera; sc.left = sc.bottom = -1.6; sc.right = sc.top = 1.6; sc.near = 0.5; sc.far = 12;
    this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.02;
    S.add(this.sun, this.sun.target);
    this.moon = new T.DirectionalLight(0x9fb4ff, 0.3); this.moon.position.set(0.5, 2, 5); S.add(this.moon);
    const Sh = this.shop;
    this.shopLamp = new T.PointLight(0xffb070, 9, 10, 1.4); this.shopLamp.position.set(-2.5, 2.6, 2.2); Sh.add(this.shopLamp);
    Sh.add(new T.HemisphereLight(0x8a7a6a, 0x1a1008, 0.6));
    // soft contact shadow under the bottle
    const cs = new T.Mesh(new T.CircleGeometry(1.25, 48), new T.ShaderMaterial({ transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vU; void main(){ vU = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'varying vec2 vU; void main(){ float r = length(vU)/1.25; gl_FragColor = vec4(0.0,0.0,0.0, 0.55*smoothstep(1.0,0.45,r)); }' }));
    cs.rotation.x = -Math.PI / 2; cs.position.y = -1.248; Sh.add(cs);

    // shelf
    const shelf = new T.Mesh(new T.BoxGeometry(9, 0.16, 2.2), mat(0x4a2e1c)); shelf.position.set(0, -1.33, 0); shelf.receiveShadow = true; Sh.add(shelf);
    const lip = new T.Mesh(new T.BoxGeometry(9, 0.05, 0.05), mat(0x5c3a22)); lip.position.set(0, -1.24, 1.1); Sh.add(lip);
    // neighbours on the shelf, slightly out of focus by distance: a clock and a key box
    const clock = new T.Group(); clock.position.set(-2.6, -1.25, -0.3); Sh.add(clock);
    const face = new T.Mesh(new T.CylinderGeometry(0.55, 0.55, 0.18, 40), mat(0x6a4a2a)); face.rotation.x = Math.PI / 2; face.position.y = 0.6; clock.add(face);
    const dial = new T.Mesh(new T.CircleGeometry(0.46, 40), mat(0xe8dcc0)); dial.position.set(0, 0.6, 0.095); clock.add(dial);
    const hand = new T.Mesh(new T.BoxGeometry(0.03, 0.34, 0.01), mat(0x222222)); hand.position.set(0.06, 0.68, 0.1); hand.rotation.z = -0.6; clock.add(hand);
    const box = new T.Mesh(new T.BoxGeometry(0.9, 0.42, 0.6), mat(0x3a2414)); box.position.set(2.5, -1.04, -0.2); box.rotation.y = -0.3; Sh.add(box);
    for (let i = 0; i < 4; i++) { const k = new T.Mesh(new T.TorusGeometry(0.06, 0.015, 6, 14), mat(0xb08a40, { metalness: 0.7, roughness: 0.4 })); k.position.set(2.3 + i * 0.13, -0.8, -0.05 + (i % 2) * 0.1); k.rotation.x = 1.2; Sh.add(k); }
    [clock, box, shelf].forEach(o => o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }));

    // the bottle: everything inside rotates with it
    this.bottle = new T.Group(); this.bottle.position.y = 0; S.add(this.bottle);
    this.inner = new T.Group(); this.bottle.add(this.inner);

    // sky inside the glass (does not rotate — it is the island's sky, lit by the shop's sun)
    this.skyU = { top: { value: new T.Color() }, hor: { value: new T.Color() }, night: { value: 0 } };
    const sky = new T.Mesh(new T.SphereGeometry(1.43, 48, 32), new T.ShaderMaterial({
      uniforms: this.skyU, side: T.BackSide, depthWrite: false, transparent: true,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform float night; varying vec3 vP; void main(){ float h = clamp((vP.y+0.5)/1.9,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); gl_FragColor = vec4(c, 0.82); }',
    }));
    sky.position.y = 0.05; sky.renderOrder = -1; S.add(sky); this.sky = sky;
    // stars
    const sg = new T.BufferGeometry(), sp = [];
    for (let i = 0; i < 160; i++) { const u = Math.random() * Math.PI * 2, v = 0.25 + Math.random() * 1.1; const rr = 1.38; sp.push(Math.cos(u) * Math.cos(v) * rr, 0.05 + Math.sin(v) * rr, Math.sin(u) * Math.cos(v) * rr); }
    sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
    this.stars = new T.Points(sg, new T.PointsMaterial({ color: 0xfff3d8, size: 0.018, transparent: true, opacity: 0, depthWrite: false }));
    this.inner.add(this.stars);
    // the sun inside the bottle
    this.sunDisc = new T.Mesh(new T.SphereGeometry(0.07, 20, 14), new T.MeshBasicMaterial({ color: 0xfff0c8 })); S.add(this.sunDisc);

    // terrain
    const g = new T.PlaneGeometry(2.7, 2.7, 110, 110); g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position, col = [];
    const sand = new T.Color(0xd9c49a), grass = new T.Color(0x6f8a4a), grass2 = new T.Color(0x8aa25a), rock = new T.Color(0x857a6a), c = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x, z);
      if (r > 1.22) { pos.setX(i, x * 1.22 / r); pos.setZ(i, z * 1.22 / r); } // fold the square's corners into the glass
      const h = Math.max(-0.68, r > 1.22 ? height(x * 1.22 / r, z * 1.22 / r) : height(x, z)); pos.setY(i, h);
      const gm = sstep(-0.5, -0.44, h);
      c.copy(sand).lerp(grass, gm).lerp(grass2, gm * (0.5 + 0.5 * Math.sin(x * 13 + z * 11)) * 0.6);
      if (h > -0.22 && Math.hypot(x - 0.42, z + 0.28) < 0.3) c.lerp(rock, 0.35);
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const terrain = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    terrain.receiveShadow = true; terrain.castShadow = true; terrain.userData.spot = 'ground'; this.inner.add(terrain);

    // sea
    const sea = new T.CircleGeometry(1.3, 72, 0, Math.PI * 2); sea.rotateX(-Math.PI / 2);
    this.seaBase = Float32Array.from(sea.attributes.position.array);
    this.seaMat = new T.MeshStandardMaterial({ color: 0x3a6a80, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.88 });
    this.sea = new T.Mesh(sea, this.seaMat); this.sea.position.y = SEA; this.sea.receiveShadow = true; this.sea.userData.spot = 'sea'; this.inner.add(this.sea);

    // the water column below the surface, so the glass reads as a bottle of sea
    const wp = []; for (let i = 0; i <= 16; i++) { const y = lerp(-1.24, SEA, i / 16); wp.push(new T.Vector2(Math.sqrt(Math.max(0, 1.5 * 1.5 - (y - 0.05) ** 2)) * 0.975, y)); }
    wp.unshift(new T.Vector2(0.001, -1.24));
    this.waterMat = new T.MeshStandardMaterial({ color: 0x1d4a5e, roughness: 0.4, transparent: true, opacity: 0.93, depthWrite: false });
    const water = new T.Mesh(new T.LatheGeometry(wp, 64), this.waterMat); water.renderOrder = 2; this.scene.add(water);
    this._lighthouse(); this._cottage(); this._garden(); this._jetty(); this._rocks(); this._mailbox(); this._people();

    // glass
    const prof = [];
    prof.push(new T.Vector2(0.001, -1.25), new T.Vector2(0.78, -1.25));
    for (let i = 0; i <= 28; i++) { const a = lerp(-0.56, 1.1, i / 28); prof.push(new T.Vector2(Math.cos(a) * 1.5, 0.05 + Math.sin(a) * 1.5)); }
    prof.push(new T.Vector2(0.5, 1.62), new T.Vector2(0.43, 1.78), new T.Vector2(0.42, 2.1), new T.Vector2(0.5, 2.16), new T.Vector2(0.5, 2.24), new T.Vector2(0.41, 2.27));
    const gg = new T.LatheGeometry(prof, 72);
    const glassMat = (side) => new T.ShaderMaterial({
      side, transparent: true, depthWrite: false,
      uniforms: { tint: { value: new T.Color(0xcfe6e8) } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'uniform vec3 tint; varying vec3 vN; varying vec3 vV; void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; float f = pow(1.0-abs(dot(n,vV)), 3.0); float hl = smoothstep(0.91,0.985, dot(n, normalize(vec3(-0.55,0.45,0.7)))); float hl2 = smoothstep(0.9,0.99, dot(n, normalize(vec3(0.7,0.2,0.68)))); vec3 c = mix(tint, vec3(1.0), f*0.6) + hl*0.9 + hl2*0.35; gl_FragColor = vec4(c, 0.035 + f*0.42 + hl*0.3 + hl2*0.18); }',
    });
    const back = new T.Mesh(gg, glassMat(T.BackSide)); back.renderOrder = 8; S.add(back);
    const front = new T.Mesh(gg, glassMat(T.FrontSide)); front.renderOrder = 9; S.add(front);
    const cork = new T.Mesh(new T.CylinderGeometry(0.42, 0.38, 0.36, 28), mat(0x9a7448)); cork.position.y = 2.36; cork.castShadow = true; Sh.add(cork);
    const string = new T.Mesh(new T.TorusGeometry(0.44, 0.015, 6, 40), mat(0x8a2a22)); string.rotation.x = Math.PI / 2; string.position.y = 2.05; Sh.add(string);
    this.glass = [back, front];
  }

  _spot(obj, name) { obj.traverse(o => { o.userData.spot = name; if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); this.spots.push(obj); return obj; }
  _hit(r, name, parent, y = 0) { // invisible, generous tap target for tiny things
    const m = new T.Mesh(new T.SphereGeometry(r, 10, 8), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
    m.position.y = y; m.userData.spot = name; m.userData.hit = true; parent.add(m); return m;
  }

  _lighthouse() {
    const L = new T.Group(); L.position.copy(at('lighthouse', -0.02)); this.inner.add(L);
    const white = mat(0xefe8da), red = mat(0xa8322a);
    const seg = 7, H = 0.7;
    for (let i = 0; i < seg; i++) {
      const r0 = lerp(0.11, 0.072, i / seg), r1 = lerp(0.11, 0.072, (i + 1) / seg);
      const m = new T.Mesh(new T.CylinderGeometry(r1, r0, H / seg, 24), i % 2 ? red : white); m.position.y = H / seg * (i + 0.5); L.add(m);
    }
    const gal = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.018, 24), mat(0x2a2a2a)); gal.position.y = H + 0.009; L.add(gal);
    this.lampMat = new T.MeshStandardMaterial({ color: 0x334044, emissive: 0xffd28a, emissiveIntensity: 0, roughness: 0.3 });
    const lamp = new T.Mesh(new T.CylinderGeometry(0.055, 0.055, 0.08, 16), this.lampMat); lamp.position.y = H + 0.058; L.add(lamp);
    const roof = new T.Mesh(new T.ConeGeometry(0.075, 0.08, 20), red); roof.position.y = H + 0.138; L.add(roof);
    const door = new T.Mesh(new T.BoxGeometry(0.04, 0.07, 0.01), mat(0x3a2a1a)); door.position.set(0, 0.035, 0.108); L.add(door);
    this.lampLight = new T.PointLight(0xffcf8a, 0, 2.4, 1.5); this.lampLight.position.y = H + 0.06; L.add(this.lampLight);
    // beam: an open cone with an additive falloff; pivots around the lamp
    this.beamPivot = new T.Group(); this.beamPivot.position.y = H + 0.06; L.add(this.beamPivot);
    const bg = new T.ConeGeometry(0.34, 2.6, 28, 1, true); bg.translate(0, -1.3, 0); bg.rotateZ(Math.PI / 2);
    this.beamMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { a: { value: 0 } },
      vertexShader: 'varying float d; void main(){ d = position.x / 2.6; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform float a; varying float d; void main(){ gl_FragColor = vec4(1.0,0.86,0.6, a*0.5*pow(1.0-clamp(d,0.0,1.0),1.6)); }' });
    const beam = new T.Mesh(bg, this.beamMat); beam.renderOrder = 10; this.beamPivot.add(beam);
    this.lighthouse = this._spot(L, 'lighthouse'); this._hit(0.16, 'lighthouse', L, 0.4);
    this.lampTop = L;
  }

  _cottage() {
    const C = new T.Group(); C.position.copy(at('cottage', -0.01)); C.rotation.y = 0.25; this.inner.add(C);
    const walls = new T.Mesh(new T.BoxGeometry(0.28, 0.16, 0.21), mat(0xe9dcc2)); walls.position.y = 0.08; C.add(walls);
    const sh = new T.Shape(); sh.moveTo(-0.17, 0); sh.lineTo(0.17, 0); sh.lineTo(0, 0.13); sh.lineTo(-0.17, 0);
    const rg = new T.ExtrudeGeometry(sh, { depth: 0.26, bevelEnabled: false }); rg.translate(0, 0, -0.13);
    const roof = new T.Mesh(rg, mat(0x7a3328, { flat: true })); roof.position.y = 0.16;
    // the roof as a group of its own: the east slope is where a cat sleeps in the morning
    const R = new T.Group(); R.add(roof); C.add(R);
    const chim = new T.Mesh(new T.BoxGeometry(0.035, 0.09, 0.035), mat(0x6a5a4a)); chim.position.set(-0.06, 0.27, -0.05); C.add(chim);
    this.winMat = new T.MeshStandardMaterial({ color: 0x2a3036, emissive: 0xffb860, emissiveIntensity: 0 });
    const win = new T.Mesh(new T.BoxGeometry(0.05, 0.045, 0.005), this.winMat); win.position.set(0.06, 0.09, 0.106); C.add(win);
    const win2 = new T.Mesh(new T.BoxGeometry(0.005, 0.045, 0.05), this.winMat); win2.position.set(0.141, 0.09, 0); C.add(win2);
    const door = new T.Mesh(new T.BoxGeometry(0.045, 0.09, 0.006), mat(0x4a6a6a)); door.position.set(-0.06, 0.045, 0.106); C.add(door);
    this._spot(C, 'cottage'); this._spot(R, 'roof');
    this.cottage = C; this.roof = R;
  }

  _garden() {
    const G = new T.Group(); G.position.copy(at('garden')); this.inner.add(G);
    const cols = [0x4f6e34, 0x5e7d3a, 0x6b8a40, 0x45602c];
    for (let i = 0; i < 9; i++) {
      const b = new T.Mesh(new T.IcosahedronGeometry(0.03 + Math.random() * 0.02, 0), mat(cols[i % 4], { flat: true }));
      const a = i * 2.4, rr = 0.04 + (i % 3) * 0.045; b.position.set(Math.cos(a) * rr, 0.02, Math.sin(a) * rr); G.add(b);
    }
    const rose = new T.Mesh(new T.SphereGeometry(0.012, 8, 6), mat(0x9a2a3a)); rose.position.set(0.05, 0.07, 0.02); G.add(rose); // a bud that refuses to bloom
    for (let i = 0; i < 6; i++) { const p = new T.Mesh(new T.BoxGeometry(0.008, 0.05, 0.008), mat(0x6a5038)); const a = i / 6 * Math.PI * 2; p.position.set(Math.cos(a) * 0.17, 0.02, Math.sin(a) * 0.17); G.add(p); }
    this._spot(G, 'garden'); this._hit(0.17, 'garden', G, 0.03);
    // tree
    const Tr = new T.Group(); Tr.position.copy(at('tree')); this.inner.add(Tr);
    const trunk = new T.Mesh(new T.CylinderGeometry(0.018, 0.03, 0.26, 8), mat(0x5a4030)); trunk.position.y = 0.13; Tr.add(trunk);
    [[0, 0.3, 0, 0.13], [0.07, 0.25, 0.04, 0.09], [-0.06, 0.26, -0.03, 0.1]].forEach(([x, y, z, r]) => { const f = new T.Mesh(new T.IcosahedronGeometry(r, 1), mat(0x4a6a32, { flat: true })); f.position.set(x, y, z); Tr.add(f); });
    this._spot(Tr, 'tree');
  }

  _jetty() {
    const J = new T.Group(); const p = P.jetty; J.position.set(p[0], SEA + 0.035, p[1]); J.rotation.y = -0.75; this.inner.add(J);
    for (let i = 0; i < 9; i++) { const b = new T.Mesh(new T.BoxGeometry(0.1, 0.012, 0.028), mat(0x8a6a48)); b.position.set(0, 0, -0.05 - i * 0.034); b.rotation.y = (Math.random() - 0.5) * 0.08; J.add(b); }
    for (let i = 0; i < 4; i++) { const post = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 0.09, 6), mat(0x5a4030)); post.position.set(i % 2 ? 0.05 : -0.05, -0.03, -0.08 - Math.floor(i / 2) * 0.2); J.add(post); }
    const boat = new T.Group(); boat.position.set(0.09, -0.02, -0.2); J.add(boat);
    const hull = new T.Mesh(new T.SphereGeometry(0.05, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(0x6a4a8a)); hull.scale.set(0.55, 0.45, 1.4); boat.add(hull);
    this._spot(J, 'jetty'); this._spot(boat, 'boat');
    this.jetty = J; this.jettyEnd = new T.Vector3(); this._jettyEndLocal = new T.Vector3(0, 0.02, -0.34);
  }

  _rocks() {
    const R = new T.Group(); this.inner.add(R);
    [[0.1, -0.98, 0.07], [0.24, -1.05, 0.05], [-0.05, -1.08, 0.045], [0.33, -0.92, 0.035], [-0.6, -0.85, 0.05], [-0.7, -0.75, 0.03]].forEach(([x, z, r]) => {
      const m = new T.Mesh(new T.DodecahedronGeometry(r, 0), mat(0x5a5650, { flat: true })); m.position.set(x, SEA + r * 0.3, z); m.rotation.set(x * 5, z * 3, 0); R.add(m);
    });
    this._spot(R, 'rocks');
  }

  _mailbox() {
    const M = new T.Group(); M.position.copy(at('mailbox')); M.rotation.y = 2.4; M.scale.setScalar(1.5); this.inner.add(M);
    const post = new T.Mesh(new T.BoxGeometry(0.012, 0.08, 0.012), mat(0x4a3a2a)); post.position.y = 0.04; M.add(post);
    const box = new T.Mesh(new T.BoxGeometry(0.05, 0.035, 0.032), mat(0xb3261e)); box.position.y = 0.095; M.add(box);
    const top = new T.Mesh(new T.CylinderGeometry(0.016, 0.016, 0.05, 12, 1, false, 0, Math.PI), mat(0xb3261e)); top.rotation.z = Math.PI / 2; top.position.y = 0.112; M.add(top);
    this.flag = new T.Mesh(new T.BoxGeometry(0.004, 0.025, 0.012), mat(0xe8c040)); this.flag.position.set(0.027, 0.11, 0); M.add(this.flag);
    this._spot(M, 'mailbox'); this._hit(0.075, 'mailbox', M, 0.08);
    this.mailbox = M;
  }

  _people() {
    // Nell: a small figure in a navy coat with a white bun
    const N = new T.Group(); this.inner.add(N);
    const body = new T.Mesh(new T.CapsuleGeometry(0.022, 0.05, 4, 10), mat(0x2a3a5a)); body.position.y = 0.05; N.add(body);
    const skirt = new T.Mesh(new T.ConeGeometry(0.032, 0.05, 12), mat(0x2a3a5a)); skirt.position.y = 0.025; N.add(skirt);
    const head = new T.Mesh(new T.SphereGeometry(0.017, 12, 10), mat(0xe8c8a8)); head.position.y = 0.105; N.add(head);
    const bun = new T.Mesh(new T.SphereGeometry(0.011, 10, 8), mat(0xeeeeee)); bun.position.set(0, 0.12, -0.012); N.add(bun);
    const scarf = new T.Mesh(new T.TorusGeometry(0.017, 0.006, 6, 12), mat(0xa8322a)); scarf.rotation.x = Math.PI / 2; scarf.position.y = 0.084; N.add(scarf);
    this._spot(N, 'nell'); this._hit(0.06, 'nell', N, 0.06);
    this.nell = N; this.nellPos = at('garden').clone(); N.position.copy(this.nellPos);
    // the cat
    const K = new T.Group(); this.inner.add(K);
    const kb = new T.Mesh(new T.SphereGeometry(0.018, 10, 8), mat(0x16130f)); kb.scale.set(1.5, 0.8, 0.9); kb.position.y = 0.014; K.add(kb);
    const kh = new T.Mesh(new T.SphereGeometry(0.011, 10, 8), mat(0x16130f)); kh.position.set(0.024, 0.024, 0); K.add(kh);
    [-1, 1].forEach(s => { const e = new T.Mesh(new T.ConeGeometry(0.004, 0.009, 4), mat(0x16130f)); e.position.set(0.026, 0.036, s * 0.006); K.add(e); });
    const tail = new T.Mesh(new T.TorusGeometry(0.014, 0.003, 4, 10, Math.PI), mat(0x16130f)); tail.position.set(-0.026, 0.012, 0); tail.rotation.y = Math.PI / 2; K.add(tail);
    this._spot(K, 'cat'); this._hit(0.07, 'cat', K, 0.02);
    this.cat = K;
  }

  // the boatman's ship: appears in the west and comes in on the beam
  launchShip() {
    const B = new T.Group();
    const hull = new T.Mesh(new T.BoxGeometry(0.16, 0.03, 0.05), mat(0x3a2a20)); B.add(hull);
    const mast = new T.Mesh(new T.CylinderGeometry(0.003, 0.003, 0.14, 4), mat(0x3a2a20)); mast.position.y = 0.08; B.add(mast);
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute([0, 0.02, 0, 0, 0.15, 0, 0.07, 0.03, 0], 3)); sg.computeVertexNormals();
    const sail = new T.Mesh(sg, new T.MeshStandardMaterial({ color: 0xe8dcc0, side: T.DoubleSide, roughness: 1 })); B.add(sail);
    const lantern = new T.Mesh(new T.SphereGeometry(0.008, 8, 6), new T.MeshBasicMaterial({ color: 0xffd08a })); lantern.position.set(0.07, 0.03, 0); B.add(lantern);
    const ll = new T.PointLight(0xffc070, 0.25, 0.5); ll.position.copy(lantern.position); B.add(ll);
    this._spot(B, 'ship'); this._hit(0.09, 'ship', B, 0.03);
    this.inner.add(B);
    this.jetty.updateMatrixWorld(); this.inner.updateMatrixWorld();
    const end = this._jettyEndLocal.clone().add(new T.Vector3(0.09, 0, 0)); this.jetty.localToWorld(end); this.inner.worldToLocal(end);
    this.ship = { obj: B, t: 0, a: new T.Vector3(-1.22, SEA + 0.015, -0.2), c: new T.Vector3(-1.05, SEA + 0.015, 0.75), b: end, done: false };
    B.position.copy(this.ship.a);
    return new Promise(res => (this.ship.onArrive = res));
  }

  // ───────── per-frame ─────────
  setTime() { // time follows the bottle's rotation
    this.time = ((6.3 + this.theta / (Math.PI * 2) * 24) % 24 + 24) % 24;
  }
  get day() { const e = Math.sin((this.time - 6) / 12 * Math.PI); return sstep(-0.12, 0.22, e); }

  frame(dt) {
    this.t += dt;
    // inertia
    if (!this.dragging) { this.theta += this.vel * dt; this.vel *= Math.pow(0.04, dt); if (Math.abs(this.vel) < 0.002) this.vel = 0; }
    this.setTime();
    this.inner.rotation.y = this.theta;
    // camera dolly
    const c = this.cam, k = 1 - Math.pow(0.002, dt * (c.speed || 0.35));
    c.dist = lerp(c.dist, c.target.dist, k); c.y = lerp(c.y, c.target.y, k); c.look = lerp(c.look, c.target.look, k);
    this.camera.position.set(0, c.y, c.dist); this.camera.lookAt(0, c.look, 0);

    // sun & sky
    const tm = this.time, e = Math.sin((tm - 6) / 12 * Math.PI), day = this.day, warm = sstep(0.55, 0.05, Math.abs(e)) * sstep(-0.25, 0.05, e);
    const el = e * 1.05, az = 0.95;
    const dir = new T.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az) * 0.45 - 0.35).normalize();
    this.sun.position.copy(dir).multiplyScalar(6); this.sun.target.position.set(0, -0.4, 0);
    this.sun.intensity = 2.6 * day;
    this.sun.color.setRGB(1, lerp(0.97, 0.66, warm), lerp(0.92, 0.42, warm));
    this.sunDisc.position.copy(dir).multiplyScalar(1.22).add(new T.Vector3(0, 0.05, 0));
    this.sunDisc.visible = e > -0.12;
    this.sunDisc.material.color.setRGB(1, lerp(0.92, 0.42, warm), lerp(0.75, 0.16, warm));
    const night = 1 - day;
    const top = new T.Color(0x0a1230).lerp(new T.Color(0x5f9ed6), day).lerp(new T.Color(0x5a5a96), warm * 0.6);
    const hor = new T.Color(0x1a2848).lerp(new T.Color(0xcfe4ee), day).lerp(new T.Color(0xf0905a), warm * 0.85);
    this.skyU.top.value.copy(top); this.skyU.hor.value.copy(hor); this.skyU.night.value = night;
    this.stars.material.opacity = sstep(0.4, 0.95, night) * 0.9;
    this.hemi.color.copy(top).lerp(new T.Color(0xffffff), 0.3); this.hemi.intensity = 0.28 + 0.5 * day;
    this.moon.intensity = 0.18 + 0.9 * night; // you are the moon
    this.waterMat.color.copy(new T.Color(0x081a26)).lerp(new T.Color(0x1f5a70), day);
    this.seaMat.color.copy(new T.Color(0x0e2a40)).lerp(new T.Color(0x3d7a92), day).lerp(new T.Color(0x8a6a60), warm * 0.4);
    this.winMat.emissiveIntensity = sstep(0.3, 0.8, night) * 1.6;

    // sea: gentle swell + slosh against the turning
    const p = this.sea.geometry.attributes.position, b = this.seaBase;
    for (let i = 0; i < p.count; i++) { const x = b[i * 3], z = b[i * 3 + 2]; p.setY(i, 0.006 * Math.sin(x * 9 + this.t * 1.6) * Math.cos(z * 8 - this.t * 1.2)); }
    p.needsUpdate = true;
    this.sea.rotation.z = lerp(this.sea.rotation.z, -this.vel * 0.04, 0.1);

    // lamp
    const lit = this.lampOn ? 1 : 0;
    this.lampMat.emissiveIntensity = lerp(this.lampMat.emissiveIntensity, lit * 3, 0.05);
    this.lampLight.intensity = lerp(this.lampLight.intensity, lit * 1.6, 0.05);
    this.beamMat.uniforms.a.value = lerp(this.beamMat.uniforms.a.value, lit * (0.35 + 0.65 * night), 0.04);
    this.beamPivot.rotation.y = this.t * 0.9;

    // Nell & the cat follow the island's clock
    this._placePeople(dt);

    // ship
    if (this.ship && !this.ship.done) {
      const s = this.ship; s.t = Math.min(1, s.t + dt / 14);
      const u = s.t, q = new T.Vector3().copy(s.a).multiplyScalar((1 - u) * (1 - u)).add(s.c.clone().multiplyScalar(2 * u * (1 - u))).add(s.b.clone().multiplyScalar(u * u));
      const prev = s.obj.position.clone(); s.obj.position.copy(q); s.obj.position.y += Math.sin(this.t * 2) * 0.004;
      const d = q.clone().sub(prev); if (d.lengthSq() > 1e-9) s.obj.rotation.y = Math.atan2(-d.z, d.x);
      if (s.t >= 1) { s.done = true; s.onArrive && s.onArrive(); }
    }

    this.renderer.clear(); this.renderer.render(this.shop, this.camera); this.renderer.render(this.scene, this.camera);
  }

  // schedule: where Nell and the cat are at each hour
  _placePeople(dt) {
    const h = this.time;
    let nk = h >= 5 && h < 11 ? 'garden' : h >= 11 && h < 16 ? 'jetty' : h >= 16 && h < 20.5 ? 'cottageDoor' : 'lighthouseDoor';
    if (this.nellOverride) nk = this.nellOverride;
    const tgt = this._nellSpot(nk);
    this.nellPos.lerp(tgt, 1 - Math.pow(0.05, dt));
    this.nell.position.copy(this.nellPos);
    this.nell.position.y = height(this.nellPos.x, this.nellPos.z) + (nk === 'jettyEnd' ? 0 : 0);
    if (nk === 'jettyEnd') this.nell.position.y = SEA + 0.04;
    this.nell.rotation.y = Math.atan2(this.nellPos.x, this.nellPos.z);
    // the cat
    const C = this.cat;
    if (this.catMissing) {
      const morning = h >= 5 && h < 11.5;
      C.visible = morning;
      if (morning) this._catOnRoof();
    } else {
      C.visible = !(h >= 21 || h < 5);
      if (h >= 5 && h < 11.5) this._catOnRoof();
      else { const k = h < 16 ? 'tree' : 'cottage'; const v = k === 'tree' ? at('tree').add(new T.Vector3(-0.08, 0, 0.06)) : at('cottage').add(new T.Vector3(0.02, 0, 0.17)); C.position.copy(v); C.position.y = height(v.x, v.z) + 0.005; C.rotation.set(0, 0.6, 0); }
    }
  }
  _catOnRoof() {
    // on the east-facing slope of the roof, curled in the first sun
    const v = new T.Vector3(0.075, 0.236, 0.02); this.cottage.updateMatrixWorld(); this.cottage.localToWorld(v); this.inner.worldToLocal(v);
    this.cat.position.copy(v); this.cat.rotation.set(0, this.cottage.rotation.y, -0.65);
  }
  _nellSpot(k) {
    if (k === 'garden') return at('garden').add(new T.Vector3(-0.12, 0, -0.08));
    if (k === 'jetty') return at('jetty').add(new T.Vector3(0.06, 0, -0.08));
    if (k === 'jettyEnd') { const v = this._jettyEndLocal.clone(); this.jetty.updateMatrixWorld(); this.jetty.localToWorld(v); this.inner.worldToLocal(v); return v; }
    if (k === 'cottageDoor') return at('cottage').add(new T.Vector3(-0.02, 0, 0.2));
    return at('lighthouse').add(new T.Vector3(0.02, 0, 0.17));
  }

  // ───────── picking ─────────
  pick(cx, cy) {
    const rect = this.canvas.getBoundingClientRect();
    const v = new T.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    const rc = new T.Raycaster(); rc.setFromCamera(v, this.camera);
    const hits = rc.intersectObject(this.inner, true);
    let first = null;
    for (const h of hits) {
      let o = h.object, ok = true; while (o) { if (!o.visible) { ok = false; break; } o = o.parent; }
      if (!ok || !h.object.userData.spot) continue;
      const sp = h.object.userData.spot;
      // small things sit on slopes: forgive a finger that lands on the ground just in front of them
      if (sp === 'ground' || sp === 'sea') { if (!first) first = h; continue; }
      if (!first || h.distance - first.distance < 0.35) return sp;
      break;
    }
    // or a finger that lands just beside a tiny thing on screen
    let best = null, bd = 34;
    for (const [obj, name, dy] of [[this.mailbox, 'mailbox', 0.1], [this.cat, 'cat', 0.02], [this.nell, 'nell', 0.06], [this.ship && this.ship.obj, 'ship', 0.03]]) {
      if (!obj || !obj.visible) continue;
      const p = this.screenOf(obj, dy), d = Math.hypot(p.x - (cx - rect.left), p.y - (cy - rect.top));
      if (d < bd) { bd = d; best = name; }
    }
    if (best) return best;
    return first ? first.object.userData.spot : null;
  }
  // screen position of a place (for labels)
  screenOf(obj, dy = 0.1) {
    const v = new T.Vector3(0, dy, 0); obj.updateMatrixWorld(); obj.localToWorld(v); v.project(this.camera);
    const r = this.canvas.getBoundingClientRect();
    return { x: (v.x + 1) / 2 * r.width, y: (1 - v.y) / 2 * r.height, front: v.z < 1 };
  }

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // keep the bottle comfortably in frame in portrait
    this.camera.fov = w / h < 0.8 ? 44 : 32;
    this.camera.updateProjectionMatrix();
  }
}
