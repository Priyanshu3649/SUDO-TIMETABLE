import { appRoutes } from "@school-scheduler/shared";
import { Link } from "react-router";

const DMCA_CONTACT_EMAIL = "jpandey@stoweresearch.in";

export const DmcaPage = () => (
  <div className="min-h-screen bg-background px-4 py-10 text-foreground">
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <header>
        <Link className="text-sm font-semibold" to={appRoutes.landing}>
          Sudo Timetable
        </Link>
        <h1 className="mt-4 text-2xl font-bold">Copyright &amp; DMCA Policy</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Last updated: December 2025
        </p>
      </header>

      <section className="space-y-3 text-sm leading-6">
        <h2 className="text-base font-semibold">1. Copyright</h2>
        <p>
          Sudo Timetable and its original content, features, and functionality are
          owned by{" "}
          <a
            className="font-medium underline"
            href="https://www.stoweresearch.com/"
            rel="noopener noreferrer"
            target="_blank"
          >
            Stowe Research International
          </a>{" "}
          and are protected by applicable copyright laws. School timetable data
          generated or uploaded by a school remains the property of that school.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-6">
        <h2 className="text-base font-semibold">2. User content</h2>
        <p>
          Schools and users are responsible for the content they enter into the
          platform (timetables, names, and related academic data). By submitting
          content you confirm you have the right to use it and that it does not
          infringe any third-party rights.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-6">
        <h2 className="text-base font-semibold">3. Reporting copyright infringement</h2>
        <p>
          If you believe content on Sudo Timetable infringes your copyright,
          send a takedown notice to{" "}
          <a className="font-medium underline" href={`mailto:${DMCA_CONTACT_EMAIL}`}>
            {DMCA_CONTACT_EMAIL}
          </a>{" "}
          with:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Identification of the copyrighted work claimed to be infringed.</li>
          <li>The URL or location of the allegedly infringing material.</li>
          <li>Your name, address, and contact information.</li>
          <li>A statement that you have a good-faith belief the use is unauthorized.</li>
          <li>A statement, under penalty of perjury, that the information is accurate and you are authorized to act for the owner.</li>
        </ul>
        <p>
          We will review valid notices and remove or disable access to
          infringing material where appropriate.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-6">
        <h2 className="text-base font-semibold">4. Counter-notice</h2>
        <p>
          If your content was removed in error, you may send a counter-notice to
          the same address with the information required under 17 U.S.C. § 512(g).
        </p>
      </section>
    </div>
  </div>
);
