import * as THREE from 'three';

function mat(color, options = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.82,
    metalness: 0,
    flatShading: true,
    ...options
  });
}

export class FoodTray {
  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'FoodTray';

    this.materials = {
      wood: mat(0x8a5a34),
      rim: mat(0x5f3b24),
      bread: mat(0xd8a75c),
      cheese: mat(0xf2d36b),
      apple: mat(0xb63a2f),
      cloth: mat(0xede0bd)
    };

    this._build();
  }

  _build() {
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.06, 0.36),
      this.materials.wood
    );

    tray.castShadow = true;
    tray.receiveShadow = true;

    const rimFront = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.08, 0.035),
      this.materials.rim
    );

    rimFront.position.set(0, 0.055, 0.19);

    const rimBack = rimFront.clone();
    rimBack.position.z = -0.19;

    const rimLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 0.08, 0.38),
      this.materials.rim
    );

    rimLeft.position.set(-0.31, 0.055, 0);

    const rimRight = rimLeft.clone();
    rimRight.position.x = 0.31;

    const cloth = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.018, 0.26),
      this.materials.cloth
    );

    cloth.position.set(0.02, 0.055, -0.01);

    const bread = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.105, 1),
      this.materials.bread
    );

    bread.scale.set(1.45, 0.72, 0.92);
    bread.position.set(-0.12, 0.14, 0.03);

    const cheese = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.07, 0.11),
      this.materials.cheese
    );

    cheese.rotation.y = 0.35;
    cheese.position.set(0.12, 0.12, 0.04);

    const apple = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.075, 1),
      this.materials.apple
    );

    apple.position.set(0.18, 0.15, -0.1);

    this.root.add(
      tray,
      rimFront,
      rimBack,
      rimLeft,
      rimRight,
      cloth,
      bread,
      cheese,
      apple
    );

    this.root.scale.setScalar(0.72);
  }

  attachToAren(aren) {
    const rightArm = aren?.model?.armR || aren?.armR;

    if (!rightArm) {
      aren.object.add(this.root);
      this.root.position.set(0.32, 1.02, 0.24);
      this.root.rotation.set(-0.25, 0.12, -0.2);
      return;
    }

    rightArm.add(this.root);

    this.root.position.set(0.03, -0.35, 0.15);
    this.root.rotation.set(-1.15, 0.12, -0.05);
  }

  dispose() {
    this.root.traverse((object) => {
      object.geometry?.dispose?.();

      if (object.material) {
        const list = Array.isArray(object.material)
          ? object.material
          : [object.material];

        list.forEach((material) => material.dispose?.());
      }
    });
  }
}