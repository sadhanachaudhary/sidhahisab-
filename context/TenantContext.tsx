import React, { createContext, useContext, useState, useEffect } from 'react';
import { getSelectedTenant, setSelectedTenant as saveTenantToStorage } from '@/services/TenantService';
import Tenant from '@/models/Tenant';

interface TenantContextType {
  selectedTenant: Tenant | null;
  updateSelectedTenant: (tenant: Tenant) => Promise<void>;
  loading: boolean;
}

const TenantContext = createContext<TenantContextType | undefined>(undefined);

export const TenantProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [selectedTenant, setSelectedTenantState] = useState<Tenant | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadInitialTenant = async () => {
      try {
        const storedTenant = await getSelectedTenant();
        if (storedTenant) {
          setSelectedTenantState(storedTenant);
        }
      } catch (error) {
        console.error('Error loading initial tenant:', error);
      } finally {
        setLoading(false);
      }
    };
    loadInitialTenant();
  }, []);

  const updateSelectedTenant = async (tenant: Tenant) => {
    try {
      await saveTenantToStorage(tenant);
      setSelectedTenantState(tenant);
    } catch (error) {
      console.error('Error updating selected tenant:', error);
    }
  };

  return (
    <TenantContext.Provider value={{ selectedTenant, updateSelectedTenant, loading }}>
      {children}
    </TenantContext.Provider>
  );
};

export const useTenant = () => {
  const context = useContext(TenantContext);
  if (context === undefined) {
    throw new Error('useTenant must be used within a TenantProvider');
  }
  return context;
};
