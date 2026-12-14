import * as THREE from 'three';

export interface ParticleEmit {
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  color: THREE.ColorRepresentation;
  size: number;
  life: number;
  gravity?: number;
  drag?: number;
  /** 生命周期内尺寸增长倍率（0 = 不变，1 = 末态翻倍）。 */
  growth?: number;
  alpha?: number;
  fadeIn?: number;
}

const VERTEX = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aAlpha;
  uniform float uScale;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    vColor = aColor;
    vAlpha = aAlpha;
    float size = aSize * uScale / max(0.12, -mv.z);
    gl_PointSize = clamp(size, 0.0, 340.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uTexture;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 tex = texture2D(uTexture, gl_PointCoord);
    float a = tex.a * vAlpha;
    if (a < 0.003) discard;
    gl_FragColor = vec4(vColor * tex.rgb, a);
  }
`;

/** CPU 更新的点精灵粒子池：火花、烟尘、余烬、萤火共用一套实现。 */
export class ParticlePool {
  readonly points: THREE.Points;
  private readonly capacity: number;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;

  private readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private readonly sizes: Float32Array;
  private readonly alphas: Float32Array;

  private readonly vel: Float32Array;
  private readonly life: Float32Array;
  private readonly maxLife: Float32Array;
  private readonly baseSize: Float32Array;
  private readonly growth: Float32Array;
  private readonly gravity: Float32Array;
  private readonly drag: Float32Array;
  private readonly baseAlpha: Float32Array;
  private readonly fadeIn: Float32Array;
  private readonly baseColor: Float32Array;
  private readonly alive: Uint8Array;
  private cursor = 0;
  private aliveCount = 0;

  constructor(
    scene: THREE.Scene,
    options: { capacity: number; texture: THREE.Texture; blending?: THREE.Blending; opacity?: number; renderOrder?: number },
  ) {
    this.capacity = options.capacity;
    const n = options.capacity;
    this.positions = new Float32Array(n * 3);
    this.colors = new Float32Array(n * 3);
    this.sizes = new Float32Array(n);
    this.alphas = new Float32Array(n);
    this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    this.maxLife = new Float32Array(n);
    this.baseSize = new Float32Array(n);
    this.growth = new Float32Array(n);
    this.gravity = new Float32Array(n);
    this.drag = new Float32Array(n);
    this.baseAlpha = new Float32Array(n);
    this.fadeIn = new Float32Array(n);
    this.baseColor = new Float32Array(n * 3);
    this.alive = new Uint8Array(n);

    this.geometry = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(this.positions, 3);
    const colAttr = new THREE.BufferAttribute(this.colors, 3);
    const sizeAttr = new THREE.BufferAttribute(this.sizes, 1);
    const alphaAttr = new THREE.BufferAttribute(this.alphas, 1);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    colAttr.setUsage(THREE.DynamicDrawUsage);
    sizeAttr.setUsage(THREE.DynamicDrawUsage);
    alphaAttr.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', posAttr);
    this.geometry.setAttribute('aColor', colAttr);
    this.geometry.setAttribute('aSize', sizeAttr);
    this.geometry.setAttribute('aAlpha', alphaAttr);

    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        uTexture: { value: options.texture },
        uScale: { value: 600 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: options.blending ?? THREE.AdditiveBlending,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = options.renderOrder ?? 10;
    scene.add(this.points);
  }

  setProjection(drawingBufferHeight: number, projectionY: number): void {
    this.material.uniforms.uScale.value = drawingBufferHeight * 0.5 * projectionY;
  }

  emit(p: ParticleEmit): void {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.capacity;
    if (!this.alive[i]) this.aliveCount += 1;

    const c = new THREE.Color(p.color);
    this.positions[i * 3] = p.x;
    this.positions[i * 3 + 1] = p.y;
    this.positions[i * 3 + 2] = p.z;
    this.vel[i * 3] = p.vx ?? 0;
    this.vel[i * 3 + 1] = p.vy ?? 0;
    this.vel[i * 3 + 2] = p.vz ?? 0;
    this.baseColor[i * 3] = c.r;
    this.baseColor[i * 3 + 1] = c.g;
    this.baseColor[i * 3 + 2] = c.b;
    this.colors[i * 3] = c.r;
    this.colors[i * 3 + 1] = c.g;
    this.colors[i * 3 + 2] = c.b;
    this.life[i] = p.life;
    this.maxLife[i] = p.life;
    this.baseSize[i] = p.size;
    this.sizes[i] = p.size;
    this.growth[i] = p.growth ?? 0;
    this.gravity[i] = p.gravity ?? 0;
    this.drag[i] = p.drag ?? 0;
    this.baseAlpha[i] = p.alpha ?? 1;
    this.fadeIn[i] = p.fadeIn ?? 0.08;
    this.alphas[i] = this.fadeIn[i] > 0 ? 0 : this.baseAlpha[i];
    this.alive[i] = 1;
  }

  clear(): void {
    this.alive.fill(0);
    this.alphas.fill(0);
    this.sizes.fill(0);
    this.aliveCount = 0;
    this.cursor = 0;
    const a = this.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
    const s = this.geometry.getAttribute('aSize') as THREE.BufferAttribute;
    a.needsUpdate = true;
    s.needsUpdate = true;
  }

  update(dt: number): void {
    if (this.aliveCount === 0) return;
    let alive = 0;
    for (let i = 0; i < this.capacity; i++) {
      if (!this.alive[i]) continue;
      const life = this.life[i] - dt;
      if (life <= 0) {
        this.alive[i] = 0;
        this.alphas[i] = 0;
        this.sizes[i] = 0;
        continue;
      }
      this.life[i] = life;
      const k = 1 - life / this.maxLife[i];
      const drag = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i * 3] *= drag;
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * drag - this.gravity[i] * dt;
      this.vel[i * 3 + 2] *= drag;
      this.positions[i * 3] += this.vel[i * 3] * dt;
      this.positions[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.positions[i * 3 + 2] += this.vel[i * 3 + 2] * dt;

      const fadeIn = this.fadeIn[i];
      const attack = fadeIn > 0 ? Math.min(1, k / fadeIn) : 1;
      const decay = Math.pow(1 - k, 1.25);
      this.alphas[i] = this.baseAlpha[i] * attack * decay;
      this.sizes[i] = this.baseSize[i] * (1 + this.growth[i] * k);
      alive += 1;
    }
    this.aliveCount = alive;
    (this.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.geometry.getAttribute('aColor') as THREE.BufferAttribute).needsUpdate = true;
    (this.geometry.getAttribute('aSize') as THREE.BufferAttribute).needsUpdate = true;
    (this.geometry.getAttribute('aAlpha') as THREE.BufferAttribute).needsUpdate = true;
  }
}
