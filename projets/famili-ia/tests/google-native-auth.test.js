import assert from "node:assert/strict";
import test from "node:test";
import { GoogleNativeAuth } from "../google-native-auth.js";

const SCOPE = "https://www.googleapis.com/auth/drive.readonly";

function setup({
  result = { accessToken: "tok", grantedScopes: [SCOPE] },
  error = null,
  clearTokenError = null,
  revokeResponse = { ok: true }
} = {}) {
  const calls = [];
  const clearTokenCalls = [];
  const authorizationPlugin = {
    authorize: async (options) => {
      calls.push({ method: "authorize", options });
      if (error) throw error;
      return result;
    },
    clearToken: async (options) => {
      clearTokenCalls.push(options);
      if (clearTokenError) throw clearTokenError;
    }
  };
  const fetchCalls = [];
  const fetchImpl = async (url, init) => {
    fetchCalls.push({ url, init });
    return revokeResponse;
  };
  return {
    auth: new GoogleNativeAuth({ authorizationPlugin, fetchImpl }),
    calls,
    clearTokenCalls,
    fetchCalls
  };
}

test("utilise l'autorisation Android Google en lecture seule", async () => {
  const { auth, calls } = setup();
  assert.deepEqual(await auth.authorize(SCOPE), { status: "granted", accessToken: "tok" });
  assert.deepEqual(calls, [{ method: "authorize", options: { scope: SCOPE } }]);
});

test("traite l'annulation du dialogue système sans jeton", async () => {
  const { auth } = setup({ result: { cancelled: true } });
  assert.deepEqual(await auth.authorize(SCOPE), { status: "cancelled" });
});

test("vide le cache du jeton Android sans exposer le jeton", async () => {
  const { auth, clearTokenCalls } = setup();
  await auth.clearToken("token-value");
  assert.deepEqual(clearTokenCalls, [{ token: "token-value" }]);
  await assert.rejects(auth.clearToken(""), /jeton Google à effacer est invalide/i);
});

test("accepte le jeton Android même si la liste des scopes est absente", async () => {
  const { auth } = setup({ result: { accessToken: "tok" } });
  assert.deepEqual(await auth.authorize(SCOPE), { status: "granted", accessToken: "tok" });
});

test("fait confiance à la portée imposée par le pont et refuse une réponse sans jeton", async () => {
  const { auth } = setup({ result: { accessToken: "tok", grantedScopes: ["openid"] } });
  assert.deepEqual(await auth.authorize(SCOPE), { status: "granted", accessToken: "tok" });
  const { auth: missingToken } = setup({ result: { grantedScopes: [SCOPE] } });
  await assert.rejects(missingToken.authorize(SCOPE), /jeton d'accès/);
});

test("propage les erreurs explicites du pont Android", async () => {
  const { auth } = setup({ error: new Error("Google Play Services indisponible") });
  await assert.rejects(auth.authorize(SCOPE), /Google Play Services indisponible/);
});

test("révoque le jeton et vide le cache Android", async () => {
  const { auth, clearTokenCalls, fetchCalls } = setup();
  await auth.revoke("token-value");
  assert.equal(fetchCalls[0].url, "https://oauth2.googleapis.com/revoke");
  assert.match(fetchCalls[0].init.body, /token=token-value/);
  assert.deepEqual(clearTokenCalls, [{ token: "token-value" }]);
});

test("tente le nettoyage du cache Android et signale les échecs de révocation", async () => {
  const { auth, clearTokenCalls } = setup({
    clearTokenError: new Error("cache indisponible"),
    revokeResponse: { ok: false }
  });
  await assert.rejects(auth.revoke("token-value"), /révocation.*cache d'autorisation Android/i);
  assert.deepEqual(clearTokenCalls, [{ token: "token-value" }]);
});
