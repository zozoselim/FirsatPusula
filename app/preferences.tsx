"use client";

import { createContext, useContext, type ReactNode } from "react";
import { defaultPreferences, emptyProfile, type Preferences, type StudentProfile } from "../lib/profile";

type Value = { signedIn: boolean; preferences: Preferences; profile: StudentProfile };
const Context = createContext<Value>({ signedIn: false, preferences: defaultPreferences, profile: emptyProfile });

// The signed-in student's own preferences and profile, read once by the root layout.
export function PreferencesProvider({ value, children }: { value: Value; children: ReactNode }) {
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function usePreferences() {
  return useContext(Context);
}
