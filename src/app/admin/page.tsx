import { AdminStudioClient } from "@/components/admin/AdminStudioClient";
import { isAdminAuthenticated, isAdminSecretConfigured } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

export default async function AdminStudioPage() {
  const configured = isAdminSecretConfigured();
  const authenticated = configured ? await isAdminAuthenticated() : false;

  return (
    <AdminStudioClient
      initialConfigured={configured}
      initialAuthenticated={authenticated}
    />
  );
}
