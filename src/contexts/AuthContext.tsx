import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {auth, googleProvider} from '../firebase';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
  setSessionExpiredError: (message?: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as {code?: unknown}).code === 'string'
      ? (error as {code: string}).code
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Bạn đã đóng cửa sổ đăng nhập Google trước khi hoàn tất.';
    case 'auth/cancelled-popup-request':
      return 'Yêu cầu đăng nhập trước đó đã bị hủy do mở cửa sổ mới.';
    case 'auth/popup-blocked':
      return 'Trình duyệt đang chặn cửa sổ bật lên (pop-up). Vui lòng cho phép pop-up và thử lại.';
    case 'auth/network-request-failed':
      return 'Không thể kết nối tới dịch vụ xác thực. Vui lòng kiểm tra mạng và thử lại.';
    case 'auth/user-token-expired':
    case 'auth/invalid-user-token':
      return 'Phiên đăng nhập Google đã hết hạn. Vui lòng đăng nhập lại.';
    case 'auth/user-disabled':
      return 'Tài khoản Google này hiện đang bị vô hiệu hóa.';
    case 'auth/unauthorized-domain':
      return 'Tên miền hiện tại chưa được cấp quyền trong cấu hình Firebase Authentication.';
    case 'auth/too-many-requests':
      return 'Quá nhiều yêu cầu đăng nhập liên tiếp. Vui lòng đợi một lát rồi thử lại.';
    default:
      return 'Không thể đăng nhập bằng Google lúc này. Vui lòng thử lại.';
  }
}

export function AuthProvider({children}: {children: ReactNode}) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (nextUser) => {
        if (nextUser && !nextUser.emailVerified) {
          setAuthError(
            'Tài khoản Google chưa xác minh email. Vui lòng sử dụng tài khoản Google đã xác minh.',
          );
          setUser(null);
          setAuthReady(true);
          void signOut(auth);
          return;
        }
        setUser(nextUser);
        setAuthReady(true);
      },
      (err) => {
        setAuthError(mapFirebaseAuthError(err));
        setUser(null);
        setAuthReady(true);
      },
    );
    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      if (!credential.user.emailVerified) {
        await signOut(auth);
        setAuthError(
          'Tài khoản Google chưa xác minh email nên không thể truy cập không gian dữ liệu riêng.',
        );
      }
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error));
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    try {
      await signOut(auth);
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error));
    }
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const setSessionExpiredError = useCallback((message?: string) => {
    setAuthError(
      message ??
        'Phiên xác thực đã hết hạn hoặc mất quyền truy cập. Vui lòng đăng nhập lại bằng Google.',
    );
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      authReady,
      signingIn,
      authError,
      signInWithGoogle,
      signOutUser,
      clearAuthError,
      setSessionExpiredError,
    }),
    [
      user,
      authReady,
      signingIn,
      authError,
      signInWithGoogle,
      signOutUser,
      clearAuthError,
      setSessionExpiredError,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
