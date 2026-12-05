/* eslint-disable react-refresh/only-export-components */
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState,
    type ReactNode,
  } from 'react';
  import type { AuthResponse, UserProfile } from '../types/auth';
  import { API_URL } from './AppContext';
  
  const TOKEN_STORAGE_KEY = 'naidu_token';
  
  interface AuthContextValue {
    user: UserProfile | null;
    token: string | null;
    isLoading: boolean;
    isAuthModalOpen: boolean;
    authModalMode: 'login' | 'register';
    openAuthModal: (mode?: 'login' | 'register') => void;
    closeAuthModal: () => void;
    login: (email: string, password: string) => Promise<void>;
    register: (email: string, password: string, fullName: string) => Promise<void>;
    logout: () => void;
    updateProfile: (data: { full_name?: string; bio?: string }) => Promise<void>;
    uploadAvatar: (file: File) => Promise<void>;
    changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  }
  
  const AuthContext = createContext<AuthContextValue | null>(null);
  
  async function parseErrorMessage(res: Response): Promise<string> {
    try {
      const data = await res.json();
      if (typeof data?.detail === 'string') return data.detail;
      if (Array.isArray(data?.detail) && data.detail[0]?.msg) {
        return String(data.detail[0].msg);
      }
    } catch {
      // ignore json parse errors
    }
    return `Ошибка запроса (${res.status})`;
  }
  
  export function AuthProvider({ children }: { children: ReactNode }) {
    const [token, setToken] = useState<string | null>(() =>
      localStorage.getItem(TOKEN_STORAGE_KEY)
    );
    const [user, setUser] = useState<UserProfile | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(() =>
      Boolean(localStorage.getItem(TOKEN_STORAGE_KEY))
    );
  
    const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
    const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  
    const openAuthModal = useCallback((mode: 'login' | 'register' = 'login') => {
      setAuthModalMode(mode);
      setIsAuthModalOpen(true);
    }, []);
  
    const closeAuthModal = useCallback(() => {
      setIsAuthModalOpen(false);
    }, []);
  
    const logout = useCallback(() => {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      setToken(null);
      setUser(null);
    }, []);
  
    useEffect(() => {
      if (!token) {
        setIsLoading(false);
        return;
      }
  
      let cancelled = false;
      const fetchMe = async () => {
        try {
          const res = await fetch(`${API_URL}/api/auth/me`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!res.ok) {
            if (!cancelled) logout();
            return;
          }
          const profile: UserProfile = await res.json();
          if (!cancelled) setUser(profile);
        } catch {
          // Ошибка сети — оставляем токен до следующей попытки
        } finally {
          if (!cancelled) setIsLoading(false);
        }
      };
  
      fetchMe();
      return () => {
        cancelled = true;
      };
    }, [token, logout]);
  
    const handleAuthSuccess = (data: AuthResponse) => {
      localStorage.setItem(TOKEN_STORAGE_KEY, data.access_token);
      setToken(data.access_token);
      setUser(data.user);
      setIsAuthModalOpen(false);
    };
  
    const login = async (email: string, password: string) => {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        throw new Error(await parseErrorMessage(res));
      }
      const data: AuthResponse = await res.json();
      handleAuthSuccess(data);
    };
  
    const register = async (email: string, password: string, fullName: string) => {
      const res = await fetch(`${API_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, full_name: fullName }),
      });
      if (!res.ok) {
        throw new Error(await parseErrorMessage(res));
      }
      const data: AuthResponse = await res.json();
      handleAuthSuccess(data);
    };
  
    const updateProfile = async (data: { full_name?: string; bio?: string }) => {
      if (!token) throw new Error('Необходимо войти в аккаунт');
      const res = await fetch(`${API_URL}/api/auth/me`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        throw new Error(await parseErrorMessage(res));
      }
      const updated: UserProfile = await res.json();
      setUser(updated);
    };
  
    const uploadAvatar = async (file: File) => {
      if (!token) throw new Error('Необходимо войти в аккаунт');
      const formData = new FormData();
      formData.append('file', file);
  
      const res = await fetch(`${API_URL}/api/auth/me/avatar`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      if (!res.ok) {
        throw new Error(await parseErrorMessage(res));
      }
      const updated: UserProfile = await res.json();
      setUser(updated);
    };
  
    const changePassword = async (currentPassword: string, newPassword: string) => {
      if (!token) throw new Error('Необходимо войти в аккаунт');
      const res = await fetch(`${API_URL}/api/auth/me/password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      if (!res.ok) {
        throw new Error(await parseErrorMessage(res));
      }
    };
  
    return (
      <AuthContext.Provider
        value={{
          user,
          token,
          isLoading,
          isAuthModalOpen,
          authModalMode,
          openAuthModal,
          closeAuthModal,
          login,
          register,
          logout,
          updateProfile,
          uploadAvatar,
          changePassword,
        }}
      >
        {children}
      </AuthContext.Provider>
    );
  }
  
  export function useAuth(): AuthContextValue {
    const ctx = useContext(AuthContext);
    if (!ctx) {
      throw new Error('useAuth must be used inside AuthProvider');
    }
    return ctx;
  }
  