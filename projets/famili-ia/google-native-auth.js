import { registerPlugin } from "@capacitor/core";

const REVOKE_ENDPOINT = "https://oauth2.googleapis.com/revoke";
const GoogleDriveAuthorization = registerPlugin("GoogleDriveAuthorization");

function base64Url(bytes) {
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function createPkcePair(cryptoImpl = globalThis.crypto) {
  const verifier = base64Url(cryptoImpl.getRandomValues(new Uint8Array(48)));
  const digest = await cryptoImpl.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return { verifier, challenge: base64Url(new Uint8Array(digest)) };
}

/** Utilise l'autorisation Google native Android et conserve le jeton en mémoire. */
export class GoogleNativeAuth {
  #fetch;
  #authorization;

  constructor({ fetchImpl = (...args) => fetch(...args), authorizationPlugin = GoogleDriveAuthorization } = {}) {
    this.#fetch = fetchImpl;
    this.#authorization = authorizationPlugin;
  }

  async authorize(scope) {
    if (typeof scope !== "string" || !scope.trim()) throw new TypeError("Le périmètre Google demandé est invalide.");
    const result = await this.#authorization.authorize({ scope });
    if (result?.cancelled) return { status: "cancelled" };
    if (typeof result?.accessToken !== "string" || !result.accessToken) {
      throw new Error("Google n'a pas fourni de jeton d'accès.");
    }
    // The native bridge requests a fixed Drive scope; Android may omit grantedScopes in its result.
    return { status: "granted", accessToken: result.accessToken };
  }

  async clearToken(token) {
    if (typeof token !== "string" || !token) throw new TypeError("Le jeton Google à effacer est invalide.");
    await this.#authorization.clearToken({ token });
  }

  async revoke(token) {
    const [remoteRevocation, localCacheClear] = await Promise.allSettled([
      this.#fetch(REVOKE_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token }).toString()
      }).then(response => {
        if (!response.ok) throw new Error("Google n'a pas confirmé la révocation.");
      }),
      this.clearToken(token)
    ]);
    const failures = [];
    if (remoteRevocation.status === "rejected") {
      failures.push(`Révocation distante : ${remoteRevocation.reason instanceof Error ? remoteRevocation.reason.message : "erreur non détaillée."}`);
    }
    if (localCacheClear.status === "rejected") {
      failures.push(`Cache d'autorisation Android : ${localCacheClear.reason instanceof Error ? localCacheClear.reason.message : "erreur non détaillée."}`);
    }
    if (failures.length) throw new Error(failures.join(" "));
  }
}
