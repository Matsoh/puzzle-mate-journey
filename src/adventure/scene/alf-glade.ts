import * as THREE from "three";
import type { AlfRig } from "./alf";
import { at, branch, merge, mixed, paint, rng, shared, tint } from "./kit";
import type { Post } from "./post";

// Den fjerne skogen tegnes én gang i myke lag. Nær kameraet er alt på bakken i 3D.
function canopy() {
  const el = document.createElement("canvas");
  el.width = 1152;
  el.height = 768;
  const ctx = el.getContext("2d")!,
    r = rng(83);
  const light = ctx.createRadialGradient(661, 117, 30, 616, 325, 493);
  light.addColorStop(0, "#fffcc5");
  light.addColorStop(0.41, "#90b881");
  light.addColorStop(0.91, "#245856");
  light.addColorStop(1, "#122e2f");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 1152, 768);
  function dot(x: number, y: number, rad: number, c: string) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < 14; i++) {
      const x = r.range(-60, 1212);
      if (Math.abs(x - 570) < 120 && k > 0) continue;
      ctx.lineWidth = r.range(10, 28) * (k + 1);
      ctx.strokeStyle = ["#3c69692e", "#2644446c", "#152d2780"][k]!;
      ctx.beginPath();
      ctx.moveTo(x, 777);
      ctx.quadraticCurveTo(x + r.range(-44, 44), 253, x + r.range(-129, 129), -30);
      ctx.stroke();
    }
    for (let i = 0; i < 245; i++) {
      const x = r.range(0, 1152),
        y = r.range(-40, 795);
      if (y < 510 && Math.abs(x - 560) < 170 + k * 35 && y > 50) continue;
      dot(
        x,
        y,
        r.range(4, 50),
        r.pick(["#24483274", "#50864368", "#1c393762", "#c8ca5168", "#00403554"]),
      );
    }
  }
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = "#fffab52e";
    const x = r.range(495, 836);
    ctx.beginPath();
    ctx.moveTo(x, -25);
    ctx.lineTo(x - 440, 760);
    ctx.lineTo(x - 325, 760);
    ctx.closePath();
    ctx.fill();
  }
  const glow = ctx.createRadialGradient(632, 3, 0, 640, 50, 483);
  glow.addColorStop(0, "#ffed99de");
  glow.addColorStop(1, "#e8ffa000");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1152, 768);
  const soft = document.createElement("canvas");
  soft.width = 288;
  soft.height = 192;
  const pen = soft.getContext("2d")!;
  pen.drawImage(el, 0, 0, 288, 192);
  ctx.filter = "blur(6px)";
  ctx.drawImage(soft, -20, -13, 1192, 794);
  ctx.filter = "none";
  for (let i = 0; i < 490; i++) {
    const x = r.range(0, 1152),
      y = r.range(0, 768);
    const radius = r.range(1, 15);
    dot(x, y, radius, r.pick(["#ffde7329", "#fffad633", "#c4ea8b22", "#ffffeb46"]));
  }
  const map = new THREE.CanvasTexture(el);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function clearing() {
  const parts: THREE.BufferGeometry[] = [],
    r = rng(13);
  function moss(x: number, z: number) {
    const d = x * x + z * z;
    return -0.028 * d;
  }
  const base = at(new THREE.SphereGeometry(1, 52, 20), 0, -0.72, 0, 0, 0, 0, [3.56, 0.72, 3.56]);
  parts.push(tint(base, ({ x, z }) => mixed(0x233725, 0x84a43a, 0.46 + 0.42 * sin(4 * x + z))));
  for (let i = 0; i < 205; i++) {
    const x = r.range(-3.3, 3.3),
      z = r.range(-1, 0.84);
    if (Math.abs(x) < 0.58 && z > -0.45) continue;
    const y = moss(x, z);
    parts.push(
      tint(
        at(
          new THREE.IcosahedronGeometry(r.range(0.06, 0.24), 0),
          x,
          y - 0.023,
          z,
          0,
          i,
          0,
          [1, 0.58, 1],
        ),
        (p) => mixed(0x244027, 0xa7bd42, 0.21 + (p.y - y) * 5),
      ),
    );
  }
  for (const sign of [-1, 1]) {
    // Små gressbuer langs en mosekledd rot.
    for (let i = 0; i < 290; i++) {
      const x = sign * r.range(0.49, 3.25),
        z = r.range(-1.22, 0.93),
        h = r.range(0.042, 0.24),
        y = moss(x, z) + 0.025;
      parts.push(
        tint(
          at(
            new THREE.ConeGeometry(0.022, h, 3),
            x,
            y + h * 0.41,
            z,
            r.range(-0.4, 0.44),
            i,
            r.range(-0.61, 0.64),
          ),
          (p) => mixed(0x446225, 0xd6d75a, (p.y - y) / h),
        ),
      );
    }
    for (let i = 0; i < 13; i++) {
      const x = sign * r.range(0.78, 2.9),
        z = r.range(-1.6, 0.36),
        y = moss(x, z) + 0.044,
        h = r.range(0.23, 0.72);
      const end = x + sign * h * 0.42;
      parts.push(
        tint(
          branch(
            [
              [x, y, z, 0.018],
              [x, y + h * 0.53, z, 0.012],
              [end, y + h, z, 0.006],
            ],
            4,
          ),
          0x8b9c38,
        ),
      );
      for (let j = 0; j < 7; j++) {
        const u = j / 7;
        for (const a of [-1, 1]) {
          parts.push(
            tint(
              at(
                new THREE.SphereGeometry(1, 6, 4),
                x + sign * h * 0.4 * u * u + a * 0.063,
                y + h * (u + 0.09),
                z,
                0,
                0,
                -a * 1.05,
                [0.031, 0.132 - u * 0.048, 0.015],
              ),
              (p) => mixed(0x216246, 0xc2cc46, (p.y - y) / h),
            ),
          );
        }
      }
    }
    for (let i = 0; i < 6; i++) {
      const x = sign * (i ? r.range(0.62, 2.45) : 1.12),
        z = i ? r.range(-0.65, 0.49) : 0.12;
      const y = moss(x, z),
        h = i ? r.range(0.12, 0.332) : sign > 0 ? 0.443 : 0.305;
      parts.push(
        tint(
          at(
            new THREE.CylinderGeometry(0.09, 0.145, 1, 9),
            x,
            y + h * 0.46,
            z,
            0,
            0,
            -sign * 0.09,
            h,
          ),
          0xffdea3,
        ),
      );
      const cap = at(new THREE.SphereGeometry(1, 20, 12), x, y + h, z, 0, 0, 0.14 * sign, [
        h * 0.61,
        h * 0.3,
        h * 0.58,
      ]);
      parts.push(tint(cap, ({ y: py }) => mixed(0xffd98c, 0xe94317, ((py - y - h) / h) * 5)));
      for (let j = 0; j < 8; j++) {
        const a = j * 2.4,
          rad = r.range(0.11, 0.45);
        parts.push(
          tint(
            at(
              new THREE.SphereGeometry(h * 0.057, 7, 4),
              x + sin(a) * rad * h,
              y + h * (1.29 - rad * rad * 0.4 + 0.14 * sign * sin(a) * rad),
              z + cos(a) * rad * h,
            ),
            0xffebbb,
          ),
        );
      }
    }
  }
  return new THREE.Mesh(merge(parts), paint({}, { rim: 0.18, fill: 0.08 }));
}
const { sin, cos } = Math;

