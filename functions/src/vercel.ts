import express from 'express';
import { createApiApp } from './app';

// Express service entrypoint for Vercel Services ("framework": "express")
const app: express.Express = createApiApp();

export default app;
