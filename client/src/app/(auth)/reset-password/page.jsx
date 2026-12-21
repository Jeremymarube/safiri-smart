import PasswordResetForm from "../../../components/auth/PasswordResetForm";

export const metadata = {
  title: "Choose a new password",
  referrer: "no-referrer",
};

export default async function ResetPasswordPage({ searchParams }) {
  const params = await searchParams;
  const token = typeof params?.token === "string" ? params.token : "";
  return <PasswordResetForm mode="confirm" token={token} />;
}
