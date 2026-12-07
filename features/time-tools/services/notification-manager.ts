export type NotificationSupportStatus =
  | "granted"
  | "denied"
  | "default"
  | "unsupported";

export function getNotificationStatus(): NotificationSupportStatus {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission as NotificationSupportStatus;
}

export async function requestNotificationPermission(): Promise<NotificationSupportStatus> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  try {
    const res = await Notification.requestPermission();
    return res as NotificationSupportStatus;
  } catch {
    return getNotificationStatus();
  }
}

export function sendTimerNotification(
  title: string,
  body: string,
  tag: string
): boolean {
  if (getNotificationStatus() !== "granted") return false;
  try {
    new Notification(title, {
      body,
      tag,
      silent: false,
    });
    return true;
  } catch {
    return false;
  }
}
