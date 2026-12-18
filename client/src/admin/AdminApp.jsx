import { PageMeta } from '@/components/common/PageMeta';

// Admin dashboard (M2 adds the layout and access check; screens arrive from M3).
export default function AdminApp() {
  return (
    <main className="p-10">
      <PageMeta title="Admin" noindex />
      <h1 className="font-display text-4xl font-normal">Admin</h1>
    </main>
  );
}
