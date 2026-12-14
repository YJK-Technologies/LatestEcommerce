import { RegisteredUser } from "../types";
import { bufferToImageSrc } from "./categoryService";
import { apiRequest, setSessionTokens, clearSessionTokens, ApiError } from "./apiClient";

export interface SpUserSelectRow {
  user_code: string;
  full_name: string;
  phone_number: string;
  membership_tier: "Diamond VIP" | "Gold" | "Standard";
  role_id: string | number;
  total_orders: number;
  total_spent: number;
  user_status: "Active" | "Close";
  user_images: { type?: string; data?: number[] } | string | null;
  email_id: string;
  user_password: string;
  super_admin: string;
}

export interface RegisterUserPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
  company_code: string;
  location_code: string;
  user_status: string;
  super_admin: string;
  role_id: string;
  created_by: string;
}

interface RegisterApiResponse {
  success: boolean;
  message?: string;
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: number;
  data?: SpUserSelectRow;
}

interface LoginApiResponse {
  success: boolean;
  message?: string;
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: number;
  user?: SpUserSelectRow;
}

export interface SendOtpResponse {
  success: boolean;
  message?: string;
}

export interface VerifyOtpResponse {
  success: boolean;
  message?: string;
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: number;
  user?: SpUserSelectRow | RegisteredUser;
}

export function mapSpUserRow(row: SpUserSelectRow): RegisteredUser {
  const roleVal = String(row.role_id).trim().toLowerCase();
  const isAdmin =
    row.super_admin.trim().toLowerCase() === "yes" ||
    roleVal === "ad" ||
    roleVal === "admin" ||
    roleVal === "1";

  return {
    id: row.user_code,
    name: row.full_name,
    email: row.email_id,
    phone: row.phone_number,
    password: row.user_password,
    avatar: bufferToImageSrc(row.user_images) || "",
    memberSince: row.user_code,
    tier: row.membership_tier,
    role: isAdmin ? "admin" : "customer",
    totalOrders: Number(row.total_orders),
    totalSpent: Number(row.total_spent),
    status: row.user_status,
  };
}

export async function registerUserApi(
  payload: RegisterUserPayload
): Promise<{ success: boolean; message: string; user?: RegisteredUser }> {
  try {
    const data = await apiRequest<RegisterApiResponse>("/userRegister", {
      method: "POST",
      requiresAuth: false,
      skipRefreshOn401: true,
      body: JSON.stringify({
        company_code: payload.company_code,
        location_code: payload.location_code,
        user_name: payload.name,
        first_name: payload.name,
        user_password: payload.password,
        user_status: payload.user_status,
        super_admin: payload.super_admin,
        email_id: payload.email,
        role_id: payload.role_id,
        created_by: payload.created_by,
        phone_number: payload.phone,
      }),
    });

    if (!data.success || !data.data) {
      return {
        success: false,
        message: data.message || "Registration failed",
      };
    }

    if (data.accessToken) {
      setSessionTokens({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        expiresAt: data.expiresIn ? Date.now() + Number(data.expiresIn) * 1000 : undefined,
      });
    }

    return {
      success: true,
      message: data.message || "Data inserted successfully",
      user: mapSpUserRow(data.data),
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr.message,
    };
  }
}

export async function loginUserByEmail(
  email: string,
  password: string,
  companyCode = ""
): Promise<{ success: boolean; message: string; user?: RegisteredUser }> {
  try {
    const data = await apiRequest<LoginApiResponse>("/loginWithEmail", {
      method: "POST",
      requiresAuth: false,
      skipRefreshOn401: true,
      body: JSON.stringify({
        email_id: email,
        user_password: password,
        company_code: companyCode,
      }),
    });

    if (!data.success || !data.user) {
      return {
        success: false,
        message: data.message || "Invalid Email ID or Password",
      };
    }

    if (data.accessToken) {
      setSessionTokens({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        expiresAt: data.expiresIn ? Date.now() + Number(data.expiresIn) * 1000 : undefined,
      });
    }

    return {
      success: true,
      message: "Signed in successfully",
      user: mapSpUserRow(data.user),
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr.message,
    };
  }
}

