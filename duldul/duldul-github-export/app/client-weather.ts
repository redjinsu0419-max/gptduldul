export type ClientWeather = {
  label: string;
  temperature: number;
  feelsLike: number;
  rain: number;
  wind: number;
  max: number;
  min: number;
};

const labels: Record<number, string> = {
  0: "맑음", 1: "대체로 맑음", 2: "구름 조금", 3: "흐림", 45: "안개", 48: "짙은 안개",
  51: "약한 이슬비", 53: "이슬비", 55: "강한 이슬비", 61: "약한 비", 63: "비", 65: "강한 비",
  71: "약한 눈", 73: "눈", 75: "강한 눈", 80: "소나기", 81: "강한 소나기", 82: "매우 강한 소나기",
  95: "천둥·번개", 96: "우박 동반 천둥", 99: "강한 우박·천둥",
};

export async function fetchClientWeather(lat: number, lng: number): Promise<ClientWeather | null> {
  try {
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.search = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lng),
      timezone: "Asia/Seoul",
      forecast_days: "1",
      current: "temperature_2m,apparent_temperature,weather_code,precipitation,wind_speed_10m",
      daily: "temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    }).toString();
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) return null;
    const data = await response.json();
    const current = data.current ?? {};
    const daily = data.daily ?? {};
    return {
      label: labels[Number(current.weather_code)] ?? "날씨 확인",
      temperature: Number(current.temperature_2m),
      feelsLike: Number(current.apparent_temperature),
      rain: Number(daily.precipitation_probability_max?.[0] ?? current.precipitation ?? 0),
      wind: Number(current.wind_speed_10m),
      max: Number(daily.temperature_2m_max?.[0]),
      min: Number(daily.temperature_2m_min?.[0]),
    };
  } catch {
    return null;
  }
}
