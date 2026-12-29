import { z } from 'zod';
import { env } from './config.js';
import { Camp } from './models.js';
import { requireAuth, requireRole, validate } from './middleware.js';

const nearbySchema = z.object({
  lat: z.coerce.number().finite().min(-90, 'Latitude must be between -90 and 90').max(90, 'Latitude must be between -90 and 90'),
  lng: z.coerce.number().finite().min(-180, 'Longitude must be between -180 and 180').max(180, 'Longitude must be between -180 and 180'),
  radiusKm: z.coerce.number().finite().min(1, 'Radius must be between 1 and 200 km').max(200, 'Radius must be between 1 and 200 km').default(50),
});

export function mountCampsGeo(app, { ok }) {
  // Public nearby camps search: user coordinates are used ONLY for this query and never stored.
  app.get('/api/camps/nearby', async (req, res, next) => {
    try {
      const parsed = nearbySchema.safeParse({
        lat: req.query.lat,
        lng: req.query.lng,
        radiusKm: req.query.radiusKm ?? 50,
      });
      if (!parsed.success) {
        return res.status(400).json({ success: false, message: 'Invalid coordinates or radius', errors: parsed.error.flatten().fieldErrors });
      }
      const { lat, lng, radiusKm } = parsed.data;
      const camps = await Camp.aggregate([
        {
          $geoNear: {
            near: { type: 'Point', coordinates: [lng, lat] },
            distanceField: 'distanceMeters',
            maxDistance: radiusKm * 1000,
            spherical: true,
            query: { status: { $in: ['upcoming', 'ongoing'] } },
          },
        },
        { $limit: 50 },
        {
          $project: {
            title: 1,
            branch: 1,
            address: 1,
            city: 1,
            country: 1,
            location: 1,
            startDate: 1,
            endDate: 1,
            status: 1,
            doctors: 1,
            distanceKm: { $round: [{ $divide: ['$distanceMeters', 1000] }, 2] },
          },
        },
      ]);
      ok(res, camps);
    } catch (e) { next(e); }
  });

  // Server-side geocoding helper for admins (never called directly from the browser)
  app.post('/api/admin/geocode', requireAuth, requireRole('admin'), validate(z.object({
    address: z.string().trim().min(3).max(240),
    city: z.string().trim().max(100).optional(),
    country: z.string().trim().max(100).optional(),
  }).strict()), async (req, res) => {
    try {
      const q = [req.body.address, req.body.city, req.body.country].filter(Boolean).join(', ');
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`;
      const resp = await fetch(url, {
        headers: { 'User-Agent': env.GEOCODE_USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(10000),
      });
      if (!resp.ok) return res.status(502).json({ success: false, message: 'Geocoding service unavailable.' });
      const data = await resp.json();
      if (!Array.isArray(data) || data.length === 0) {
        return res.status(404).json({ success: false, message: 'Address not found. Please enter coordinates manually.' });
      }
      const hit = data[0];
      ok(res, {
        lat: Number(hit.lat),
        lng: Number(hit.lon),
        displayName: hit.display_name,
      });
    } catch {
      res.status(502).json({ success: false, message: 'Could not geocode address right now.' });
    }
  });
}
