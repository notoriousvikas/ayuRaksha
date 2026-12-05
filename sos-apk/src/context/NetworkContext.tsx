import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { authService } from '../services/auth.service';

interface NetworkContextValue {
  isConnected: boolean;
  isInternetReachable: boolean;
  connectionType: string;
  isServerReachable: boolean;
  checkingServer: boolean;
  checkServerHealth: () => Promise<boolean>;
}

const NetworkContext = createContext<NetworkContextValue | undefined>(undefined);

export function NetworkProvider({ children }: { children: React.ReactNode }) {
  const [isConnected, setIsConnected] = useState(true);
  const [isInternetReachable, setIsInternetReachable] = useState(true);
  const [connectionType, setConnectionType] = useState<string>('unknown');
  const [isServerReachable, setIsServerReachable] = useState(false);
  const [checkingServer, setCheckingServer] = useState(false);

  const checkServerHealth = useCallback(async () => {
    setCheckingServer(true);
    try {
      const res = await authService.checkHealth();
      setIsServerReachable(res.online);
      return res.online;
    } finally {
      setCheckingServer(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state: NetInfoState) => {
      const connected = Boolean(state.isConnected);
      setIsConnected(connected);
      setIsInternetReachable(state.isInternetReachable ?? connected);
      setConnectionType(state.type);
    });

    checkServerHealth();

    return () => unsubscribe();
  }, [checkServerHealth]);

  return (
    <NetworkContext.Provider
      value={{
        isConnected,
        isInternetReachable,
        connectionType,
        isServerReachable,
        checkingServer,
        checkServerHealth,
      }}
    >
      {children}
    </NetworkContext.Provider>
  );
}

export function useNetwork(): NetworkContextValue {
  const ctx = useContext(NetworkContext);
  if (!ctx) {
    throw new Error('useNetwork must be used inside NetworkProvider');
  }
  return ctx;
}
