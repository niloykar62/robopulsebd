"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Spinner from "@/components/Spinner";
import { firebaseConfigured } from "@/lib/firebase";

export default function AuthLayout({ children }) {
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  useEffect(() => { if (!loading && user && profile) router.replace("/dashboard"); }, [user, profile, loading, router]);
  if (loading) return <Spinner full />;
  return (
    <>
      {!firebaseConfigured && (
        <div className="bg-amber-500/15 px-4 py-2 text-center text-sm text-amber-300">
          Firebase keys are missing. Copy <code>.env.local.example</code> to <code>.env.local</code> and fill it in.
        </div>
      )}
      {children}
    </>
  );
}
