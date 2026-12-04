import { ServiceError } from "@/core/infrastructure/serviceHelpers";

type ServiceResult<T> =
  | { success: true; data: T }
  | { success: false; message: string; code?: string | number };

export function assertSuccess<T>(result: ServiceResult<T>): T {
  if (!result.success) {
    throw new ServiceError(result.message, result.code);
  }
  return result.data;
}
