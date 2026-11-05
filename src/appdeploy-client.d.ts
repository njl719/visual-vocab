declare module "@appdeploy/client" {
  export interface AppDeployUser {
    userId: string;
    email?: string;
    name?: string;
    scope?: string;
  }
  export const auth: {
    getUser(): Promise<AppDeployUser | null>;
    signInWithRedirect(options?: { scope?: string }): Promise<void>;
    signOut(): Promise<void>;
    isSignedIn(): boolean;
  };
  export const api: {
    get(url: string, data?: unknown): Promise<{ data: unknown }>;
    post(url: string, data?: unknown): Promise<{ data: unknown }>;
    put(url: string, data?: unknown): Promise<{ data: unknown }>;
    delete(url: string, data?: unknown): Promise<{ data: unknown }>;
  };
}
