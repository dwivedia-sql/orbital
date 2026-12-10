import { describe, expect, it } from 'vitest';
import { ROOM } from '../scene/layout';
import { headInRoom, placeHead, turnAround, walk, WALK_SPEED } from './locomotion';

const rig = { x: 0.6, z: 3.6, yaw: 0 };

describe('VR locomotion', () => {
  it('walks the way the head faces', () => {
    // Head faces −Z (yaw 0); stick pushed fully forward for half a second.
    const next = walk(rig, rig, 0, 0, -1, 0.5);
    expect(next.x).toBeCloseTo(0.6);
    expect(next.z).toBeCloseTo(3.6 - WALK_SPEED * 0.5);
  });

  it('ignores a resting stick inside the dead zone', () => {
    expect(walk(rig, rig, 0, 0.05, -0.08, 1)).toEqual(rig);
  });

  it('stops at the room wall instead of walking through it', () => {
    let r = rig;
    for (let i = 0; i < 200; i++) r = walk(r, r, 0, 0, 1, 0.05); // keep walking backward (+Z)
    expect(r.z).toBeLessThan(ROOM.maxZ);
    expect(r.z).toBeGreaterThan(ROOM.maxZ - 0.5);
  });

  it('moves the rig by the head offset, so a player standing off-centre still collides correctly', () => {
    const head = { x: rig.x + 1, z: rig.z };
    const next = walk(rig, head, 0, 0, -1, 0.1);
    expect(next.x).toBeCloseTo(rig.x);
    expect(next.z).toBeCloseTo(rig.z - WALK_SPEED * 0.1);
  });

  it('turns around the head, so the head does not move', () => {
    const head = { x: 1.6, z: 3.6 };
    const turned = turnAround(rig, head, Math.PI / 2);
    // The rig was 1 m to the head's −X side; after a quarter turn left it sits 1 m to its +Z side.
    expect(turned.x).toBeCloseTo(1.6);
    expect(turned.z).toBeCloseTo(4.6);
    expect(turned.yaw).toBeCloseTo(Math.PI / 2);
  });

  it('places the head at a spawn point, facing its direction', () => {
    const head = { x: 1.0, z: 2.0 };
    const headYaw = 0.3;
    const target = { x: -3.75, z: -1, yaw: Math.PI / 2 };
    const placed = placeHead(rig, head, headYaw, target);
    // The head keeps its offset from the rig, measured in the rig's own frame.
    const lx = head.x - rig.x;
    const lz = head.z - rig.z;
    const a = placed.yaw - rig.yaw;
    const hx = placed.x + lx * Math.cos(a) + lz * Math.sin(a);
    const hz = placed.z - lx * Math.sin(a) + lz * Math.cos(a);
    expect(hx).toBeCloseTo(target.x);
    expect(hz).toBeCloseTo(target.z);
    // Turning the rig turns the head with it, so the head ends up facing the target direction.
    expect(headYaw + a).toBeCloseTo(target.yaw);
  });

  it('finds the head in the room from its pose inside the rig', () => {
    // Rig turned a quarter left (facing −X); the head stands 1 m ahead of the rig centre.
    const h = headInRoom({ x: 2, z: 1, yaw: Math.PI / 2 }, { x: 0, y: 1.6, z: -1, yaw: 0.1 });
    expect(h.x).toBeCloseTo(1);
    expect(h.z).toBeCloseTo(1);
    expect(h.yaw).toBeCloseTo(Math.PI / 2 + 0.1);
  });

  it('placeHead and headInRoom agree: the head lands exactly on the target', () => {
    const local = { x: 0.3, y: 1.6, z: -0.2, yaw: 0.4 };
    const h = headInRoom(rig, local);
    const placed = placeHead(rig, h, h.yaw, { x: -3.75, z: -1, yaw: Math.PI / 2 });
    const after = headInRoom(placed, local);
    expect(after.x).toBeCloseTo(-3.75);
    expect(after.z).toBeCloseTo(-1);
    expect(after.yaw).toBeCloseTo(Math.PI / 2);
  });
});
