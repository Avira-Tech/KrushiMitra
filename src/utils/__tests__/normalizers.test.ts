import { normalizeCrop, normalizeUser } from '../normalizers';

describe('Normalizers', () => {
  describe('normalizeUser', () => {
    it('should handle null user', () => {
      expect(normalizeUser(null)).toBeNull();
    });

    it('should normalize _id to id', () => {
      const user = { _id: '123', name: 'Test' };
      const normalized = normalizeUser(user);
      expect(normalized?.id).toBe('123');
    });
  });

  describe('normalizeCrop', () => {
    it('should normalize GeoJSON coordinates to lat/lng', () => {
      const crop = {
        _id: 'crop1',
        location: {
          type: 'Point',
          coordinates: [72.5714, 23.0225], // [lon, lat]
        },
      };
      const normalized = normalizeCrop(crop);
      expect(normalized.location.lat).toBe(23.0225);
      expect(normalized.location.lng).toBe(72.5714);
    });

    it('should fallback to default farmer name if missing', () => {
      const crop = { _id: 'crop1' };
      const normalized = normalizeCrop(crop);
      expect(normalized.farmerName).toBe('Unknown Farmer');
    });
  });
});
