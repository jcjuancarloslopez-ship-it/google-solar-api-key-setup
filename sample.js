// Invented gable-and-wing house, in the shape the Solar API returns.
const c = { latitude: 37.445, longitude: -122.139 };
const seg = (pitchDegrees, azimuthDegrees, ground, dy, dx) => ({
  pitchDegrees, azimuthDegrees,
  stats: { areaMeters2: ground / Math.cos(pitchDegrees * Math.PI / 180), groundAreaMeters2: ground },
  center: { latitude: c.latitude + dy / 111320, longitude: c.longitude + dx / 88380 },
});
const roofSegmentStats = [seg(26.57, 180, 62, -3, -3), seg(26.57, 0, 62, 3, -3),
  seg(22.62, 90, 24, -8, 8), seg(22.62, 270, 24, -8, 4), seg(0.5, 0, 15, 7, 8)];
const sum = k => roofSegmentStats.reduce((t, s) => t + s.stats[k], 0);
export const sample = {
  sample: true, address: 'Sample house (made-up data)', location: c, exact: true,
  insights: {
    center: c, imageryQuality: 'HIGH', imageryDate: { year: 2025, month: 6, day: 1 },
    boundingBox: { sw: { latitude: c.latitude - 0.00012, longitude: c.longitude - 0.00013 },
      ne: { latitude: c.latitude + 0.0001, longitude: c.longitude + 0.00014 } },
    solarPotential: { roofSegmentStats,
      wholeRoofStats: { areaMeters2: sum('areaMeters2') + 4, groundAreaMeters2: sum('groundAreaMeters2') + 3.6 } },
  },
};
