import React from 'react';
import { motion, AnimatePresence } from 'motion/react';

type ConfirmationDialogProps = {
  isOpen: boolean;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
  requiresPassword?: boolean; // New prop
  onConfirmWithPassword?: (password: string) => boolean | Promise<boolean>; // New prop, returns success status
};

export const ConfirmationDialog: React.FC<ConfirmationDialogProps> = ({
  isOpen, 
  message, 
  onConfirm, 
  onCancel,
  requiresPassword = false,
  onConfirmWithPassword
}) => {
  const [password, setPassword] = React.useState('');
  const [passwordError, setPasswordError] = React.useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setPassword('');
      setPasswordError(false);
    }
  }, [isOpen]);

  const handleConfirm = async () => {
    if (requiresPassword) {
      if (onConfirmWithPassword) {
        const result = onConfirmWithPassword(password);
        const success = result instanceof Promise ? await result : result;
        if (!success) {
          setPasswordError(true);
        }
      }
    } else {
      onConfirm();
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100] p-4"
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="bg-white p-8 rounded-2xl shadow-xl max-w-sm w-full space-y-6 border border-black/10"
          >
            <p className="text-lg font-semibold text-center">{message}</p>
            {requiresPassword && (
              <div className="space-y-2">
                <input
                  type="password"
                  placeholder="Senha do Administrador"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setPasswordError(false);
                  }}
                  className={`w-full px-4 py-3 rounded-xl border ${passwordError ? 'border-red-500' : 'border-black/10'} focus:ring-2 focus:ring-neon-orange outline-none transition-all`}
                />
                {passwordError && (
                  <p className="text-red-500 text-sm text-center">Senha incorreta.</p>
                )}
              </div>
            )}
            <div className="flex justify-center gap-4">
              <button
                onClick={onCancel}
                className="px-6 py-3 rounded-full bg-gray-200 text-gray-800 font-bold uppercase text-sm tracking-widest hover:bg-gray-300 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirm}
                className="px-6 py-3 rounded-full bg-red-600 text-white font-bold uppercase text-sm tracking-widest hover:bg-red-700 transition-colors"
              >
                Confirmar
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
