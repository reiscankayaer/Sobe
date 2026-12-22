import { createApp } from './app.ts';

const port = Number(process.env.PORT ?? 3001);
const { http } = createApp();

http.listen(port, () => console.log(`Sunucu hazır: http://localhost:${port}`));
