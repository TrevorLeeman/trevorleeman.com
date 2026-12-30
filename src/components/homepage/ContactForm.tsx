import { useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';

const labelStyles = 'mb-2 block font-mono text-xs uppercase tracking-label text-muted';
const fieldStyles =
  'block w-full rounded-lg border border-line-strong bg-surface px-4 py-3 text-base text-ink transition-colors placeholder:text-muted hover:border-accent';

type Field = HTMLInputElement | HTMLTextAreaElement;

/**
 * Sends a message to the inbox (see the Caddyfile). It's a plain form underneath, so it also works
 * before hydration and without JavaScript, which lands on /sent.html.
 */
const ContactForm = () => {
  const [state, setState] = useState<'ready' | 'sending' | 'sent'>('ready');
  const [problem, setProblem] = useState('');
  const form = useRef<HTMLFormElement>(null);

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const el = event.currentTarget;
    setState('sending');
    setProblem('');
    try {
      const res = await fetch('/api/message', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(el))),
      });
      if (res.ok) return setState('sent');
      const { error, field } = await res.json();
      const input = field && (el.elements.namedItem(field) as Field | null);
      if (input) {
        input.setCustomValidity(error);
        input.reportValidity();
      } else setProblem(error);
    } catch {
      setProblem('That didn’t send. What you wrote is still here, so try again, or message me on LinkedIn.');
    }
    setState('ready');
  };

  const sendOnShortcut = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) form.current?.requestSubmit();
  };

  if (state === 'sent') {
    return (
      <p
        ref={el => el?.focus({ preventScroll: true })}
        tabIndex={-1}
        role="status"
        className="mt-10 max-w-2xl rounded-lg border border-line-strong bg-surface px-5 py-4 text-ink"
      >
        Thanks, I have your message. I’ll reply by email.
      </p>
    );
  }

  return (
    <form
      ref={form}
      method="post"
      action="/api/message"
      onSubmit={send}
      onKeyDown={sendOnShortcut}
      onInput={event => (event.target as Field).setCustomValidity('')}
      className="mt-10 grid max-w-2xl gap-5 sm:grid-cols-2"
    >
      <input type="hidden" name="topic" value="hello" />
      <input type="hidden" name="page" value="/" />
      <p className="absolute -left-[9999px]" aria-hidden="true">
        <label>
          Leave this empty <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </p>
      <p>
        <label htmlFor="contact-name" className={labelStyles}>
          Name (optional)
        </label>
        <input id="contact-name" name="name" autoComplete="name" maxLength={100} className={fieldStyles} />
      </p>
      <p>
        <label htmlFor="contact-email" className={labelStyles}>
          Email
        </label>
        <input id="contact-email" name="email" type="email" autoComplete="email" maxLength={254} required className={fieldStyles} />
      </p>
      <p className="sm:col-span-2">
        <label htmlFor="contact-message" className={labelStyles}>
          Message
        </label>
        <textarea id="contact-message" name="message" rows={5} maxLength={5000} required className={`${fieldStyles} resize-y`} />
      </p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 sm:col-span-2">
        <button
          type="submit"
          disabled={state === 'sending'}
          className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-accent px-5 py-3 font-mono text-xs uppercase tracking-label text-canvas shadow-card transition duration-200 ease-signal hover:bg-accent-strong disabled:opacity-60 motion-safe:hover:-translate-y-0.5"
        >
          {state === 'sending' ? 'Sending' : 'Send message'}
        </button>
        <span className="text-sm text-muted">Goes straight to me. Only used to reply.</span>
      </div>
      <p role="status" className="text-sm text-ink empty:hidden sm:col-span-2">
        {problem}
      </p>
    </form>
  );
};

export default ContactForm;
