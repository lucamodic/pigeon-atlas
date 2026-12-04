import { authenticated } from '@/lib/auth';
import Login from '@/components/Login';
import Atlas from '@/components/Atlas';
export const dynamic = 'force-dynamic';
export default async function Page() {
  let allowed = false;
  try { allowed = await authenticated(); } catch {}
  return allowed ? <Atlas /> : <Login />;
}
