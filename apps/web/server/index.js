import { app } from './app.js';
import { config } from './config.js';

app.listen(config.port, () => {
  console.log(`SegundUM web listening on http://localhost:${config.port}`);
  console.log(`Gateway API: ${config.apiUrl}`);
});
