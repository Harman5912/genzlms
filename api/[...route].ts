import { createApiApp } from '../functions/src/app';

// Disable Vercel's built-in body parser so Express handles both JSON and raw binary upload chunks
export const config = {
  api: {
    bodyParser: false,
  },
};

const app = createApiApp();

export default app;
