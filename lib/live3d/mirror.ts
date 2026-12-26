import * as THREE from "three";

const FLIP = new THREE.Matrix4().makeScale(1, -1, 1);

/** A picture of a scene as something flat and level would reflect it: taken from as far below it as the camera is above. */
export class Mirror {
  readonly rt: THREE.WebGLRenderTarget;
  /** Turns a place in the scene into a place in the picture. */
  readonly place = { value: new THREE.Matrix4() };
  readonly seen: { value: THREE.Texture };
  private eye = new THREE.PerspectiveCamera();
  constructor(
    /** How many of the screen's dots it has, each way. */
    private share: number,
    /**
     * `raw` light, for a surface that adds it up itself. Otherwise the colours are as they are on the screen, which lets
     * three.js draw both pictures with the same shaders: two sets, swapped twice a frame, cost a phone dearly.
     */
    raw = false,
  ) {
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: raw ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: raw ? 4 : 2, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    if (!raw) {
      this.rt.texture.colorSpace = THREE.SRGBColorSpace;
      // Kept as written: left to itself the picture would be decoded on the way out, and smoothing its edges would fail.
      this.rt.texture.internalFormat = "RGBA8";
      (this.rt as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true;
    }
    this.seen = { value: this.rt.texture };
  }
  /** Takes the picture for a surface at height `y`. `hide` stays out of it, and so must whatever shows it. */
  look(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, y: number, hide: THREE.Object3D[], slack = 0.05) {
    const w = Math.max(2, Math.round(r.domElement.width * this.share));
    const h = Math.max(2, Math.round(r.domElement.height * this.share));
    if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    cam.updateMatrixWorld();
    const e = this.eye;
    // Reflecting twice, once in the surface and once left to right, keeps faces the right way round.
    e.matrixAutoUpdate = false;
    e.matrixWorldAutoUpdate = false;
    e.matrixWorld.makeTranslation(0, 2 * y, 0).multiply(FLIP).multiply(cam.matrixWorld).multiply(FLIP);
    e.matrixWorldInverse.copy(e.matrixWorld).invert();
    const p = cam.projectionMatrix.clone();
    p.elements[9] *= -1;
    e.projectionMatrix.copy(p);
    // Only what is above the surface: bend the near plane on to it.
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), slack - y).applyMatrix4(e.matrixWorldInverse);
    const c = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const q = new THREE.Vector4((Math.sign(c.x) + p.elements[8]) / p.elements[0], (Math.sign(c.y) + p.elements[9]) / p.elements[5], -1, (1 + p.elements[10]) / p.elements[14]);
    c.multiplyScalar(2 / c.dot(q));
    const el = e.projectionMatrix.elements;
    [el[2], el[6], el[10], el[14]] = [c.x, c.y, c.z + 1, c.w];
    e.projectionMatrixInverse.copy(e.projectionMatrix).invert();
    this.place.value.multiplyMatrices(e.projectionMatrix, e.matrixWorldInverse);
    const was = hide.map((o) => o.visible);
    hide.forEach((o) => (o.visible = false));
    const before = r.getRenderTarget();
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(scene, e);
    r.setRenderTarget(before);
    hide.forEach((o, i) => (o.visible = was[i]));
  }
  dispose() {
    this.rt.dispose();
  }
}
