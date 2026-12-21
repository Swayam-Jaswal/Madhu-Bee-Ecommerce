import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import '@fontsource-variable/fraunces/opsz.css';
import '@fontsource-variable/fraunces/opsz-italic.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import './index.css';
import './store.css';
import { queryClient } from '@/lib/queryClient';
import { router } from '@/App';

// Head tags injected by the server are for crawlers and link previews; in the browser React
// manages <title>/<meta> itself (spec §16).
document.querySelectorAll('[data-server-head]').forEach((el) => el.remove());

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster
        position="bottom-center"
        toastOptions={{
          // Not drawn in the designs: a light card (Surface, Line ring, the float shadow) that
          // stays readable over both the Ivory page and the dark footer.
          style: {
            background: '#FFFDF8',
            color: '#2B2016',
            border: '1px solid #E4D9C6',
            borderRadius: 14,
            boxShadow: '0 8px 24px rgba(43, 32, 22, 0.28)',
            fontFamily: 'Inter, system-ui, sans-serif',
            fontSize: 14,
            fontWeight: 500,
          },
        }}
      />
    </QueryClientProvider>
  </StrictMode>,
);
