import { Router } from 'express';
import { getPublicSettings } from './controller.js';
import { readPage } from './pages.js';

export const settingsRouter = Router();

settingsRouter.get('/public', getPublicSettings);
settingsRouter.get('/pages/:page', ...readPage);
