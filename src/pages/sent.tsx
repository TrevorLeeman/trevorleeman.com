import Seo from '../components/seo/Seo';
import ButtonLink from '../components/ui/ButtonLink';

/** Where the contact form lands without JavaScript. */
const Sent = () => (
  <main className="container-page flex flex-1 flex-col items-start justify-center gap-6 py-20">
    <Seo title="Message sent | Trevor Leeman" path="/sent" noindex />
    <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-5xl">Thanks, I have your message.</h1>
    <p>I’ll reply by email.</p>
    <ButtonLink href="/">Back to the site</ButtonLink>
  </main>
);

export default Sent;
