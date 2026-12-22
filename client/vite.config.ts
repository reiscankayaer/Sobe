import basicSsl from '@vitejs/plugin-basic-ssl';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Telefon tarayıcıları kamerayı yalnızca HTTPS'te açar. `phone` modu aynı uygulamayı
// kendinden imzalı sertifikayla ikinci bir portta sunar; bilgisayarda localhost HTTP yeterlidir.
export default defineConfig(({ mode }) => {
  const phone = mode === 'phone';
  return {
    plugins: [react(), tailwindcss(), ...(phone ? [basicSsl()] : [])],
    // İki dev sunucusu aynı anda çalışır; önbellekleri çakışmasın.
    cacheDir: `node_modules/.vite-${mode}`,
    server: {
      // Ağdan HTTP ile gelen telefon, main.tsx içinde HTTPS adresine yönlendirilir.
      host: true,
      port: phone ? 5443 : 5180,
      strictPort: true,
      proxy: { '/socket.io': { target: 'http://localhost:3001', ws: true } },
    },
  };
});
