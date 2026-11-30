import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Neon Lamp Login",
  description: "Pull the lamp string to turn on the light and open the login form.",
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
