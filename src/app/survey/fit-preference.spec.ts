import { defaultFit, defaultMeshFit, isFitPreference } from './fit-preference';
describe('Fit preference boundary', () => {
  it('requires fixed center, bounded integer pairs and the versioned schema', () => {
    const fit = defaultFit();
    expect(isFitPreference(fit)).toBeTrue();
    expect(isFitPreference({ ...fit, center: { x: 1, y: 0 } })).toBeFalse();
    expect(isFitPreference({ ...fit, chin: { x: 90, y: 50 } })).toBeFalse();
    expect(isFitPreference({ ...fit, nose: { x: 20.5, y: -50 } })).toBeFalse();
    expect(isFitPreference({ ...fit, version: 2 })).toBeFalse();
    expect(isFitPreference({ ...fit, untrusted: 'ignored' })).toBeFalse();
  });

  it('accepts template-relative half-step coordinates and rejects malformed mesh preferences', () => {
    const fit = defaultMeshFit();
    fit.center.x = 2.5;
    expect(isFitPreference(fit)).toBeTrue();
    expect(isFitPreference({ ...fit, half: fit.half.slice(0, 6) })).toBeFalse();
    expect(isFitPreference({ ...fit, center: { x: Infinity, y: 40 } })).toBeFalse();
    fit.half[0].x = 1;
    expect(isFitPreference(fit)).toBeFalse();
  });
});
