import type { Result } from "@/lib/classes";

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

export const session = {
  get(role: Role): string | null {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem(key(role));
    } catch {
      return null;
    }
  },
  set(role: Role, token: string) {
    try {
      window.localStorage.setItem(key(role), token);
    } catch {
      /* storage blocked */
    }
  },
  clear(role: Role) {
    try {
      window.localStorage.removeItem(key(role));
    } catch {
      /* storage blocked */
    }
  },
};
