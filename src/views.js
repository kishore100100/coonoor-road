// The camera views, in the order the C key steps through them.
// on = fixed to the car: position in the car (right, up, back), tilt. Otherwise the camera follows behind:
// back, up, look = how far ahead of the car it aims, aim = height it aims at, lag = how quickly it swings round behind the car.
export const VIEWS = [
  { id: 'chase', name: 'Chase', back: 7.4, up: 2.55, look: 7, aim: 1.05, lag: 3.4, fov: 52 },
  { id: 'far', name: 'Far chase', back: 12.5, up: 4.4, look: 9, aim: 1, lag: 2.6, fov: 50 },
  { id: 'driver', name: "Driver's seat", on: [.36, 1.265, .44], tilt: -.035, fov: 60, inside: true },
  { id: 'bonnet', name: 'Bonnet', on: [0, 1.3, -.55], tilt: -.075, fov: 62 },
  { id: 'bumper', name: 'Front bumper', on: [0, .62, -2.15], tilt: -.005, fov: 66 },
  { id: 'side', name: 'Side', turn: 1.2, back: 6, up: 1.5, look: 0, aim: .85, lag: 6, fov: 50 },
  { id: 'wheel', name: 'Rear wheel', on: [1.32, .62, 2.5], tilt: .0, yaw: .1, fov: 64 },
  { id: 'high', name: 'High', back: 17, up: 15, look: 13, aim: 0, lag: 2.2, fov: 50, over: true },
];
export const viewIndex = (id) => Math.max(0, VIEWS.findIndex((v) => v.id === id));
