import { bottleGeometry, surfaceY, waveLift } from '../components/bottle/geometry';

const g = bottleGeometry(150);
const total = g.areaBody + g.areaShoulder + g.areaNeck;

describe('bottle geometry', () => {
  it('fits the shoulders exactly: the main clip’s flat top is the neck’s width', () => {
    expect(g.main.w - 2 * g.main.rTop).toBeCloseTo(g.neckW, 6);
    expect(g.main.x + g.main.rTop).toBeCloseTo(g.neckLeft, 6);
  });

  it('overlaps the neck clip with the main clip so the seam never gaps', () => {
    expect(g.neck.y + g.neck.h).toBeGreaterThan(g.main.y);
  });

  it('scales as one piece', () => {
    const big = bottleGeometry(300);
    expect(big.H / big.W).toBeCloseTo(g.H / g.W, 1);
  });
});

describe('surfaceY', () => {
  it('hides the water below the floor when empty', () => {
    expect(surfaceY(g, 0)).toBe(g.yEmpty);
    expect(g.yEmpty - g.amp).toBeGreaterThan(g.H - g.wall);
  });

  it('is brim-full in the neck at 100 %, and clamps above it', () => {
    expect(surfaceY(g, 1)).toBeCloseTo(g.yFull, 6);
    expect(g.yFull).toBeGreaterThan(g.capH);
    expect(g.yFull).toBeLessThan(g.neckBottom);
    expect(surfaceY(g, 1.4)).toBeCloseTo(g.yFull, 6);
  });

  it('reaches the shoulders once the body’s share of the volume is in', () => {
    expect(surfaceY(g, g.areaBody / total)).toBeCloseTo(g.bodyTop, 6);
    // The body holds most of the bottle, so the shoulders only start near the top of the range.
    expect(g.areaBody / total).toBeGreaterThan(0.75);
  });

  it('rises steadily as the level goes up', () => {
    let prev = Infinity;
    for (let l = 0; l <= 1.0001; l += 0.01) {
      const y = surfaceY(g, l);
      expect(y).toBeLessThan(prev);
      prev = y;
    }
  });

  it('rises faster per percent in the narrow neck than in the body', () => {
    const bodyStep = surfaceY(g, 0.4) - surfaceY(g, 0.41);
    const neckStep = surfaceY(g, 0.99) - surfaceY(g, 1);
    expect(neckStep).toBeGreaterThan(bodyStep);
  });
});

describe('waveLift', () => {
  it('matches the wave path: level at 0, crest at λ/4, trough at 3λ/4', () => {
    expect(waveLift(0, 4, 100)).toBeCloseTo(0, 6);
    expect(waveLift(25, 4, 100)).toBeCloseTo(4, 6);
    expect(waveLift(75, 4, 100)).toBeCloseTo(-4, 6);
  });
});
