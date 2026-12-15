import { useState } from 'react';
import { ApiError, resumeHref, sendContact } from '../api/client';
import { Icon } from '../components/Icon';
import { SectionHeading } from '../components/SectionHeading';
import { usePortfolio, useSection } from '../context/PortfolioContext';
import { useToast } from '../context/ToastContext';
import { copyText, cx, isUsableUrl } from '../lib/utils';
import './Contact.css';

type Field = 'name' | 'email' | 'message';
type Values = { name: string; email: string; subject: string; message: string; website: string };
type Status = 'idle' | 'sending' | 'sent';

const MAX_MESSAGE = 5000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Mirrors the backend's Bean Validation rules for instant feedback; the server stays the authority. */
function validate(v: Values): Partial<Record<Field, string>> {
  const e: Partial<Record<Field, string>> = {};
  if (!v.name.trim()) e.name = 'Please enter your name';
  else if (v.name.length > 100) e.name = 'Name is too long';
  if (!v.email.trim()) e.email = 'Please enter your email';
  else if (!EMAIL_RE.test(v.email.trim())) e.email = 'Please enter a valid email';
  if (v.message.trim().length < 10) e.message = 'Message should be at least 10 characters';
  else if (v.message.length > MAX_MESSAGE) e.message = `Message should be under ${MAX_MESSAGE} characters`;
  return e;
}

