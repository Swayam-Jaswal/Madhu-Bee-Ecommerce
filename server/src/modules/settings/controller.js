import { getSettings, toPublicSettings } from '../../services/settings.js';

export async function getPublicSettings(_req, res) {
  const settings = await getSettings();
  res.set('Cache-Control', 'public, max-age=30');
  res.json(toPublicSettings(settings));
}
