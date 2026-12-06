import { createClient } from "@/lib/supabase/server";

export default async function Dashboard() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("first_name")
    .eq("id", user!.id)
    .maybeSingle();

  const name = profile?.first_name || user?.user_metadata?.first_name || "there";

  return (
    <div>
      <div className="flex items-start justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Hi, {name}</h1>
          <p className="mt-1 text-muted">Ready for today&apos;s drill?</p>
        </div>
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gold font-bold text-[#06191c]">
          {name.charAt(0).toUpperCase()}
        </div>
      </div>
    </div>
  );
}