import { Router } from 'express';
import { getPublicSettings } from './controller.js';

export const settingsRouter = Router();

settingsRouter.get('/public', getPublicSettings);
