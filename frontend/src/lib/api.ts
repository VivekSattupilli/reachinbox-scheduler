import axios from "axios";

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // send the httpOnly session cookie set by the backend
});

export function googleLoginUrl(): string {
  return `${API_BASE_URL}/auth/google`;
}

export function slackConnectUrl(): string {
  return `${API_BASE_URL}/auth/slack`;
}