export default function Contact() {
  const { data, source } = usePortfolio();
  const section = useSection('contact')!;
  const toast = useToast();
  const { contact, profile } = data;
  const subjects = contact.subjects ?? [];
  const apiAvailable = source === 'api' && contact.formEnabled !== false;
  const resume = resumeHref(data, source);
  const socials = (profile.socials ?? []).filter((s) => isUsableUrl(s.url) && !s.url.startsWith('mailto:'));

  const empty: Values = { name: '', email: '', subject: subjects[0] ?? '', message: '', website: '' };
  const [values, setValues] = useState<Values>(empty);
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [serverErrors, setServerErrors] = useState<Partial<Record<Field, string>>>({});
  const [status, setStatus] = useState<Status>('idle');

  const clientErrors = validate(values);
  const errorFor = (f: Field) => serverErrors[f] ?? (touched[f] ? clientErrors[f] : undefined);

  const set = (k: keyof Values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setValues((v) => ({ ...v, [k]: e.target.value }));
    setServerErrors((s) => ({ ...s, [k]: undefined }));
  };
  const blur = (f: Field) => () => setTouched((t) => ({ ...t, [f]: true }));

  const mailtoHref = `mailto:${profile.email}?subject=${encodeURIComponent(values.subject || 'Hello')}&body=${encodeURIComponent(
    `${values.message}\n\n— ${values.name}${values.email ? ` (${values.email})` : ''}`,
  )}`;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ name: true, email: true, message: true });
    if (Object.keys(clientErrors).length) return;
    if (!apiAvailable) {
      window.location.href = mailtoHref; // no backend: hand off to the visitor's mail app
      return;
    }
    setStatus('sending');
    try {
      await sendContact({ ...values, name: values.name.trim(), email: values.email.trim() });
      setStatus('sent');
    } catch (err) {
      setStatus('idle');
      if (err instanceof ApiError && err.status === 400 && err.body?.errors) {
        setServerErrors(err.body.errors as Partial<Record<Field, string>>);
      } else if (err instanceof ApiError && err.status === 429) {
        const mins = Math.ceil((err.body?.retryAfterSeconds ?? 60) / 60);
        toast(`Too many messages. Please try again in about ${mins} min, or email me directly.`, 'error');
      } else {
        toast('Message could not be sent. Opening your email app instead.', 'error');
        setTimeout(() => (window.location.href = mailtoHref), 1200);
      }
    }
  };

  const copyEmail = async () => toast((await copyText(profile.email)) ? 'Email copied' : 'Could not access the clipboard', 'success');

  return (
    <section id="contact" className="section">
      <div className="container">
        <SectionHeading section={section} />
        <div className="contact">
          <div className="contact__info">
            {contact.text && <p className="contact__text">{contact.text}</p>}
            <ul className="contact__details">
              <li>
                <Icon name="mail" size={18} />
                <a href={`mailto:${profile.email}`}>{profile.email}</a>
                <button className="icon-btn icon-btn--sm" onClick={copyEmail} aria-label="Copy email" title="Copy email">
                  <Icon name="copy" size={14} />
                </button>
              </li>
              {profile.phone && (
                <li>
                  <Icon name="phone" size={18} />
                  <a href={`tel:${profile.phone.replace(/[^\d+]/g, '')}`}>{profile.phone}</a>
                </li>
              )}
              {profile.location && (
                <li>
                  <Icon name="map-pin" size={18} />
                  <span>{profile.location}</span>
                </li>
              )}
            </ul>
            <div className="contact__links">
              {resume && (
                <a className="btn btn--outline btn--sm" href={resume} target="_blank" rel="noopener noreferrer">
                  <Icon name="download" size={15} /> {data.resume?.label ?? 'Resume'}
                </a>
              )}
              {socials.map((s) => (
                <a key={s.platform} className="icon-btn" href={s.url} target="_blank" rel="noopener noreferrer" aria-label={s.platform}>
                  <Icon name={s.icon ?? 'link'} size={17} />
                </a>
              ))}
            </div>
          </div>

          <div className="contact__form card">
            {status === 'sent' ? (
              <div className="contact__success" role="status">
                <Icon name="check" size={28} />
                <h3>Message sent</h3>
                <p>{contact.successMessage ?? 'Thanks, I will get back to you soon.'}</p>
                <button className="btn btn--outline btn--sm" onClick={() => { setValues(empty); setTouched({}); setStatus('idle'); }}>
                  Send another message
                </button>
              </div>
            ) : (
              <form className="form" onSubmit={onSubmit} noValidate>
                {/* Honeypot: hidden from people and screen readers; bots tend to fill it. */}
                <input type="text" name="website" value={values.website} onChange={set('website')} className="form__hp" tabIndex={-1} autoComplete="off" aria-hidden />

                <div className="form__row">
                  <Field id="name" label="Name" error={errorFor('name')}>
                    <input id="name" value={values.name} onChange={set('name')} onBlur={blur('name')} autoComplete="name" aria-invalid={!!errorFor('name')} aria-describedby="name-error" />
                  </Field>
                  <Field id="email" label="Email" error={errorFor('email')}>
                    <input id="email" type="email" value={values.email} onChange={set('email')} onBlur={blur('email')} autoComplete="email" aria-invalid={!!errorFor('email')} aria-describedby="email-error" />
                  </Field>
                </div>

                {subjects.length > 0 && (
                  <Field id="subject" label="Subject">
                    <select id="subject" value={values.subject} onChange={set('subject')}>
                      {subjects.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </Field>
                )}

                <Field id="message" label="Message" error={errorFor('message')} hint={`${values.message.length}/${MAX_MESSAGE}`}>
                  <textarea id="message" rows={6} value={values.message} onChange={set('message')} onBlur={blur('message')} aria-invalid={!!errorFor('message')} aria-describedby="message-error" />
                </Field>

                <div className="form__footer">
                  {!apiAvailable && <p className="form__note">The server is offline, so this will open your email app.</p>}
                  <button type="submit" className="btn btn--primary" disabled={status === 'sending'}>
                    {status === 'sending' ? 'Sending…' : 'Send message'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className={cx('field', error && 'field--error')}>
      <div className="field__top">
        <label htmlFor={id}>{label}</label>
        {hint && <span className="field__hint">{hint}</span>}
      </div>
      {children}
      {error && <p id={`${id}-error`} className="field__error">{error}</p>}
    </div>
  );
}
