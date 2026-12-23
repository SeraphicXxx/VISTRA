import {API_ENDPOINTS} from "/@/config/ApiConfig";
import type {components} from "/@/api/schema/generated";
import {sendResource} from "/@/api/resource";

export type SendEmailRequest = components["schemas"]["SendEmailRequest"];
export type EmailSendResponse = components["schemas"]["EmailSendResponse"];

export function sendEmail(
    request: SendEmailRequest,
    signal?: AbortSignal
) {
    return sendResource<EmailSendResponse>(
        "POST",
        API_ENDPOINTS.email.send,
        request,
        signal,
    );
}