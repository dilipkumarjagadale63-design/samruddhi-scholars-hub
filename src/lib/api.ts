import { IDLE_MINUTES, type Result } from "@/lib/classes";

export class ApiError extends Error {
  unauthorized: boolean;
  constructor(message: string, unauthorized: boolean) {
    super(message);
    this.unauthorized = unauthorized;
  }
}

export async function unwrap<T>(p: Promise<Result<T>>): Promise<T> {
  let r: Result<T>;
  try {
    r = await p;
  } catch {
    throw new ApiError("Network problem. Punha try kara.", false);
  }
  if (!r.ok) throw new ApiError(r.error, r.unauthorized);
  return r.data;
}

export function isUnauthorized(e: unknown) {
  return e instanceof ApiError && e.unauthorized;
}

type Role = "student" | "admin";
const key = (role: Role) => `samruddhi_${role}_token`;
const activeKey = (role: Role) => `samruddhi_${role}_active_at`;
const NOTICE_KEY = "samruddhi_notice";
export const IDLE_MS = IDLE_MINUTES * 60 * 1000;

export const session = {
  /** The saved login, or null when there is none or it sat unused longer than the idle limit. */
  get(role: Role): string | null {
    if (typeof window === "undefined") return null;
    try {
      const token = window.localStorage.getItem(key(role));
      if (!token) return null;
      // Only Sir's login times out; a student stays logged in on their own phone.
      const at = role === "admin" ? Number(window.localStorage.getItem(activeKey(role))) : 0;
      if (at && Date.now() - at > IDLE_MS) {
        session.clear(role);
        return null;
      }
      return token;
    } catch {
      return null;
    }
  },
  set(role: Role, token: string) {
    try {
      window.localStorage.setItem(key(role), token);
      window.localStorage.setItem(activeKey(role), String(Date.now()));
    } catch {
      /* storage blocked */
    }
  },
  /** Records that the user just did something. */
  touch(role: Role) {
    try {
      if (window.localStorage.getItem(key(role))) {
        window.localStorage.setItem(activeKey(role), String(Date.now()));
      }
    } catch {
      /* storage blocked */
    }
  },
  lastActive(role: Role): number {
    try {
      return Number(window.localStorage.getItem(activeKey(role))) || Date.now();
    } catch {
      return Date.now();
    }
  },
  clear(role: Role) {
    try {
      window.localStorage.removeItem(key(role));
      window.localStorage.removeItem(activeKey(role));
    } catch {
      /* storage blocked */
    }
  },
};

/** One-time message shown on the next login screen (e.g. why the user was logged out). */
export const notice = {
  set(message: string) {
    try {
      window.sessionStorage.setItem(NOTICE_KEY, message);
    } catch {
      /* storage blocked */
    }
  },
  take(): string {
    try {
      const m = window.sessionStorage.getItem(NOTICE_KEY) ?? "";
      window.sessionStorage.removeItem(NOTICE_KEY);
      return m;
    } catch {
      return "";
    }
  },
};

/** Remembers the login ID / mobile number (never the password) for the next visit. */
export const remembered = {
  get(role: Role): string {
    try {
      return window.localStorage.getItem(`samruddhi_${role}_id`) ?? "";
    } catch {
      return "";
    }
  },
  set(role: Role, id: string) {
    try {
      window.localStorage.setItem(`samruddhi_${role}_id`, id);
    } catch {
      /* storage blocked */
    }
  },
};