// Liten fugl i mosen som i referansen. Kun en del av kulissene.
function wren() {
  const pieces: THREE.BufferGeometry[] = [];
  const blue = 0x29526a,
    navy = 0x122d40;
  pieces.push(
    tint(
      at(new THREE.SphereGeometry(1, 18, 12), 0, 0.194, 0, 0, 0, 0.56, [0.138, 0.176, 0.128]),
      ({ x, y }) => mixed(blue, 0xeeb474, THREE.MathUtils.smoothstep(x - y * 0.35, -0.074, 0.011)),
    ),
  );
  pieces.push(
    tint(at(new THREE.SphereGeometry(0.107, 16, 12), 0.061, 0.334, 0), ({ y }) =>
      mixed(navy, 0x447787, (y - 0.25) * 5),
    ),
  );
  pieces.push(
    tint(at(new THREE.ConeGeometry(0.033, 0.119, 8), 0.213, 0.328, 0, 0, 0, -1.62), 0x6e3d18),
  );
  for (const s of [-1, 1]) {
    pieces.push(tint(at(new THREE.SphereGeometry(0.023, 10, 8), 0.097, 0.35, s * 0.094), 0x0c1215));
    pieces.push(
      tint(at(new THREE.SphereGeometry(0.007, 7, 5), 0.102, 0.359, s * 0.113), 0xfff7d1, 0.88),
    );
    pieces.push(
      tint(
        at(
          new THREE.SphereGeometry(1, 12, 8),
          -0.062,
          0.195,
          s * 0.085,
          0,
          0,
          0.55,
          [0.083, 0.144, 0.043],
        ),
        ({ x }) => mixed(navy, 0x458499, 0.6 + 3 * x),
      ),
    );
    pieces.push(
      tint(
        branch(
          [
            [-0.077, 0.149, 0, 0.044],
            [-0.19, 0.181, s * 0.04, 0.033],
            [-0.318, 0.29, s * 0.05, 0.003],
          ],
          6,
        ),
        blue,
      ),
    );
    pieces.push(
      tint(
        branch(
          [
            [0.016, 0.116, s * 0.051, 0.01],
            [0.045, 0.008, s * 0.054, 0.009],
            [0.097, 0.004, s * 0.054, 0.004],
          ],
          5,
        ),
        0x6b4222,
      ),
    );
  }
  const bird = new THREE.Mesh(merge(pieces), paint({}, { glow: true, fill: 0.14 }));
  bird.position.set(-0.638, 0.007, 0.361);
  return bird;
}

