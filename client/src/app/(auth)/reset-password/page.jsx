import { Suspense } from "react";
import PasswordResetForm from "../../../components/auth/PasswordResetForm";

export const metadata = {
  title: "Choose a new password",
  referrer: "no-referrer",
};

export default function ResetPasswordPage({ searchParams }) {
  return (
    <Suspense fallback={<div className="section"><div className="container"><div className="card detail-card" role="status">Loading password reset…</div></div></div>}>
      <ResetPasswordContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ResetPasswordContent({ searchParams }) {
  const params = await searchParams;
  const token = typeof params?.token === "string" ? params.token : "";
  return <PasswordResetForm mode="confirm" token={token} />;
}
