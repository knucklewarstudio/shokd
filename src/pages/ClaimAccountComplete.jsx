import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Loader2, Mail, ShieldAlert } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import { supabaseAuth } from "@/lib/supabaseAuth";

export default function ClaimAccountComplete() {
  const [checking, setChecking] = useState(true);
  const [verified, setVerified] = useState(false);
  const [email, setEmail] = useState("");

  useEffect(() => {
    let active = true;
    const confirmSession = (user) => {
      if (active && user?.email) {
        setEmail(user.email);
        setVerified(true);
        setChecking(false);
      }
    };
    const { data: { subscription } } = supabaseAuth.onAuthStateChange((_event, session) => {
      confirmSession(session?.user);
    });
    supabaseAuth.getUser().then(({ data }) => {
      if (!active) return;
      if (data?.user) confirmSession(data.user);
      else setChecking(false);
    }).catch(() => {
      if (active) setChecking(false);
    });
    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  return (
    <AuthLayout
      icon={verified ? CheckCircle2 : checking ? Mail : ShieldAlert}
      title={verified ? "Account verified" : checking ? "Verifying account" : "Verification incomplete"}
      subtitle={verified
        ? "Your Supabase login is ready for the Shokd migration."
        : "We are checking the email confirmation from Supabase."}
      footer={
        <Link to="/login" className="text-primary font-medium hover:underline">
          <ArrowLeft className="w-3 h-3 inline mr-1" />Back to Shokd
        </Link>
      }
    >
      {checking ? (
        <div className="flex justify-center py-6">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : verified ? (
        <div className="space-y-4 text-center">
          <CheckCircle2 className="w-10 h-10 text-primary mx-auto" />
          <p className="text-sm text-foreground">Verified {email}. Your new login has been created.</p>
          <p className="text-xs text-muted-foreground">
            Your collection, decks, credits, and history will be attached when the approved
            data import runs. Until the migration is activated, continue using your current Shokd login.
          </p>
        </div>
      ) : (
        <div className="space-y-4 text-center">
          <p className="text-sm text-foreground">
            This confirmation link is invalid, expired, or has already been used.
          </p>
          <Link to="/claim-account" className="text-primary font-medium hover:underline">
            Return to account claim
          </Link>
        </div>
      )}
    </AuthLayout>
  );
}
