// Car handling: a front-drive car with an automatic gearbox on a dry, dusty hill road. Each car's numbers are in cars.js. No graphics here, so it can be tested on its own.
// Speeds are m/s, angles are radians, u = forward speed, v = sideways speed (to the right).
import { centre, profile, locate, noise, walled, flat, section, bend, HALF, S1, frontage } from './road.js';

import { CARS } from './cars.js';

const G = 9.81;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// How far out the car can go on this side: up to the stone wall or the parapet.
// Where the roadside is wide, parked vehicles and shop steps begin.
const limit = (s, d) => section(s, d) ? Math.min(5.2, flat(s, d) - .75, frontage(s, d) - .25) : walled(s, d) > .3 ? 4.84 : 4.5;
const tyre = (slip, load, grip) => -load * grip * Math.sin(1.45 * Math.atan(8.5 * slip));

export class Car {
  constructor(s = 12, d = -1.7, type = CARS[0]) { this.type = type; this.reset(s, d); }
  reset(s = this.s, d = -1.7) {
    const c = centre(s); Object.assign(this, { s, d, x: c.x + Math.cos(c.a) * d, z: c.z + Math.sin(c.a) * d, a: c.a, u: 0, v: 0, r: 0, steer: 0, gear: 1, rpm: this.type.idle, shift: 0, ax: 0, ay: 0, slip: 0, hit: 0, throttle: 0, brake: 0, spin: 0, rough: 0 });
    this.heights(1);
  }
  get kmh() { return Math.hypot(this.u, this.v) * 3.6; }
  // Height of the ground under each wheel sets how the car sits on the road.
  heights(k) {
    const { LF, LR, track } = this.type;
    const f = Math.sin(this.a), g = -Math.cos(this.a), h = [[LF, -1], [LF, 1], [-LR, -1], [-LR, 1]].map(([l, e]) => {
      const x = this.x + f * l - g * e * track, z = this.z + g * l + f * e * track, q = locate(x, z, this.s + l); return centre(q.s).y + profile(q.s, q.d);
    });
    const y = (h[0] + h[1] + h[2] + h[3]) / 4, p = Math.atan((h[0] + h[1] - h[2] - h[3]) / 2 / (LF + LR)), l = Math.atan((h[0] + h[2] - h[1] - h[3]) / 2 / (2 * track));
    this.y = k === 1 ? y : this.y + (y - this.y) * k; this.pitch = k === 1 ? p : this.pitch + (p - this.pitch) * k; this.roll = k === 1 ? -l : this.roll + (-l - this.roll) * k; this.wheelY = h;
  }
  step(dt, input) {
    const { M, IZ, LF, LR, WR: WHEEL, halfW, gears: GEARS, reverse: REVERSE, final: FINAL, idle: IDLE, redline: REDLINE, torque, air } = this.type, w = M / 1300; // w: brakes and drag scale with weight
    // Pedals: brake becomes reverse once stopped, and the accelerator brakes while rolling backwards.
    let gas = input.throttle, brk = input.brake;
    if (this.gear > 0 && brk > 0 && gas === 0 && this.u < .3) { this.hold = (this.hold || 0) + dt; if (this.hold > .25) this.gear = -1; } else this.hold = 0;
    if (this.gear < 0) { if (gas > 0 && this.u > -.4) this.gear = 1; else [gas, brk] = [brk, gas]; }
    this.throttle += (gas - this.throttle) * Math.min(1, dt * 6); this.brake += (brk - this.brake) * Math.min(1, dt * 9);

    const speed = Math.abs(this.u), lock = .56 / (1 + (speed / 8.5) ** 2) + .045, want = clamp(input.steer, -1, 1) * lock, rate = (input.analog ? 6 : 2.1) * lock + .12;
    this.steer += clamp(want - this.steer, -rate * dt * (Math.sign(want - this.steer) !== Math.sign(this.steer) ? 1.6 : 1), rate * dt * (Math.sign(want - this.steer) !== Math.sign(this.steer) ? 1.6 : 1));

    // Engine and automatic gear changes
    const ratio = (this.gear < 0 ? REVERSE : GEARS[this.gear - 1]) * FINAL, wheelRpm = speed / WHEEL * 9.549 * ratio;
    const target = Math.max(IDLE + this.throttle * (speed < 3 ? 900 : 0), wheelRpm); this.rpm += (target - this.rpm) * Math.min(1, dt * 14);
    this.shift = Math.max(0, this.shift - dt);
    if (this.gear > 0 && !this.shift) { if (wheelRpm > 1900 + (REDLINE - 3000) * this.throttle && this.gear < GEARS.length) { this.gear++; this.shift = .32; } else if (wheelRpm < 1000 + 1000 * this.throttle && this.gear > 1) { this.gear--; this.shift = .25; } }
    let drive = this.shift || wheelRpm > REDLINE ? 0 : torque(this.rpm) * this.throttle * ratio * .86 / WHEEL;
    if (!this.shift && speed > 1.5) drive -= (1 - this.throttle) * w * (8 + 26 * this.rpm / 5000) * ratio / WHEEL * clamp((speed - 1.5) / 3, 0, 1); // engine braking
    drive *= this.gear < 0 ? -1 : 1;

    const off = Math.abs(this.d) + halfW * .8 > HALF, grip = (off ? .6 : .86) - .05 * noise(this.s * .4, this.d), c = centre(this.s), slope = -c.g * Math.cos(this.a - c.a);
    const dir = this.u === 0 ? 0 : Math.sign(this.u), Wt = M * G, shiftLoad = clamp(this.ax * M * .5 / (LF + LR), -2600 * w, 2600 * w), Nf = Wt * LR / (LF + LR) - shiftLoad, Nr = Wt - Nf;
    const drag = dir * ((off ? 520 : 170) * w + air * this.u * this.u);
    let bf = this.brake * 7400 * w, br = this.brake * 3300 * w + (input.hand ? 4300 * w : 0); bf = Math.min(bf, Nf * grip * .97); br = Math.min(br, Nr * grip * .97); drive = clamp(drive, -Nf * grip * .9, Nf * grip * .9);
    const stop = (bf + br), free = drive + M * G * slope - drag, still = speed < .25 && Math.abs(free) < stop + 170 * w && Math.abs(drive) < 60;
    if (still) { this.u = 0; this.v *= .8; this.r *= .8; this.ax *= .9; }
    else {
      let fx = free - dir * stop; const next = this.u + fx / M * dt; if (dir && stop > Math.abs(free) && Math.sign(next) !== dir) { fx = -this.u * M / dt; }
      const fr = clamp(br / (Nr * grip), 0, 1), ff = clamp((dir * bf - drive) / (Nf * grip), -1, 1), cr = Math.sqrt(Math.max(.05, 1 - fr * fr)), cf = Math.sqrt(Math.max(.2, 1 - ff * ff));
      const den = Math.max(speed, 1.2), sf = Math.atan2(this.v + this.r * LF, den) - this.steer * (dir || 1), sr = Math.atan2(this.v - this.r * LR, den);
      const Ff = tyre(sf, Nf, grip) * cf, Fr = tyre(sr, Nr, grip) * cr; this.slip = Math.max(Math.abs(sr), Math.abs(sf) * .7) * clamp(speed / 6, 0, 1);
      const du = fx / M + this.v * this.r - Ff * Math.sin(this.steer) / M, dv = (Ff * Math.cos(this.steer) + Fr) / M - this.u * this.r;
      this.u += du * dt; this.v += dv * dt; this.r += (Ff * LF * Math.cos(this.steer) - Fr * LR) / IZ * dt;
      // At walking pace the tyres simply roll where they point.
      const k = 1 - clamp((speed - 2) / 3, 0, 1), rk = this.u * Math.tan(this.steer) / (LF + LR); this.r += (rk - this.r) * k * Math.min(1, dt * 20); this.v += (rk * LR - this.v) * k * Math.min(1, dt * 20);
      this.ax += (fx / M - this.ax) * Math.min(1, dt * 8); this.ay += (this.u * this.r - this.ay) * Math.min(1, dt * 8);
    }
    this.a += this.r * dt; const sn = Math.sin(this.a), cs = Math.cos(this.a);
    this.x += (sn * this.u + cs * this.v) * dt; this.z += (-cs * this.u + sn * this.v) * dt; this.spin += this.u / WHEEL * dt;
    this.contact(); const q = locate(this.x, this.z, this.s); this.s = q.s; this.d = q.d; this.rough = off ? Math.min(1, speed / 8) : 0; this.heights(Math.min(1, dt * 22)); this.hit = Math.max(0, this.hit - dt * 2.5);
  }
  // Keeps every corner of the car between the stone wall and the parapet.
  contact() {
    const { M, IZ, front, rear, halfW } = this.type;
    const sn = Math.sin(this.a), cs = Math.cos(this.a);
    for (const [l, e] of [[front, -1], [front, 1], [-rear, -1], [-rear, 1]]) {
      const w = e * halfW, rx = sn * l + cs * w, rz = -cs * l + sn * w, q = locate(this.x + rx, this.z + rz, this.s + l), over = -Math.sign(q.d) * Math.max(0, Math.abs(q.d) - limit(q.s, q.d)); if (!over) continue;
      const nx = Math.cos(q.a) * Math.sign(over), nz = Math.sin(q.a) * Math.sign(over); this.x += nx * Math.abs(over); this.z += nz * Math.abs(over);
      let vx = sn * this.u + cs * this.v, vz = -cs * this.u + sn * this.v; const px = vx - this.r * rz, pz = vz + this.r * rx, vn = px * nx + pz * nz; if (vn >= 0) continue;
      const arm = rx * nz - rz * nx, J = -1.18 * vn / (1 / M + arm * arm / IZ), tx = -nz, tz = nx, vt = px * tx + pz * tz, Jt = -Math.sign(vt) * Math.min(.3 * J, Math.abs(vt) * M * .4);
      vx += (nx * J + tx * Jt) / M; vz += (nz * J + tz * Jt) / M; this.r = clamp(this.r + (arm * J + (rx * tz - rz * tx) * Jt) / IZ, -2.5, 2.5); this.u = sn * vx - cs * vz; this.v = cs * vx + sn * vz; this.hit = Math.max(this.hit, Math.min(1, -vn / 5));
    }
    const lo = 5, hi = S1 - 5, q = locate(this.x, this.z, this.s); if (q.s < lo || q.s > hi) { const c = centre(clamp(q.s, lo, hi)); this.x = c.x + Math.cos(c.a) * q.d; this.z = c.z + Math.sin(c.a) * q.d; this.u *= .2; }
  }
}
export const finish = () => S1 - 150;

