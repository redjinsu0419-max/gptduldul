export type OutingProfile = {
  vehicleName: string;
  fuelType: "하이브리드" | "가솔린" | "디젤" | "전기";
  efficiency: number;
  fuelPrice: number;
  origin: string;
  companions: string;
};

export const defaultOutingProfile: OutingProfile = {
  vehicleName: "",
  fuelType: "하이브리드",
  efficiency: 18,
  fuelPrice: 1700,
  origin: "부산 북구 화명동 양달로 80-11",
  companions: "",
};

export function outingProfileKey(profileId: string) {
  return `duldul-outing-profile-${profileId}`;
}

export function readOutingProfile(profileId: string): OutingProfile {
  if (typeof window === "undefined") return defaultOutingProfile;
  try {
    const key = outingProfileKey(profileId);
    const saved = JSON.parse(localStorage.getItem(key) || "{}");
    const profile = { ...defaultOutingProfile, ...saved };
    // 예전 시제품에서 모든 사용자에게 들어갔던 K8 고정값만 한 번 정리한다.
    if (profile.vehicleName === "K8 하이브리드") {
      profile.vehicleName = "";
      localStorage.setItem(key, JSON.stringify(profile));
    }
    return profile;
  } catch {
    return defaultOutingProfile;
  }
}
