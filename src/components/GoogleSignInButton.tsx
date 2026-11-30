import { useState } from "react";
import { signInWithGoogle } from "@/lib/account-store";

/**
 * "Continuar com o Google": the Google account confirms the e-mail; the app then asks for the
 * nickname, age and terms once, on the profile page. Used on /entrar and on the first plan.
 */
export function GoogleSignInButton() {
  const [msg, setMsg] = useState("");
  return (
    <div>
      <button
        type="button"
        onClick={async () => setMsg((await signInWithGoogle()) ?? "")}
        className="btn-3d btn-3d-secondary w-full text-sm text-foreground"
      >
        Continuar com o Google
      </button>
      {msg && (
        <p role="alert" className="mt-1 text-sm text-destructive">
          {msg}
        </p>
      )}
    </div>
  );
}
