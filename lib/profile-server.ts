import "server-only";
import { cache } from "react";
import { accountClient, accountUser } from "./account";
import { defaultPreferences, emptyProfile, followedTypes, studyYears, type FollowedType, type Preferences, type StudentProfile, type StudyYear } from "./profile";

const columns = "department,study_year,interests,opportunity_types,suggestions_enabled,hide_expired,reduce_motion,avatar_type,avatar_updated_at";
type Row = {
  department: string | null; study_year: string | null; interests: string[] | null; opportunity_types: string[] | null;
  suggestions_enabled: boolean; hide_expired: boolean; reduce_motion: boolean;
  avatar_type: string | null; avatar_updated_at: string | null;
};

export type AccountProfile = {
  profile: StudentProfile;
  preferences: Preferences;
  avatarVersion: string | null;
  // False when the profiles table is missing or the account service did not answer.
  available: boolean;
};

const empty: AccountProfile = { profile: emptyProfile, preferences: defaultPreferences, avatarVersion: null, available: false };

// Reads the signed-in user's own row. A missing row is a normal, empty profile.
export const accountProfile = cache(async (): Promise<AccountProfile> => {
  const client = await accountClient();
  const user = await accountUser();
  if (!client || !user) return empty;
  try {
    const { data, error } = await client.from("profiles").select(columns).eq("user_id", user.id).maybeSingle<Row>();
    if (error) return empty;
    if (!data) return { ...empty, available: true };
    return {
      available: true,
      profile: {
        department: data.department,
        studyYear: data.study_year && data.study_year in studyYears ? data.study_year as StudyYear : null,
        interests: data.interests ?? [],
        types: (data.opportunity_types ?? []).filter((type): type is FollowedType => type in followedTypes),
      },
      preferences: { suggestions: data.suggestions_enabled, hideExpired: data.hide_expired, reduceMotion: data.reduce_motion },
      avatarVersion: data.avatar_type && data.avatar_updated_at ? String(Date.parse(data.avatar_updated_at)) : null,
    };
  } catch {
    return empty;
  }
});
