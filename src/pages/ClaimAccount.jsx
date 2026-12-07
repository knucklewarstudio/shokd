import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Loader2, Lock, Mail } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabaseAuth } from "@/lib/supabaseAuth";
import { useAuth } from "@/lib/AuthContext";

export default function ClaimAccount() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [verified, setVerified] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (user?.email) setEmail(user.email.trim().toLowerCase());
  }, [user?.email]);

  useEffect(() => {
    if (searchParams.get("confirmed") !== "1") return undefined;
    let active = true;
    const { data: { subscription } } = supabaseAuth.onAuthStateChange((_event, session) => {
      if (active && session?.user?.email?.toLowerCase() === user?.email?.toLowerCase()) {
        setVerified(true);
        setSubmitted(true);
      }
    });
    supabaseAuth.getUser().then(({ data, error: userError }) => {
      if (!active) return;
      if (data?.user?.email?.toLowerCase() === user?.email?.toLowerCase()) {
        setVerified(true);
        setSubmitted(true);
      } else if (userError || data?.user) {
        setError("The verified email must match the email on your original Shokd account.");
      }
    });
    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, [searchParams]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const redirectTo = `${window.location.origin}${import.meta.env.BASE_URL}claim-account?confirmed=1`;
      if (!user?.email || email !== user.email.trim().toLowerCase()) {
        throw new Error("Sign in to your original Shokd account before claiming it.");
      }
      const { error: signUpError } = await supabaseAuth.claimExistingAccount({
        email: user.email,
        password,
        emailRedirectTo: redirectTo,
      });
      if (signUpError) throw signUpError;
      setSubmitted(true);
    } catch (claimError) {
      setError(claimError.message || "Unable to start account migration. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      icon={Mail}
      title={submitted ? (verified ? "Account verified" : "Check your email") : "Claim your existing account"}
      subtitle={submitted
        ? (verified ? "Your Supabase identity is ready for the migration." : "Verify the email address to secure your new Shokd login.")
        : "Sign in to your original Shokd account first. Its email will be used automatically."}
      footer={
        <Link to="/login" className="text-primary font-medium hover:underline">
          <ArrowLeft className="w-3 h-3 inline mr-1" />Back to log in
        </Link>
      }
    >
      {submitted ? (
        <div className="space-y-4 text-center">
          <CheckCircle2 className="w-10 h-10 text-primary mx-auto" />
          <p className="text-sm text-foreground">
            {verified
              ? "Your email address is verified and your new Shokd login has been created."
              : "If this address can be registered, Supabase has sent a verification email. Open it to confirm ownership of the address."}
          </p>
          <p className="text-xs text-muted-foreground">
            Important: use the same email as your old Shokd account. Your collection,
            decks, credits, and history will be attached when the approved data import runs.
            Until the migration is activated, continue using the current Shokd login.
          </p>
        </div>
      ) : (
        <>
          <div className="mb-5 rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
            Base44 passwords cannot be transferred. You will create a new password.
            Email verification is required before this identity can be matched to imported game data.
          </div>
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
              {error}
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="claim-email">Original account email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
                <Input
                  id="claim-email"
                  type="email"
                  autoComplete="email"
                  autoFocus
                  placeholder="you@example.com"
                  value={email}
                  readOnly
                  className="pl-10 h-12"
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="claim-password">Create a new password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
                <Input
                  id="claim-password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="pl-10 h-12"
                  minLength={8}
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="claim-confirm">Confirm new password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
                <Input
                  id="claim-confirm"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className="pl-10 h-12"
                  minLength={8}
                  required
                />
              </div>
            </div>
            <Button type="submit" className="w-full h-12 font-medium" disabled={loading}>
              {loading ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Sending verification...</>
              ) : "Create migrated-account login"}
            </Button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
