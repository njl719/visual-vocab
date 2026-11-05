export const auth = {
  getUser: async () => null,
  signInWithRedirect: async () => {
    throw new Error("云端登录仅在已部署的词光版本中可用。");
  },
  signOut: async () => undefined,
  isSignedIn: () => false,
};

async function unavailable(): Promise<{ data: unknown }> {
  throw new Error("AppDeploy 云端服务仅在已部署版本中可用。");
}

export const api = {
  get: unavailable,
  post: unavailable,
  put: unavailable,
  delete: unavailable,
};
