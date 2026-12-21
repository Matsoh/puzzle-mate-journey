// Landet: terreng, gress, vann, foss og himmel. Fargene blandes i skyggeleggeren, så stien får skarpe,
// levende kanter og gresset alltid har samme farge som bakken det vokser på.
import * as THREE from "three";
import type { Ground } from "../ground";
import { FALL, LEVELS, POND, POOL, SEA, TABLES, TREES, pathDistance, riverHalf, riverZ, BOARD, ARENA, STAIRS, RAMP, cliffZ } from "../gaffelskogen";
import { NOISE, paint, rng, shared, split } from "./kit";

const rgb = (hex: number) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
/** Gressets farge et sted i verden – brukes av både bakken og stråene. */
const GRASS = /* glsl */ `
vec3 grassAt(vec3 w){
  float a=fbm(w.xz*.085), b=vnoise(w.xz*.42+11.);
  vec3 c=mix(${rgb(0x3f9a3a)}, ${rgb(0x86c93f)}, smoothstep(.28,.72,a));
  c=mix(c, ${rgb(0xc6dc55)}, smoothstep(.62,.9,b)*.45);
  c=mix(c, ${rgb(0x2c7a52)}, smoothstep(.55,.2,a)*.5);
  c=mix(c, mix(${rgb(0xb3c94a)}, ${rgb(0xe2b84a)}, b), smoothstep(6.,9.,w.y)*.55);
  return mix(c, mix(${rgb(0x9aa85c)}, ${rgb(0xc07ab0)}, smoothstep(.45,.8,b)), smoothstep(11.5,14.,w.y)*.42);
}`;

export function terrain(g: Ground): THREE.Group {
  const { cols, rows, heights, level } = g, n = cols * rows, step = (level.maxX - level.minX) / (cols - 1);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), mask = new Float32Array(n * 3), index = new Uint32Array((cols - 1) * (rows - 1) * 6);
  const H = (i: number, j: number) => heights[Math.max(0, Math.min(rows - 1, j)) * cols + Math.max(0, Math.min(cols - 1, i))]!;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const k = j * cols + i, x = level.minX + i * step, z = level.minZ + j * step, y = heights[k]!;
    pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
    const nx = H(i - 1, j) - H(i + 1, j), nz = H(i, j - 1) - H(i, j + 1), l = Math.hypot(nx, 2 * step, nz);
    nor[k * 3] = nx / l; nor[k * 3 + 1] = (2 * step) / l; nor[k * 3 + 2] = nz / l;
    const water = g.waterAt(x, z);
    mask[k * 3] = Math.max(0, 1 - Math.max(0, pathDistance(x, z) - 0.5) / 2.2);
    mask[k * 3 + 1] = Math.min(1, Math.max(0, (1 - nor[k * 3 + 1]!) * 3.1 - 0.35));
    mask[k * 3 + 2] = water > -99 ? Math.max(0, Math.min(1, 1 - (y - water - 0.05) / 0.55)) : 0;
  }
  let o = 0;
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) { const a = j * cols + i; index[o++] = a; index[o++] = a + cols; index[o++] = a + 1; index[o++] = a + 1; index[o++] = a + cols; index[o++] = a + cols + 1; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); geo.setAttribute("mask", new THREE.BufferAttribute(mask, 3));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  const m = paint({ vertexColors: false }, {
    rim: 0.12,
    vertexHead: "attribute vec3 mask; varying vec3 vMask; varying vec3 vW;",
    vertex: "vMask=mask; vW=position;",
    fragmentHead: `varying vec3 vMask; varying vec3 vW; ${NOISE} ${GRASS}`,
    color: `
      vec3 grass=grassAt(vW); float n1=fbm(vW.xz*.9), n2=vnoise(vW.xz*3.1);
      grass*=(.84+.24*n2)*(.9+.2*vnoise(vW.xz*vec2(9.,13.)));
      vec3 dirt=mix(${rgb(0xc99a62)}, ${rgb(0xe8c88e)}, n1); dirt=mix(dirt, ${rgb(0xa9764a)}, smoothstep(.62,.7,vnoise(vW.xz*1.6+3.))*.34);
      vec3 stone=mix(${rgb(0x8d8478)}, ${rgb(0xcdbf9f)}, smoothstep(.25,.8,fbm(vec2(vW.x*.25+vW.z*.25, vW.y*1.5))));
      stone=mix(stone, ${rgb(0x6d7489)}, smoothstep(.5,.75,vnoise(vec2(vW.x*.6-vW.z*.4, vW.y*2.6)))*.6);
      stone=mix(stone, grass*.8, smoothstep(.55,.8,n1)*.35);
      vec3 c=mix(grass, dirt, smoothstep(.42,.52,vMask.x*.9+(n1-.5)*.5));
      c=mix(c, mix(${rgb(0xe9d9a4)}, ${rgb(0xb79c66)}, n1), smoothstep(.35,.6,vMask.z+(n1-.5)*.3)*(1.-vMask.y));
      c=mix(c, stone, smoothstep(.35,.6,vMask.y+(n2-.5)*.25));
      diffuseColor.rgb=c;`,
    // Fjellet får kantete flater, gresset forblir mykt.
    normal: "vec3 facet=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))); normal=normalize(mix(normal,facet,smoothstep(.35,.7,vMask.y)*.75));",
  });
  return split(geo, m, 24);
}

