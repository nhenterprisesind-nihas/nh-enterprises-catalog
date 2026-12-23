import AdminSystemCheck from "@/components/AdminSystemCheck";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default function AdminSystemPage() {
  return (
    <>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900">System check</h1>
        <p className="mt-1 text-slate-500">
          Verify the application&apos;s database schema and configuration.
        </p>
      </div>
      <AdminSystemCheck />
    </>
  );
}