export async function sendPhoneOtpApi(payload: {
  phone: string;
  company_code?: string;
  location_code?: string;
}): Promise<SendOtpResponse> {
  try {
    const data = await apiRequest<SendOtpResponse>("/sendWhatsappOtp", {
      method: "POST",
      requiresAuth: false,
      skipRefreshOn401: true,
      body: JSON.stringify({
        phone: payload.phone,
        phone_number: payload.phone,
        company_code: payload.company_code || "",
        location_code: payload.location_code || "",
      }),
    });

    return {
      success: Boolean(data.success),
      message: data.message || (data.success ? "4-digit OTP sent to WhatsApp" : "Failed to send OTP"),
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr.message || "Could not send WhatsApp OTP",
    };
  }
}

export async function verifyPhoneOtpApi(payload: {
  phone: string;
  otp: string;
  company_code?: string;
  location_code?: string;
}): Promise<{ success: boolean; message: string; user?: RegisteredUser }> {
  try {
    const data = await apiRequest<VerifyOtpResponse>("/verifyWhatsappOtp", {
      method: "POST",
      requiresAuth: false,
      skipRefreshOn401: true,
      body: JSON.stringify({
        phone: payload.phone,
        phone_number: payload.phone,
        otp: payload.otp,
        company_code: payload.company_code || "",
        location_code: payload.location_code || "",
      }),
    });

    if (!data.success || !data.user) {
      return {
        success: false,
        message: data.message || "Invalid or expired OTP",
      };
    }

    if (data.accessToken) {
      setSessionTokens({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        expiresAt: data.expiresIn ? Date.now() + Number(data.expiresIn) * 1000 : undefined,
      });
    }

    const mappedUser: RegisteredUser =
      "user_code" in data.user
        ? mapSpUserRow(data.user)
        : (data.user as RegisteredUser);

    return {
      success: true,
      message: data.message || "Signed in successfully",
      user: mappedUser,
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr.message || "OTP verification failed",
    };
  }
}

//Logout Functionality
export interface LogoutUserPayload {
  email_id?: string;
  company_code?: string;
  user_code?: string;
}

export async function logoutUserApi(payload: LogoutUserPayload = {}): Promise<void> {
  try {
    await apiRequest("/logoutUser", {
      method: "POST",
      requiresAuth: true,
      skipRefreshOn401: true,
      body: JSON.stringify({
        email_id: payload.email_id?.trim() || "",
        company_code: payload.company_code?.trim() || "",
        user_code: payload.user_code?.trim() || "",
      }),
    });
  } finally {
    clearSessionTokens();
  }
}

//Forgot pass
export async function forgotPasswordSendOtpApi(payload: {
  email_id: string;
  company_code: string;
  store_name?: string;
}): Promise<{ success: boolean; message: string }> {
  try {
    const res = await apiRequest<{ success?: boolean; message?: string }>("/forgetPassword", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify(payload),
    });
    return {
      success: res?.success !== false,
      message: res?.message || "OTP sent to your email.",
    };
  } catch (err: any) {
    return { success: false, message: err?.message || "Failed to send OTP." };
  }
}

export async function forgotPasswordVerifyOtpApi(payload: {
  email_id: string;
  enteredOtp: string;
}): Promise<{ success: boolean; message: string }> {
  try {
    const res = await apiRequest<{ success?: boolean; message?: string }>("/verify-otp", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify(payload),
    });
    return {
      success: res?.success !== false,
      message: res?.message || "OTP verified.",
    };
  } catch (err: any) {
    return { success: false, message: err?.message || "Invalid OTP." };
  }
}

export async function forgotPasswordResetApi(payload: {
  email_id: string;
  user_password: string;
  company_code: string;
}): Promise<{ success: boolean; message: string }> {
  try {
    const res = await apiRequest<{ success?: boolean; message?: string }>("/Passwords", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify(payload),
    });
    return {
      success: res?.success !== false,
      message: res?.message || "Password updated successfully.",
    };
  } catch (err: any) {
    return { success: false, message: err?.message || "Failed to update password." };
  }
}