/** Skal det vokse noe her? Ikke på stien, i vannet, i fjellet eller der noe står. */
export function grows(g: Ground, x: number, z: number, margin = 0): boolean {
  if (pathDistance(x, z) < 1.15 + margin) return false;
  const y = g.terrain(x, z);
  if (y < g.waterAt(x, z) + 0.25 || g.slope(x, z).tan > 0.75) return false;
  if (Math.max(Math.abs(x - BOARD.x), Math.abs(z - BOARD.z)) < 5.8 || Math.hypot(x - ARENA.x, z - ARENA.z) < ARENA.r + 0.6 || (Math.abs(x) < STAIRS.half + 0.4 && z < STAIRS.from + 1 && z > STAIRS.to)) return false;
  if (Math.abs(x - RAMP.x) < RAMP.half - 0.6 && z < RAMP.from && z > RAMP.to) return false;
  if (Math.abs(x - FALL.x) < 3.4 && z < cliffZ(x) + 1.5 && z > cliffZ(x) - 5) return false;
  for (const t of TREES) if (Math.hypot(x - t.x, z - t.z) < t.r * 1.4) return false;
  for (const t of TABLES) if (Math.hypot(x - t.x, z - t.z) < 1.3) return false;
  return true;
}

const CHUNK = 11;
export class Grass {
  readonly group = new THREE.Group();
  private readonly chunks: { mesh: THREE.Mesh; geo: THREE.InstancedBufferGeometry; full: number; x: number; z: number }[] = [];
  constructor(g: Ground, density: number) {
    const L = g.level, r = rng(4711);
    const blade = new Float32Array([-1, 0, 0, 1, 0, 0, -0.72, 0.42, 0, 0.72, 0.42, 0, -0.36, 0.78, 0, 0.36, 0.78, 0, 0, 1, 0]), idx = [0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6], up = new Float32Array(21).map((_, i) => (i % 3 === 1 ? 1 : 0));
    const mat = paint({ vertexColors: false, side: THREE.DoubleSide }, {
      rim: 0.5,
      vertexHead: `attribute vec4 at4; attribute vec4 look; varying vec3 vTone; ${NOISE} ${GRASS}`,
      vertex: `
        float t=position.y; vec3 root=at4.xyz; float hgt=at4.w;
        float gust=fbm(root.xz*.07+vec2(uTime*.23,uTime*.11));
        float lean=look.y+ (gust-.35)*.85 + .1*sin(uTime*2.3+root.x*1.7+root.z);
        vec2 dir=vec2(cos(look.x),sin(look.x)); vec2 wind=normalize(vec2(.8,.45));
        transformed=root+vec3(-dir.y*position.x*look.z,0.,dir.x*position.x*look.z);
        transformed.xz+=(dir*look.y*.5+wind*lean*.55)*t*t*hgt; transformed.y+=t*hgt*(1.-.22*lean*lean*t);
        vec2 away=root.xz-uHero.xz; float near=(1.-smoothstep(.25,1.15,length(away)))*(1.-smoothstep(.3,1.4,abs(uHero.y-root.y)));
        transformed.xz+=normalize(away+1e-4)*near*t*.55; transformed.y-=near*t*hgt*.55;
        vTone=grassAt(root)*(.64+.64*t)*(.88+.3*look.w); vTone=mix(vTone,vTone*vec3(1.25,1.18,.7),t*t*.55);`,
      fragmentHead: "varying vec3 vTone;", color: "diffuseColor.rgb=vTone;",
      // Baksiden av et strå lyses som forsiden – ellers blir annethvert strå svart.
      normal: "normal=normalize(vNormal);",
    });
    const base = mat.onBeforeCompile;
    mat.onBeforeCompile = (s, gl) => { base(s, gl); s.vertexShader = s.vertexShader.replace("#include <beginnormal_vertex>", "vec3 objectNormal=normalize(vec3(cos(look.x)*.35,1.,sin(look.x)*.35));"); };
    for (let cx = L.minX + 6; cx < L.maxX - 6; cx += CHUNK) for (let cz = L.minZ + 6; cz < L.maxZ - 4; cz += CHUNK) {
      const at4: number[] = [], look: number[] = [];
      for (let i = 0; i < CHUNK * CHUNK * density; i++) {
        const x = cx + r() * CHUNK, z = cz + r() * CHUNK;
        if (!grows(g, x, z, r() * 0.7)) continue;
        const tuft = 0.5 + 0.9 * Math.max(0, Math.sin(x * 0.7) * Math.cos(z * 0.6)), y = g.terrain(x, z);
        at4.push(x, y - 0.04, z, (0.2 + r() * 0.3) * (0.75 + tuft * 0.55)); look.push(r() * 6.283, 0.15 + r() * 0.5, 0.028 + r() * 0.026, r());
      }
      const full = at4.length / 4;
      if (!full) continue;
      const geo = new THREE.InstancedBufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(blade, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(up, 3)); geo.setIndex(idx);
      geo.setAttribute("at4", new THREE.InstancedBufferAttribute(new Float32Array(at4), 4)); geo.setAttribute("look", new THREE.InstancedBufferAttribute(new Float32Array(look), 4));
      geo.instanceCount = full;
      const y = g.terrain(cx + CHUNK / 2, cz + CHUNK / 2);
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx + CHUNK / 2, y, cz + CHUNK / 2), CHUNK * 0.95);
      const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true;
      this.group.add(mesh); this.chunks.push({ mesh, geo, full, x: cx + CHUNK / 2, z: cz + CHUNK / 2 });
    }
  }
  /** Tettere nær kameraet, tynnere langt unna, og borte helt i det fjerne. */
  update(x: number, z: number, amount: number) {
    for (const c of this.chunks) {
      const d = Math.hypot(c.x - x, c.z - z), k = d < 20 ? 1 : d < 34 ? 0.6 : d < 50 ? 0.3 : 0;
      c.mesh.visible = k > 0; c.geo.instanceCount = Math.floor(c.full * k * amount);
    }
  }
}

