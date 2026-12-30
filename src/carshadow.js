// The car's own shadow. The scenery's shadows are only redrawn every 10 m, which would leave the car's shadow behind,
// so the car gets a small shadow map that follows it and is redrawn every frame.
import * as THREE from 'three';

const CAR = 1, SCENERY = 2; // layers. A shadow camera only uses its own layers when it has one besides 0.

// The second light adds no light. Its shadow is multiplied into the sun's, so ground already in shade doesn't get darker.
const chunk = 'lights_fragment_begin', from = 'getDirectionalLightInfo( directionalLight, directLight );', draw = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
{
  const src = THREE.ShaderChunk[chunk], at = src.indexOf(from), end = src.indexOf(draw, at); if (at < 0 || end < 0) throw new Error('three.js changed its light code: update carshadow.js');
  const car = `
		#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1 && UNROLLED_LOOP_INDEX == 0
		if ( directLight.visible && receiveShadow ) directLight.color *= getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowIntensity, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] );
		#endif
		#if UNROLLED_LOOP_INDEX == 0
		`;
  THREE.ShaderChunk[chunk] = src.slice(0, end) + car + draw + '\n\t\t#endif' + src.slice(end + draw.length);
}

export function carShadow(scene, sun, camera) {
  const light = new THREE.DirectionalLight(0x000000, 1), s = light.shadow; light.castShadow = true; scene.add(light, light.target);
  Object.assign(s.camera, { left: -4.2, right: 4.2, top: 4.2, bottom: -4.2, near: 1, far: 40 }); s.mapSize.set(1024, 1024); s.bias = -.0008; s.normalBias = .02; s.radius = 1.8;
  camera.layers.enable(CAR);
  s.camera.layers.set(CAR); sun.shadow.camera.layers.enable(SCENERY); // the sun's own map leaves the car out
  sun.shadow.autoUpdate = false;
  return { add(car) { car.traverse((m) => { if (m.castShadow) m.layers.set(CAR); }); }, move(x, y, z, dir) { light.target.position.set(x, y, z); light.position.copy(light.target.position).addScaledVector(dir, 20); } };
}
