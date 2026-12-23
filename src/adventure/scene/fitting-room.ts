import * as THREE from "three";
import { shared } from "./kit";
import type { Post } from "./post";

// Prøverommet bruker samme kameraformat, figur og tegnebuffer som skogen.
// Egen scene gjør at trær, blåklokker og forbipasserende aldri skjuler plagget.
export class FittingRoom {
  readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(20, 1, 0.12, 100);
  private readonly podium = new THREE.Group();
  private readonly backdrop = new THREE.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: {
      frame: { value: new THREE.Vector3() },
      clock: { value: 0 },
    },
    vertexShader: `varying vec2 pos; void main(){pos=position.xy; gl_Position=vec4(pos,1.,1.);}`,
    fragmentShader: `
      varying vec2 pos;
      uniform vec3 frame; uniform float clock;
      float rnd(vec2 uv){return fract(sin(dot(uv,vec2(91.41,73.87)))*12718.6);}
      void main(){
        vec2 p=(pos-frame.xy)*vec2(frame.z,1.);
        float d=length(p);
        vec3 color=mix(vec3(.005,.014,.032),vec3(.055,.235,.216),exp(-1.93*d*d));
        float beams=pow(.5+.5*sin(15.*p.x-3.*p.y+sin(12.*p.x)+.14*sin(clock*.4)),2.);
        color+=vec3(.018,.021,.035)*beams*smoothstep(-.55,1.,p.y);
        float radius=frame.y>.3?.445:.87;
        float arc=abs(length(vec2(p.x,max(-.18,p.y)))-radius);
        float gold=1.-smoothstep(.001,.005,arc);
        gold+=.46*(1.-smoothstep(.0,.004,abs(arc-.028)));
        color+=gold*vec3(.58,.33,.085)*smoothstep(-.25,.73,p.y);
        vec2 g=p*6.+vec2(.0,clock*.048);
        float seed=rnd(floor(g));
        vec2 uv=fract(g)-.5+.5*vec2(seed-.5,rnd(floor(g)+17.)-.5);
        float dust=1.-smoothstep(.0,.016+.24*pow(seed,12.),length(uv));
        color+=vec3(.87,.6,.21)*dust*(.23+.14*sin(clock+seed*52.))*smoothstep(.1,.55,d);
        color*=1.-.44*smoothstep(.47,.93,-p.y);
        gl_FragColor=vec4(color,1.);
      }`,
  });
  constructor(private readonly reduced: boolean) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.backdrop);
    wall.frustumCulled = false;
    wall.renderOrder = -10;
    this.scene.add(wall, this.podium);
    const key = new THREE.DirectionalLight(0xffeed7, 2.13),
      rim = new THREE.DirectionalLight(0xffd3a1, 2.54);
    key.position.set(-2.6, 3.4, 4);
    rim.position.set(1, 2, -4);
    this.scene.add(new THREE.HemisphereLight(0xe0eeff, 0xcbbfc1, 1.35), key, rim);
    const tier = (radius: number, y: number, h: number, c: number) => {
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, h, 72),
        new THREE.MeshStandardMaterial({ color: c, roughness: 0.46 }),
      );
      mesh.position.y = y;
      this.podium.add(mesh);
    };
    tier(0.943, -0.105, 0.126, 0x20313e);
    tier(0.972, -0.149, 0.026, 0xd49a48);
    tier(0.973, -0.04, 0.041, 0xe4a64d);
    tier(0.937, -0.012, 0.024, 0x24555c);
    const circle = new THREE.Mesh(
      new THREE.RingGeometry(0.839, 0.852, 72),
      new THREE.MeshBasicMaterial({ color: 0xffd27b }),
    );
    circle.rotation.x = -Math.PI * 0.5;
    circle.position.y = 0.002;
    const shade = new THREE.Mesh(
      new THREE.PlaneGeometry(1.87, 1.55),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: `varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec2 q;void main(){gl_FragColor=vec4(.001,.004,.008,.87*pow(max(.0,1.-dot(q,q)),3.));}`,
      }),
    );
    shade.rotation.x = -Math.PI * 0.5;
    shade.position.y = 0.003;
    this.podium.add(circle, shade);
  }

  draw(body: THREE.Group, post: Post, width: number, height: number, time: number, close: boolean) {
    // Centre in the portion of the screen left by the actual wardrobe panel.
    if (!width || !height) return;
    const camera = this.camera,
      wide = width > height,
      aspect = width / height;
    const panel = wide ? Math.min(height <= 460 ? 400 : 430, width * (height <= 460 ? 0.5 : 0.46)) + 16 : 0;
    const frameX = wide ? -panel / width : 0,
      frameY = wide ? 0.055 : 0.524;
    const span = wide ? Math.min(1, ((width - panel) / height) * 1.31) : Math.min(0.5, aspect * 1.1);
    const view = (close ? 1.91 : 3.04) / Math.max(0.12, span);
    const x = frameX * view * aspect * 0.5,
      y = (close ? 1.24 : 1.12) - frameY * view * 0.5;
    camera.aspect = aspect;
    camera.position.set(0, y + 0.115 * view, view / (2 * Math.tan(Math.PI / 18)));
    camera.lookAt(0, y, 0);
    camera.updateProjectionMatrix();
    this.podium.position.x = x;
    body.position.set(x, 0, 0);
    body.rotation.y += Math.atan2(-x, camera.position.z);
    this.backdrop.uniforms["frame"]!.value.set(frameX, frameY, aspect);
    this.backdrop.uniforms["clock"]!.value = this.reduced ? 0 : time;
    const cloud = shared.uCloud.value,
      light = shared.uGlow.value,
      glow = post.glow;
    shared.uCloud.value = 0;
    shared.uGlow.value = 0.82;
    post.glow = 0.19;
    post.render(this.scene, camera, time);
    shared.uCloud.value = cloud;
    shared.uGlow.value = light;
    post.glow = glow;
    body.rotation.y -= Math.atan2(-x, camera.position.z);
  }

  dispose() {
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
  }
}
