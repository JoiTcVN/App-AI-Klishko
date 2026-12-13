import type {Request, Response} from 'express';
import {
  consumeOAuthState,
  createOAuthState,
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
} from '../auth/oauthStateStore.ts';
import {
  createOAuthSessionCookie,
  deleteOAuthSessionsForUid,
  disconnectUserGoogleOAuth,
  getUserOAuthStatus,
  saveUserGoogleOAuthTokens,
} from '../auth/tokenStore.ts';
import {
  getGoogleClientId,
  getGoogleClientSecret,
  getGoogleOAuthConfigStatus,
  getGoogleRedirectUri,
} from '../utils/env.ts';
import {sanitizeSensitiveText} from '../utils/httpErrors.ts';

const GOOGLE_AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://www.googleapis.com/oauth2/v3/userinfo';
const NOTEBOOK_OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/notebook',
  'openid',
  'email',
  'profile',
].join(' ');

const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/google/callback',
};

function renderOAuthCallbackHtml(success: boolean, errorMessage?: string): string {
  const payload = success
    ? {type: 'OAUTH_AUTH_SUCCESS'}
    : {
        type: 'OAUTH_AUTH_ERROR',
        error: sanitizeSensitiveText(errorMessage || 'Xác thực Google NotebookLM thất bại.'),
      };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Kết nối Google NotebookLM thành công. Cửa sổ này sẽ tự động đóng.'
    : 'Kết nối Google NotebookLM thất bại. Bạn có thể đóng cửa sổ này và thử lại.';

  return `<!doctype html>
<html lang="vi">
  <head><meta charset="utf-8" /><title>Google NotebookLM OAuth</title></head>
  <body style="font-family: system-ui, sans-serif; padding: 24px; color: #1c1917; background: #faf8f3;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}

export function startGoogleOAuth(req: Request, res: Response): void {
  const uid = req.authUser?.uid;
  if (!uid) {
    res.status(401).json({error: 'Vui lòng đăng nhập tài khoản trước khi kết nối NotebookLM.'});
    return;
  }

  const clientId = getGoogleClientId();
  const clientSecret = getGoogleClientSecret();
  if (!clientId || !clientSecret) {
    res.status(500).json({
      error:
        'Chưa cấu hình GOOGLE_CLIENT_ID hoặc GOOGLE_CLIENT_SECRET trong Settings > Secrets.',
      code: 'OAUTH_NOT_CONFIGURED',
    });
    return;
  }

  const redirectUri = getGoogleRedirectUri(req);
  const {state, nonce} = createOAuthState(uid);

  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_OPTIONS,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: NOTEBOOK_OAUTH_SCOPES,
    access_type: 'offline',
    prompt: 'consent select_account',
    include_granted_scopes: 'true',
    state,
  });

  const url = `${GOOGLE_AUTHORIZE_URL}?${params.toString()}`;
  if (req.query['format'] === 'json') {
    res.json({url, redirectUri});
    return;
  }
  res.redirect(302, url);
}

export async function handleGoogleOAuthCallback(req: Request, res: Response): Promise<void> {
  const errorParam = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_OPTIONS);

  if (errorParam) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, `Google từ chối cấp quyền: ${errorParam}`));
    return;
  }

  if (!code) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'Thiếu authorization code từ Google.'));
    return;
  }

  const stateResult = consumeOAuthState(state, stateNonce);
  if (!stateResult.ok) {
    res.status(400).type('html').send(renderOAuthCallbackHtml(false, stateResult.reason));
    return;
  }

  const clientId = getGoogleClientId();
  const clientSecret = getGoogleClientSecret();
  if (!clientId || !clientSecret) {
    res
      .status(500)
      .type('html')
      .send(
        renderOAuthCallbackHtml(
          false,
          'Thiếu GOOGLE_CLIENT_ID hoặc GOOGLE_CLIENT_SECRET trên server.',
        ),
      );
    return;
  }

  try {
    const redirectUri = getGoogleRedirectUri(req);
    const tokenResp = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: redirectUri,
      }),
    });

    const tokenData = (await tokenResp.json().catch(() => ({}))) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      scope?: string;
      error?: string;
      error_description?: string;
    };

    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(
        tokenData.error_description || tokenData.error || 'Đổi authorization code thất bại.',
      );
    }

    let email = '';
    try {
      const userInfoResp = await fetch(GOOGLE_USERINFO_URL, {
        headers: {Authorization: `Bearer ${tokenData.access_token}`},
      });
      if (userInfoResp.ok) {
        const userInfo = (await userInfoResp.json()) as {email?: string};
        email = typeof userInfo.email === 'string' ? userInfo.email : '';
      }
    } catch {
      // Non-fatal: email label is informational
    }

    saveUserGoogleOAuthTokens({
      uid: stateResult.uid,
      email,
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      expiresInSec: Number(tokenData.expires_in) || 3500,
      scope: tokenData.scope || NOTEBOOK_OAUTH_SCOPES,
    });

    const sessionId = createOAuthSessionCookie(stateResult.uid);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...SESSION_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.status(200).type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('Google Notebook OAuth callback error:', sanitizeSensitiveText(String(err)));
    // Never return 502/503/504 from callback (Nginx intercepts those with warmup.html)
    res
      .status(500)
      .type('html')
      .send(
        renderOAuthCallbackHtml(
          false,
          err instanceof Error ? err.message : 'Đổi OAuth token thất bại.',
        ),
      );
  }
}

export function getGoogleOAuthStatus(req: Request, res: Response): void {
  const uid = req.authUser?.uid;
  const configStatus = getGoogleOAuthConfigStatus(req);
  if (!uid) {
    res.status(401).json({error: 'Chưa xác thực người dùng.', ...configStatus});
    return;
  }

  const userStatus = getUserOAuthStatus(uid);
  res.json({
    ...userStatus,
    ...configStatus,
  });
}

export async function disconnectGoogleOAuth(req: Request, res: Response): Promise<void> {
  const uid = req.authUser?.uid;
  if (!uid) {
    res.status(401).json({error: 'Chưa xác thực người dùng.'});
    return;
  }

  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteOAuthSessionsForUid(uid, sid);
  await disconnectUserGoogleOAuth(uid);
  res.clearCookie(SESSION_COOKIE_NAME, SESSION_COOKIE_OPTIONS);
  res.json({ok: true, connected: false});
}
