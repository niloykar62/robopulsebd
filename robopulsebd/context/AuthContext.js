"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup, signOut,
  onAuthStateChanged, sendEmailVerification, sendPasswordResetEmail, updateProfile as updateAuthProfile,
} from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db, googleProvider } from "@/lib/firebase";
import { createProfile, isUsernameAvailable, normalizeUsername, suggestUsername, USERNAME_RE } from "@/lib/profile";

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function friendlyError(e) {
  const map = {
    "auth/email-already-in-use": "An account with this email already exists. Log in instead.",
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/wrong-password": "Email or password is incorrect.",
    "auth/user-not-found": "Email or password is incorrect.",
    "auth/weak-password": "Use a password with at least 8 characters.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
    "auth/popup-closed-by-user": "Google sign-in was closed before it finished.",
    "auth/network-request-failed": "Network problem. Check your connection and try again.",
    "auth/invalid-api-key": "Firebase is not configured. Add your keys to .env.local.",
    "permission-denied": "You don't have permission to do that.",
  };
  return map[e?.code] || e?.message || "Something went wrong. Try again.";
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const signingUp = useRef(false);
  const unsubProfile = useRef(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      unsubProfile.current?.();
      setUser(u);
      if (!u) { setProfile(null); setLoading(false); return; }
      unsubProfile.current = onSnapshot(doc(db, "profiles", u.uid), async (snap) => {
        if (snap.exists()) { setProfile({ id: snap.id, ...snap.data() }); setLoading(false); return; }
        if (signingUp.current) return; // sign-up form is creating it
        try {
          const username = await suggestUsername(u.email?.split("@")[0] || u.displayName);
          await createProfile(u, { fullName: u.displayName || username, username });
        } catch { setLoading(false); }
      }, () => setLoading(false));
    });
    return () => { unsub(); unsubProfile.current?.(); };
  }, []);

  const signUp = useCallback(async ({ fullName, username, email, password }) => {
    const name = normalizeUsername(username);
    if (!USERNAME_RE.test(name)) throw new Error("Username must be 3 to 20 characters: letters, numbers, underscore.");
    if (!(await isUsernameAvailable(name))) throw new Error("That username is taken. Try another.");
    signingUp.current = true;
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateAuthProfile(cred.user, { displayName: fullName });
      await createProfile(cred.user, { fullName, username: name });
      await sendEmailVerification(cred.user);
      return cred.user;
    } finally { signingUp.current = false; }
  }, []);

  const value = {
    user, profile, loading,
    signUp,
    signIn: (email, password) => signInWithEmailAndPassword(auth, email, password),
    signInWithGoogle: () => signInWithPopup(auth, googleProvider),
    logout: () => signOut(auth),
    resetPassword: (email) => sendPasswordResetEmail(auth, email),
    resendVerification: () => sendEmailVerification(auth.currentUser),
    refreshUser: async () => { await auth.currentUser?.reload(); setUser(auth.currentUser ? Object.assign(Object.create(Object.getPrototypeOf(auth.currentUser)), auth.currentUser) : null); },
  };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
