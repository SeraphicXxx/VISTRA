import {FastAPIErrorResponse} from "/@/api/schema/FastApiValidationResponse";

export function getApiErrorMessage(error: unknown): string[] {
    if (!error) {
        return [];
    }

    if (typeof error === "object") {
        const data = error as Record<string, unknown>;

        if (Array.isArray(data.detail)) {
            return data.detail.map((item: unknown) => {
                if (typeof item === "string") {
                    return item;
                }

                if (
                    typeof item === "object" &&
                    item !== null &&
                    "msg" in item &&
                    typeof item.msg === "string"
                ) {
                    return item.msg;
                }

                return "Validation error";
            });
        }

        if (typeof data.detail === "string") {
            return [data.detail];
        }

        if (typeof data.message === "string") {
            return [data.message];
        }
    }

    return ["Something went wrong. Please try again."];
}

export function isFastAPIError(
    error: unknown
): error is FastAPIErrorResponse {
    if (!error || typeof error !== "object") {
        return false;
    }

    const data = error as Record<string, unknown>;

    return (
        Array.isArray(data.detail) &&
        data.detail.every(
            (item) =>
                typeof item === "object" &&
                item !== null &&
                "type" in item &&
                "loc" in item &&
                "msg" in item
        )
    );
}