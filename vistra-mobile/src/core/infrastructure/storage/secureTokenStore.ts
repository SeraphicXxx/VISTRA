import * as SecureStore from "expo-secure-store";

export const TOKEN_KEYS = {
    ACCESS_TOKEN: "access_token",
    REFRESH_TOKEN: "refresh_token",
    USER_ID: "user_id",
    ROLE: "role",
} as const;

const secureStore = {
    async get(key: string): Promise<string | null> {
        try {
            return await SecureStore.getItemAsync(key);
        } catch {
            return null;
        }
    },

    async set(key: string, value: string): Promise<void> {
        await SecureStore.setItem(key, value);
    },

    async remove(key: string): Promise<void> {
        await SecureStore.deleteItemAsync(key);
    },

    async clear(): Promise<void> {
        await Promise.all([
            SecureStore.deleteItemAsync(TOKEN_KEYS.ACCESS_TOKEN),
            SecureStore.deleteItemAsync(TOKEN_KEYS.REFRESH_TOKEN),
            SecureStore.deleteItemAsync(TOKEN_KEYS.USER_ID),
            SecureStore.deleteItemAsync(TOKEN_KEYS.ROLE),
        ]);
    },
};

// Exported for login/logout flows to persist/clear tokens.
export const setTokens = async (
    accessToken: string,
    refreshToken?: string
): Promise<void> => {
    await secureStore.set(TOKEN_KEYS.ACCESS_TOKEN, accessToken);
    if (refreshToken) {
        await secureStore.set(TOKEN_KEYS.REFRESH_TOKEN, refreshToken);
    }
};

export const clearTokens = async (): Promise<void> => {
    await secureStore.clear();
};

export const getStoredAccessToken = async (): Promise<string | null> => {
    return secureStore.get(TOKEN_KEYS.ACCESS_TOKEN);
};

export const setUserId = async (userId: string): Promise<void> => {
    await secureStore.set(TOKEN_KEYS.USER_ID, userId);
};

export const getStoredUserId = async (): Promise<string | null> => {
    return secureStore.get(TOKEN_KEYS.USER_ID);
};

export const setStoredRole = async (role: string): Promise<void> => {
    await secureStore.set(TOKEN_KEYS.ROLE, role);
};

export const getStoredRole = async (): Promise<string | null> => {
    return secureStore.get(TOKEN_KEYS.ROLE);
};

export const getStoredRefreshToken = async (): Promise<string | null> => {
    return secureStore.get(TOKEN_KEYS.REFRESH_TOKEN);
};
