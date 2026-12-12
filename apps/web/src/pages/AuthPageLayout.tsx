import type { ReactNode } from "react";

export default function AuthPageLayout({ children }: { children: ReactNode }) {
  return (
    <main className="auth-page">
      <section className="auth-intro">
        <p className="section-kicker"><span className="kicker-mark" aria-hidden="true" /> A little more out there</p>
        <h1>Make room for <span>something live.</span></h1>
        <p className="auth-intro-copy">Find the music, ideas, and moments you’ll still be talking about tomorrow.</p>
        <div className="intro-note">Discover <span aria-hidden="true">/</span> Save the date <span aria-hidden="true">/</span> Show up</div>
      </section>
      {children}
    </main>
  );
}
