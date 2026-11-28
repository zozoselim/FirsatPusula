import AuthView, { type AuthParams } from "../auth-view";
export const metadata = { title: "Giriş yap | FırsatPusula" };
export default function Page({ searchParams }: { searchParams: AuthParams }) {
  return <AuthView mode="login" searchParams={searchParams} />;
}
