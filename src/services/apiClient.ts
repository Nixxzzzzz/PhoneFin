/**
 * Optional FastAPI Backend Client for PhoneFin Shop Portal.
 * Set VITE_API_BASE_URL (e.g. http://localhost:8000) to connect to the Python FastAPI backend.
 */
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export class PhoneFinBackendClient {
  private token: string | null = null;

  setToken(token: string | null) {
    this.token = token;
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(init?.headers as Record<string, string> | undefined),
    };
    if (this.token) {
      headers.Authorization = `Bearer ${this.token}`;
    }

    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
    });
    if (!res.ok) {
      const detail = await res.text();
      throw new Error(`API ${res.status}: ${detail}`);
    }
    return res.json() as Promise<T>;
  }

  login(email: string, password: string) {
    return this.request<{
      access_token: string;
      user_id: string;
      tenant_id: string | null;
      role: string;
      name: string;
    }>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  getCustomers() {
    return this.request<Array<Record<string, unknown>>>('/api/v1/customers');
  }

  getDevices() {
    return this.request<Array<Record<string, unknown>>>('/api/v1/devices');
  }

  createEnrollmentSession(customerId: string, emiAccountId: string, deviceId: string) {
    return this.request<{
      session_id: string;
      enrollment_token: string;
      expires_at: string;
      qr_image_base64: string;
    }>('/api/v1/enrollment-sessions', {
      method: 'POST',
      body: JSON.stringify({
        customer_id: customerId,
        emi_account_id: emiAccountId,
        device_id: deviceId,
      }),
    });
  }

  issueDeviceCommand(deviceId: string, action: string, reason: string) {
    return this.request<{
      command_id: string;
      status: string;
      signature: string;
      expires_at: string;
    }>('/api/v1/device-commands', {
      method: 'POST',
      body: JSON.stringify({ device_id: deviceId, action, reason }),
    });
  }
}

export const backendClient = new PhoneFinBackendClient();
