/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { CardTypeOption, RegionOption } from '../types/card';
import { useAuth } from './AuthContext';

export const API_URL = import.meta.env.VITE_API_URL ?? '';

interface AppContextValue {
  regions: RegionOption[];
  selectedRegionId: number | null;
  setSelectedRegionId: (id: number | null) => void;
  cardTypes: CardTypeOption[];
  cardTypeLabels: Record<string, string>;
  categories: string[];
  banks: string[];
  favoriteIds: number[];
  compareIds: number[];
  toggleFavorite: (id: number) => void;
  toggleCompare: (id: number) => void;
  clearCompare: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadNumberArray(key: string): number[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const { user, token, openAuthModal } = useAuth();
  const syncedUserIdRef = useRef<number | null>(null);

  const [regions, setRegions] = useState<RegionOption[]>([]);
  const [selectedRegionId, setSelectedRegionIdState] = useState<number | null>(() => {
    const saved = localStorage.getItem('naidu_region_id');
    return saved ? Number(saved) : null;
  });

  const [cardTypes, setCardTypes] = useState<CardTypeOption[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [banks, setBanks] = useState<string[]>([]);

  const [favoriteIds, setFavoriteIds] = useState<number[]>(() =>
    loadNumberArray('naidu_favorites')
  );
  const [compareIds, setCompareIds] = useState<number[]>(() =>
    loadNumberArray('naidu_compare')
  );

  useEffect(() => {
    if (selectedRegionId !== null) {
      localStorage.setItem('naidu_region_id', String(selectedRegionId));
    } else {
      localStorage.removeItem('naidu_region_id');
    }
  }, [selectedRegionId]);

  useEffect(() => {
    localStorage.setItem('naidu_favorites', JSON.stringify(favoriteIds));
  }, [favoriteIds]);

  useEffect(() => {
    localStorage.setItem('naidu_compare', JSON.stringify(compareIds));
  }, [compareIds]);

  // Синхронизация региона и избранного при входе/выходе пользователя
  useEffect(() => {
    if (!user || !token) {
      if (syncedUserIdRef.current !== null) {
        // Пользователь вышел из аккаунта — очищаем избранное текущей сессии
        syncedUserIdRef.current = null;
        setFavoriteIds([]);
        setCompareIds([]);
      }
      return;
    }

    if (syncedUserIdRef.current === user.id) return;
    syncedUserIdRef.current = user.id;

    // 1. Синхронизация региона: приоритет у сохранённого в профиле домашнего региона
    if (user.preferred_region_id !== null) {
      setSelectedRegionIdState(user.preferred_region_id);
    } else {
      const localRegionRaw = localStorage.getItem('naidu_region_id');
      const localRegionId = localRegionRaw ? Number(localRegionRaw) : null;
      if (localRegionId !== null) {
        fetch(`${API_URL}/api/auth/me`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ preferred_region_id: localRegionId }),
        }).catch(() => { });
      }
    }

       // 2. Синхронизация избранного: объединяем локальное и серверное
       const localFavs = loadNumberArray('naidu_favorites');
       const serverFavs = user.favorite_card_ids ?? [];
       const mergedFavs = Array.from(new Set([...serverFavs, ...localFavs]));
       setFavoriteIds(mergedFavs);
   
       if (mergedFavs.length !== serverFavs.length) {
         fetch(`${API_URL}/api/auth/me/favorites/sync`, {
           method: 'POST',
           headers: {
             'Content-Type': 'application/json',
             Authorization: `Bearer ${token}`,
           },
           body: JSON.stringify(mergedFavs),
         }).catch(() => {});
       }
   
       // 3. Синхронизация сравнения: объединяем локальное и серверное (максимум 4 карты)
       const localCompare = loadNumberArray('naidu_compare');
       const serverCompare = user.compare_card_ids ?? [];
       const mergedCompare = Array.from(
         new Set([...serverCompare, ...localCompare])
       ).slice(0, 4);
       setCompareIds(mergedCompare);
   
       if (
         mergedCompare.length !== serverCompare.length ||
         mergedCompare.some((id, idx) => id !== serverCompare[idx])
       ) {
         fetch(`${API_URL}/api/auth/me/compare/sync`, {
           method: 'POST',
           headers: {
             'Content-Type': 'application/json',
             Authorization: `Bearer ${token}`,
           },
           body: JSON.stringify(mergedCompare),
         }).catch(() => {});
       }
     }, [user, token]);
   

  useEffect(() => {
    const loadDictionaries = async () => {
      try {
        const [regionsRes, typesRes, catsRes, banksRes] = await Promise.all([
          fetch(`${API_URL}/api/regions`),
          fetch(`${API_URL}/api/card-types`),
          fetch(`${API_URL}/api/categories`),
          fetch(`${API_URL}/api/banks`),
        ]);
        if (regionsRes.ok) setRegions(await regionsRes.json());
        if (typesRes.ok) setCardTypes(await typesRes.json());
        if (catsRes.ok) setCategories(await catsRes.json());
        if (banksRes.ok) setBanks(await banksRes.json());
      } catch {
        setCardTypes([
          { slug: 'debit', name: 'Дебетовая', icon: '💳' },
          { slug: 'credit', name: 'Кредитная', icon: '💰' },
        ]);
      }
    };

    loadDictionaries();
  }, []);





  const cardTypeLabels = useMemo(() => {
    const map: Record<string, string> = {};
    for (const item of cardTypes) {
      map[item.slug] = item.icon ? `${item.icon} ${item.name}` : item.name;
    }
    return map;
  }, [cardTypes]);

  const setSelectedRegionId = useCallback(
    (id: number | null) => {
      setSelectedRegionIdState(id);
      if (token) {
        fetch(`${API_URL}/api/auth/me`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ preferred_region_id: id }),
        }).catch(() => { });
      }
    },
    [token]
  );

  const toggleFavorite = useCallback(
    (id: number) => {
      setFavoriteIds((prev) => {
        const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
        if (token) {
          fetch(`${API_URL}/api/auth/me/favorites/sync`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(next),
          }).catch(() => { });
        }
        return next;
      });
    },
    [token]
  );

  const maxCompare = user ? 4 : 2;

  const toggleCompare = useCallback(
    (id: number) => {
      setCompareIds((prev) => {
        if (prev.includes(id)) {
          const next = prev.filter((item) => item !== id);
          if (token) {
            fetch(`${API_URL}/api/auth/me/compare/sync`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify(next),
            }).catch(() => {});
          }
          return next;
        }
  
        if (prev.length >= maxCompare) {
          if (!user) {
            openAuthModal('register');
          } else {
            alert('Можно сравнивать максимум 4 карты одновременно.');
          }
          return prev;
        }
  
        const next = [...prev, id];
        if (token) {
          fetch(`${API_URL}/api/auth/me/compare/sync`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(next),
          }).catch(() => {});
        }
        return next;
      });
    },
    [maxCompare, openAuthModal, token, user]
  );
  
  const clearCompare = useCallback(() => {
    setCompareIds([]);
    if (token) {
      fetch(`${API_URL}/api/auth/me/compare/sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify([]),
      }).catch(() => {});
    }
  }, [token]);


  return (
    <AppContext.Provider
      value={{
        regions,
        selectedRegionId,
        setSelectedRegionId,
        cardTypes,
        cardTypeLabels,
        categories,
        banks,
        favoriteIds,
        compareIds,
        toggleFavorite,
        toggleCompare,
        clearCompare,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside AppProvider');
  }
  return ctx;
}
