import type { RouteObject } from "react-router-dom";

export const profileRoute: RouteObject = {
  path: "/profile",
  handle: { title: "Профиль" },
  lazy: async () => ({ Component: (await import("./pages/profile")).default }),
};
