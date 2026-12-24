import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { AdminXtreamForm } from "@/components/admin-xtream-form";

export default async function AdminLiveTvPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/admin/live-tv");
  if (session.user.role !== "ADMIN") redirect("/");

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-[#F4EFEA]">Live TV (Xtream)</h1>
        <p className="mt-1 text-sm text-[#A79E96]">
          Only admins see this. Viewers never enter provider details.
        </p>
      </div>
      <AdminXtreamForm />
    </div>
  );
}
