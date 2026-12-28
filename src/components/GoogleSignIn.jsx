import React, { useState } from "react";
import { googleErrorMessage, isGoogleCancel, signInWithGoogle } from "../data/googleAuth";

export default function GoogleSignIn({ user, onSignIn, onSignOut, onProfile, large = false }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [signInError, setSignInError] = useState("");

  async function signIn() {
    setSigningIn(true);
    setSignInError("");
    try {
      const firebaseUser = await signInWithGoogle();
      onSignIn({
        id: firebaseUser.uid,
        name: firebaseUser.displayName || "",
        email: firebaseUser.email || "",
        picture: firebaseUser.photoURL || "",
      });
    } catch (error) {
      if (!isGoogleCancel(error)) {
        console.error("Google sign-in failed:", error);
        setSignInError(googleErrorMessage(error));
      }
    } finally {
      setSigningIn(false);
    }
  }

  if (!user) {
    return (
      <div className="as-google-signin-wrap">
        <button
          type="button"
          className={large ? "as-google-signin as-google-signin-large" : "as-google-signin"}
          onClick={signIn}
          disabled={signingIn}
          aria-label="Sign in with Google"
        >
          <span className="as-google-icon" aria-hidden="true">G</span>
          {large && <span>{signingIn ? "Signing in..." : "Continue with Google"}</span>}
        </button>
        {signInError && <p className="as-google-error" role="alert">{signInError}</p>}
      </div>
    );
  }

  async function signOut() {
    setMenuOpen(false);
    try {
      await onSignOut();
    } catch (error) {
      console.error("Could not sign out:", error);
      alert("Could not sign out. Please try again.");
    }
  }

  return (
    <div className="as-user">
      <button
        className="as-user-btn"
        onClick={() => setMenuOpen((v) => !v)}
        aria-label="Account"
        aria-expanded={menuOpen}
      >
        {user.picture ? (
          <img src={user.picture} alt="" referrerPolicy="no-referrer" />
        ) : (
          (user.name || user.email || "?").charAt(0).toUpperCase()
        )}
      </button>
      {menuOpen && (
        <div className="as-user-menu">
          <strong>{user.name}</strong>
          <span>{user.email}</span>
          {onProfile && (
            <button
              className="as-user-menu-primary"
              onClick={() => {
                setMenuOpen(false);
                onProfile();
              }}
            >
              Your profile &amp; orders
            </button>
          )}
          <button onClick={signOut}>Sign out</button>
        </div>
      )}
    </div>
  );
}
