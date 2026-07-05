export type Profile = {
  id: string;
  full_name: string;
  avatar_url: string;
  role: string;
  created_at: string;
};

export type Task = {
  id: string;
  user_id: string;
  title: string;
  description: string;
  status: 'todo' | 'in_progress' | 'done';
  priority: 'low' | 'medium' | 'high';
  due_date: string | null;
  created_at: string;
};

export type Notification = {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  read: boolean;
  created_at: string;
};

export type Cafe = {
  id: string;
  place_id?: string;
  name: string;
  address: string;
  city?: string;
  rating: number;
  wifi_speed?: string;
  noise_level?: 'quiet' | 'moderate' | 'loud';
  has_power_outlets?: boolean;
  has_wifi?: boolean;
  image_url: string;
  tags: string[];
  lat?: number;
  lng?: number;
  created_at?: string;
};

export type CafeFavorite = {
  id: string;
  user_id: string;
  cafe_id: string;
  created_at: string;
};

const API_URL = (import.meta.env.VITE_API_URL as string) || 'http://localhost:3001';

class ApiClient {
  private token: string | null = localStorage.getItem('flowspace_token');

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('flowspace_token', token);
    } else {
      localStorage.removeItem('flowspace_token');
    }
  }

  getToken() {
    return this.token;
  }

  getApiUrl() {
    return API_URL;
  }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const headers = new Headers(options.headers);
    if (this.token) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }
    if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
    }

    return response.json() as Promise<T>;
  }

  // Auth Endpoints
  auth = {
    login: async (email: string, password: string) => {
      const res = await this.request<{ token: string; user: any; profile: Profile }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      this.setToken(res.token);
      return res;
    },

    register: async (email: string, password: string, fullName: string) => {
      const res = await this.request<{ token: string; user: any; profile: Profile }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, fullName }),
      });
      this.setToken(res.token);
      return res;
    },

    logout: () => {
      this.setToken(null);
    },

    getMe: async () => {
      if (!this.token) return null;
      try {
        return await this.request<{ user: any; profile: Profile }>('/api/auth/me');
      } catch (err) {
        this.setToken(null);
        return null;
      }
    },
  };

  // Tasks Endpoints
  tasks = {
    list: async (filters: { status?: string; priority?: string; search?: string; page?: number; limit?: number } = {}) => {
      const params = new URLSearchParams();
      if (filters.status) params.set('status', filters.status);
      if (filters.priority) params.set('priority', filters.priority);
      if (filters.search) params.set('search', filters.search);
      if (filters.page !== undefined) params.set('page', filters.page.toString());
      if (filters.limit !== undefined) params.set('limit', filters.limit.toString());

      const queryStr = params.toString() ? `?${params.toString()}` : '';
      return this.request<Task[]>(`/api/tasks${queryStr}`);
    },

    create: async (task: Partial<Task>) => {
      return this.request<Task>('/api/tasks', {
        method: 'POST',
        body: JSON.stringify(task),
      });
    },

    update: async (id: string, task: Partial<Task>) => {
      return this.request<Task>(`/api/tasks/${id}`, {
        method: 'PUT',
        body: JSON.stringify(task),
      });
    },

    delete: async (id: string) => {
      return this.request<{ success: boolean }>(`/api/tasks/${id}`, {
        method: 'DELETE',
      });
    },
  };

  // Cafes Endpoints
  cafes = {
    list: async () => {
      return this.request<Cafe[]>('/api/cafes');
    },

    listFavorites: async () => {
      return this.request<string[]>('/api/cafes/favorites');
    },

    addFavorite: async (cafeId: string) => {
      return this.request<CafeFavorite>('/api/cafes/favorites', {
        method: 'POST',
        body: JSON.stringify({ cafe_id: cafeId }),
      });
    },

    removeFavorite: async (cafeId: string) => {
      return this.request<{ success: boolean }>(`/api/cafes/favorites/${cafeId}`, {
        method: 'DELETE',
      });
    },
  };

  // Notifications Endpoints
  notifications = {
    list: async () => {
      return this.request<Notification[]>('/api/notifications');
    },

    markAllRead: async () => {
      return this.request<{ success: boolean }>('/api/notifications/read-all', {
        method: 'PUT',
      });
    },

    markRead: async (id: string) => {
      return this.request<{ success: boolean }>(`/api/notifications/read/${id}`, {
        method: 'PUT',
      });
    },

    dismiss: async (id: string) => {
      return this.request<{ success: boolean }>(`/api/notifications/${id}`, {
        method: 'DELETE',
      });
    },
  };
}

export const api = new ApiClient();
export default api;
