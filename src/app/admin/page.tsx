import type { Metadata } from 'next';
import { AdminDashboard } from './AdminDashboard';

export const metadata: Metadata = { title: 'Admin · Usage & Costs | Ask Leo' };

export default function AdminPage() {
  return <AdminDashboard />;
}
