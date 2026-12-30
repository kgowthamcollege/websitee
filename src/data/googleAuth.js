import { GoogleAuthProvider, linkWithCredential, linkWithPopup, signInWithCredential, signInWithPopup } from "firebase/auth";
import { Capacitor } from "@capacitor/core";
import { auth } from "../firebase";

// Inside the Android app, Google blocks its sign-in popup, so we use the phone's own
// Google sign-in and hand the result to Firebase. The website keeps using the popup.
//
// Android has two account pickers. The newer one (Credential Manager) fails on some phones, and
// reports some setup problems as if the person had cancelled. The older one works on those phones
// and gives a clear error code, so it is used when the newer one fails, and on the next try after
// the newer one was closed.
let useOlderPicker = false;

async function pickGoogleAccount(FirebaseAuthentication) {
  if (!useOlderPicker) {
    try {
      return await FirebaseAuthentication.signInWithGoogle();
    } catch (error) {
      useOlderPicker = true;
      if (isNativeCancel(error)) throw error;
      console.warn("Google account picker failed, trying the older one:", error);
    }
  }
  return FirebaseAuthentication.signInWithGoogle({ useCredentialManager: false });
}

async function nativeGoogleCredential() {
  const { FirebaseAuthentication } = await import("@capacitor-firebase/authentication");
  const result = await pickGoogleAccount(FirebaseAuthentication);
  const idToken = result.credential?.idToken;
  if (!idToken) throw Object.assign(new Error("Google sign-in did not return an account."), { code: "auth/native-no-token" });
  return GoogleAuthProvider.credential(idToken);
}

// The native sign-in reports a closed account picker differently from the web popup.
function isNativeCancel(error) {
  const text = `${error?.code || ""} ${error?.message || ""}`.toLowerCase();
  return text.includes("cancel") || text.includes("12501");
}

// Google sign-in shared by the storefront and the admin screen, using Firebase's popup.

function popupProvider() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return provider;
}

// Signs in with Google and returns the Firebase user.
export async function signInWithGoogle() {
  if (Capacitor.isNativePlatform()) return (await signInWithCredential(auth, await nativeGoogleCredential())).user;
  const result = await signInWithPopup(auth, popupProvider());
  return result.user;
}

// Adds Google as a second way into the account that is signed in now.
export async function linkGoogleToCurrentUser() {
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in first.");
  const result = Capacitor.isNativePlatform()
    ? await linkWithCredential(user, await nativeGoogleCredential())
    : await linkWithPopup(user, popupProvider());
  return result.user;
}

export function hasGoogleProvider(user) {
  return Boolean(user?.providerData?.some((p) => p.providerId === "google.com"));
}

// True when the person just closed the Google window; that is not an error to show.
export function isGoogleCancel(error) {
  if (Capacitor.isNativePlatform() && isNativeCancel(error)) return true;
  return error?.code === "auth/popup-closed-by-user" || error?.code === "auth/cancelled-popup-request";
}

export function googleErrorMessage(error) {
  // Android app: code 10 / DEVELOPER_ERROR means this build's SHA-1 fingerprint isn't registered in Firebase.
  if (Capacitor.isNativePlatform() && /developer_error|developer console|\b10\b/i.test(`${error?.code || ""} ${error?.message || ""}`)) {
    return "Google sign-in isn't set up for this app build yet. Add the app's SHA-1 fingerprint in Firebase Console > Project settings > Your apps > Android, then download google-services.json again.";
  }
  if (Capacitor.isNativePlatform() && (error?.code === "auth/network-request-failed" || /^7:/.test(error?.message || ""))) {
    return "Google sign-in couldn't connect. Check your internet connection and try again.";
  }
  switch (error?.code) {
    case "auth/unauthorized-domain":
      return `This domain (${window.location.hostname}) is not authorized for Firebase Authentication. Add it in Firebase Console under Authentication > Settings > Authorized domains.`;
    case "auth/operation-not-allowed":
      return "Google sign-in is not enabled for this Firebase project. Enable Google under Authentication > Sign-in method.";
    case "auth/popup-blocked":
      return "Your browser blocked the Google sign-in window. Allow pop-ups for this site and try again.";
    case "auth/credential-already-in-use":
    case "auth/account-exists-with-different-credential":
      return "That Google account is already a separate account on this site. In Firebase Console > Authentication > Users, delete the separate Google user, then link it again here.";
    case "auth/provider-already-linked":
      return "Google sign-in is already linked to this account.";
    default: {
      const reason = error?.code || error?.message;
      return `Google sign-in failed${reason ? ` (${reason})` : ""}. Please try again.`;
    }
  }
}