export class AlfGlade {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(20, 1, 0.1, 50);
  private readonly pivot = new THREE.Group();
  private readonly trees = canopy();
  private readonly sky = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { map: { value: this.trees }, frame: { value: new THREE.Vector3() } },
      depthTest: false,
      depthWrite: false,
      vertexShader: "varying vec2 v; void main(){v=position.xy;gl_Position=vec4(v,1.,1.);}",
      fragmentShader: `varying vec2 v;uniform sampler2D map; uniform vec3 frame;
      void main(){
        vec2 uv=(v-frame.xy)*vec2(frame.z,1.);
        gl_FragColor=vec4(texture2D(map,uv*vec2(.31,.49)+.5).rgb*.66,1.);
      }`,
    }),
  );
  private readonly ground = clearing();
  private readonly shade = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 1.06),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        "varying vec2 p; void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 p;void main(){gl_FragColor=vec4(.009,.013,.004,.81*exp(-dot(p,p)*6.2));}",
    }),
  );
  private readonly bird = wren();
  private readonly dust: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  angle = -0.09;
  private current = this.angle;
  zoom = false;
  private close = 0;
  constructor(private reduced: boolean) {
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -100;
    this.shade.rotation.x = -Math.PI / 2;
    this.shade.position.y = 0.013;
    const sun = new THREE.DirectionalLight(0xffe4be, 1.87),
      rim = new THREE.DirectionalLight(0xffefb6, 3.68);
    sun.position.set(3.8, 3.8, 4.2);
    rim.position.set(-2, 3, -3.5);
    const fill = new THREE.HemisphereLight(0xdeeeff, 0xffc38c, 1.39);
    const r = rng(411),
      motes = [];
    for (let i = 0; i < 85; i++)
      motes.push(new THREE.Vector3(r.range(-3.5, 3.5), r.range(-0.5, 4.6), r.range(-3, 0.22)));
    this.dust = new THREE.Points(
      new THREE.BufferGeometry().setFromPoints(motes),
      new THREE.PointsMaterial({ color: 0xffed91, size: 0.079 }),
    );
    this.scene.add(
      this.sky,
      this.ground,
      this.shade,
      this.dust,
      this.bird,
      this.pivot,
      sun,
      rim,
      fill,
    );
  }
  step(dt: number) {
    const k = this.reduced ? 1 : 1 - Math.exp(-11 * dt);
    this.current += (this.angle - this.current) * k;
    this.close += (Number(this.zoom) - this.close) * k;
  }
  draw(rig: AlfRig, post: Post, width: number, height: number, time: number) {
    // Utsnittet følger den ledige delen ved siden av kortet, også på stående mobil.
    const stacked = width < 660 && height >= width;
    const w = stacked ? width : width - Math.min(464, width * 0.46),
      h = stacked ? height * 0.51 : height;
    const lift = Math.min(h * 0.2, THREE.MathUtils.clamp(68 - h * 0.083, 0, 44));
    const x = w / width - 1,
      y = 1 - (h - lift) / height;
    const zoom = this.close;
    const frame = THREE.MathUtils.lerp(
      Math.max((rig.heightLocal * 1.23 * h) / (h - lift), (2.38 * h) / w),
      Math.max(2.04, (1.49 * h) / w),
      zoom,
    );
    const focus = THREE.MathUtils.lerp(rig.heightLocal * 0.49, rig.eyeLevel + 0.08, zoom);
    const camera = this.camera,
      depth = 10 - zoom * 3;
    camera.aspect = width / height;
    camera.fov = (2 * Math.atan((frame * height) / h / (2 * depth)) * 180) / Math.PI;
    camera.position.set(0, focus + 0.61 * (1 - zoom), depth);
    camera.lookAt(0, focus, 0);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = -x;
    camera.projectionMatrix.elements[9] = -y;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    this.sky.material.uniforms["frame"]!.value.set(x, y, width / height);
    if (!this.reduced) this.dust.position.set(0.09 * sin(time * 0.55), 0.27 * cos(time * 0.31), 0);
    if (!this.reduced) {
      this.bird.rotation.z =
        0.056 * sin(time * 2.4) + 0.122 * Math.pow(Math.max(0, sin(time * 1.53)), 8);
      this.bird.rotation.y = -0.11 + 0.38 * sin(time * 0.95);
    }
    this.pivot.rotation.y = this.current;
    this.pivot.scale.setScalar(1 / rig.figure.scale.y);
    const tint = post.tint.clone(),
      cloud = shared.uCloud.value,
      glow = shared.uGlow.value;
    shared.uCloud.value = 0;
    shared.uGlow.value = 1;
    post.tint.set(1, 1, 1);
    this.pivot.add(rig.figure);
    try {
      post.render(this.scene, camera, time);
    } finally {
      rig.group.add(rig.figure);
      shared.uCloud.value = cloud;
      shared.uGlow.value = glow;
      post.tint.copy(tint);
    }
  }
  dispose() {
    this.trees.dispose();
    for (const m of [this.sky, this.shade, this.ground, this.dust, this.bird]) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}
