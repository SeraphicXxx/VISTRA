import type {components} from "/@/api/schema/generated";
import { SessionUser } from "/@/utils/SessionManager";

export type LoginRequest = components["schemas"]["LoginRequest"];

export interface LoginStaffResponse {
    success: boolean;
    user: SessionUser;
    // Tokens are delivered as httpOnly cookies in the web app; the body
    // still carries them for Bearer clients (Postman, scripts).
    access_token?: string;
    refresh_token?: string;
}
