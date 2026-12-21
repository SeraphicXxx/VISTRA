import { broadcast } from "/@/utils/syncBus";

export interface SessionUser {
    id: string;
    user_id: string;
    email: string;
    role?: string;
}

// Auth tokens live in httpOnly cookies set by the backend and are never
// readable or writable from page JavaScript. This store keeps only the
// non-secret user profile used for UI state and route guards.
const USER_KEY = "user";

export const sessionManager = {
    getUser(): SessionUser | null {
        const raw = localStorage.getItem(USER_KEY);
        if (raw === null) {
            return null;
        }
        try {
            return JSON.parse(raw) as SessionUser;
        } catch {
            return null;
        }
    },

    setLogin(user: SessionUser): void {
        localStorage.setItem(USER_KEY, JSON.stringify(user));
        broadcast({ type: "auth-changed", at: Date.now() });
    },

    isAuthenticated(): boolean {
        return !!this.getUser();
    },

    getRole(): string | null {
        const role = this.getUser()?.role;
        return typeof role === "string" && role.trim() ? role : null;
    },

    isStaff(): boolean {
        return this.getRole()?.toLowerCase() === "staff";
    },

    isPatientLike(): boolean {
        if (!this.isAuthenticated()) return false;
        const role = this.getRole()?.toLowerCase();
        if (!role) {
            // Sessions created before role was returned: infer from ID shape.
            // Patient IDs look like 20230518-S/F/A, staff look like UCC-xxx.
            const userId = this.getUser()?.user_id ?? "";
            return /^\d{8}-[SFA]$/i.test(userId.trim());
        }
        return role !== "staff";
    },

    logout(): void {
        // Only touch the auth key; never wipe unrelated app state.
        localStorage.removeItem(USER_KEY);
        broadcast({ type: "auth-changed", at: Date.now() });
    },
};