export class Water {
  readonly group = new THREE.Group();
  readonly uniforms = { uTime: shared.uTime, uSun: shared.uSun, uSky: shared.uSky, uHero: shared.uHero, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 } };
  constructor(g: Ground) {
    this.group.add(this.body(g, SEA, -46, 46, (x) => [riverZ(x) - riverHalf(x) - 2.6, riverZ(x) + riverHalf(x) + 2.6], 1));
    for (const p of [POND, POOL]) this.group.add(this.body(g, p.level, p.x - p.r - 1, p.x + p.r + 1, (x) => { const s = Math.sqrt(Math.max(0, (p.r + 1) ** 2 - (x - p.x) ** 2)); return [p.z - s, p.z + s]; }, 0.25));
    this.group.add(this.fall());
  }
  private surface(): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `attribute float depth; attribute float flow; varying vec3 vW; varying float vD,vF; uniform float uTime;
        void main(){ vec3 p=position; p.y+=.035*sin(p.x*.9+uTime*1.4)+.03*sin(p.z*1.3-uTime*1.1); vW=p; vD=depth; vF=flow; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: /* glsl */ `varying vec3 vW; varying float vD,vF; uniform float uTime; uniform vec3 uSun,uSky,uHero,fogColor; uniform float fogDensity; ${NOISE}
        float waves(vec2 p){ return fbm(p*.55+vec2(uTime*.32*vF,uTime*.07))+.6*vnoise(p*1.7-vec2(uTime*.5*vF,uTime*.16)); }
        void main(){
          vec3 V=normalize(cameraPosition-vW); float e=.12; float h=waves(vW.xz);
          vec3 N=normalize(vec3(h-waves(vW.xz+vec2(e,0.)),.34,h-waves(vW.xz+vec2(0.,e))));
          float fr=pow(1.-max(0.,dot(N,V)),3.2);
          float deep=smoothstep(.05,1.7,vD+(h-.8)*.25);
          vec3 c=mix(${rgb(0x7ff0d8)}, ${rgb(0x0f8fb4)}, deep); c=mix(c, ${rgb(0x0a4f86)}, smoothstep(1.2,2.6,vD)*.6);
          float web=vnoise(vW.xz*1.5+vec2(uTime*.35*vF,0.))+vnoise(vW.xz*1.5-vec2(uTime*.2,uTime*.24)+9.); web=1.-abs(web-1.); c+=${rgb(0xbffcf0)}*pow(web,11.)*(1.-deep*.6)*.4;
          c=mix(c, mix(uSky,vec3(.3,.62,.5),.45), fr*.55);
          float spec=pow(max(0.,dot(reflect(-uSun,N),V)),90.); c+=vec3(1.,.93,.75)*spec*3.2;
          float foam=smoothstep(.34,.0,vD+.16*sin(uTime*1.3+vW.x*.8+vW.z*.6)+(vnoise(vW.xz*3.2+uTime*.3)-.5)*.35);
          float ringd=length(vW.xz-uHero.xz); float ring=(1.-smoothstep(.0,.09,abs(fract(ringd*.9-uTime*1.1)-.5)-.36))*smoothstep(1.9,.4,ringd)*step(abs(uHero.y-vW.y),.9);
          foam=max(foam,ring*.6); c=mix(c,vec3(1.),foam*.85);
          float a=mix(.62,.93,deep); a=max(a,fr); a=max(a,foam*.9); a*=smoothstep(-.02,.05,vD);
          float f=1.-exp(-pow(fogDensity*length(cameraPosition-vW),2.)); gl_FragColor=vec4(mix(c,fogColor,f),a);
        }`,
    });
  }
  private body(g: Ground, level: number, x0: number, x1: number, range: (x: number) => [number, number], flow: number): THREE.Mesh {
    const s = flow > 0.5 ? 0.9 : 0.5, nx = Math.ceil((x1 - x0) / s), nz = flow > 0.5 ? 34 : 24, pos: number[] = [], depth: number[] = [], fl: number[] = [], idx: number[] = [];
    for (let i = 0; i <= nx; i++) { const x = x0 + (i / nx) * (x1 - x0), [a, b] = range(x); for (let j = 0; j <= nz; j++) { const z = a + (j / nz) * (b - a); pos.push(x, level, z); depth.push(level - g.terrain(x, z)); fl.push(flow); } }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = i * (nz + 1) + j, b = a + nz + 1; if (Math.max(depth[a]!, depth[a + 1]!, depth[b]!, depth[b + 1]!) > -0.3) idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("depth", new THREE.Float32BufferAttribute(depth, 1)); geo.setAttribute("flow", new THREE.Float32BufferAttribute(fl, 1)); geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, this.surface()); mesh.renderOrder = 2;
    return mesh;
  }
  /** Bekken på Høydene som renner over hella og faller ned i dammen. */
  private fall(): THREE.Mesh {
    const pts: [number, number][] = [[LEVELS.cliff - 0.28, -51], [LEVELS.cliff - 0.24, -44], [LEVELS.cliff - 0.24, -38.6], [LEVELS.cliff - 0.24, -33], [LEVELS.cliff - 0.34, -32.1], [LEVELS.cliff - 1.1, -31.55], [LEVELS.cliff - 3, -31.2], [POND.level + 1.2, -30.95], [POND.level - 0.3, -30.8]];
    const pos: number[] = [], uv: number[] = [], idx: number[] = [], n = 14; let len = 0;
    pts.forEach(([y, z], i) => {
      if (i) len += Math.hypot(y - pts[i - 1]![0], z - pts[i - 1]![1]);
      const half = i < 3 ? 1.25 : FALL.half * (i > 5 ? 1.12 : 1), sx = i < 4 ? 0.5 * Math.sin(z * 0.4) * (i < 3 ? 1 : 0.4) : 0;
      for (let j = 0; j <= n; j++) { const u = j / n; pos.push(FALL.x + sx + (u - 0.5) * 2 * half, y + (i > 4 ? 0 : -0.1 * Math.pow(Math.abs(u - 0.5) * 2, 4)), z + (i > 4 ? 0.28 * Math.cos((u - 0.5) * 3) : 0)); uv.push(u, len); }
      if (i) for (let j = 0; j < n; j++) { const a = (i - 1) * (n + 1) + j, b = a + n + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    });
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: "varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }",
      fragmentShader: /* glsl */ `varying vec2 vUv; varying vec3 vW; uniform float uTime,fogDensity; uniform vec3 fogColor; ${NOISE}
        void main(){ float drop=smoothstep(7.6,6.6,vW.y); float sp=mix(1.1,4.6,drop); vec2 q=vec2(vUv.x*mix(5.,7.,drop),vUv.y*mix(1.1,.55,drop)-uTime*sp*mix(.6,.5,drop));
          float s=fbm(q)*.7+vnoise(q*vec2(3.,1.4))*.4; vec3 c=mix(${rgb(0x37a9c9)}, vec3(1.), smoothstep(.5,.86,s)*mix(.3,1.,drop)); c=mix(c,vec3(1.),drop*.25+smoothstep(3.2,1.3,vW.y)*.5);
          float edge=smoothstep(0.,.09,vUv.x)*smoothstep(1.,.91,vUv.x); float a=mix(.72,.86,s)*edge; a*=1.-.35*drop*smoothstep(.55,.3,s);
          float f=1.-exp(-pow(fogDensity*length(cameraPosition-vW),2.)); gl_FragColor=vec4(mix(c*1.12,fogColor,f),a); }`,
    }));
    mesh.renderOrder = 3;
    return mesh;
  }
}

/** Himmel med sol og myke skyer, og blå fjell i det fjerne. */
export function sky(): THREE.Group {
  const group = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uTime: shared.uTime, uSun: shared.uSun },
    vertexShader: "varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }",
    fragmentShader: /* glsl */ `varying vec3 vD; uniform float uTime; uniform vec3 uSun; ${NOISE}
      void main(){ vec3 d=normalize(vD); float h=d.y; vec3 c=mix(${rgb(0xfff0cf)}, ${rgb(0x8fd4f2)}, smoothstep(-.03,.24,h)); c=mix(c, ${rgb(0x2f86d6)}, smoothstep(.16,.85,h));
        float s=max(0.,dot(d,uSun)); c+=${rgb(0xffe3a6)}*(pow(s,9.)*.28+pow(s,64.)*.5)+vec3(1.,.95,.8)*smoothstep(.9988,.9994,s)*5.;
        vec2 q=d.xz/(max(h,.02)+.32)*1.55+vec2(uTime*.006,0.); float n=fbm(q*1.2)*.72+fbm(q*3.1+4.)*.34; float cl=smoothstep(.5,.72,n)*smoothstep(.0,.16,h); float lit=smoothstep(.45,.95,fbm(q*1.2+uSun.xz*.22)*.72+.3);
        c=mix(c, mix(vec3(1.02,.99,.96), ${rgb(0xa9bfe0)}, lit*.7), cl*.9); gl_FragColor=vec4(c,1.); }`,
  }));
  dome.frustumCulled = false; dome.renderOrder = -10;
  group.add(dome);
  const r = rng(77);
  [[230, 46, 0x8fb7d8], [180, 30, 0x7aa7c0], [140, 19, 0x6d9d9a]].forEach(([rad, h, col], layer) => {
    const pos: number[] = [], idx: number[] = [], n = 90;
    for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, y = h! * (0.35 + 0.65 * Math.abs(Math.sin(a * (3 + layer) + layer * 2) * Math.cos(a * (5 - layer)))) * (0.8 + r() * 0.4); pos.push(Math.sin(a) * rad!, -14, Math.cos(a) * rad!, Math.sin(a) * rad!, y, Math.cos(a) * rad!); if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthWrite: false, fog: false, vertexShader: "varying float vY; void main(){ vY=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: `varying float vY; void main(){ gl_FragColor=vec4(mix(${rgb(0xe9f0e6)}, ${rgb(col!)}, smoothstep(-8.,${(h! * 0.8).toFixed(1)},vY)),1.); }` }));
    m.renderOrder = -9 + layer; m.frustumCulled = false; group.add(m);
  });
  return group;
}
