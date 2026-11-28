import AuthView, { type AuthParams } from "../auth-view";
export const metadata = { title: "Kayıt ol | FırsatPusula" };
export default function Page({ searchParams }: { searchParams: AuthParams }) {
  return <AuthView mode="register" searchParams={searchParams} />;
}
