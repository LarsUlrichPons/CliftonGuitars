import React, { createContext, useContext, useState, useCallback, ReactNode, useEffect } from 'react';
import { Platform, Alert as RNAlert } from 'react-native';
import CustomAlert from '../components/CustomAlert';

interface AlertContextType {
  showAlert: (title: string, message: string, type?: 'success' | 'error' | 'info', onConfirm?: () => void) => void;
  hideAlert: () => void;
}

const AlertContext = createContext<AlertContextType | undefined>(undefined);

export const AlertProvider = ({ children }: { children: ReactNode }) => {
  const [visible, setVisible] = useState(false);
  const [config, setConfig] = useState({
    title: '',
    message: '',
    type: 'info' as 'success' | 'error' | 'info',
    onConfirm: undefined as (() => void) | undefined,
  });

  const showAlert = useCallback((title: string, message: string, type: 'success' | 'error' | 'info' = 'info', onConfirm?: () => void) => {
    setConfig({ title, message, type, onConfirm });
    setVisible(true);
  }, []);

  const hideAlert = useCallback(() => {
    setVisible(false);
    if (config.onConfirm) {
        config.onConfirm();
    }
  }, [config]);

  // Global override for window.alert and Alert.alert on web
  useEffect(() => {
    if (Platform.OS === 'web') {
      // Override window.alert
      const originalWindowAlert = window.alert;
      window.alert = (message: any) => {
        showAlert('Alert', String(message), 'info');
      };

      // Override RNAlert.alert
      const originalRNAlert = RNAlert.alert;
      (RNAlert as any).alert = (title: string, message?: string) => {
        showAlert(title, message || '', 'info');
      };

      return () => {
        window.alert = originalWindowAlert;
        (RNAlert as any).alert = originalRNAlert;
      };
    }
  }, [showAlert]);

  return (
    <AlertContext.Provider value={{ showAlert, hideAlert }}>
      {children}
      <CustomAlert
        visible={visible}
        title={config.title}
        message={config.message}
        type={config.type}
        onClose={hideAlert}
      />
    </AlertContext.Provider>
  );
};

export const useAlert = () => {
  const context = useContext(AlertContext);
  if (context === undefined) {
    return {
        showAlert: (title: string, message: string, type?: any, onConfirm?: () => void) => {
            if (Platform.OS === 'web') {
                window.alert(`${title}: ${message}`);
                if (onConfirm) onConfirm();
            }
            else RNAlert.alert(title, message, onConfirm ? [{ text: 'OK', onPress: onConfirm }] : undefined);
        },
        hideAlert: () => {}
    };
  }
  return context;
};
