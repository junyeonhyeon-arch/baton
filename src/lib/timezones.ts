// N8 바이어 현지 시각. 외부 서비스 없이 브라우저의 시간대 정보(Intl)로 계산합니다. 공휴일은 반영하지 않습니다.

// 고를 수 있는 시간대: 해외 무역 업무에서 자주 만나는 도시 위주
export const TIMEZONES = [
  "Asia/Ho_Chi_Minh",
  "Asia/Bangkok",
  "Asia/Jakarta",
  "Asia/Kuala_Lumpur",
  "Asia/Singapore",
  "Asia/Manila",
  "Asia/Shanghai",
  "Asia/Hong_Kong",
  "Asia/Taipei",
  "Asia/Tokyo",
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Riyadh",
  "Europe/Istanbul",
  "Europe/Moscow",
  "Europe/Berlin",
  "Europe/Paris",
  "Europe/London",
  "Africa/Johannesburg",
  "Africa/Lagos",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "America/Mexico_City",
  "America/Sao_Paulo",
  "Australia/Sydney",
] as const;

export const KOREA_TZ = "Asia/Seoul";
const OPEN_HOUR = 9; // 업무 시간: 평일 9시 ~ 18시
const CLOSE_HOUR = 18;

// 화면에 보일 이름: 도시 이름 + UTC 차이 (언어와 상관없이 읽히도록) 예: "Ho Chi Minh (GMT+7)"
export function tzLabel(tz: string, now = new Date()): string {
  const city = tz.split("/").pop()!.replace(/_/g, " ");
  const offset =
    new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "shortOffset" })
      .formatToParts(now)
      .find((p) => p.type === "timeZoneName")?.value ?? "";
  return offset ? `${city} (${offset})` : city;
}

export type Clock = { time: string; state: "open" | "closed" | "weekend" };

// 그 시간대의 지금 시각(고른 화면 언어로)과 업무 시간인지
export function clockIn(tz: string, locale: string, now = new Date()): Clock {
  const time = now.toLocaleTimeString(locale, { timeZone: tz, hour: "numeric", minute: "2-digit" });
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", hour: "numeric", hourCycle: "h23" }).formatToParts(now);
  const weekday = parts.find((p) => p.type === "weekday")?.value;
  const hour = Number(parts.find((p) => p.type === "hour")?.value);
  if (weekday === "Sat" || weekday === "Sun") return { time, state: "weekend" };
  return { time, state: hour >= OPEN_HOUR && hour < CLOSE_HOUR ? "open" : "closed" };
}
