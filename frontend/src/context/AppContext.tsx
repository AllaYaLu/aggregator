/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { CardTypeOption, RegionOption } from '../types/card';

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
  const [regions, setRegions] = useState<RegionOption[]>([]);
  const [selectedRegionId, setSelectedRegionId] = useState<number | null>(() => {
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

  const toggleFavorite = (id: number) => {
    setFavoriteIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleCompare = (id: number) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const clearCompare = () => setCompareIds([]);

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
