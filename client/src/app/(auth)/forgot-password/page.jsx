import PasswordResetForm from "../../../components/auth/PasswordResetForm";

export const metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return <PasswordResetForm mode="request" />;
}