// Fastest comfortable speed here, looking far enough ahead to brake for the tightest bend.
function pace(s, most) { let v = most; for (let k = 0; k < 60; k += 3) v = Math.min(v, Math.sqrt(2.6 / Math.max(.004, Math.abs(bend(s + k))) + 2 * 1.7 * Math.max(0, k - 4))); return v; }
// Simple driver used for tests and the hands-free drive: aims for a point ahead in the left lane.
export function autopilot(car, kmh = 38) {
  const look = 4.5 + Math.abs(car.u) * .55, t = centre(car.s + look), tx = t.x + Math.cos(t.a) * -1.7 - car.x, tz = t.z + Math.sin(t.a) * -1.7 - car.z, off = Math.atan2(tx, -tz) - car.a, e = Math.atan2(Math.sin(off), Math.cos(off));
  const steer = Math.atan(2 * (car.type.LF + car.type.LR) * Math.sin(e) / Math.hypot(tx, tz)), lock = .56 / (1 + (Math.abs(car.u) / 8.5) ** 2) + .045, dv = pace(car.s, kmh / 3.6) - car.u;
  return { throttle: clamp(dv * .5 + .08, 0, 1), brake: clamp(-dv * .35 - .1, 0, 1), steer: clamp(steer / lock, -1, 1), analog: true, hand: false };
}
